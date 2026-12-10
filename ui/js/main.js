// Agent Hive dashboard entry point. Vanilla ES modules, no build step, no dependencies.
// Rule: run-derived text only reaches the DOM through textContent or attribute setters.

import { fetchJson, requestedId } from './api.js';
import {
  announce, captureAnchor, captureInnerScroll, element, harvestOpen, preserveFocus, reconcile,
  restoreAnchor, restoreInnerScroll, setText, tickClocks,
} from './dom.js';
import { runTitle, sessionModels, statusLabel } from './format.js';
import { POLL_MS, state, uiFor, withUi } from './state.js';
import { AttemptsPanel, ChecksCard, TestingPanel, updateChecksCard, updateTestingPanel } from './components/checks.js';
import { BaselinePanel, ChangesPanel } from './components/diff.js';
import { HandoffsPanel, updateHandoffsPanel } from './components/handoffs.js';
import { Callout, RunHeader } from './components/run-header.js';
import { SessionsPanel, sessionsData, updateSessionsPanel } from './components/sessions.js';
import { initSidebar, renderSidebar, revealSelected, setDrawer, visibleRuns } from './components/sidebar.js';
import { EmptyState, ErrorState, NotFoundState } from './components/states.js';
import { SummaryRow, summaryData } from './components/stats.js';
import { Stepper } from './components/stepper.js';
import { PlanPanel, TeamPanel, teamData, updateTeamPanel } from './components/team.js';
import { Timeline, updateTimeline } from './components/timeline.js';
import { VerdictCard } from './components/verdict.js';

const view = document.getElementById('view');
const banner = document.getElementById('banner');
const actions = new Map();

/* ---------- Regions ---------- */

function region(key, data, build, update) {
  return { key, data, build, update };
}

const regionOptions = {
  key: item => item.key,
  sig: item => JSON.stringify(item.data),
  build: item => item.build(item.data),
  update: (node, item) => item.update ? item.update(node, item.data) : item.build(item.data),
};

// Each region's data holds only what it renders, so a poll rebuilds just the regions whose data changed.
// Clocks (durations, relative times) are not part of any data; tickClocks updates them in place.
function detailRegions(run) {
  const events = run.events ?? [];
  const sessions = run.sessions ?? [];
  const top = [region('header', {
    title: runTitle(run.objective), objective: run.objective, provider: run.provider, cwd: run.cwd, status: run.status,
    startedAt: events[0]?.at ?? null,
    endedAt: run.status === 'running' ? null : events.at(-1)?.at ?? run.updatedAt ?? null,
    models: sessionModels(sessions),
    action: actions.get(run.id),
  }, RunHeader)];
  if (run.explanation || run.status === 'blocked' || run.status === 'interrupted') {
    top.push(region('callout', { status: run.status, explanation: run.explanation }, Callout));
  }
  top.push(region('summary', summaryData(run), SummaryRow), region('stepper', { status: run.status, stage: run.stage }, Stepper));

  const body = [region('checks', {
    results: run.results ?? [], attempts: run.attempts ?? 0, verifying: run.status === 'running' && run.stage === 'verify',
    automatic: run.discoverChecks === true,
  }, ChecksCard, updateChecksCard)];
  if (run.testing) body.push(region('testing', run.testing, TestingPanel, updateTestingPanel));
  if (run.review || run.plan) {
    body.push(region('verdict', {
      review: run.review ?? null, criteria: run.plan?.criteria ?? [],
      stale: Boolean(run.review) && run.status === 'running' && run.stage !== 'review',
    }, VerdictCard));
  }
  body.push(region('sessions', sessionsData(run), SessionsPanel, updateSessionsPanel));
  if (run.messages?.length) body.push(region('handoffs', run.messages, HandoffsPanel, updateHandoffsPanel));
  // Secondary detail: collapsed by default, opened state remembered per run.
  if (run.components?.length || run.changes || run.implementation) {
    body.push(region('changes', { components: run.components ?? [], changes: run.changes ?? '', implementation: run.implementation ?? '' }, ChangesPanel));
  }
  if (run.plan) body.push(region('plan', { steps: run.plan.steps ?? [], skills: run.plan.skills ?? [] }, PlanPanel));
  if (sessions.length || run.plan || run.assignments?.length) body.push(region('team', teamData(run), TeamPanel, updateTeamPanel));
  const previous = (run.history ?? []).filter(attempt => attempt.attempt !== run.attempts);
  if (previous.length) body.push(region('attempts', { attempts: previous }, AttemptsPanel));
  if (run.baseline) body.push(region('baseline', { baseline: run.baseline }, BaselinePanel));
  body.push(region('timeline', { id: run.id, running: run.status === 'running', events }, Timeline, updateTimeline));
  return { top, body };
}

function DetailShell(id) {
  const root = element('article', undefined, 'run-view');
  root.dataset.runId = id;
  root.setAttribute('aria-labelledby', 'run-title');
  root.append(element('div', undefined, 'detail-top'), element('div', undefined, 'detail-body'));
  return root;
}

function showState(key, build) {
  if (view.dataset.state === key) return;
  if (state.detail) uiFor(state.detail.id).scrollY = window.scrollY;
  state.detail = null;
  view.dataset.state = key;
  preserveFocus(() => view.replaceChildren(build()));
  document.title = 'Agent Hive';
}

