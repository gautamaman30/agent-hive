import { disclosure, durationNode, element, glyph, hidden, relativeTimeNode, statusPill } from '../dom.js';
import { basename, providerLabel } from '../format.js';

function metaItem(label, content, className = '') {
  const item = element('span', undefined, 'meta-item ' + className);
  item.append(hidden(label + ': '), ...[content].flat());
  return item;
}

export function RunHeader({ title, objective, provider, cwd, status, startedAt, endedAt, models, action }) {
  const header = element('header', undefined, 'run-header');
  const heading = element('h1', title);
  heading.id = 'run-title';
  heading.tabIndex = -1;
  heading.dataset.focusKey = 'run-title';

  const meta = element('div', undefined, 'run-meta');
  const items = [statusPill(status), metaItem('Agent', providerLabel(provider), 'provider-chip')];
  if (models.length) {
    const label = models.length === 1 && models[0] === 'unknown' ? 'model unknown' : models.join(', ');
    const node = metaItem(models.length === 1 ? 'Model' : 'Models', label, 'model');
    node.title = models.join(', ');
    items.push(node);
  }
  // Only the folder name is shown; the full path is available as a tooltip.
  const folder = metaItem('Project folder', basename(cwd) || '—', 'folder');
  folder.title = cwd ?? '';
  items.push(folder);
  if (startedAt) {
    const started = element('span', undefined, 'meta-item');
    started.append(relativeTimeNode(startedAt, 'Started '));
    items.push(started);
    const duration = metaItem('Duration', durationNode(startedAt, endedAt), 'duration');
    if (!endedAt) duration.append(element('span', ' (live)', 'live'));
    items.push(duration);
  }
  items.forEach((item, index) => meta.append(...(index ? [glyph('·', 'sep'), item] : [item])));
  header.append(heading, meta);

  const controls = element('div', undefined, 'run-actions');
  const actions = status === 'running' || status === 'queued'
    ? [['stop', 'Stop']]
    : status === 'completed' ? [['restart', 'Run again']] : [['resume', 'Resume'], ['restart', 'Run again']];
  for (const [name, label] of actions) {
    const button = element('button', label, 'button');
    button.type = 'button';
    button.dataset.runAction = name;
    button.dataset.focusKey = 'run-action-' + name;
    if (action?.pending) button.setAttribute('aria-disabled', 'true');
    controls.append(button);
  }
  if (action?.message) controls.append(element('span', action.message, 'run-action-message'));
  header.append(controls);

  const full = String(objective ?? '').trim();
  if (full && full !== title) {
    const text = element('p', full, 'preserve');
    text.tabIndex = 0; // scrollable, so keyboard users need to reach it
    text.dataset.focusKey = 'objective-text';
    text.setAttribute('aria-label', 'Full objective');
    header.append(disclosure('objective', ['Show full objective'], text, { className: 'disclosure objective-full' }));
  }
  return header;
}

export function Callout({ status, explanation }) {
  const tone = status === 'blocked' ? 'danger' : status === 'interrupted' ? 'warning' : 'info';
  const box = element('div', undefined, 'callout ' + tone);
  const text = element('div');
  const heading = { blocked: 'Run blocked', interrupted: 'Run interrupted' }[status] ?? 'Note';
  text.append(element('strong', heading), element('p', explanation || 'No explanation was recorded.', 'preserve'));
  box.append(glyph('!', 'callout-icon'), text);
  return box;
}
