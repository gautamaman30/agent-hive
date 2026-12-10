import { durationNode, element, panel, reconcile, setText } from '../dom.js';
import { formatCost, formatTokens, plural, providerLabel, roleName, SESSION_STATUS_LABELS, shortName } from '../format.js';

const COLUMNS = ['Role', 'Agent', 'Model', 'Session', 'Duration', 'Tokens', 'Cost', 'Status'];
const STATUS_CLASS = { running: 'running', completed: 'completed', failed: 'blocked', interrupted: 'interrupted' };

export function sessionsData(run) {
  return { sessions: run.sessions ?? [] };
}

// Use launch metadata because a provider session ID can arrive late or be reused.
function keyedRows(sessions) {
  const seen = new Map();
  return sessions.map(session => {
    const base = JSON.stringify([session.startedAt, session.role, session.engineer, session.workstream, session.assignment]);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { key: `${base}#${count}`, session };
  });
}

function usageTitle(usage) {
  if (!usage) return '';
  return [['inputTokens', 'input'], ['outputTokens', 'output'], ['cacheReadTokens', 'cache read'], ['cacheCreationTokens', 'cache write']]
    .filter(([key]) => Number.isFinite(usage[key]))
    .map(([key, label]) => `${label} ${usage[key].toLocaleString()}`).join(' · ');
}

function SessionRow({ session }) {
  const row = element('tr', undefined, 'session-row ' + (STATUS_CLASS[session.status] ?? 'queued'));
  const role = element('th');
  role.scope = 'row';
  role.append(element('span', roleName(session.role), 'session-role'));
  const identity = [session.engineer == null ? '' : `Engineer #${session.engineer}`, session.workstream].filter(Boolean).join(' · ');
  if (identity) {
    const scope = element('span', identity, 'session-assignment');
    scope.title = identity;
    role.append(scope);
  }
  if (session.assignment) {
    const assignment = element('span', shortName(session.assignment), 'session-assignment');
    assignment.title = session.assignment;
    role.append(assignment);
  }

  const model = element('td');
  model.append(element('code', session.model || 'unknown', session.model && session.model !== 'unknown' ? '' : 'muted'));

  const id = element('td');
  if (session.id) {
    const code = element('code', session.id.length > 12 ? session.id.slice(0, 8) + '…' : session.id);
    code.title = session.id;
    id.append(code);
  } else id.textContent = '—';

  const duration = element('td', undefined, 'num');
  // Running sessions count up live; a session whose worker died has no end time to measure to.
  if (session.status === 'running') duration.append(durationNode(session.startedAt));
  else if (session.endedAt) duration.append(durationNode(session.startedAt, session.endedAt));
  else duration.textContent = '—';

  const tokens = element('td', formatTokens(session.usage?.totalTokens), 'num');
  tokens.title = usageTitle(session.usage);
  const cost = element('td', formatCost(session.costUsd), 'num');

  const status = element('td');
  status.append(element('span', SESSION_STATUS_LABELS[session.status] ?? String(session.status ?? 'Unknown'),
    'badge ' + (STATUS_CLASS[session.status] ?? 'queued')));
  if (session.error) {
    const error = element('span', session.error, 'session-error');
    error.title = session.error;
    status.append(error);
  }

  row.append(role, element('td', providerLabel(session.provider)), model, id, duration, tokens, cost, status);
  return row;
}

function Table() {
  const wrap = element('div', undefined, 'table-scroll');
  wrap.tabIndex = 0; // scrolls sideways on narrow screens
  wrap.dataset.focusKey = 'sessions-table';
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-labelledby', 'sessions-caption');
  const table = element('table', undefined, 'sessions-table');
  const caption = element('caption', 'Worker sessions, one row per CLI launch', 'visually-hidden');
  caption.id = 'sessions-caption';
  const head = element('thead');
  const headRow = element('tr');
  for (const column of COLUMNS) {
    const cell = element('th', column, ['Duration', 'Tokens', 'Cost'].includes(column) ? 'num' : '');
    cell.scope = 'col';
    headRow.append(cell);
  }
  head.append(headRow);
  table.append(caption, head, element('tbody'));
  wrap.append(table);
  return wrap;
}

function meta(sessions) {
  const running = sessions.filter(session => session.status === 'running').length;
  return sessions.length ? plural(sessions.length, 'session') + (running ? ` · ${running} running` : '') : 'None recorded';
}

export function SessionsPanel(data) {
  return updateSessionsPanel(panel('panel:sessions', 'Sessions', '', [], true), data);
}

// Updates in place so the panel, its scroll position and focus survive polls; only changed rows are rebuilt.
export function updateSessionsPanel(details, { sessions }) {
  setText(details.querySelector('.panel-meta'), meta(sessions));
  const body = details.querySelector('.card-body');
  if (!sessions.length) {
    if (!body.querySelector('.empty-note')) body.replaceChildren(element('p', 'No worker sessions were recorded for this run.', 'empty-note'));
    return details;
  }
  let wrap = body.querySelector('.table-scroll');
  if (!wrap) { wrap = Table(); body.replaceChildren(wrap); }
  // Reconcile the tbody only: the caption and header row are not keyed.
  reconcile(wrap.querySelector('tbody'), keyedRows(sessions), {
    key: entry => entry.key,
    sig: entry => JSON.stringify(entry.session),
    build: SessionRow,
  });
  return details;
}
