import './style.css';
import { fetchWrapped, WrappedFetchError } from './github';
import { parseReceipts } from './receipts';
import { buildScreens } from './screens';
import { SAMPLE_DATA } from './sample';
import type { Receipt, WrappedData } from './types';

const app = document.getElementById('app') as HTMLElement;

let importedReceipts: Receipt[] = [];
let importNote = '';
let currentData: WrappedData | null = null;
let currentIndex = 0;
/** Bumped whenever a story start is superseded or cancelled, so a late
 *  fetch result can never overwrite a newer screen. */
let startToken = 0;

/** GitHub usernames: 1-39 chars, alphanumerics and single hyphens. */
const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

function cleanUsername(raw: string): string {
  return raw.trim().replace(/^@/, '');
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

function storyFrame(segmentCount: number, activeIndex: number): {
  frame: HTMLElement;
  body: HTMLElement;
} {
  const frame = el('section', 'story');
  const segments = el('div', 'segments');
  for (let i = 0; i < segmentCount; i++) {
    const seg = el('div', `segment${i < activeIndex ? ' done' : i === activeIndex ? ' active' : ''}`);
    seg.append(el('i'));
    segments.append(seg);
  }
  const body = el('div', 'screen');
  frame.append(segments, body);
  return { frame, body };
}

function renderIntro(errorMessage = ''): void {
  startToken++;
  currentData = null;
  /* A stale ?u= would reload the old story on refresh after
     "Wrap another year" — clear it so the intro is the intro. */
  const url = new URL(window.location.href);
  if (url.searchParams.has('u')) {
    url.searchParams.delete('u');
    window.history.replaceState(null, '', url);
  }
  app.replaceChildren();
  const { frame, body } = storyFrame(1, 0);
  body.append(el('p', 'kicker', 'Agent Wrapped 2026'));
  body.append(el('h1', undefined, 'Your year of building with AI, wrapped.'));
  body.append(
    el(
      'p',
      undefined,
      'Point it at any GitHub account. Twelve months of commits, ships and receipts become a story you can post. Real data only — nothing hard-coded, nothing uploaded.',
    ),
  );

  const form = el('form', 'username-form');
  const label = el('label', undefined, 'GitHub username');
  label.htmlFor = 'username';
  const input = el('input');
  input.id = 'username';
  input.name = 'username';
  input.placeholder = 'e.g. georgeonweb3';
  input.autocomplete = 'off';
  input.spellcheck = false;
  const go = el('button', 'btn', 'Wrap my year');
  go.type = 'submit';
  form.append(label, input, go);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const username = cleanUsername(input.value);
    if (!username) return;
    if (!USERNAME_RE.test(username)) {
      renderIntro(
        `"${username}" cannot be a GitHub username — they use letters, numbers and hyphens only, up to 39 characters. Check the spelling and try again.`,
      );
      return;
    }
    void startStory(username);
  });
  body.append(form);

  const nav = el('div', 'nav-row');
  const sampleBtn = el('button', 'btn secondary', `See @${SAMPLE_DATA.username}'s year`);
  sampleBtn.type = 'button';
  sampleBtn.addEventListener('click', () => void startStory(SAMPLE_DATA.username));
  nav.append(sampleBtn);
  body.append(nav);

  const importWrap = el('div', 'username-form');
  const importLabel = el('label', undefined, 'Add your receipts (optional)');
  importLabel.htmlFor = 'receipts-file';
  const file = el('input');
  file.id = 'receipts-file';
  file.type = 'file';
  file.accept = '.json,.csv,application/json,text/csv';
  file.addEventListener('change', () => void handleReceiptFile(file));
  importWrap.append(importLabel, file);
  body.append(importWrap);
  body.append(
    el(
      'p',
      'fineprint',
      'Receipts are the wins GitHub cannot see: bounties, bug reports, merges, grants. JSON or CSV with date, title, type, and optional amount/link — pick the file or drop it anywhere on this card. Parsed on your device only. A sample file ships with the repo: sample-receipts.json.',
    ),
  );
  if (importNote) body.append(el('p', 'fineprint', importNote));
  if (errorMessage) {
    const box = el('div', 'error-box');
    box.append(el('p', undefined, errorMessage));
    body.append(box);
  }
  frame.append(body);
  wireDrop(frame);
  app.append(frame);
  /* Autofocus only where a keyboard is expected — on phones it would
     pop the keyboard over the story before the voter reads anything. */
  if (window.matchMedia('(pointer: fine)').matches) input.focus();
}

const MAX_RECEIPTS_BYTES = 5 * 1024 * 1024;

async function applyReceiptFile(file: File): Promise<void> {
  if (file.size > MAX_RECEIPTS_BYTES) {
    importNote = `${file.name} is larger than 5 MB — a receipts file should be a small JSON or CSV list. Nothing was imported.`;
    if (currentData) renderStory(currentData, currentIndex);
    else renderIntro();
    return;
  }
  let text: string;
  try {
    text = await file.text();
  } catch {
    importNote = `Could not read ${file.name}. Try picking the file again.`;
    if (currentData) renderStory(currentData, currentIndex);
    else renderIntro();
    return;
  }
  const result = parseReceipts(text, file.name);
  importedReceipts = result.receipts;
  importNote =
    result.receipts.length > 0
      ? `Loaded ${result.receipts.length} receipt${result.receipts.length === 1 ? '' : 's'} from ${file.name}. They will ride along in your story.${result.warnings.length ? ` (${result.warnings.length} row note${result.warnings.length === 1 ? '' : 's'}: ${result.warnings[0]})` : ''}`
      : `No usable receipts in ${file.name}. ${result.warnings[0] ?? 'Check the format and try again.'}`;
  if (currentData) {
    currentData = { ...currentData, receipts: importedReceipts };
    renderStory(currentData, currentIndex);
  } else {
    renderIntro();
  }
}

