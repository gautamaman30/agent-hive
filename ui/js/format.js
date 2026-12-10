// Pure helpers: no DOM access, safe to import from Node tests.

export const STAGES = [['plan', 'Plan'], ['implement', 'Implement'], ['verify', 'Verify'], ['review', 'Review']];
export const STATUS_LABELS = { queued: 'Queued', running: 'Running', completed: 'Completed', blocked: 'Blocked', interrupted: 'Interrupted' };
export const SESSION_STATUS_LABELS = { running: 'Running', completed: 'Completed', failed: 'Failed', interrupted: 'Interrupted' };
export const ROLE_NAMES = {
  plan: 'Planning Engineer',
  research: 'Research Engineer',
  design: 'Design Engineer',
  implement: 'Implementation Engineer',
  testing: 'Testing Engineer',
  review: 'Review Engineer',
  specialist: 'Specialist',
};

export function roleName(role) {
  return Object.hasOwn(ROLE_NAMES, role) ? ROLE_NAMES[role] : String(role ?? 'Worker');
}

export function relativeTime(iso, now = Date.now()) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '—';
  const seconds = Math.round((now - time) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(time).toLocaleDateString();
}

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function basename(path) {
  return String(path ?? '').split(/[\\/]+/).filter(Boolean).at(-1) ?? '';
}

export function providerLabel(provider) {
  return provider === 'codex' ? 'Codex' : provider === 'claude' ? 'Claude Code' : String(provider ?? 'Unknown agent');
}

export const statusClass = status => Object.hasOwn(STATUS_LABELS, status) ? status : 'queued';
export const statusLabel = status => Object.hasOwn(STATUS_LABELS, status) ? STATUS_LABELS[status] : String(status ?? 'Unknown');
export const commandText = command => Array.isArray(command) ? command.join(' ') : String(command ?? '');
export const passed = result => result?.code === 0;
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function stageState(run, stage) {
  const order = STAGES.map(([key]) => key);
  const current = Math.max(order.indexOf(run.stage), 0);
  const index = order.indexOf(stage);
  if (run.status === 'completed' || index < current) return 'done';
  if (index > current) return 'pending';
  return run.status === 'blocked' || run.status === 'interrupted' ? 'failed' : 'current';
}

// Failed checks first; the sort is stable and keeps the original index for keys.
export function sortChecks(results) {
  return results.map((result, index) => ({ result, index }))
    .sort((a, b) => Number(passed(a.result)) - Number(passed(b.result)));
}

export function parseDiffLines(text) {
  return String(text ?? '').split('\n').map(line => {
    let kind = 'context';
    if (line.startsWith('diff --git') || line.startsWith('+++ ') || line.startsWith('--- ') ||
      line.startsWith('index ') || line === '+++' || line === '---') kind = 'meta';
    else if (line.startsWith('@@')) kind = 'hunk';
    else if (line.startsWith('+')) kind = 'add';
    else if (line.startsWith('-')) kind = 'del';
    return { line, kind };
  });
}

export function diffFiles(lines) {
  const files = [];
  let file = null;
  for (const { line, kind } of lines) {
    if (line.startsWith('diff --git')) {
      file = { name: / b\/(.+)$/.exec(line)?.[1] ?? line.slice(11), add: 0, del: 0 };
      files.push(file);
    } else if (file && kind === 'add') file.add++;
    else if (file && kind === 'del') file.del++;
  }
  return files;
}

// Suffix repeated names (#2, #3, …) so keys stay unique.
export function uniqueKeys(names) {
  const seen = new Map();
  return names.map(name => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name}#${count}`;
  });
}

export function shortName(assignment) {
  const text = String(assignment ?? '');
  const colon = text.indexOf(':');
  const name = colon > 0 && colon <= 60 ? text.slice(0, colon) : text;
  return name.length > 70 ? name.slice(0, 67) + '…' : name;
}

/* ---------- Run titles (mirror of src/title.ts; a test checks both agree) ---------- */

const LABEL = /^(?:#{1,6}\s+)?(?:objective|task|goal)\s*:\s*/i;
const SENTENCE_END = /[.!?](?=\s*$|\s+[\p{Lu}\p{N}"'“‘(\[])/gu;
const TRAILING = /[\s.,;:\-–—(\[{/\\]+$/u;

function graphemes(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), part => part.segment);
  }
  return Array.from(text);
}

export function runTitle(objective, max = 70) {
  const lines = String(objective ?? '').split(/\r\n|\r|\n/);
  let text = '';
  for (const line of lines) {
    text = line.replace(/\s+/g, ' ').trim().replace(LABEL, '').replace(/^#{1,6}\s+/, '').trim();
    if (text) break;
  }
  for (const match of text.matchAll(SENTENCE_END)) {
    const sentence = text.slice(0, match.index);
    if (/\s/.test(sentence.trim())) { text = match[0] === '.' ? sentence : sentence + match[0]; break; }
  }
  text = text.replace(TRAILING, '');
  const parts = graphemes(text);
  if (parts.length > max) {
    const head = parts.slice(0, max).join('');
    const space = head.lastIndexOf(' ');
    text = (space > 0 ? head.slice(0, space) : graphemes(head).slice(0, max - 1).join('')).replace(TRAILING, '') + '…';
  }
  return text && text !== '…' ? text : 'Untitled run';
}

/* ---------- Sessions ---------- */

export function formatTokens(count) {
  if (!Number.isFinite(count) || count < 0) return '—';
  if (count < 1000) return String(count);
  if (count < 1_000_000) return `${(count / 1000).toFixed(count < 10_000 ? 1 : 0).replace(/\.0$/, '')}k`;
  return `${(count / 1_000_000).toFixed(count < 10_000_000 ? 2 : 1).replace(/\.?0+$/, '')}M`;
}

export function formatCost(usd) {
  if (!Number.isFinite(usd) || usd < 0) return '—';
  if (usd === 0) return '$0';
  if (usd < 0.01) return '<$0.01';
  return `$${usd.toFixed(usd < 100 ? 2 : 0)}`;
}

/** Totals over the sessions that reported a value; `partial` means some sessions did not report one. */
export function sessionTotals(sessions) {
  let tokens = 0, tokenCount = 0, cost = 0, costCount = 0;
  for (const session of sessions) {
    const total = session?.usage?.totalTokens;
    if (Number.isFinite(total)) { tokens += total; tokenCount++; }
    if (Number.isFinite(session?.costUsd)) { cost += session.costUsd; costCount++; }
  }
  return {
    tokens: tokenCount ? tokens : null,
    tokensPartial: tokenCount > 0 && tokenCount < sessions.length,
    cost: costCount ? cost : null,
    costPartial: costCount > 0 && costCount < sessions.length,
  };
}

/** Distinct models in launch order, hiding 'unknown' when a real model was reported. */
export function sessionModels(sessions) {
  const models = [...new Set(sessions.map(session => String(session?.model ?? 'unknown')))];
  const known = models.filter(model => model !== 'unknown');
  return known.length ? known : models;
}

export function sessionDuration(session, now = Date.now()) {
  const start = Date.parse(session?.startedAt);
  const end = session?.endedAt ? Date.parse(session.endedAt) : now;
  return end - start;
}
