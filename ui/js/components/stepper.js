import { element, glyph } from '../dom.js';
import { STAGES, stageState } from '../format.js';

export function Stepper(run) {
  const list = element('ol', undefined, 'stepper');
  list.setAttribute('aria-label', 'Progress');
  STAGES.forEach(([stage, label], index) => {
    const status = stageState(run, stage);
    const item = element('li', undefined, 'step ' + status);
    const mark = { done: '✓', failed: '✗' }[status] ?? String(index + 1);
    const stateText = { done: 'Done', failed: 'Failed', pending: 'Pending', current: run.status === 'queued' ? 'Queued' : 'In progress' }[status];
    if (status === 'current' || status === 'failed') item.setAttribute('aria-current', 'step');
    item.append(glyph(mark, 'step-dot'), element('span', label, 'step-label'), element('span', stateText, 'step-state'));
    list.append(item);
  });
  return list;
}
