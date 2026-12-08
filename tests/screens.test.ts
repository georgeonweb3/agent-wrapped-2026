import { describe, expect, it } from 'vitest';
import {
  buildHeatmapGrid,
  formatDate,
  formatHourUTC,
  groupReceipts,
  hourName,
  peakHour,
  watLabel,
} from '../src/screens';
import type { Receipt } from '../src/types';

describe('peakHour', () => {
  it('finds the busiest UTC hour', () => {
    const hours = new Array(24).fill(0);
    hours[10] = 27;
    hours[20] = 22;
    expect(peakHour(hours)).toEqual({ hour: 10, count: 27 });
  });

  it('returns null when there are no commits', () => {
    expect(peakHour(new Array(24).fill(0))).toBeNull();
  });

  it('keeps the earliest hour on a tie', () => {
    const hours = new Array(24).fill(0);
    hours[3] = 5;
    hours[9] = 5;
    expect(peakHour(hours)?.hour).toBe(3);
  });
});

describe('hour labels', () => {
  it('formats UTC and WAT (UTC+1) labels honestly', () => {
    expect(formatHourUTC(10)).toBe('10:00 UTC');
    expect(formatHourUTC(0)).toBe('00:00 UTC');
    expect(watLabel(10)).toBe('11:00 WAT');
    expect(watLabel(23)).toBe('00:00 WAT');
  });

  it('names hours the way people say them', () => {
    expect(hourName(0)).toBe('midnight');
    expect(hourName(12)).toBe('noon');
    expect(hourName(1)).toBe('1am');
    expect(hourName(13)).toBe('1pm');
  });
});

describe('buildHeatmapGrid', () => {
  it('lays out 53 Monday-first weeks for 2026 and pads outside days', () => {
    const grid = buildHeatmapGrid([{ date: '2026-01-01', count: 3 }], 2026);
    expect(grid.weeks.length).toBe(53);
    // 2026-01-01 is a Thursday: Mon-Wed of week 1 are padding.
    expect(grid.weeks[0].slice(0, 3)).toEqual([null, null, null]);
    expect(grid.weeks[0][3]).toEqual({ date: '2026-01-01', count: 3, level: 4 });
    // Every non-pad cell is a 2026 date, and there are 365 of them.
    const cells = grid.weeks.flat().filter((c) => c !== null);
    expect(cells.length).toBe(365);
    expect(cells.every((c) => c!.date.startsWith('2026-'))).toBe(true);
  });

  it('scales levels to the busiest day in quartiles', () => {
    const grid = buildHeatmapGrid(
      [
        { date: '2026-06-01', count: 40 },
        { date: '2026-06-02', count: 10 },
        { date: '2026-06-03', count: 1 },
        { date: '2026-06-04', count: 0 },
      ],
      2026,
    );
    const byDate = new Map(
      grid.weeks.flat().filter((c) => c !== null).map((c) => [c!.date, c!]),
    );
    expect(byDate.get('2026-06-01')?.level).toBe(4);
    expect(byDate.get('2026-06-02')?.level).toBe(1);
    expect(byDate.get('2026-06-03')?.level).toBe(1);
    expect(byDate.get('2026-06-04')?.level).toBe(0);
    expect(grid.max).toBe(40);
  });

  it('handles an empty year without dividing by zero', () => {
    const grid = buildHeatmapGrid([], 2026);
    expect(grid.max).toBe(0);
    expect(grid.weeks.flat().every((c) => c === null || c.level === 0)).toBe(true);
  });
});

describe('groupReceipts', () => {
  const receipts: Receipt[] = [
    { date: '2026-12-02', title: 'Bug reports', type: 'bug report' },
    { date: '2026-11-10', title: 'PR merged', type: 'merge' },
    { date: '2026-12-01', title: 'XE filings', type: 'bug report', amount: '33,900 XE' },
    { date: '2026-12-07', title: 'Near Miss filed', type: 'ship' },
  ];

  it('groups by type, freshest group first, oldest-to-newest inside', () => {
    const groups = groupReceipts(receipts);
    expect(groups.map((g) => g.type)).toEqual(['ship', 'bug report', 'merge']);
    expect(groups[1].receipts.map((r) => r.date)).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('returns no groups for no receipts', () => {
    expect(groupReceipts([])).toEqual([]);
  });
});

describe('formatDate', () => {
  it('formats ISO dates and passes through garbage', () => {
    expect(formatDate('2026-11-10')).toBe('Nov 10, 2026');
    expect(formatDate('2026-11-24T19:31:58Z')).toBe('Nov 24, 2026');
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });
});
