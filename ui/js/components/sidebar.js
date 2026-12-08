import { requestedId } from '../api.js';
import { preserveFocus, reconcile, setText } from '../dom.js';
import { providerLabel, runTitle, statusLabel } from '../format.js';
import { state } from '../state.js';
import { RunCard, updateRunCard } from './run-card.js';

const $ = id => document.getElementById(id);
let runList, runsEmpty, runCount, search, filters, sidebar, sidebarToggle, backdrop, narrow;

export function visibleRuns() {
  const query = state.query.trim().toLowerCase();
  return state.runs.filter(run => (state.filter === 'all' || run.status === state.filter) &&
    (!query || [run.objective, run.title ?? runTitle(run.objective), run.cwdName, providerLabel(run.provider), run.status]
      .some(value => String(value ?? '').toLowerCase().includes(query))));
}

export function renderSidebar() {
  const runs = visibleRuns();
  for (const chip of filters.querySelectorAll('.chip')) {
    const filter = chip.dataset.filter;
    const count = filter === 'all' ? state.runs.length : state.runs.filter(run => run.status === filter).length;
    setText(chip.querySelector('.chip-count'), state.loaded ? String(count) : '');
    chip.setAttribute('aria-pressed', String(filter === state.filter));
  }
  setText(runCount, runs.length === state.runs.length ? String(runs.length) : `${runs.length} of ${state.runs.length}`);
  const ids = runs.map(run => run.id);
  if (!ids.includes(state.rovingId)) state.rovingId = ids.includes(state.selectedId) ? state.selectedId : ids[0] ?? null;
  const flags = run => ({ selected: run.id === state.selectedId, roving: run.id === state.rovingId });
  preserveFocus(() => reconcile(runList, runs, {
    key: run => run.id,
    sig: run => JSON.stringify([run, run.id === state.selectedId, run.id === state.rovingId]),
    build: run => updateRunCard(RunCard(), run, flags(run)),
    update: (node, run) => updateRunCard(node, run, flags(run)),
  }));
  let message = '';
  if (state.loaded && !state.runs.length) message = 'No runs yet.';
  else if (state.loaded && !runs.length) {
    message = state.query.trim()
      ? `No runs match “${state.query.trim()}”${state.filter === 'all' ? '' : ' in ' + statusLabel(state.filter).toLowerCase()}.`
      : `No ${statusLabel(state.filter).toLowerCase()} runs.`;
  }
  setText(runsEmpty, message);
  runsEmpty.hidden = !message;
}

/** After the first load, bring the selected card into view in the run list. */
export function revealSelected() {
  runList.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
}

function setRoving(id) {
  state.rovingId = id;
  for (const link of runList.querySelectorAll('.run-card')) link.tabIndex = link.dataset.runId === id ? 0 : -1;
}

/* ---------- Drawer (narrow screens) ---------- */

export function setDrawer(open, { focus = false } = {}) {
  const wasOpen = sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  sidebarToggle.setAttribute('aria-expanded', String(open));
  setText(sidebarToggle.querySelector('.visually-hidden'), open ? 'Hide runs' : 'Show runs');
  backdrop.hidden = !open;
  if (open && focus) (runList.querySelector('.run-card[tabindex="0"]') ?? search).focus();
  if (!open && wasOpen && narrow.matches && sidebar.contains(document.activeElement)) sidebarToggle.focus();
}

export function initSidebar() {
  runList = $('runs');
  runsEmpty = $('runs-empty');
  runCount = $('run-count');
  search = $('search');
  filters = $('filters');
  sidebar = $('sidebar');
  sidebarToggle = $('sidebar-toggle');
  backdrop = $('backdrop');
  narrow = window.matchMedia('(max-width: 860px)');
  state.query = search.value;

  runList.addEventListener('keydown', event => {
    const card = event.target.closest('.run-card');
    if (!card) return;
    const cards = [...runList.querySelectorAll('.run-card')];
    const index = cards.indexOf(card);
    let next;
    if (event.key === 'ArrowDown') next = cards[Math.min(index + 1, cards.length - 1)];
    else if (event.key === 'ArrowUp') next = cards[Math.max(index - 1, 0)];
    else if (event.key === 'Home') next = cards[0];
    else if (event.key === 'End') next = cards.at(-1);
    else if (event.key === ' ') { event.preventDefault(); card.click(); return; }
    else return;
    event.preventDefault();
    setRoving(next.dataset.runId);
    next.focus();
  });
  runList.addEventListener('focusin', event => {
    const card = event.target.closest('.run-card');
    if (card && card.dataset.runId !== state.rovingId) setRoving(card.dataset.runId);
  });
  runList.addEventListener('click', event => {
    const card = event.target.closest('.run-card');
    if (card && card.dataset.runId === requestedId()) setDrawer(false);
  });
  search.addEventListener('input', () => {
    state.query = search.value;
    renderSidebar();
  });
  filters.addEventListener('click', event => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    state.filter = chip.dataset.filter;
    renderSidebar();
  });

  sidebarToggle.addEventListener('click', () => setDrawer(!sidebar.classList.contains('open'), { focus: true }));
  backdrop.addEventListener('click', () => setDrawer(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sidebar.classList.contains('open')) {
      setDrawer(false);
      sidebarToggle.focus();
    }
  });
  narrow.addEventListener('change', () => { if (!narrow.matches) setDrawer(false); });
  $('skip-link').addEventListener('click', event => {
    event.preventDefault();
    setDrawer(false);
    $('main').focus();
  });
}
