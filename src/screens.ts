import type { WrappedData } from './types';
import { computePersona } from './persona';
import { cardScreen } from './card';

export interface Screen {
  id: string;
  render: (root: HTMLElement, data: WrappedData) => void;
}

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

function identityHeader(data: WrappedData): HTMLElement {
  const wrap = el('div', 'identity');
  const img = el('img');
  img.src = data.avatarUrl;
  img.alt = '';
  img.loading = 'lazy';
  const text = el('div');
  text.append(
    el('b', undefined, data.displayName ?? data.username),
    el('span', undefined, `@${data.username} · ${data.year}`),
  );
  wrap.append(img, text);
  return wrap;
}

function sourceTag(data: WrappedData): HTMLElement {
  const label =
    data.source === 'live'
      ? 'Live from the GitHub API'
      : data.source === 'cache'
        ? 'Cached snapshot · live data'
        : 'Bundled sample snapshot · real data';
  return el('span', 'source-tag', label);
}

function animateCount(node: HTMLElement, target: number): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || target === 0) {
    node.textContent = target.toLocaleString('en-US');
    return;
  }
  const duration = 1100;
  const start = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    node.textContent = Math.round(target * eased).toLocaleString('en-US');
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function statChip(value: string, label: string): HTMLElement {
  const chip = el('div', 'stat-chip');
  chip.append(el('b', undefined, value), el('span', undefined, label));
  return chip;
}

/** Screen 1 — "Your 2026 in one number" */
export const oneNumberScreen: Screen = {
  id: 'one-number',
  render(root, data) {
    root.append(identityHeader(data), sourceTag(data));
    root.append(el('p', 'kicker', `Your ${data.year} in one number`));
    const number = el('div', 'big-number', '0');
    root.append(number);
    root.append(el('p', 'big-label', 'commits shipped'));
    root.append(
      el(
        'p',
        undefined,
        data.totals.commits > 0
          ? `Across ${data.totals.reposTouched} ${data.totals.reposTouched === 1 ? 'repo' : 'repos'} you touched this year${data.commitsSampled ? ' (activity sampled from your latest 500 commits)' : ''}. Every one of them is real, public, and yours.`
          : 'No public commits found for this year yet. The rest of the story still has receipts to show.',
      ),
    );
    const row = el('div', 'stat-row');
    row.append(
      statChip(String(data.totals.reposCreated), 'repos created'),
      statChip(String(data.totals.stars), 'stars earned'),
      statChip(String(data.streak.activeDays), 'active days'),
    );
    root.append(row);
    animateCount(number, data.totals.commits);
  },
};

/** Screen 2 — "Your stack" */
export const stackScreen: Screen = {
  id: 'stack',
  render(root, data) {
    root.append(identityHeader(data));
    root.append(el('p', 'kicker', 'Your stack'));
    const top = data.languages[0];
    root.append(
      el(
        'h2',
        undefined,
        top ? `You speak fluent ${top.name}.` : 'Your stack is still loading its first language.',
      ),
    );
    root.append(
      el(
        'p',
        undefined,
        top
          ? `Measured by bytes of code across your biggest public repos. ${data.languages.length} ${data.languages.length === 1 ? 'language' : 'languages'} made the cut this year.`
          : 'No language data came back for this account. Try another username, or load the sample story.',
      ),
    );
    const list = el('div', 'lang-list');
    const bars: Array<{ bar: HTMLElement; share: number }> = [];
    for (const lang of data.languages.slice(0, 6)) {
      const row = el('div', 'lang-row');
      row.append(
        el('span', 'lang-name', lang.name),
        el('span', 'lang-share', `${Math.round(lang.share * 100)}%`),
      );
      const track = el('div', 'lang-bar');
      const fill = el('i');
      track.append(fill);
      row.append(track);
      list.append(row);
      bars.push({ bar: fill, share: lang.share });
    }
    root.append(list);
    const rest = data.languages.slice(6);
    if (rest.length > 0) {
      const restShare = rest.reduce((sum, l) => sum + l.share, 0);
      root.append(
        el(
          'p',
          'fineprint',
          `Plus ${rest.map((l) => l.name).join(', ')} — ${Math.round(restShare * 100)}% combined.`,
        ),
      );
    }
    requestAnimationFrame(() => {
      for (const { bar, share } of bars) {
        bar.style.width = `${Math.max(4, Math.round(share * 100))}%`;
      }
    });
  },
};

/* ---------- pure helpers (unit-tested) ---------- */

export interface PeakHour {
  hour: number;
  count: number;
}

