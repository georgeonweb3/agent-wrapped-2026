import type { WrappedData } from './types';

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

/**
 * The story so far. Day 1 ships screens 1–2 behind the full shell;
 * screens 3–6 and the final card append here on Days 2–3.
 */
export function buildScreens(): Screen[] {
  return [oneNumberScreen, stackScreen];
}
