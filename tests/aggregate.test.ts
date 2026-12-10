import { describe, expect, it } from 'vitest';
import {
  aggregateLanguages,
  buildHeatmap,
  hourHistogram,
  languagesFromPrimary,
  pickTopRepo,
  streakStats,
  type CommitSample,
} from '../src/github';

const sample = (date: string, repo = 'me/app'): CommitSample => ({
  date,
  repoFullName: repo,
});

describe('aggregateLanguages', () => {
  it('sums bytes across repos and computes shares', () => {
    const langs = aggregateLanguages([
      { TypeScript: 300, CSS: 100 },
      { TypeScript: 100, Python: 500 },
    ]);
    expect(langs[0]).toEqual({ name: 'Python', bytes: 500, share: 0.5 });
    expect(langs[1].name).toBe('TypeScript');
    expect(langs[1].bytes).toBe(400);
    expect(langs.reduce((s, l) => s + l.share, 0)).toBeCloseTo(1);
  });

  it('returns an empty list when there are no bytes', () => {
    expect(aggregateLanguages([{}, { Go: 0 }])).toEqual([]);
  });
});

describe('languagesFromPrimary', () => {
  it('weights primary language by repo size and skips null languages', () => {
    const langs = languagesFromPrimary([
      { language: 'Solidity', size: 200 },
      { language: null, size: 999 },
      { language: 'TypeScript', size: 100 },
    ]);
    expect(langs[0].name).toBe('Solidity');
    expect(langs[0].share).toBeCloseTo(2 / 3);
  });
});

describe('buildHeatmap + hourHistogram', () => {
  const samples = [
    sample('2026-01-01T01:10:00Z'),
    sample('2026-01-01T01:40:00Z'),
    sample('2026-01-02T23:05:00Z', 'me/other'),
    sample('2025-12-31T10:00:00Z'), // outside the wrapped year
  ];

  it('counts commits per day inside the year only', () => {
    expect(buildHeatmap(samples, 2026)).toEqual([
      { date: '2026-01-01', count: 2 },
      { date: '2026-01-02', count: 1 },
    ]);
  });

  it('buckets commits by UTC hour', () => {
    const hours = hourHistogram(samples);
    expect(hours[1]).toBe(2);
    expect(hours[23]).toBe(1);
    expect(hours[10]).toBe(1);
    expect(hours.reduce((a, b) => a + b, 0)).toBe(4);
  });
});

describe('streakStats', () => {
  it('finds the longest run across a month boundary', () => {
    const heatmap = [
      { date: '2026-01-30', count: 1 },
      { date: '2026-01-31', count: 2 },
      { date: '2026-02-01', count: 1 },
      { date: '2026-02-03', count: 1 },
    ];
    expect(streakStats(heatmap)).toEqual({ longest: 3, activeDays: 4 });
  });

  it('handles an empty year', () => {
    expect(streakStats([])).toEqual({ longest: 0, activeDays: 0 });
  });
});

describe('pickTopRepo', () => {
  const repo = (over: Partial<Parameters<typeof pickTopRepo>[0][number]>) => ({
    name: 'app',
    full_name: 'me/app',
    html_url: 'https://github.com/me/app',
    description: null,
    language: 'TypeScript',
    size: 100,
    stargazers_count: 0,
    fork: false,
    created_at: '2026-01-01T00:00:00Z',
    pushed_at: '2026-06-01T00:00:00Z',
    ...over,
  });

  it('prefers the repo with the most sampled commits, then stars', () => {
    const repos = [
      repo({ name: 'quiet', full_name: 'me/quiet', stargazers_count: 50 }),
      repo({ name: 'busy', full_name: 'me/busy', stargazers_count: 1 }),
    ];
    const samples = [sample('2026-03-01T00:00:00Z', 'me/busy'), sample('2026-03-02T00:00:00Z', 'me/busy')];
    const top = pickTopRepo(repos, samples, 2026);
    expect(top?.name).toBe('busy');
    expect(top?.commits).toBe(2);
  });

  it('returns null with no repos', () => {
    expect(pickTopRepo([], [], 2026)).toBeNull();
  });

  it('returns null when no owned repo has sampled commits (no 0-commit spotlight)', () => {
    const repos = [repo({ name: 'starred', full_name: 'me/starred', stargazers_count: 900 })];
    const samples = [sample('2026-03-01T00:00:00Z', 'someone-else/project')];
    expect(pickTopRepo(repos, samples, 2026)).toBeNull();
  });
});