/** The UTC hour with the most commits, or null when there are none. */
export function peakHour(hours: number[]): PeakHour | null {
  let best: PeakHour | null = null;
  hours.forEach((count, hour) => {
    if (count > 0 && (best === null || count > best.count)) best = { hour, count };
  });
  return best;
}

/** "10:00 UTC" style label for a UTC hour bucket. */
export function formatHourUTC(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00 UTC`;
}

/** Friendly hour name: 0 -> "midnight", 12 -> "noon", 13 -> "1pm". */
export function hourName(hour: number): string {
  if (hour === 0) return 'midnight';
  if (hour === 12) return 'noon';
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`;
}

/** WAT is UTC+1 year-round; returns the WAT clock label for a UTC hour. */
export function watLabel(hourUTC: number): string {
  return `${String((hourUTC + 1) % 24).padStart(2, '0')}:00 WAT`;
}

export interface HeatCell {
  date: string;
  count: number;
  /** 0 (no commits) .. 4 (busiest), scaled to the year's busiest day. */
  level: number;
}

export interface HeatmapGrid {
  /** Week columns, Monday-first; null pads days outside the wrapped year. */
  weeks: Array<Array<HeatCell | null>>;
  max: number;
}

const DAY_MS = 86_400_000;

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Lay a year of daily commit counts out as week columns (Mon–Sun rows),
 * the way builders already read contribution graphs. Levels are quartiles
 * of the busiest day so a quiet year still shows its own shape.
 */
export function buildHeatmapGrid(
  heatmap: Array<{ date: string; count: number }>,
  year: number,
): HeatmapGrid {
  const byDate = new Map(heatmap.map((d) => [d.date, d.count]));
  const max = heatmap.reduce((m, d) => Math.max(m, d.count), 0);
  const level = (count: number): number => {
    if (count <= 0 || max <= 0) return 0;
    return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
  };
  const jan1 = Date.UTC(year, 0, 1);
  // Monday on or before Jan 1 (getUTCDay: 0=Sun..6=Sat; Mon-first offset).
  const jan1Dow = new Date(jan1).getUTCDay();
  const start = jan1 - ((jan1Dow + 6) % 7) * DAY_MS;
  const dec31 = Date.UTC(year, 11, 31);
  const weeks: Array<Array<HeatCell | null>> = [];
  for (let w = start; w <= dec31; w += 7 * DAY_MS) {
    const week: Array<HeatCell | null> = [];
    for (let d = 0; d < 7; d++) {
      const ms = w + d * DAY_MS;
      if (ms < jan1 || ms > dec31) {
        week.push(null);
      } else {
        const date = isoOf(ms);
        const count = byDate.get(date) ?? 0;
        week.push({ date, count, level: level(count) });
      }
    }
    weeks.push(week);
  }
  return { weeks, max };
}

export interface ReceiptGroup {
  type: string;
  receipts: Array<{ date: string; title: string; type: string; amount?: string; link?: string }>;
}

/**
 * Group receipts by type for the wins wall. Groups are ordered by their
 * most recent receipt (freshest win first); inside a group, receipts run
 * oldest to newest so the wall reads like a year unfolding.
 */
export function groupReceipts(
  receipts: Array<{ date: string; title: string; type: string; amount?: string; link?: string }>,
): ReceiptGroup[] {
  const byType = new Map<string, ReceiptGroup['receipts']>();
  for (const r of receipts) {
    const list = byType.get(r.type) ?? [];
    list.push(r);
    byType.set(r.type, list);
  }
  const groups: ReceiptGroup[] = [...byType.entries()].map(([type, list]) => ({
    type,
    receipts: [...list].sort((a, b) => a.date.localeCompare(b.date)),
  }));
  groups.sort((a, b) => {
    const aLast = a.receipts[a.receipts.length - 1]?.date ?? '';
    const bLast = b.receipts[b.receipts.length - 1]?.date ?? '';
    return bLast.localeCompare(aLast) || a.type.localeCompare(b.type);
  });
  return groups;
}

