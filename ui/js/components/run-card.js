import { element, setText, statusPill } from '../dom.js';
import { plural, providerLabel, relativeTime, runTitle } from '../format.js';

export function RunCard() {
  const item = element('li');
  const link = element('a', undefined, 'run-card');
  const top = element('div', undefined, 'run-card-top');
  top.append(element('span'), element('span', undefined, 'provider-label'));
  const meta = element('div', undefined, 'run-card-meta');
  meta.append(element('span', undefined, 'run-card-folder'), element('span', undefined, 'run-card-sessions'),
    element('time', undefined, 'run-card-time'));
  link.append(top, element('span', undefined, 'run-card-title'), meta);
  item.append(link);
  return item;
}

export function updateRunCard(item, run, { selected, roving }) {
  const link = item.firstElementChild;
  const [top, title, meta] = link.children;
  link.href = '#' + run.id;
  link.dataset.runId = run.id;
  link.dataset.focusKey = 'run:' + run.id;
  link.title = run.objective ?? '';
  link.tabIndex = roving ? 0 : -1;
  if (selected) link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
  top.firstElementChild.replaceWith(statusPill(run.status));
  setText(top.lastElementChild, providerLabel(run.provider));
  setText(title, run.title || runTitle(run.objective));
  const [folder, sessions, time] = meta.children;
  // The API only sends the folder name; the full path never reaches the list.
  setText(folder, run.cwdName || '—');
  folder.title = run.cwdName ?? '';
  const count = Number.isSafeInteger(run.sessionCount) ? run.sessionCount : 0;
  setText(sessions, plural(count, 'session'));
  time.dateTime = run.updatedAt ?? '';
  time.dataset.relative = run.updatedAt ?? '';
  setText(time, relativeTime(run.updatedAt));
  return item;
}
