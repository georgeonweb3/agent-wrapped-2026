import type { WrappedData } from './types';
import { computePersona, type PersonaResult } from './persona';

/**
 * Final card — one postable summary rendered to canvas at 1080×1350
 * (4:5, X-friendly): persona + top 4 stats + heatmap strip +
 * username/year. Original design in the app's own dark/amber/teal
 * palette; no other company's year-in-review trade dress.
 *
 * The model helpers (cardStats, buildShareText, shareUrlFor,
 * heatStripLevels) are pure and unit-tested; drawCard only paints.
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export interface CardStat {
  value: string;
  label: string;
}

/**
 * The card's top 4 stats, chosen deterministically:
 * commits, repos created (touched when none created), longest streak
 * (active days when no streak), then receipts when present, else the
 * top language with its share.
 */
export function cardStats(data: WrappedData): CardStat[] {
  const stats: CardStat[] = [
    { value: data.totals.commits.toLocaleString('en-US'), label: 'commits shipped' },
    data.totals.reposCreated > 0
      ? { value: data.totals.reposCreated.toLocaleString('en-US'), label: 'repos created' }
      : { value: String(data.totals.reposTouched), label: 'repos touched' },
    data.streak.longest > 0
      ? { value: `${data.streak.longest}d`, label: 'longest streak' }
      : { value: String(data.streak.activeDays), label: 'active days' },
  ];
  if (data.receipts.length > 0) {
    stats.push({ value: String(data.receipts.length), label: 'receipts' });
  } else if (data.languages[0]) {
    stats.push({
      value: data.languages[0].name,
      label: `${Math.round(data.languages[0].share * 100)}% of code`,
    });
  } else {
    stats.push({ value: String(data.streak.activeDays), label: 'active days' });
  }
  return stats;
}

/** Share link that regenerates the story live: <base>?u=<username>. */
export function shareUrlFor(username: string, base: string): string {
  const clean = base.split('?')[0].split('#')[0];
  return `${clean}?u=${encodeURIComponent(username.replace(/^@/, ''))}`;
}

/** Postable share text: persona + headline stats + the share link. */
export function buildShareText(
  data: WrappedData,
  persona: PersonaResult,
  shareUrl: string,
): string {
  /* Mirror cardStats: never headline a zero the card itself hides. */
  const parts = [
    `${data.totals.commits.toLocaleString('en-US')} commits`,
    data.totals.reposCreated > 0
      ? `${data.totals.reposCreated.toLocaleString('en-US')} repos created`
      : `${data.totals.reposTouched} repos touched`,
    data.streak.longest > 0
      ? `${data.streak.longest}-day streak`
      : `${data.streak.activeDays} active days`,
  ];
  if (data.receipts.length > 0) parts.push(`${data.receipts.length} receipts`);
  else if (data.languages.length > 0) {
    parts.push(`${data.languages.length} ${data.languages.length === 1 ? 'language' : 'languages'}`);
  }
  return `My ${data.year} GitHub Wrapped: ${persona.persona.name} (${persona.score}/100). ${parts.join(' · ')}. Wrap yours: ${shareUrl}`;
}

const DAY_MS = 86_400_000;

/**
 * Heatmap strip levels for the card: week columns (Mon–Sun), -1 pads
 * days outside the wrapped year, 0–4 are quartile levels of the
 * busiest day. Mirrors the rhythm screen's grid so card and story
 * always show the same year.
 */
export function heatStripLevels(data: WrappedData): number[][] {
  const byDate = new Map(data.heatmap.map((d) => [d.date, d.count]));
  const max = data.heatmap.reduce((m, d) => Math.max(m, d.count), 0);
  const level = (count: number): number => {
    if (count <= 0 || max <= 0) return 0;
    return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
  };
  const jan1 = Date.UTC(data.year, 0, 1);
  const start = jan1 - ((new Date(jan1).getUTCDay() + 6) % 7) * DAY_MS;
  const dec31 = Date.UTC(data.year, 11, 31);
  const weeks: number[][] = [];
  for (let w = start; w <= dec31; w += 7 * DAY_MS) {
    const week: number[] = [];
    for (let d = 0; d < 7; d++) {
      const ms = w + d * DAY_MS;
      if (ms < jan1 || ms > dec31) week.push(-1);
      else week.push(level(byDate.get(new Date(ms).toISOString().slice(0, 10)) ?? 0));
    }
    weeks.push(week);
  }
  return weeks;
}

/* ---------------- canvas painting ---------------- */

const INK = '#f4f6fb';
const MUTED = '#9aa7bd';
const AMBER = '#ffb340';
const TEAL = '#5eead4';
const BG = '#0b0e14';
const HEAT_COLORS = [
  'rgba(244,246,251,0.08)',
  'rgba(255,179,64,0.30)',
  'rgba(255,179,64,0.55)',
  'rgba(255,179,64,0.80)',
  AMBER,
];
const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Paint the card. `avatar` may be null (initials fallback) and can be
 * repainted once the image loads. Sets the canvas to 1080×1350.
 */