/** "2026-11-10" -> "Nov 10, 2026" (UTC, no locale surprises). */
export function formatDate(iso: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${months[m - 1]} ${d}, ${y}`;
}

/** Screen 3 — "Your rhythm" */
export const rhythmScreen: Screen = {
  id: 'rhythm',
  render(root, data) {
    root.append(identityHeader(data));
    root.append(el('p', 'kicker', 'Your rhythm'));
    const peak = peakHour(data.hours);
    root.append(
      el(
        'h2',
        undefined,
        peak
          ? `You ship hardest at ${hourName(peak.hour)} UTC.`
          : 'Your rhythm is still warming up.',
      ),
    );
    root.append(
      el(
        'p',
        undefined,
        data.streak.activeDays > 0
          ? `${data.streak.activeDays} active ${data.streak.activeDays === 1 ? 'day' : 'days'} this year, with a longest streak of ${data.streak.longest} ${data.streak.longest === 1 ? 'day' : 'days'} straight. Every square below is a real day of commits.`
          : 'No commit days landed in this snapshot yet. The heatmap fills in as soon as a year of commits does.',
      ),
    );

    const grid = buildHeatmapGrid(data.heatmap, data.year);
    const heat = el('div', 'heatmap');
    heat.setAttribute('role', 'img');
    heat.setAttribute(
      'aria-label',
      `Commit heatmap for ${data.year}: ${data.streak.activeDays} active days, longest streak ${data.streak.longest} days`,
    );
    for (const week of grid.weeks) {
      const col = el('div', 'heat-col');
      for (const cell of week) {
        if (cell === null) {
          col.append(el('i', 'heat-cell pad'));
        } else {
          const node = el('i', `heat-cell l${cell.level}`);
          node.title = `${formatDate(cell.date)}: ${cell.count} ${cell.count === 1 ? 'commit' : 'commits'}`;
          col.append(node);
        }
      }
      heat.append(col);
    }
    root.append(heat);
    const legend = el('div', 'heat-legend');
    legend.append(el('span', undefined, 'Less'));
    for (let l = 0; l <= 4; l++) legend.append(el('i', `heat-cell l${l}`));
    legend.append(el('span', undefined, 'More'));
    root.append(legend);

    const row = el('div', 'stat-row');
    row.append(
      statChip(`${data.streak.longest}d`, 'longest streak'),
      statChip(String(data.streak.activeDays), 'active days'),
      statChip(peak ? formatHourUTC(peak.hour) : '—', 'peak hour'),
    );
    root.append(row);
    root.append(
      el(
        'p',
        'fineprint',
        peak
          ? `Hours are UTC, straight from GitHub commit timestamps — your peak is ${watLabel(peak.hour)} in Lagos (UTC+1), with ${peak.count} commits in that hour.${data.commitsSampled ? ' Rhythm stats come from the sampled commits, labelled as sampled.' : ''}`
          : 'Hours are UTC, straight from GitHub commit timestamps.',
      ),
    );
  },
};

/** Screen 4 — "Your biggest ship" */
export const biggestShipScreen: Screen = {
  id: 'biggest-ship',
  render(root, data) {
    root.append(identityHeader(data));
    root.append(el('p', 'kicker', 'Your biggest ship'));
    const repo = data.topRepo;
    if (!repo) {
      root.append(el('h2', undefined, 'No flagship repo yet.'));
      root.append(
        el(
          'p',
          undefined,
          data.commitsSampled
            ? 'None of the sampled commits landed in a public repo this account owns, so there is no biggest ship to spotlight yet. The receipts screen still tells the story.'
            : 'This account has no public repo with commits in the wrapped year, so there is no biggest ship to spotlight. The receipts screen still tells the story.',
        ),
      );
      return;
    }
    root.append(el('h2', undefined, repo.name));
    root.append(
      el(
        'p',
        undefined,
        repo.description ??
          'No description on the tin — the commits speak for themselves.',
      ),
    );
    const card = el('div', 'repo-card');
    const facts = el('div', 'repo-facts');
    const fact = (value: string, label: string) => {
      const f = el('div', 'repo-fact');
      f.append(el('b', undefined, value), el('span', undefined, label));
      return f;
    };
    facts.append(
      fact(String(repo.stars), repo.stars === 1 ? 'star' : 'stars'),
      fact(
        String(repo.commits),
        data.commitsSampled ? 'your commits (sampled)' : 'your commits',
      ),
      fact(repo.language ?? '—', 'main language'),
      fact(formatDate(repo.createdAt), 'born'),
    );
    card.append(facts);
    const link = el('a', 'repo-link', `Open ${repo.fullName} on GitHub ↗`);
    link.href = repo.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    card.append(link);
    root.append(card);
    root.append(
      el(
        'p',
        'fineprint',
        data.commitsSampled
          ? 'Picked by your sampled commits in this year, then stars. Sampled counts are a floor, never inflated.'
          : 'Picked by your commits in this year, then stars.',
      ),
    );
  },
};

/** Screen 5 — "Your receipts" */
export const receiptsScreen: Screen = {
  id: 'receipts',
  render(root, data) {
    root.append(identityHeader(data));
    root.append(el('p', 'kicker', 'Your receipts'));
    if (data.receipts.length === 0) {
      root.append(el('h2', undefined, 'The wins GitHub can’t see.'));
      root.append(
        el(
          'p',
          undefined,
          'Bounties, bug reports, merges, grants — the work that never becomes a commit. Import a receipts file (JSON or CSV: date, title, type, optional amount and link) and this wall fills with your year.',
        ),
      );
      const sample = el('a', 'repo-link', 'Download the sample receipts file');
      sample.href = 'sample-receipts.json';
      sample.download = 'sample-receipts.json';
      root.append(sample);
      root.append(
        el(
          'p',
          'fineprint',
          'Parsed on your device only — nothing is uploaded. Go back to the start screen, or drop the file anywhere on this story.',
        ),
      );
      return;
    }
    root.append(
      el(
        'h2',
        undefined,
        `${data.receipts.length} ${data.receipts.length === 1 ? 'receipt' : 'receipts'}. Proof of work.`,
      ),
    );
    root.append(
      el(
        'p',
        undefined,
        'The wins GitHub can’t see, straight from the receipts file. Every line is dated; the linked ones open the evidence.',
      ),
    );
    const wall = el('div', 'receipt-wall');
    for (const group of groupReceipts(data.receipts)) {
      wall.append(el('p', 'receipt-group', `${group.type} · ${group.receipts.length}`));
      for (const r of group.receipts) {
        const item = el('div', 'receipt');
        const head = el('div', 'receipt-head');
        head.append(el('span', 'receipt-date', formatDate(r.date)));
        if (r.amount) head.append(el('span', 'receipt-amount', r.amount));
        item.append(head);
        if (r.link) {
          const a = el('a', 'receipt-title', `${r.title} ↗`);
          a.href = r.link;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          item.append(a);
        } else {
          item.append(el('span', 'receipt-title', r.title));
        }
        wall.append(item);
      }
    }
    root.append(wall);
  },
};

/** Screen 6 — "Your builder persona" */
export const personaScreen: Screen = {
  id: 'persona',
  render(root, data) {
    root.append(identityHeader(data));
    root.append(el('p', 'kicker', 'Your builder persona'));
    const result = computePersona(data);
    root.append(el('h2', 'persona-name', result.persona.name));
    root.append(el('p', 'persona-verdict', result.verdict));
    root.append(el('p', undefined, result.persona.tagline));

    const evidence = el('div', 'persona-evidence');
    evidence.append(el('p', 'receipt-group', 'Why this verdict'));
    for (const line of result.evidence) {
      evidence.append(el('p', 'evidence-line', line));
    }
    root.append(evidence);

    if (result.scores.length > 0) {
      const board = el('div', 'persona-board');
      board.append(el('p', 'receipt-group', 'Persona scores'));
      const fills: Array<{ fill: HTMLElement; score: number }> = [];
      for (const entry of result.scores.slice(0, 3)) {
        const row = el('div', 'lang-row');
        row.append(
          el('span', 'lang-name', entry.name.replace(/^The /, '')),
          el('span', 'lang-share', `${entry.score}/100`),
        );
        const track = el('div', 'lang-bar');
        const fill = el('i');
        track.append(fill);
        row.append(track);
        board.append(row);
        fills.push({ fill, score: entry.score });
      }
      root.append(board);
      /* Same grow-in as the stack bars (CSS transition; instant
         under prefers-reduced-motion). */
      requestAnimationFrame(() => {
        for (const { fill, score } of fills) {
          fill.style.width = `${Math.max(4, score)}%`;
        }
      });
      root.append(
        el(
          'p',
          'fineprint',
          `Computed, never random: eight personas scored from commit hours, streaks, language mix, repos created vs touched, and receipts.${result.sampled ? ' Sampled stats are labelled sampled.' : ''}`,
        ),
      );
    } else {
      root.append(
        el(
          'p',
          'fineprint',
          'A persona is earned from real activity. Wrap an account with public commits, or import receipts, and this screen delivers a verdict.',
        ),
      );
    }
  },
};

/**
 * The full story: screens 1–6 plus the final card (Day 3).
 */
export function buildScreens(): Screen[] {
  return [
    oneNumberScreen,
    stackScreen,
    rhythmScreen,
    biggestShipScreen,
    receiptsScreen,
    personaScreen,
    cardScreen,
  ];
}
