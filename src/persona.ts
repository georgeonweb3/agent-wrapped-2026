import type { WrappedData } from './types';

/**
 * Persona engine — a deterministic verdict computed from WrappedData.
 *
 * Eight scored personas. Every score is a transparent 0–100 function of
 * real stats (commit-hour distribution, streak pattern, language mix,
 * repos created vs touched, receipts). No randomness, no fabricated
 * numbers: the evidence lines quote the exact stats that earned the
 * verdict, and the full score table is returned so the screen can show
 * the runner-up too. A year with no commits and no receipts gets the
 * Blank Canvas edge verdict instead of a forced persona.
 *
 * Hour shares are baseline-adjusted: a uniform year puts 7/24 of
 * commits in the night window (22:00–04:59 UTC), 6/24 in the morning
 * window (05:00–10:59 UTC) and 2/7 on weekends, so scores only rise
 * when a window genuinely dominates.
 */

export type PersonaId =
  | 'night-shift-shipper'
  | 'morning-launcher'
  | 'weekend-surgeon'
  | 'streak-builder'
  | 'burst-shipper'
  | 'polyglot-explorer'
  | 'deep-specialist'
  | 'receipts-hunter'
  | 'blank-canvas';

export interface PersonaDef {
  id: PersonaId;
  name: string;
  /** One-line description of the pattern, shown under the name. */
  tagline: string;
}

export const PERSONAS: PersonaDef[] = [
  {
    id: 'night-shift-shipper',
    name: 'The Night-Shift Shipper',
    tagline: 'Your best code lands after dark.',
  },
  {
    id: 'morning-launcher',
    name: 'The Morning Launcher',
    tagline: 'You ship before the day gets loud.',
  },
  {
    id: 'weekend-surgeon',
    name: 'The Weekend Surgeon',
    tagline: 'Weekdays plan it. Weekends you cut.',
  },
  {
    id: 'streak-builder',
    name: 'The Streak Builder',
    tagline: 'Small ships, stacked daily, compound.',
  },
  {
    id: 'burst-shipper',
    name: 'The Burst Shipper',
    tagline: 'Quiet, quiet — then a whole feature at once.',
  },
  {
    id: 'polyglot-explorer',
    name: 'The Polyglot Explorer',
    tagline: 'New repo, new language, new territory.',
  },
  {
    id: 'deep-specialist',
    name: 'The Deep Specialist',
    tagline: 'One stack, one flagship, dug deep.',
  },
  {
    id: 'receipts-hunter',
    name: 'The Receipts Hunter',
    tagline: 'The wins GitHub cannot see are the story.',
  },
];

export const BLANK_CANVAS: PersonaDef = {
  id: 'blank-canvas',
  name: 'The Blank Canvas',
  tagline: 'No public commits or receipts in this snapshot yet.',
};

/** Tie-break priority: earlier wins an exact tie. Commit-pattern personas
 *  outrank receipts, which are user-supplied. */
const TIE_BREAK: PersonaId[] = [
  'night-shift-shipper',
  'weekend-surgeon',
  'burst-shipper',
  'streak-builder',
  'polyglot-explorer',
  'deep-specialist',
  'morning-launcher',
  'receipts-hunter',
];

export interface PersonaMetrics {
  /** Commits behind the hour/heatmap distributions (sampled when flagged). */
  sampledCommits: number;
  nightShare: number;
  morningShare: number;
  weekendShare: number;
  peakHourUTC: number | null;
  peakHourCount: number;
  longestStreak: number;
  activeDays: number;
  commitsPerActiveDay: number;
  /** Share of sampled commits landing on the 3 busiest days. */
  top3DayShare: number;
  languageCount: number;
  /** Simpson effective language count: 1 / sum(share^2). 1 = one language. */
  effectiveLanguages: number;
  topLanguage: string | null;
  topLanguageShare: number;
  reposCreated: number;
  reposTouched: number;
  explorerRatio: number;
  /** Top repo's share of sampled commits (0 when no top repo). */
  focusShare: number;
  topRepoName: string | null;
  receiptsCount: number;
  receiptTypes: number;
}

