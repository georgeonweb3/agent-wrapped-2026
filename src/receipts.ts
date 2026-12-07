import type { Receipt } from './types';

export interface ParseResult {
  receipts: Receipt[];
  /** Human-readable problems found while parsing (rows skipped, fields fixed). */
  warnings: string[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toReceipt(raw: Record<string, unknown>, index: number, warnings: string[]): Receipt | null {
  const date = clean(raw.date);
  const title = clean(raw.title);
  if (!isValidDate(date)) {
    warnings.push(`Row ${index + 1}: skipped, date "${date || '(empty)'}" is not YYYY-MM-DD.`);
    return null;
  }
  if (!title) {
    warnings.push(`Row ${index + 1}: skipped, missing title.`);
    return null;
  }
  const receipt: Receipt = {
    date,
    title,
    type: clean(raw.type) || 'receipt',
  };
  const amount = clean(raw.amount);
  if (amount) receipt.amount = amount;
  const link = clean(raw.link);
  if (link) {
    if (/^https?:\/\//i.test(link)) {
      receipt.link = link;
    } else {
      warnings.push(`Row ${index + 1}: link "${link}" is not http(s), kept the receipt without it.`);
    }
  }
  return receipt;
}

function parseJson(text: string): ParseResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { receipts: [], warnings: ['File is not valid JSON.'] };
  }
  const rows = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { receipts?: unknown }).receipts)
      ? ((parsed as { receipts: unknown[] }).receipts)
      : null;
  if (!rows) {
    return {
      receipts: [],
      warnings: ['JSON must be an array of receipts, or an object with a "receipts" array.'],
    };
  }
  const receipts: Receipt[] = [];
  rows.forEach((row, i) => {
    if (row && typeof row === 'object') {
      const r = toReceipt(row as Record<string, unknown>, i, warnings);
      if (r) receipts.push(r);
    } else {
      warnings.push(`Row ${i + 1}: skipped, not an object.`);
    }
  });
  return { receipts: sortReceipts(receipts), warnings };
}

/** Minimal CSV reader: header row required; supports quoted fields with commas. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells.map((c) => c.trim());
}

function parseCsv(text: string): ParseResult {
  const warnings: string[] = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { receipts: [], warnings: ['CSV needs a header row plus at least one receipt row.'] };
  }
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col('date') < 0 || col('title') < 0) {
    return {
      receipts: [],
      warnings: ['CSV header must include at least "date" and "title" columns.'],
    };
  }
  const receipts: Receipt[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const raw: Record<string, unknown> = {
      date: cells[col('date')] ?? '',
      title: cells[col('title')] ?? '',
      type: col('type') >= 0 ? cells[col('type')] : '',
      amount: col('amount') >= 0 ? cells[col('amount')] : '',
      link: col('link') >= 0 ? cells[col('link')] : '',
    };
    const r = toReceipt(raw, i - 1, warnings);
    if (r) receipts.push(r);
  }
  return { receipts: sortReceipts(receipts), warnings };
}

export function sortReceipts(receipts: Receipt[]): Receipt[] {
  return [...receipts].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/**
 * Parse a receipts file (JSON or CSV) into validated receipts.
 * Format is chosen by file extension when given, otherwise sniffed from content.
 * Everything runs locally; the file never leaves the browser.
 */
export function parseReceipts(text: string, filename = ''): ParseResult {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv')) return parseCsv(text);
  if (lower.endsWith('.json')) return parseJson(text);
  const trimmed = text.trimStart();
  return trimmed.startsWith('{') || trimmed.startsWith('[') ? parseJson(text) : parseCsv(text);
}
