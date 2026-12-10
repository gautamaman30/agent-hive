import { disclosure, element, panel, reconcile, relativeTimeNode, setText } from '../dom.js';
import { plural, roleName } from '../format.js';

function address({ engineer, role, workstream }) {
  const name = role ? roleName(role) : 'Engineer';
  return `${name} #${engineer}${workstream ? ` (${workstream})` : ''}`;
}

function Handoff(message) {
  const item = element('li', undefined, 'member');
  const body = element('div', undefined, 'member-body');
  body.append(element('p', '', 'handoff-body preserve'), element('p', '', 'handoff-times card-note'));
  item.append(disclosure(`handoff:${message.id}`, [element('span', '', 'member-name'), element('span', '', 'panel-meta')], body));
  return updateHandoff(item, message);
}

function updateHandoff(item, message) {
  setText(item.querySelector('.member-name'), `${address(message.from)} → ${address(message.to)}`);
  setText(item.querySelector('.panel-meta'), message.deliveredAt ? 'Delivered' : 'Pending');
  setText(item.querySelector('.handoff-body'), message.body);
  const times = [relativeTimeNode(message.createdAt, 'Sent ')];
  if (message.deliveredAt) times.push(relativeTimeNode(message.deliveredAt, 'Delivered '));
  item.querySelector('.handoff-times').replaceChildren(...times);
  return item;
}

export function HandoffsPanel(messages) {
  return updateHandoffsPanel(panel('panel:handoffs', 'Engineer handoffs', '', [element('ul', undefined, 'handoffs')]), messages);
}

export function updateHandoffsPanel(details, messages) {
  const pending = messages.filter(message => !message.deliveredAt).length;
  setText(details.querySelector('.panel-meta'), `${plural(messages.length, 'message')} · ${pending} pending`);
  reconcile(details.querySelector('.handoffs'), messages, { key: message => message.id, build: Handoff, update: updateHandoff });
  return details;
}