export interface PersonaScore {
  id: PersonaId;
  name: string;
  score: number;
}

export interface PersonaResult {
  persona: PersonaDef;
  score: number;
  /** All eight scored personas, best first. Empty for Blank Canvas. */
  scores: PersonaScore[];
  runnerUp: PersonaScore | null;
  /** Exact stats that earned the verdict, ready to render. */
  evidence: string[];
  /** One repeatable sentence carrying the headline stats. */
  verdict: string;
  metrics: PersonaMetrics;
  /** True when hour/heatmap stats come from a capped commit sample. */
  sampled: boolean;
}

function clamp01to100(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** Linear ramp: 0 at `floor`, 100 at `target`, clamped. */
function ramp(value: number, floor: number, target: number): number {
  if (target === floor) return value >= target ? 100 : 0;
  return clamp01to100(((value - floor) / (target - floor)) * 100);
}

function pct(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function computeMetrics(data: WrappedData): PersonaMetrics {
  const hoursTotal = data.hours.reduce((a, b) => a + b, 0);
  const heatTotal = data.heatmap.reduce((a, d) => a + d.count, 0);
  const sampledCommits = hoursTotal > 0 ? hoursTotal : heatTotal;

  const nightCount = [22, 23, 0, 1, 2, 3, 4].reduce((a, h) => a + (data.hours[h] ?? 0), 0);
  const morningCount = [5, 6, 7, 8, 9, 10].reduce((a, h) => a + (data.hours[h] ?? 0), 0);

  let weekendCount = 0;
  for (const day of data.heatmap) {
    const dow = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) weekendCount += day.count;
  }

  let peakHourUTC: number | null = null;
  let peakHourCount = 0;
  data.hours.forEach((count, hour) => {
    if (count > peakHourCount) {
      peakHourCount = count;
      peakHourUTC = hour;
    }
  });

  const sortedDays = [...data.heatmap].sort((a, b) => b.count - a.count);
  const top3 = sortedDays.slice(0, 3).reduce((a, d) => a + d.count, 0);

  const activeDays = data.streak.activeDays;
  const shares = data.languages.map((l) => l.share);
  const sumSquares = shares.reduce((a, s) => a + s * s, 0);
  const effectiveLanguages = sumSquares > 0 ? 1 / sumSquares : 0;

  return {
    sampledCommits,
    nightShare: sampledCommits > 0 ? nightCount / sampledCommits : 0,
    morningShare: sampledCommits > 0 ? morningCount / sampledCommits : 0,
    weekendShare: heatTotal > 0 ? weekendCount / heatTotal : 0,
    peakHourUTC,
    peakHourCount,
    longestStreak: data.streak.longest,
    activeDays,
    commitsPerActiveDay: activeDays > 0 ? sampledCommits / activeDays : 0,
    top3DayShare: heatTotal > 0 ? top3 / heatTotal : 0,
    languageCount: data.languages.length,
    effectiveLanguages,
    topLanguage: data.languages[0]?.name ?? null,
    topLanguageShare: data.languages[0]?.share ?? 0,
    reposCreated: data.totals.reposCreated,
    reposTouched: data.totals.reposTouched,
    explorerRatio: data.totals.reposCreated / Math.max(1, data.totals.reposTouched),
    focusShare:
      data.topRepo && sampledCommits > 0 ? data.topRepo.commits / sampledCommits : 0,
    topRepoName: data.topRepo?.name ?? null,
    receiptsCount: data.receipts.length,
    receiptTypes: new Set(data.receipts.map((r) => r.type)).size,
  };
}

/**
 * The eight scores. Each is 0–100 and reads directly off the metrics:
 * - Night-Shift: night share ramped from the uniform baseline (7/24) to 55%.
 * - Morning: morning share ramped from baseline (6/24) to 50%.
 * - Weekend Surgeon: weekend share ramped from baseline (2/7) to 60%.
 * - Streak Builder: 60% longest streak (30d = full) + 40% active days (120 = full).
 * - Burst Shipper: 40% top-3-day concentration (15%→55%) + 35% commits per
 *   active day (3→20) + 25% active-day scarcity (60→5 days). Needs commits.
 * - Polyglot Explorer: 55% language breadth (effective languages 1→4) +
 *   45% exploration (repos created log-scale to 500, created/touched ratio to 8).
 * - Deep Specialist: 60% top-language dominance + 40% top-repo focus.
 * - Receipts Hunter: 5 pts per receipt + 4 per distinct type, capped at 70.
 *   Receipts are user-supplied, so the cap keeps a strong GitHub-proven
 *   commit pattern ahead of a rich receipts file, and keeps the verdict
 *   stable between the live fetch and the bundled sample snapshot.
 */
export function scorePersonas(m: PersonaMetrics): PersonaScore[] {
  const hasCommits = m.sampledCommits > 0;
  const explorerScore =
    0.55 * ramp(Math.log10(m.reposCreated + 1), 0, Math.log10(501)) +
    0.45 * ramp(m.explorerRatio, 1, 8);
  const scores: Record<string, number> = {
    'night-shift-shipper': hasCommits ? ramp(m.nightShare, 7 / 24, 0.55) : 0,
    'morning-launcher': hasCommits ? ramp(m.morningShare, 6 / 24, 0.5) : 0,
    'weekend-surgeon': hasCommits ? ramp(m.weekendShare, 2 / 7, 0.6) : 0,
    'streak-builder': hasCommits
      ? 0.6 * ramp(m.longestStreak, 0, 30) + 0.4 * ramp(m.activeDays, 0, 120)
      : 0,
    'burst-shipper': hasCommits
      ? 0.4 * ramp(m.top3DayShare, 0.15, 0.55) +
        0.35 * ramp(m.commitsPerActiveDay, 3, 20) +
        0.25 * ramp(60 - m.activeDays, 0, 55)
      : 0,
    'polyglot-explorer':
      0.55 * ramp(m.effectiveLanguages, 1, 4) + 0.45 * explorerScore,
    'deep-specialist':
      0.6 * ramp(m.topLanguageShare, 0.3, 1) + 0.4 * ramp(m.focusShare, 0.1, 0.8),
    'receipts-hunter': Math.min(70, m.receiptsCount * 5 + m.receiptTypes * 4),
  };
  return PERSONAS.map((p) => ({
    id: p.id,
    name: p.name,
    score: Math.round(clamp01to100(scores[p.id] ?? 0)),
  })).sort(
    (a, b) => b.score - a.score || TIE_BREAK.indexOf(a.id) - TIE_BREAK.indexOf(b.id),
  );
}

function evidenceFor(id: PersonaId, data: WrappedData, m: PersonaMetrics): string[] {
  const sampledNote = data.commitsSampled ? ' (sampled commits)' : '';
  switch (id) {
    case 'night-shift-shipper':
      return [
        `${pct(m.nightShare)} of your commits land between 22:00 and 05:00 UTC${sampledNote}`,
        m.peakHourUTC !== null
          ? `Peak hour ${String(m.peakHourUTC).padStart(2, '0')}:00 UTC — ${m.peakHourCount} commits in that hour alone`
          : 'No peak hour recorded',
        `${m.sampledCommits.toLocaleString('en-US')} commits behind the hour distribution`,
      ];
    case 'morning-launcher':
      return [
        `${pct(m.morningShare)} of your commits land between 05:00 and 11:00 UTC${sampledNote}`,
        m.peakHourUTC !== null
          ? `Peak hour ${String(m.peakHourUTC).padStart(2, '0')}:00 UTC — ${m.peakHourCount} commits in that hour alone`
          : 'No peak hour recorded',
        `${m.activeDays} active days this year`,
      ];
    case 'weekend-surgeon':
      return [
        `${pct(m.weekendShare)} of your commits land on Saturdays and Sundays${sampledNote}`,
        `${m.activeDays} active days, longest streak ${m.longestStreak} days`,
        `${m.sampledCommits.toLocaleString('en-US')} commits behind the day distribution`,
      ];
    case 'streak-builder':
      return [
        `Longest streak: ${m.longestStreak} days straight`,
        `${m.activeDays} active days across the year`,
        `${m.commitsPerActiveDay.toFixed(1)} commits per active day${sampledNote}`,
      ];
    case 'burst-shipper':
      return [
        `Your 3 busiest days carry ${pct(m.top3DayShare)} of your sampled commits`,
        `${m.commitsPerActiveDay.toFixed(1)} commits per active day across just ${m.activeDays} active days`,
        `Longest streak ${m.longestStreak} days — the bursts are dense, not scattered`,
      ];
    case 'polyglot-explorer':
      return [
        `${m.reposCreated.toLocaleString('en-US')} repos created vs ${m.reposTouched} touched — a ${m.explorerRatio.toFixed(1)}× explorer ratio`,
        `${m.languageCount} languages in the mix, ${m.effectiveLanguages.toFixed(1)} effective (top: ${m.topLanguage ?? '—'} at ${pct(m.topLanguageShare)})`,
        `${data.totals.commits.toLocaleString('en-US')} commits across the year`,
      ];
    case 'deep-specialist':
      return [
        `${m.topLanguage ?? '—'} carries ${pct(m.topLanguageShare)} of your code bytes`,
        m.topRepoName
          ? `${m.topRepoName} holds ${pct(m.focusShare)} of your sampled commits`
          : 'No single flagship repo in the sample',
        `${m.languageCount} ${m.languageCount === 1 ? 'language' : 'languages'} total — depth over breadth`,
      ];
    case 'receipts-hunter':
      return [
        `${m.receiptsCount} receipts across ${m.receiptTypes} ${m.receiptTypes === 1 ? 'type' : 'types'} of win`,
        `${data.totals.commits.toLocaleString('en-US')} commits behind them`,
        'Every receipt is dated, and the linked ones open the evidence',
      ];
    default:
      return [];
  }
}

function verdictFor(id: PersonaId, data: WrappedData, m: PersonaMetrics): string {
  switch (id) {
    case 'night-shift-shipper':
      return `${pct(m.nightShare)} of my commits land after 22:00 UTC. The night shift is my shift.`;
    case 'morning-launcher':
      return `${pct(m.morningShare)} of my commits ship before 11:00 UTC. First commit, then coffee.`;
    case 'weekend-surgeon':
      return `${pct(m.weekendShare)} of my commits happen on weekends. Weekdays plan it, weekends I cut.`;
    case 'streak-builder':
      return `${m.longestStreak} days straight, ${m.activeDays} active days. Small ships, stacked daily.`;
    case 'burst-shipper':
      return `My 3 busiest days carry ${pct(m.top3DayShare)} of my commits. Quiet, quiet — then everything ships.`;
    case 'polyglot-explorer':
      return `${m.reposCreated.toLocaleString('en-US')} repos created, ${m.languageCount} languages deep. Explorer first.`;
    case 'deep-specialist':
      return `${m.topLanguage ?? 'One language'} at ${pct(m.topLanguageShare)} of my code. One stack, dug deep.`;
    case 'receipts-hunter':
      return `${m.receiptsCount} receipts GitHub can't see. The wins are the story.`;
    default:
      return `A quiet ${data.year} in public — the next ship starts the story.`;
  }
}

export function computePersona(data: WrappedData): PersonaResult {
  const metrics = computeMetrics(data);
  if (metrics.sampledCommits === 0 && metrics.receiptsCount === 0) {
    return {
      persona: BLANK_CANVAS,
      score: 0,
      scores: [],
      runnerUp: null,
      evidence: [
        'No public commits in this snapshot',
        'No receipts imported yet',
        'Import a receipts file or wrap an account with public activity to earn a persona',
      ],
      verdict: verdictFor('blank-canvas', data, metrics),
      metrics,
      sampled: data.commitsSampled,
    };
  }
  const scores = scorePersonas(metrics);
  const winner = scores[0];
  const persona = PERSONAS.find((p) => p.id === winner.id) ?? PERSONAS[0];
  return {
    persona,
    score: winner.score,
    scores,
    runnerUp: scores[1] ?? null,
    evidence: evidenceFor(persona.id, data, metrics),
    verdict: verdictFor(persona.id, data, metrics),
    metrics,
    sampled: data.commitsSampled,
  };
}
