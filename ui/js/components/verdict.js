import { disclosure, element, glyph, hidden } from '../dom.js';

export function VerdictCard({ review, criteria, stale }) {
  const kind = review ? (review.passed ? 'passed' : 'changes') : 'pending';
  const card = element('section', undefined, 'card verdict ' + kind);
  card.setAttribute('aria-labelledby', 'verdict-heading');
  const head = element('div', undefined, 'card-head');
  const title = element('div', undefined, 'verdict-title');
  const heading = element('h2', { passed: 'Review passed', changes: 'Changes requested', pending: 'Awaiting review' }[kind]);
  heading.id = 'verdict-heading';
  title.append(glyph({ passed: '✓', changes: '✗', pending: '…' }[kind], 'verdict-icon'), heading);
  head.append(title);
  const body = element('div', undefined, 'card-body');
  if (stale) body.append(element('p', 'From the previous attempt. A new review is pending.', 'card-note'));
  if (review?.summary) body.append(element('p', review.summary, 'verdict-summary preserve'));

  const items = review
    ? (review.evidence ?? []).map((item, index) => ({
      text: item.criterion ?? criteria[index] ?? `Criterion ${index + 1}`,
      status: item.passed ? 'met' : 'unmet', evidence: item.evidence,
    }))
    : criteria.map(text => ({ text, status: 'pending' }));
  if (items.length) {
    const met = items.filter(item => item.status === 'met').length;
    head.append(element('span', review ? `${met} of ${items.length} met` : `${items.length} criteria`, 'panel-meta'));
    const list = element('ol', undefined, 'criteria');
    list.setAttribute('aria-label', 'Acceptance criteria');
    items.forEach((item, index) => {
      const row = element('li', undefined, 'criterion ' + item.status);
      const prefix = { met: 'Met: ', unmet: 'Not met: ', pending: 'Pending: ' }[item.status];
      const text = [hidden(prefix), document.createTextNode(item.text)];
      row.append(glyph({ met: '✓', unmet: '✗', pending: '' }[item.status], 'criterion-mark'));
      if (item.evidence) {
        row.append(disclosure('criterion:' + index, text, element('p', item.evidence, 'evidence preserve')));
      } else {
        const plain = element('div', undefined, 'criterion-text');
        plain.append(...text);
        row.append(plain);
      }
      list.append(row);
    });
    body.append(list);
  }
  card.append(head);
  if (body.childElementCount) card.append(body);
  return card;
}
