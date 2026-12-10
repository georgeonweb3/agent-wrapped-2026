import type {
  DayCount,
  LanguageShare,
  TopRepo,
  WrappedData,
} from './types';
import { SAMPLE_DATA } from './sample';

const API = 'https://api.github.com';
const CACHE_PREFIX = 'agent-wrapped-2026:';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
/** Commit search pages sampled for heatmap/hours (100 per page). Totals use total_count. */
const MAX_COMMIT_PAGES = 5;
/** Repos whose /languages bytes are summed for the stack screen. */
const MAX_LANGUAGE_REPOS = 12;

export interface CommitSample {
  /** ISO author date */
  date: string;
  repoFullName: string;
}

interface GhUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
}

interface GhRepo {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  size: number;
  stargazers_count: number;
  fork: boolean;
  created_at: string;
  pushed_at: string;
}

interface GhCommitSearch {
  total_count: number;
  items: Array<{
    commit: { author: { date: string } };
    repository: { full_name: string };
  }>;
}

/* ---------------- pure aggregation helpers (unit-tested) ---------------- */

export function aggregateLanguages(
  perRepoBytes: Array<Record<string, number>>,
): LanguageShare[] {
  const totals = new Map<string, number>();
  for (const langs of perRepoBytes) {
    for (const [name, bytes] of Object.entries(langs)) {
      if (bytes > 0) totals.set(name, (totals.get(name) ?? 0) + bytes);
    }
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  if (sum === 0) return [];
  return [...totals.entries()]
    .map(([name, bytes]) => ({ name, bytes, share: bytes / sum }))
    .sort((a, b) => b.bytes - a.bytes);
}

/** Fallback when /languages is unavailable: primary language weighted by repo size (KB). */
export function languagesFromPrimary(
  repos: Array<{ language: string | null; size: number }>,
): LanguageShare[] {
  return aggregateLanguages(
    repos
      .filter((r) => r.language && r.size > 0)
      .map((r) => ({ [r.language as string]: r.size * 1024 })),
  );
}

export function buildHeatmap(samples: CommitSample[], year: number): DayCount[] {
  const byDay = new Map<string, number>();
  for (const s of samples) {
    const day = s.date.slice(0, 10);
    if (day.startsWith(`${year}-`)) byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return [...byDay.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function hourHistogram(samples: CommitSample[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const s of samples) {
    const hour = Number(s.date.slice(11, 13));
    if (Number.isInteger(hour) && hour >= 0 && hour < 24) hours[hour]++;
  }
  return hours;
}

export function streakStats(heatmap: DayCount[]): { longest: number; activeDays: number } {
  if (heatmap.length === 0) return { longest: 0, activeDays: 0 };
  const days = new Set(heatmap.map((d) => d.date));
  let longest = 0;
  let run = 0;
  const sorted = [...days].sort();
  let prev: string | null = null;
  for (const day of sorted) {
    if (prev) {
      const expected = new Date(`${prev}T00:00:00Z`);
      expected.setUTCDate(expected.getUTCDate() + 1);
      run = expected.toISOString().slice(0, 10) === day ? run + 1 : 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
    prev = day;
  }
  return { longest, activeDays: days.size };
}

export function pickTopRepo(
  repos: GhRepo[],
  samples: CommitSample[],
  year: number,
): TopRepo | null {
  if (repos.length === 0) return null;
  const commitsByRepo = new Map<string, number>();
  for (const s of samples) {
    commitsByRepo.set(s.repoFullName, (commitsByRepo.get(s.repoFullName) ?? 0) + 1);
  }
  const scored = repos
    .map((r) => ({
      repo: r,
      commits: commitsByRepo.get(r.full_name) ?? 0,
      touchedThisYear: r.pushed_at.startsWith(`${year}-`),
    }))
    .sort(
      (a, b) =>
        b.commits - a.commits ||
        b.repo.stargazers_count - a.repo.stargazers_count ||
        Number(b.touchedThisYear) - Number(a.touchedThisYear),
    );
  const top = scored[0];
  /* No sampled commits in any owned repo means there is no honest
     "biggest ship" to spotlight — a 0-commit repo picked by stars
     would read as broken. The screen shows its empty state instead. */
  if (top.commits === 0) return null;
  return {
    name: top.repo.name,
    fullName: top.repo.full_name,
    url: top.repo.html_url,
    stars: top.repo.stargazers_count,
    commits: top.commits,
    language: top.repo.language,
    description: top.repo.description,
    createdAt: top.repo.created_at,
  };
}

/* ---------------- live fetch ---------------- */

async function gh<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (res.status === 404) throw new Error('not-found');
  if (res.status === 403 || res.status === 429) throw new Error('rate-limited');
  if (!res.ok) throw new Error(`github-${res.status}`);
  return (await res.json()) as T;
}

async function fetchRepos(username: string): Promise<GhRepo[]> {
  const repos: GhRepo[] = [];
  // Paginate to the end (cap 10 pages = 1,000 repos) so created/star totals
  // stay true for prolific accounts; typical accounts finish in one page.
  // A failure on a later page (rate limit mid-list) keeps what already
  // landed instead of sinking the whole story; page 1 still throws so
  // not-found / rate-limited keep their meaning.
  for (let page = 1; page <= 10; page++) {
    let batch: GhRepo[];
    try {
      batch = await gh<GhRepo[]>(
        `/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed&page=${page}`,
      );
    } catch (err) {
      if (page === 1) throw err;
      break;
    }
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

async function fetchCommits(
  username: string,
  year: number,
): Promise<{ total: number; samples: CommitSample[]; sampled: boolean }> {
  const q = encodeURIComponent(
    `author:${username} author-date:${year}-01-01..${year}-12-31`,
  );
  const samples: CommitSample[] = [];
  let total = 0;
  for (let page = 1; page <= MAX_COMMIT_PAGES; page++) {
    let data: GhCommitSearch;
    try {
      data = await gh<GhCommitSearch>(
        `/search/commits?q=${q}&sort=author-date&order=desc&per_page=100&page=${page}`,
      );
    } catch (err) {
      /* Same rule as repos: keep the pages already sampled (the story
         labels them sampled) rather than dead-ending on a late
         rate-limit; a first-page failure still throws. */
      if (page === 1) throw err;
      break;
    }
    total = data.total_count;
    for (const item of data.items) {
      samples.push({
        date: item.commit.author.date,
        repoFullName: item.repository.full_name,
      });
    }
    if (data.items.length < 100) break;
  }
  return { total, samples, sampled: total > samples.length };
}

async function fetchLanguages(repos: GhRepo[]): Promise<LanguageShare[]> {
  const candidates = [...repos]
    .sort((a, b) => Number(a.fork) - Number(b.fork) || b.size - a.size)
    .slice(0, MAX_LANGUAGE_REPOS);
  const perRepo: Array<Record<string, number>> = [];
  for (const repo of candidates) {
    try {
      const langs = await gh<Record<string, number>>(`/repos/${repo.full_name}/languages`);
      perRepo.push(langs);
    } catch {
      // One repo failing (rate limit, empty repo) should not sink the screen.
    }
  }
  const aggregated = aggregateLanguages(perRepo);
  return aggregated.length > 0 ? aggregated : languagesFromPrimary(repos);
}

function readCache(username: string): WrappedData | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${username.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WrappedData;
    if (Date.now() - new Date(parsed.fetchedAt).getTime() > CACHE_TTL_MS) return null;
    return { ...parsed, source: 'cache' };
  } catch {
    return null;
  }
}

function writeCache(data: WrappedData): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${data.username.toLowerCase()}`, JSON.stringify(data));
  } catch {
    // Cache is best-effort (private mode, quota).
  }
}

export class WrappedFetchError extends Error {
  code: 'not-found' | 'rate-limited' | 'network';
  constructor(code: 'not-found' | 'rate-limited' | 'network') {
    super(code);
    this.code = code;
  }
}

/**
 * Build one person's wrapped year from the public GitHub API.
 * Runs entirely in the browser: no backend, no keys, nothing uploaded.
 * Falls back to the bundled sample snapshot for the sample username when
 * the live API is rate-limited, so the story never dead-ends.
 */
export async function fetchWrapped(
  rawUsername: string,
  year = 2026,
  opts: { forceRefresh?: boolean } = {},
): Promise<WrappedData> {
  const username = rawUsername.trim().replace(/^@/, '');
  if (!username) throw new WrappedFetchError('not-found');

  if (!opts.forceRefresh) {
    const cached = readCache(username);
    if (cached) return cached;
  }

  try {
    const user = await gh<GhUser>(`/users/${encodeURIComponent(username)}`);
    const repos = await fetchRepos(user.login);
    const commits = await fetchCommits(user.login, year);
    const languages = await fetchLanguages(repos);

    const heatmap = buildHeatmap(commits.samples, year);
    const reposTouched = new Set(commits.samples.map((s) => s.repoFullName)).size;
    const data: WrappedData = {
      username: user.login,
      displayName: user.name,
      avatarUrl: user.avatar_url,
      profileUrl: user.html_url,
      year,
      fetchedAt: new Date().toISOString(),
      source: 'live',
      commitsSampled: commits.sampled,
      totals: {
        commits: commits.total,
        reposTouched,
        reposCreated: repos.filter((r) => r.created_at.startsWith(`${year}-`)).length,
        stars: repos.reduce((sum, r) => sum + r.stargazers_count, 0),
        followers: user.followers,
        publicRepos: user.public_repos,
      },
      languages,
      heatmap,
      hours: hourHistogram(commits.samples),
      streak: streakStats(heatmap),
      topRepo: pickTopRepo(repos, commits.samples, year),
      receipts:
        user.login.toLowerCase() === SAMPLE_DATA.username.toLowerCase()
          ? SAMPLE_DATA.receipts
          : [],
    };
    writeCache(data);
    return data;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'network';
    /* The sample story must survive any dead-network failure, not
       just HTTP errors: a connection-level rejection surfaces as
       "Failed to fetch", which previously missed this fallback and
       dead-ended the one story guaranteed to work offline. A real
       404 still reports not-found. */
    if (
      message !== 'not-found' &&
      username.toLowerCase() === SAMPLE_DATA.username.toLowerCase()
    ) {
      return SAMPLE_DATA;
    }
    if (message === 'not-found') throw new WrappedFetchError('not-found');
    if (message === 'rate-limited') throw new WrappedFetchError('rate-limited');
    throw new WrappedFetchError('network');
  }
}