async function handleReceiptFile(fileInput: HTMLInputElement): Promise<void> {
  const file = fileInput.files?.[0];
  /* Reset so picking the same file again still fires a change event. */
  fileInput.value = '';
  if (!file) return;
  await applyReceiptFile(file);
}

/** Let a receipts file be dropped anywhere on the story frame. */
function wireDrop(frame: HTMLElement): void {
  frame.addEventListener('dragover', (event) => {
    event.preventDefault();
    frame.classList.add('dropping');
  });
  frame.addEventListener('dragleave', () => frame.classList.remove('dropping'));
  frame.addEventListener('drop', (event) => {
    event.preventDefault();
    frame.classList.remove('dropping');
    const file = event.dataTransfer?.files?.[0];
    if (file) void applyReceiptFile(file);
  });
}

function renderLoading(username: string): void {
  app.replaceChildren();
  const { frame, body } = storyFrame(1, 0);
  body.append(el('p', 'kicker', 'Agent Wrapped 2026'));
  body.append(el('h2', undefined, `Wrapping @${cleanUsername(username)}…`));
  const status = el('p');
  status.append(el('span', 'loading-dot'), document.createTextNode('Fetching a year of public GitHub data.'));
  body.append(status);
  body.append(
    el('p', 'fineprint', 'Profile, repos, languages and 2026 commits — straight from the GitHub API to your browser.'),
  );
  const nav = el('div', 'nav-row');
  const cancel = el('button', 'btn secondary', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', () => renderIntro());
  nav.append(cancel);
  body.append(nav);
  frame.append(body);
  app.append(frame);
}

function renderStory(data: WrappedData, index: number, focusNext = false): void {
  currentData = data;
  const screens = buildScreens();
  const clamped = Math.max(0, Math.min(index, screens.length - 1));
  currentIndex = clamped;
  app.replaceChildren();
  const { frame, body } = storyFrame(screens.length, clamped);
  screens[clamped].render(body, data);

  /* Tap-to-advance: taps on plain story content move through the
     story (left 30% back, the rest forward). Real controls — links,
     buttons, inputs, the receipts wall — keep their own clicks, and
     touch-drag scrolling never fires this (browsers suppress the
     click after a scroll drag). */
  frame.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('a, button, input, textarea, select, .receipt-wall')) return;
    const rect = frame.getBoundingClientRect();
    const x = (event as MouseEvent).clientX - rect.left;
    if (x < rect.width * 0.3) {
      if (clamped > 0) renderStory(data, clamped - 1);
    } else if (clamped < screens.length - 1) {
      renderStory(data, clamped + 1);
    }
  });

  const nav = el('div', 'nav-row');
  const back = el('button', 'btn secondary', 'Back');
  back.type = 'button';
  back.disabled = clamped === 0;
  back.addEventListener('click', () => renderStory(data, clamped - 1));
  const isLast = clamped === screens.length - 1;
  const next = el('button', 'btn', isLast ? 'Wrap another year' : 'Next');
  next.type = 'button';
  next.addEventListener('click', () => {
    if (isLast) renderIntro();
    else renderStory(data, clamped + 1);
  });
  nav.append(back, next);
  frame.append(nav);
  if (importNote) frame.append(el('p', 'drop-note', importNote));
  wireDrop(frame);
  app.append(frame);
  /* Keyboard navigators keep their place: focus follows the Next
     button so Enter/Space and the arrow keys both keep working.
     Pointer users are left alone (no focus ring after a tap). */
  if (focusNext) next.focus({ preventScroll: true });
}

/* One global arrow-key handler for the story's whole lifetime. The
   previous per-render listeners leaked whenever navigation happened
   by tap, stacking stale handlers that jumped multiple screens. */
window.addEventListener('keydown', (event) => {
  if (!currentData || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable]')) return;
  const screens = buildScreens();
  if (event.key === 'ArrowRight' && currentIndex < screens.length - 1) {
    event.preventDefault();
    renderStory(currentData, currentIndex + 1, true);
  } else if (event.key === 'ArrowLeft' && currentIndex > 0) {
    event.preventDefault();
    renderStory(currentData, currentIndex - 1, true);
  }
});

async function startStory(username: string): Promise<void> {
  const token = ++startToken;
  renderLoading(username);
  try {
    const data = await fetchWrapped(username);
    if (token !== startToken) return; // cancelled or superseded
    const withReceipts: WrappedData =
      importedReceipts.length > 0 ? { ...data, receipts: importedReceipts } : data;
    const url = new URL(window.location.href);
    url.searchParams.set('u', withReceipts.username);
    window.history.replaceState(null, '', url);
    renderStory(withReceipts, 0);
  } catch (err) {
    if (token !== startToken) return;
    const message =
      err instanceof WrappedFetchError && err.code === 'not-found'
        ? `GitHub has no public account called "${cleanUsername(username)}". Check the spelling and try again.`
        : err instanceof WrappedFetchError && err.code === 'rate-limited'
          ? 'The GitHub API is rate-limiting this network right now (60 requests/hour without a key). Wait a few minutes, or open the sample story — it runs on a bundled real snapshot.'
          : 'The live fetch could not reach GitHub. Check your connection and try again, or open the sample story.';
    renderIntro(message);
  }
}

const params = new URLSearchParams(window.location.search);
const initialUser = params.get('u');
if (initialUser) {
  void startStory(initialUser);
} else {
  renderIntro();
}
