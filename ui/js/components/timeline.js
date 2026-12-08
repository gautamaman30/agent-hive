import { element, icon, panel, reconcile, setText } from '../dom.js';
import { plural, STAGES } from '../format.js';
import { uiFor } from '../state.js';

function eventKind(event) {
  if (/^(failed|blocked|error|interrupted)/i.test(event.message)) return 'failure';
  if (/^(passed|completed)/i.test(event.message)) return 'success';
  return 'neutral';
}

function EventItem(event) {
  const kind = eventKind(event);
  const item = element('li', undefined, 'event ' + kind);
  const badge = element('span', undefined, 'event-icon');
  badge.append(icon(kind === 'neutral' ? event.stage : kind));
  const content = element('div');
  const head = element('div', undefined, 'event-head');
  const date = new Date(event.at);
  const sameDay = date.toDateString() === new Date().toDateString();
  const time = element('time', sameDay ? date.toLocaleTimeString() : date.toLocaleString());
  time.dateTime = event.at;
  head.append(time, element('span', STAGES.find(([key]) => key === event.stage)?.[1] ?? event.stage ?? '', 'event-stage'));
  content.append(head, element('p', event.message, 'event-message'));
  item.append(badge, content);
  return item;
}

export function Timeline(data) {
  const list = element('ol', undefined, 'timeline');
  list.tabIndex = 0;
  list.dataset.focusKey = 'timeline';
  list.setAttribute('aria-label', 'Event timeline');
  list.addEventListener('scroll', () => {
    // A closed panel has no layout; ignore the scroll events that produces.
    if (list.clientHeight) uiFor(data.id).stick = list.scrollTop + list.clientHeight >= list.scrollHeight - 24;
  }, { passive: true });
  const details = panel('panel:timeline', 'Activity', '', [list]);
  // The list has no height while closed, so jump to the newest entry when it is opened.
  details.addEventListener('toggle', () => {
    if (details.open && uiFor(data.id).stick) list.scrollTop = list.scrollHeight;
  });
  return updateTimeline(details, data, true);
}

export function updateTimeline(details, data, initial = false) {
  const list = details.querySelector('.timeline');
  const ui = uiFor(data.id);
  setText(details.querySelector('.panel-meta'), plural(data.events.length, 'event'));
  let anchor = null;
  if (!initial && !ui.stick && list.clientHeight) {
    anchor = [...list.children].find(node => node.offsetTop + node.offsetHeight > list.scrollTop) ?? null;
  }
  const anchorOffset = anchor ? anchor.offsetTop - list.scrollTop : 0;
  const seen = new Map();
  reconcile(list, data.events.map(event => {
    const count = (seen.get(event.at) ?? 0) + 1;
    seen.set(event.at, count);
    return { event, key: `${event.at}|${count}` };
  }), { key: entry => entry.key, sig: entry => JSON.stringify(entry.event), build: entry => EventItem(entry.event) });
  // Stick to the newest entry while following (or on first render); otherwise keep the user's place.
  const stickToEnd = initial || (ui.stick && data.running);
  requestAnimationFrame(() => {
    if (stickToEnd) list.scrollTop = list.scrollHeight;
    else if (anchor?.isConnected) list.scrollTop = anchor.offsetTop - anchorOffset;
  });
  return details;
}
