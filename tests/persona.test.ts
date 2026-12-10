import { describe, expect, it } from 'vitest';
import { computeMetrics, computePersona, scorePersonas } from '../src/persona';
import { SAMPLE_DATA } from '../src/sample';
import type { WrappedData } from '../src/types';

function base(overrides: Partial<WrappedData> = {}): WrappedData {
  return {
    username: 'testbuilder',
    displayName: 'Test Builder',
    avatarUrl: 'https://example.com/a.png',
    profileUrl: 'https://github.com/testbuilder',
    year: 2026,
    fetchedAt: '2026-12-09T00:00:00Z',
    source: 'live',
    commitsSampled: false,
    totals: {
      commits: 0,
      reposTouched: 0,
      reposCreated: 0,
      stars: 0,
      followers: 0,
      publicRepos: 0,
    },
    languages: [],
    heatmap: [],
    hours: new Array(24).fill(0),
    streak: { longest: 0, activeDays: 0 },
    topRepo: null,
    receipts: [],
    ...overrides,
  };
}

function hoursWith(map: Record<number, number>): number[] {
  const hours = new Array(24).fill(0);
  for (const [h, c] of Object.entries(map)) hours[Number(h)] = c;
  return hours;
}

/** Heatmap entries on consecutive days starting 2026-01-05 (a Monday). */
function weekdays(count: number, perDay: number) {
  const out: Array<{ date: string; count: number }> = [];
  let ms = Date.UTC(2026, 0, 5);
  while (out.length < count) {
    const dow = new Date(ms).getUTCDay();
    if (dow !== 0 && dow !== 6) {
      out.push({ date: new Date(ms).toISOString().slice(0, 10), count: perDay });
    }
    ms += 86_400_000;
  }
  return out;
}

