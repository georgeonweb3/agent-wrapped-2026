export interface Receipt {
  /** ISO date, YYYY-MM-DD */
  date: string;
  title: string;
  /** e.g. "bounty", "bug report", "merge", "ship", "grant", "win" */
  type: string;
  /** Free-form amount label, e.g. "$50", "33,900 XE". Optional. */
  amount?: string;
  /** Public link to the receipt. Optional. */
  link?: string;
}

export interface LanguageShare {
  name: string;
  bytes: number;
  /** 0..1 share of total bytes */
  share: number;
}

export interface DayCount {
  /** ISO date, YYYY-MM-DD */
  date: string;
  count: number;
}

export interface TopRepo {
  name: string;
  fullName: string;
  url: string;
  stars: number;
  /** Commits by this user in the wrapped year (sampled count when live search is capped). */
  commits: number;
  language: string | null;
  description: string | null;
  createdAt: string;
}

export interface WrappedTotals {
  commits: number;
  reposTouched: number;
  reposCreated: number;
  stars: number;
  followers: number;
  publicRepos: number;
}

export type DataSource = 'live' | 'cache' | 'sample';

export interface WrappedData {
  username: string;
  displayName: string | null;
  avatarUrl: string;
  profileUrl: string;
  year: number;
  /** ISO timestamp of when this snapshot was fetched. */
  fetchedAt: string;
  source: DataSource;
  /** True when commit-derived stats come from a capped sample of the year's commits. */
  commitsSampled: boolean;
  totals: WrappedTotals;
  languages: LanguageShare[];
  /** One entry per day of the wrapped year that has at least one commit. */
  heatmap: DayCount[];
  /** 24 buckets, commit count by UTC hour of author date. */
  hours: number[];
  streak: { longest: number; activeDays: number };
  topRepo: TopRepo | null;
  receipts: Receipt[];
}
