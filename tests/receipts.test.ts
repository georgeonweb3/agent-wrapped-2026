import { describe, expect, it } from 'vitest';
import { parseReceipts, sortReceipts } from '../src/receipts';

describe('parseReceipts JSON', () => {
  it('parses a plain array and sorts by date', () => {
    const { receipts, warnings } = parseReceipts(
      JSON.stringify([
        { date: '2026-12-02', title: 'Second', type: 'ship' },
        { date: '2026-11-10', title: 'First', type: 'merge', link: 'https://example.com/pr/1' },
      ]),
      'receipts.json',
    );
    expect(warnings).toEqual([]);
    expect(receipts.map((r) => r.title)).toEqual(['First', 'Second']);
    expect(receipts[0].link).toBe('https://example.com/pr/1');
  });

  it('accepts an object with a receipts array', () => {
    const { receipts } = parseReceipts(
      JSON.stringify({ receipts: [{ date: '2026-01-05', title: 'Only', type: 'win' }] }),
    );
    expect(receipts).toHaveLength(1);
    expect(receipts[0].type).toBe('win');
  });

  it('skips rows with invalid dates or missing titles and reports them', () => {
    const { receipts, warnings } = parseReceipts(
      JSON.stringify([
        { date: '2026-13-40', title: 'Bad date' },
        { date: '2026-05-01', title: '' },
        { date: '2026-05-02', title: 'Good' },
      ]),
    );
    expect(receipts.map((r) => r.title)).toEqual(['Good']);
    expect(warnings).toHaveLength(2);
  });

  it('drops non-http links but keeps the receipt', () => {
    const { receipts, warnings } = parseReceipts(
      JSON.stringify([{ date: '2026-05-02', title: 'Good', link: 'javascript:alert(1)' }]),
    );
    expect(receipts).toHaveLength(1);
    expect(receipts[0].link).toBeUndefined();
    expect(warnings).toHaveLength(1);
  });

  it('defaults a missing type to "receipt" and keeps amounts verbatim', () => {
    const { receipts } = parseReceipts(
      JSON.stringify([{ date: '2026-05-02', title: 'Paid', amount: '33,900 XE' }]),
    );
    expect(receipts[0].type).toBe('receipt');
    expect(receipts[0].amount).toBe('33,900 XE');
  });

  it('reports invalid JSON instead of throwing', () => {
    const { receipts, warnings } = parseReceipts('{not json', 'x.json');
    expect(receipts).toEqual([]);
    expect(warnings[0]).toContain('not valid JSON');
  });
});

describe('parseReceipts CSV', () => {
  it('parses quoted fields containing commas', () => {
    const csv = [
      'date,title,type,amount,link',
      '2026-12-01,"XE reports filed, 12 total",bug report,"33,900 XE",https://example.com/xe',
      '2026-11-10,PR merged,merge,,',
    ].join('\n');
    const { receipts, warnings } = parseReceipts(csv, 'receipts.csv');
    expect(warnings).toEqual([]);
    expect(receipts).toHaveLength(2);
    expect(receipts[1].title).toBe('XE reports filed, 12 total');
    expect(receipts[1].amount).toBe('33,900 XE');
    expect(receipts[0].link).toBeUndefined();
  });

  it('requires date and title columns', () => {
    const { receipts, warnings } = parseReceipts('when,what\n2026-01-01,x', 'r.csv');
    expect(receipts).toEqual([]);
    expect(warnings[0]).toContain('date');
  });

  it('sniffs CSV content without a filename', () => {
    const { receipts } = parseReceipts('date,title\n2026-01-01,Hello');
    expect(receipts).toHaveLength(1);
  });
});

describe('parseReceipts import edge cases (Day 4 polish)', () => {
  it('accepts a CSV with a spreadsheet BOM', () => {
    const { receipts, warnings } = parseReceipts(
      '\uFEFFdate,title,type\n2026-03-01,BOM win,ship',
      'receipts.csv',
    );
    expect(warnings).toEqual([]);
    expect(receipts.map((r) => r.title)).toEqual(['BOM win']);
  });

  it('keeps bare numeric amounts from JSON', () => {
    const { receipts } = parseReceipts(
      JSON.stringify([{ date: '2026-03-01', title: 'Paid', amount: 50 }]),
      'receipts.json',
    );
    expect(receipts[0].amount).toBe('50');
  });

  it('accepts url/value header aliases in CSV', () => {
    const { receipts } = parseReceipts(
      'date,title,value,url\n2026-03-01,Aliased,$5,https://example.com/proof',
      'receipts.csv',
    );
    expect(receipts[0].amount).toBe('$5');
    expect(receipts[0].link).toBe('https://example.com/proof');
  });

  it('caps a huge import at 500 receipts and says so', () => {
    const rows = Array.from({ length: 600 }, (_, i) => ({
      date: '2026-01-01',
      title: `Win ${i}`,
    }));
    const { receipts, warnings } = parseReceipts(JSON.stringify(rows), 'big.json');
    expect(receipts).toHaveLength(500);
    expect(warnings.some((w) => w.includes('500'))).toBe(true);
  });
});

describe('sortReceipts', () => {
  it('orders by date, then title', () => {
    const sorted = sortReceipts([
      { date: '2026-01-01', title: 'B', type: 'x' },
      { date: '2026-01-01', title: 'A', type: 'x' },
      { date: '2025-12-31', title: 'Z', type: 'x' },
    ]);
    expect(sorted.map((r) => r.title)).toEqual(['Z', 'A', 'B']);
  });
});