describe('computePersona — each persona branch', () => {
  it('night owl: all commits at 1am → Night-Shift Shipper', () => {
    const data = base({
      totals: { commits: 100, reposTouched: 3, reposCreated: 2, stars: 0, followers: 0, publicRepos: 5 },
      hours: hoursWith({ 1: 100 }),
      heatmap: weekdays(20, 5),
      streak: { longest: 5, activeDays: 20 },
      languages: [{ name: 'TypeScript', bytes: 100, share: 1 }],
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('night-shift-shipper');
    expect(result.score).toBe(100);
    expect(result.evidence[0]).toContain('100%');
    expect(result.verdict).toContain('night shift');
  });

  it('morning shipper: commits at 7am → Morning Launcher', () => {
    const data = base({
      totals: { commits: 80, reposTouched: 2, reposCreated: 1, stars: 0, followers: 0, publicRepos: 3 },
      hours: hoursWith({ 7: 80 }),
      heatmap: weekdays(16, 5),
      streak: { longest: 4, activeDays: 16 },
      languages: [
        { name: 'Go', bytes: 60, share: 0.6 },
        { name: 'Rust', bytes: 40, share: 0.4 },
      ],
    });
    expect(computePersona(data).persona.id).toBe('morning-launcher');
  });

  it('weekend surgeon: all commits on Sat/Sun → Weekend Surgeon', () => {
    // 2026-01-03 is a Saturday, 2026-01-04 a Sunday.
    const heatmap = [
      { date: '2026-01-03', count: 30 },
      { date: '2026-01-04', count: 30 },
      { date: '2026-01-10', count: 30 },
      { date: '2026-01-11', count: 30 },
    ];
    const data = base({
      totals: { commits: 120, reposTouched: 2, reposCreated: 1, stars: 0, followers: 0, publicRepos: 3 },
      hours: hoursWith({ 14: 120 }),
      heatmap,
      streak: { longest: 2, activeDays: 4 },
      languages: [
        { name: 'Python', bytes: 70, share: 0.7 },
        { name: 'Shell', bytes: 30, share: 0.3 },
      ],
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('weekend-surgeon');
    expect(result.metrics.weekendShare).toBe(1);
  });

  it('streak builder: 40-day streak over 150 active days → Streak Builder', () => {
    const heatmap = weekdays(150, 2);
    const data = base({
      totals: { commits: 300, reposTouched: 4, reposCreated: 3, stars: 0, followers: 0, publicRepos: 6 },
      hours: hoursWith({ 14: 300 }),
      heatmap,
      streak: { longest: 40, activeDays: 150 },
      languages: [
        { name: 'TypeScript', bytes: 55, share: 0.55 },
        { name: 'CSS', bytes: 45, share: 0.45 },
      ],
    });
    expect(computePersona(data).persona.id).toBe('streak-builder');
  });

  it('burst shipper: 3 huge days, nothing else → Burst Shipper', () => {
    const heatmap = [
      { date: '2026-03-02', count: 60 },
      { date: '2026-03-03', count: 50 },
      { date: '2026-03-04', count: 40 },
    ];
    const data = base({
      totals: { commits: 150, reposTouched: 2, reposCreated: 1, stars: 0, followers: 0, publicRepos: 3 },
      hours: hoursWith({ 15: 150 }),
      heatmap,
      streak: { longest: 3, activeDays: 3 },
      languages: [
        { name: 'JavaScript', bytes: 50, share: 0.5 },
        { name: 'HTML', bytes: 50, share: 0.5 },
      ],
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('burst-shipper');
    expect(result.metrics.top3DayShare).toBe(1);
  });

  it('polyglot explorer: 6 balanced languages, 200 repos created → Polyglot Explorer', () => {
    const langs = ['TypeScript', 'Python', 'Go', 'Rust', 'Solidity', 'Luau'].map(
      (name, i) => ({ name, bytes: 100 - i * 5, share: 0 }),
    );
    const total = langs.reduce((a, l) => a + l.bytes, 0);
    langs.forEach((l) => (l.share = l.bytes / total));
    const data = base({
      totals: { commits: 200, reposTouched: 25, reposCreated: 200, stars: 0, followers: 0, publicRepos: 220 },
      hours: hoursWith({ 14: 200 }),
      heatmap: weekdays(50, 4),
      streak: { longest: 6, activeDays: 50 },
      languages: langs,
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('polyglot-explorer');
    expect(result.metrics.effectiveLanguages).toBeGreaterThan(5);
    expect(result.evidence[0]).toContain('200 repos created');
  });

  it('deep specialist: single language, one flagship repo → Deep Specialist', () => {
    const data = base({
      totals: { commits: 90, reposTouched: 1, reposCreated: 1, stars: 5, followers: 0, publicRepos: 2 },
      hours: hoursWith({ 14: 90 }),
      heatmap: weekdays(30, 3),
      streak: { longest: 5, activeDays: 30 },
      languages: [{ name: 'Rust', bytes: 100, share: 1 }],
      topRepo: {
        name: 'flagship',
        fullName: 'testbuilder/flagship',
        url: 'https://github.com/testbuilder/flagship',
        stars: 5,
        commits: 81,
        language: 'Rust',
        description: null,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('deep-specialist');
    expect(result.metrics.focusShare).toBeCloseTo(0.9);
  });

  it('receipts hunter: plain commit pattern, rich receipts → Receipts Hunter', () => {
    const receipts = Array.from({ length: 12 }, (_, i) => ({
      date: `2026-0${(i % 9) + 1}-15`,
      title: `Win ${i}`,
      type: ['bounty', 'merge', 'bug report', 'grant'][i % 4],
    }));
    const data = base({
      totals: { commits: 60, reposTouched: 3, reposCreated: 2, stars: 0, followers: 0, publicRepos: 4 },
      hours: hoursWith({ 13: 15, 14: 15, 15: 15, 16: 15 }),
      heatmap: weekdays(30, 2),
      streak: { longest: 4, activeDays: 30 },
      languages: [
        { name: 'TypeScript', bytes: 60, share: 0.6 },
        { name: 'CSS', bytes: 40, share: 0.4 },
      ],
      receipts,
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('receipts-hunter');
    expect(result.score).toBe(70);
    expect(result.evidence[0]).toContain('12 receipts');
  });
});

describe('computePersona — edge cases', () => {
  it('empty year → Blank Canvas, no scored personas', () => {
    const result = computePersona(base());
    expect(result.persona.id).toBe('blank-canvas');
    expect(result.score).toBe(0);
    expect(result.scores).toEqual([]);
    expect(result.evidence.length).toBeGreaterThan(0);
  });

  it('receipts-only year (no commits) still earns Receipts Hunter', () => {
    const data = base({
      receipts: [
        { date: '2026-05-01', title: 'Bounty won', type: 'bounty' },
        { date: '2026-06-01', title: 'PR merged', type: 'merge' },
        { date: '2026-07-01', title: 'Grant', type: 'grant' },
      ],
    });
    const result = computePersona(data);
    expect(result.persona.id).toBe('receipts-hunter');
    expect(result.metrics.sampledCommits).toBe(0);
  });

  it('single language scores zero on polyglot breadth', () => {
    const metrics = computeMetrics(
      base({ languages: [{ name: 'Go', bytes: 10, share: 1 }] }),
    );
    expect(metrics.effectiveLanguages).toBe(1);
    const polyglot = scorePersonas(metrics).find((s) => s.id === 'polyglot-explorer');
    // Breadth component is 0; only the explorer component can contribute,
    // and with no repos created it stays at 0 too.
    expect(polyglot?.score).toBe(0);
  });

  it('uniform hours score near zero on clock personas (baseline-adjusted)', () => {
    const data = base({
      totals: { commits: 240, reposTouched: 3, reposCreated: 2, stars: 0, followers: 0, publicRepos: 4 },
      hours: new Array(24).fill(10),
      heatmap: weekdays(60, 4),
      streak: { longest: 5, activeDays: 60 },
    });
    const scores = scorePersonas(computeMetrics(data));
    expect(scores.find((s) => s.id === 'night-shift-shipper')?.score).toBe(0);
    expect(scores.find((s) => s.id === 'morning-launcher')?.score).toBe(0);
  });

  it('is deterministic: same input, same verdict, every run', () => {
    const a = computePersona(SAMPLE_DATA);
    const b = computePersona(SAMPLE_DATA);
    expect(a).toEqual(b);
  });

  it('returns all eight scores sorted, with a runner-up', () => {
    const result = computePersona(SAMPLE_DATA);
    expect(result.scores).toHaveLength(8);
    const sorted = [...result.scores].sort((x, y) => y.score - x.score);
    expect(result.scores.map((s) => s.score)).toEqual(sorted.map((s) => s.score));
    expect(result.runnerUp?.id).toBe(result.scores[1].id);
    expect(result.evidence.length).toBe(3);
    expect(result.verdict.length).toBeGreaterThan(20);
  });

  it("George's real sample earns a persona on GitHub evidence, labelled sampled", () => {
    const result = computePersona(SAMPLE_DATA);
    expect(result.persona.id).toBe('burst-shipper');
    expect(result.sampled).toBe(true);
    expect(result.metrics.reposCreated).toBe(608);
    expect(result.metrics.languageCount).toBe(9);
    expect(result.evidence.join(' ')).toContain('44% of your sampled commits');
    // Night share is below the uniform baseline in the real sample, so
    // the night persona must not win on vibes.
    expect(result.scores.find((s) => s.id === 'night-shift-shipper')?.score).toBe(0);
  });
});