function renderDetail(run, version) {
  let root = view.firstElementChild;
  const same = view.dataset.state === 'detail' && root?.dataset.runId === run.id;
  const previousStatus = state.detail?.id === run.id ? state.detail.status : null;
  if (!same) {
    if (state.detail) {
      const previousUi = uiFor(state.detail.id);
      previousUi.scrollY = window.scrollY;
      if (root) harvestOpen(root, previousUi);
    }
    root = DetailShell(run.id);
    view.dataset.state = 'detail';
    preserveFocus(() => view.replaceChildren(root));
  }
  const ui = uiFor(run.id);
  if (same) harvestOpen(root, ui);
  const regions = detailRegions(run);
  const anchor = same ? captureAnchor(root) : null;
  const innerScroll = same ? captureInnerScroll(root) : new Map();
  withUi(ui, () => preserveFocus(() => {
    reconcile(root.querySelector('.detail-top'), regions.top, regionOptions);
    reconcile(root.querySelector('.detail-body'), regions.body, regionOptions);
  }));
  restoreInnerScroll(root, innerScroll);
  if (same) restoreAnchor(anchor);
  else window.scrollTo(0, ui.scrollY);
  if (previousStatus && previousStatus !== run.status) announce(`Run ${statusLabel(run.status).toLowerCase()}`);
  state.detail = { id: run.id, version, status: run.status };
  document.title = `${statusLabel(run.status)} · ${runTitle(run.objective, 48)} — Agent Hive`;
}

// Remember open/closed panels per run; 'toggle' does not bubble, so listen in the capture phase.
view.addEventListener('toggle', event => {
  const details = event.target;
  const id = details.closest?.('[data-run-id]')?.dataset.runId;
  if (details instanceof HTMLDetailsElement && details.dataset.key && id) uiFor(id).open.set(details.dataset.key, details.open);
}, true);

/* ---------- Data loading ---------- */

function showFailure() {
  // Nothing good rendered yet: show the full error state. Otherwise keep the last good content.
  if (!view.dataset.state || view.dataset.state === 'error') { showState('error', () => ErrorState(refresh)); return; }
  setText(banner, 'Lost connection to the dashboard server. Showing the last update; retrying automatically.');
}

function clearFailure() {
  if (banner.textContent) {
    banner.textContent = '';
    announce('Reconnected to the dashboard server');
  }
}

async function load() {
  tickClocks();
  const requested = requestedId();
  let runs;
  try {
    runs = await fetchJson('/api/runs');
  } catch {
    showFailure();
    return;
  }
  const firstLoad = !state.loaded;
  state.runs = Array.isArray(runs) ? runs : [];
  state.loaded = true;
  let id = null;
  if (requested) id = state.runs.some(run => run.id === requested) ? requested : null;
  else if (state.runs.some(run => run.id === state.selectedId)) id = state.selectedId;
  else id = (visibleRuns()[0] ?? state.runs[0])?.id ?? null;
  state.selectedId = id;
  renderSidebar();
  if (firstLoad) revealSelected();

  if (!state.runs.length) { clearFailure(); showState('empty', EmptyState); return; }
  if (!id) { clearFailure(); showState('missing:' + requested, () => NotFoundState(requested, state.runs[0]?.id)); return; }

  let run;
  try {
    run = await fetchJson('/api/runs/' + encodeURIComponent(id));
  } catch {
    showFailure();
    return;
  }
  if (requestedId() !== requested) return; // selection changed mid-flight; the queued refresh handles it
  clearFailure();
  const action = actions.get(run.id);
  if (action && !action.pending && action.status !== run.status) actions.delete(run.id);
  const version = JSON.stringify([run, actions.get(run.id)]);
  if (view.dataset.state === 'detail' && state.detail?.id === run.id && state.detail.version === version) {
    tickClocks();
    return;
  }
  renderDetail(run, version);
  tickClocks();
}

let inFlight = false;
let queued = false;

async function refresh() {
  if (inFlight) { queued = true; return; }
  inFlight = true;
  try {
    await load();
  } finally {
    inFlight = false;
    if (queued) { queued = false; refresh(); }
  }
}

initSidebar();
view.addEventListener('click', async event => {
  const button = event.target.closest('button[data-run-action]');
  const id = button?.closest('[data-run-id]')?.dataset.runId;
  if (!id || actions.get(id)?.pending) return;
  const name = button.dataset.runAction;
  const status = state.detail.status;
  const controls = button.parentElement.querySelectorAll('button');
  actions.set(id, { pending: true, status });
  for (const control of controls) control.setAttribute('aria-disabled', 'true');
  try {
    const result = await fetchJson(`/api/runs/${encodeURIComponent(id)}/${name}`, 'POST');
    if (name === 'restart') {
      actions.delete(id);
      if (state.selectedId === id && (!requestedId() || requestedId() === id)) {
        location.hash = encodeURIComponent(result.id);
      }
      announce('New run queued');
    } else {
      const message = name === 'stop'
        ? (result.stopRequested ? 'Stop requested.' : 'The run is already inactive.')
        : (result.resumeRequested ? 'Resume requested.' : 'The run is already active or complete.');
      actions.set(id, { status, message });
      announce(message);
    }
  } catch (error) {
    const message = error.message;
    actions.set(id, { status, message });
    announce(message);
  } finally {
    for (const control of controls) control.removeAttribute('aria-disabled');
    refresh();
  }
});
window.addEventListener('hashchange', () => {
  setDrawer(false);
  refresh();
});
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
refresh();
setInterval(refresh, POLL_MS);
