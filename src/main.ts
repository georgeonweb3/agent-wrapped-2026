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
    const username = input.value.trim();
    if (username) void startStory(username);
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
  input.focus();
}

async function applyReceiptFile(file: File): Promise<void> {
  const text = await file.text();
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
  body.append(el('h2', undefined, `Wrapping @${username.replace(/^@/, '')}…`));
  const status = el('p');
  status.append(el('span', 'loading-dot'), document.createTextNode('Fetching a year of public GitHub data.'));
  body.append(status);
  body.append(
    el('p', 'fineprint', 'Profile, repos, languages and 2026 commits — straight from the GitHub API to your browser.'),
  );
  frame.append(body);
  app.append(frame);
}

function renderStory(data: WrappedData, index: number): void {
  currentData = data;
  const screens = buildScreens();
  const clamped = Math.max(0, Math.min(index, screens.length - 1));
  currentIndex = clamped;
  app.replaceChildren();
  const { frame, body } = storyFrame(screens.length, clamped);
  screens[clamped].render(body, data);

  const zones = el('div', 'tap-zones');
  const backZone = el('button');
  backZone.type = 'button';
  backZone.setAttribute('aria-label', 'Previous screen');
  backZone.addEventListener('click', () => {
    if (clamped > 0) renderStory(data, clamped - 1);
  });
  const nextZone = el('button');
  nextZone.type = 'button';
  nextZone.setAttribute('aria-label', 'Next screen');
  nextZone.addEventListener('click', () => {
    if (clamped < screens.length - 1) renderStory(data, clamped + 1);
  });
  zones.append(backZone, nextZone);
  frame.append(zones);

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

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight' && clamped < screens.length - 1) {
      cleanup();
      renderStory(data, clamped + 1);
    } else if (event.key === 'ArrowLeft' && clamped > 0) {
      cleanup();
      renderStory(data, clamped - 1);
    }
  };
  const cleanup = () => window.removeEventListener('keydown', onKey);
  window.addEventListener('keydown', onKey);
  next.addEventListener('click', cleanup);
  back.addEventListener('click', cleanup);
}

async function startStory(username: string): Promise<void> {
  renderLoading(username);
  try {
    const data = await fetchWrapped(username);
    const withReceipts: WrappedData =
      importedReceipts.length > 0 ? { ...data, receipts: importedReceipts } : data;
    const url = new URL(window.location.href);
    url.searchParams.set('u', withReceipts.username);
    window.history.replaceState(null, '', url);
    renderStory(withReceipts, 0);
  } catch (err) {
    const message =
      err instanceof WrappedFetchError && err.code === 'not-found'
        ? `GitHub has no public account called "${username.replace(/^@/, '')}". Check the spelling and try again.`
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
