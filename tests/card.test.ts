import { describe, expect, it } from 'vitest';
import {
  buildShareText,
  cardStats,
  drawCard,
  heatStripLevels,
  shareUrlFor,
  CARD_HEIGHT,
  CARD_WIDTH,
} from '../src/card';
import { computePersona } from '../src/persona';
import { buildHeatmapGrid } from '../src/screens';
import { SAMPLE_DATA } from '../src/sample';
import type { WrappedData } from '../src/types';

describe('cardStats', () => {
  it("picks George's top 4 from the real sample", () => {
    expect(cardStats(SAMPLE_DATA)).toEqual([
      { value: '1,815', label: 'commits shipped' },
      { value: '540', label: 'repos created' },
      { value: '14d', label: 'longest streak' },
      { value: '10', label: 'receipts' },
    ]);
  });

  it('falls back deterministically: touched repos, active days, top language', () => {
    const data: WrappedData = {
      ...SAMPLE_DATA,
      totals: { ...SAMPLE_DATA.totals, reposCreated: 0, reposTouched: 7 },
      streak: { longest: 0, activeDays: 9 },
      receipts: [],
    };
    expect(cardStats(data)).toEqual([
      { value: '1,815', label: 'commits shipped' },
      { value: '7', label: 'repos touched' },
      { value: '9', label: 'active days' },
      { value: 'JavaScript', label: '36% of code' },
    ]);
  });
});

describe('shareUrlFor + buildShareText', () => {
  it('builds a ?u= link that regenerates the story', () => {
    expect(shareUrlFor('georgeonweb3', 'https://example.com/wrapped/?u=old#x')).toBe(
      'https://example.com/wrapped/?u=georgeonweb3',
    );
    expect(shareUrlFor('@some one', 'https://example.com/')).toBe(
      'https://example.com/?u=some%20one',
    );
  });

  it('share text never headlines a zero the card hides', () => {
    const data = {
      ...SAMPLE_DATA,
      totals: { ...SAMPLE_DATA.totals, reposCreated: 0, reposTouched: 7 },
      streak: { longest: 0, activeDays: 3 },
      receipts: [],
    };
    const text = buildShareText(data, computePersona(data), 'https://example.com/');
    expect(text).toContain('7 repos touched');
    expect(text).toContain('3 active days');
    expect(text).not.toContain('0 repos created');
    expect(text).not.toContain('0-day streak');
  });

  it('share text carries persona, headline stats and the link', () => {
    const persona = computePersona(SAMPLE_DATA);
    const url = shareUrlFor(SAMPLE_DATA.username, 'https://example.com/wrapped/');
    const text = buildShareText(SAMPLE_DATA, persona, url);
    expect(text).toContain('The Polyglot Explorer');
    expect(text).toContain('1,815 commits');
    expect(text).toContain('540 repos created');
    expect(text).toContain('14-day streak');
    expect(text).toContain('10 receipts');
    expect(text.endsWith(url)).toBe(true);
  });
});

describe('heatStripLevels', () => {
  it('mirrors the rhythm screen grid cell for cell', () => {
    const strip = heatStripLevels(SAMPLE_DATA);
    const grid = buildHeatmapGrid(SAMPLE_DATA.heatmap, SAMPLE_DATA.year);
    expect(strip.length).toBe(grid.weeks.length);
    strip.forEach((week, wi) => {
      week.forEach((level, di) => {
        const cell = grid.weeks[wi][di];
        expect(level).toBe(cell === null ? -1 : cell.level);
      });
    });
  });

  it('handles an empty year: 53 weeks, all level 0 or pad', () => {
    const strip = heatStripLevels({ ...SAMPLE_DATA, heatmap: [] });
    expect(strip.length).toBe(53);
    expect(strip.flat().every((l) => l === 0 || l === -1)).toBe(true);
  });
});

describe('drawCard', () => {
  it('paints a 1080x1350 card with persona, stats and footer', () => {
    const texts: string[] = [];
    const canvas = { width: 0, height: 0 };
    const gradient = { addColorStop() {} };
    const ctx = {
      canvas,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      fillRect() {},
      beginPath() {},
      arc() {},
      arcTo() {},
      closePath() {},
      clip() {},
      save() {},
      restore() {},
      stroke() {},
      fill() {},
      moveTo() {},
      lineTo() {},
      drawImage() {},
      createRadialGradient: () => gradient,
      measureText: (t: string) => ({ width: t.length * 20 }),
      fillText: (t: string) => texts.push(t),
    };
    drawCard(
      ctx as unknown as CanvasRenderingContext2D,
      SAMPLE_DATA,
      computePersona(SAMPLE_DATA),
      null,
    );
    expect(canvas.width).toBe(CARD_WIDTH);
    expect(canvas.height).toBe(CARD_HEIGHT);
    expect(CARD_WIDTH).toBe(1080);
    expect(CARD_HEIGHT).toBe(1350);
    const joined = texts.join(' | ');
    expect(joined).toContain('The Polyglot Explorer');
    expect(joined).toContain('1,815');
    expect(joined).toContain('540');
    expect(joined).toContain('@georgeonweb3 · 2026');
    expect(joined).toContain('Agent Wrapped 2026');
    expect(joined).toContain('YOUR YEAR IN SQUARES');
  });
});