export function drawCard(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  persona: PersonaResult,
  avatar: CanvasImageSource | null,
): void {
  const canvas = ctx.canvas;
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const W = CARD_WIDTH;
  const pad = 72;
  const innerW = W - pad * 2;

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, CARD_HEIGHT);
  const glowA = ctx.createRadialGradient(W - 60, -80, 40, W - 60, -80, 620);
  glowA.addColorStop(0, 'rgba(255,179,64,0.28)');
  glowA.addColorStop(1, 'rgba(255,179,64,0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W, CARD_HEIGHT);
  const glowB = ctx.createRadialGradient(-60, CARD_HEIGHT + 60, 40, -60, CARD_HEIGHT + 60, 620);
  glowB.addColorStop(0, 'rgba(94,234,212,0.22)');
  glowB.addColorStop(1, 'rgba(94,234,212,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, CARD_HEIGHT);

  /* identity row */
  const avatarR = 48;
  const avatarCx = pad + avatarR;
  const avatarCy = pad + avatarR;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  } else {
    ctx.fillStyle = 'rgba(255,179,64,0.25)';
    ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    ctx.fillStyle = AMBER;
    ctx.font = `800 52px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.username.slice(0, 1).toUpperCase(), avatarCx, avatarCy + 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  /* Shrink a long display name to fit beside the avatar instead of
     running off the card edge. */
  const nameText = data.displayName ?? data.username;
  const nameMaxW = W - (pad + avatarR * 2 + 28) - pad;
  let nameSize = 46;
  ctx.font = `800 ${nameSize}px ${FONT}`;
  while (ctx.measureText(nameText).width > nameMaxW && nameSize > 28) {
    nameSize -= 2;
    ctx.font = `800 ${nameSize}px ${FONT}`;
  }
  const shownName =
    ctx.measureText(nameText).width > nameMaxW ? `${nameText.slice(0, 24)}…` : nameText;
  ctx.fillText(shownName, pad + avatarR * 2 + 28, avatarCy - 6);
  ctx.fillStyle = MUTED;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(`@${data.username} · ${data.year}`, pad + avatarR * 2 + 28, avatarCy + 42);

  /* Layout is anchored from both ends so a two-line persona name and
     a two-line verdict can never push the footer off the card:
     footer rule at H-158, heat strip above it, stats above that,
     persona block flowing down from the identity row. */
  const footerRuleY = CARD_HEIGHT - 158;
  /* Size strip cells from the actual week count so the last column
     lands exactly on the right padding (53 fixed 15px cells overran). */
  const stripWeeks = heatStripLevels(data).length;
  const stripGap = 3;
  const stripCell = Math.floor((innerW - (stripWeeks - 1) * stripGap) / stripWeeks);
  const stripH = 7 * (stripCell + stripGap) - stripGap;
  const stripTop = footerRuleY - 40 - stripH;
  const heatLabelY = stripTop - 24;
  const gap = 24;
  const cellW = (innerW - gap) / 2;
  const cellH = 156;
  const statsTop = heatLabelY - 48 - (cellH * 2 + gap);

  /* kicker + persona */
  let y = pad + avatarR * 2 + 64;
  ctx.fillStyle = TEAL;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText('A G E N T   W R A P P E D   2 0 2 6', pad, y);
  y += 20;
  ctx.fillStyle = AMBER;
  ctx.font = `800 92px ${FONT}`;
  for (const line of wrapLines(ctx, persona.persona.name, innerW)) {
    y += 100;
    ctx.fillText(line, pad, y);
  }
  y += 52;
  ctx.fillStyle = INK;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(`Persona score ${persona.score}/100`, pad, y);
  ctx.fillStyle = MUTED;
  ctx.font = `500 38px ${FONT}`;
  const verdictLines = wrapLines(ctx, persona.verdict, innerW);
  const shownVerdict =
    verdictLines.length > 2
      ? [verdictLines[0], `${verdictLines[1].replace(/\s+\S*$/, '')}…`]
      : verdictLines;
  for (const line of shownVerdict) {
    y += 48;
    if (y > statsTop - 24) break;
    ctx.fillText(line, pad, y);
  }

  /* stats grid 2x2 */
  y = statsTop;
  const stats = cardStats(data);
  stats.forEach((stat, i) => {
    const cx = pad + (i % 2) * (cellW + gap);
    const cy = y + Math.floor(i / 2) * (cellH + gap);
    ctx.fillStyle = 'rgba(244,246,251,0.06)';
    roundRect(ctx, cx, cy, cellW, cellH, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244,246,251,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = INK;
    /* Shrink to fit (e.g. "Jupyter Notebook") instead of slicing
       mid-word; only ellipsize if even the floor size overflows. */
    let valueSize = 62;
    ctx.font = `800 ${valueSize}px ${FONT}`;
    while (ctx.measureText(stat.value).width > cellW - 48 && valueSize > 30) {
      valueSize -= 4;
      ctx.font = `800 ${valueSize}px ${FONT}`;
    }
    const value =
      ctx.measureText(stat.value).width > cellW - 48
        ? `${stat.value.slice(0, 13)}…`
        : stat.value;
    ctx.fillText(value, cx + 28, cy + 74);
    ctx.fillStyle = MUTED;
    ctx.font = `600 27px ${FONT}`;
    ctx.fillText(stat.label.toUpperCase(), cx + 28, cy + 120);
  });

  /* heatmap strip */
  ctx.fillStyle = TEAL;
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText('YOUR YEAR IN SQUARES', pad, heatLabelY);
  const weeks = heatStripLevels(data);
  weeks.forEach((week, wi) => {
    week.forEach((lvl, di) => {
      if (lvl < 0) return;
      ctx.fillStyle = HEAT_COLORS[lvl];
      const x = pad + wi * (stripCell + stripGap);
      const yy = stripTop + di * (stripCell + stripGap);
      roundRect(ctx, x, yy, stripCell, stripCell, 3);
      ctx.fill();
    });
  });

  /* footer, anchored to the card's bottom edge */
  ctx.strokeStyle = 'rgba(244,246,251,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footerRuleY);
  ctx.lineTo(W - pad, footerRuleY);
  ctx.stroke();
  ctx.fillStyle = MUTED;
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText('Real GitHub data · computed persona, never random', pad, footerRuleY + 48);
  ctx.fillStyle = INK;
  ctx.font = `700 32px ${FONT}`;
  ctx.fillText(`@${data.username} · ${data.year}`, pad, footerRuleY + 94);
  ctx.textAlign = 'right';
  ctx.fillStyle = AMBER;
  ctx.fillText('Agent Wrapped 2026', W - pad, footerRuleY + 94);
  ctx.textAlign = 'left';
}

/* ---------------- card screen ---------------- */

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the textarea route */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export interface CardScreen {
  id: string;
  render: (root: HTMLElement, data: WrappedData) => void;
}

/** Screen 7 — the final postable card. */
export const cardScreen: CardScreen = {
  id: 'card',
  render(root, data) {
    const persona = computePersona(data);
    const shareUrl = shareUrlFor(
      data.username,
      typeof window !== 'undefined' ? window.location.href : '',
    );
    const shareText = buildShareText(data, persona, shareUrl);

    root.append(el('p', 'kicker', 'Your card'));
    root.append(el('h2', undefined, 'One card. Post it.'));
    root.append(
      el(
        'p',
        'card-verdict',
        `${persona.persona.name} — ${persona.verdict}`,
      ),
    );

    const wrap = el('div', 'card-canvas-wrap');
    const canvas = el('canvas', 'card-canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    canvas.setAttribute(
      'role',
      'img',
    );
    canvas.setAttribute(
      'aria-label',
      `Agent Wrapped ${data.year} card for @${data.username}: ${persona.persona.name}, ${cardStats(data)
        .map((s) => `${s.value} ${s.label}`)
        .join(', ')}`,
    );
    wrap.append(canvas);
    root.append(wrap);

    const note = el('p', 'card-note', '');
    const paint = (avatar: CanvasImageSource | null) => {
      const ctx =
        typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
      if (ctx) drawCard(ctx, data, persona, avatar);
    };
    paint(null);
    if (typeof Image !== 'undefined' && data.avatarUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => paint(img);
      img.onerror = () => paint(null);
      img.src = data.avatarUrl;
    }

    const actions = el('div', 'card-actions');
    const download = el('button', 'btn', 'Download PNG');
    download.type = 'button';
    download.addEventListener('click', () => {
      if (typeof canvas.toBlob !== 'function') {
        note.textContent = 'PNG export is not available in this browser.';
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          note.textContent = 'PNG export failed — try again.';
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `agent-wrapped-${data.username}-${data.year}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        note.textContent = 'PNG downloaded — 1080×1350, ready to post.';
      }, 'image/png');
    });
    const row = el('div', 'card-actions-row');
    const copyShare = el('button', 'btn secondary', 'Copy share text');
    copyShare.type = 'button';
    copyShare.addEventListener('click', () => {
      void copyText(shareText).then((ok) => {
        note.textContent = ok
          ? 'Share text copied — persona, stats and your link.'
          : 'Copy failed — long-press the card text instead.';
      });
    });
    const copyLink = el('button', 'btn secondary', 'Copy link');
    copyLink.type = 'button';
    copyLink.addEventListener('click', () => {
      void copyText(shareUrl).then((ok) => {
        note.textContent = ok
          ? 'Link copied — it regenerates this story live.'
          : `Your link: ${shareUrl}`;
      });
    });
    row.append(copyShare, copyLink);
    actions.append(download, row, note);
    root.append(actions);
    root.append(
      el(
        'p',
        'fineprint',
        '1080×1350 PNG (4:5, X-friendly). The share link carries ?u=your-username, so anyone who opens it gets this story regenerated from live GitHub data.',
      ),
    );
  },
};
