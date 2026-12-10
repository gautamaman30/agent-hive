import { disclosure, element, outputBlock, panel, reconcile, setText } from '../dom.js';
import { commandText, passed, sortChecks } from '../format.js';

function CheckItem({ result, index, prefix }) {
  const ok = passed(result);
  const key = `${prefix}check:${index}:${commandText(result.command)}`;
  const item = element('li', undefined, 'check-item');
  item.append(disclosure(key, [
    element('span', ok ? '✓ Pass' : '✗ Fail', 'badge ' + (ok ? 'pass' : 'fail')),
    element('code', commandText(result.command), 'check-command'),
    element('span', `exit ${result.code ?? '?'}`, 'check-code'),
  ], outputBlock(result.output, 'out:' + key)));
  return item;
}

function reconcileChecks(list, results, prefix) {
  reconcile(list, sortChecks(results).map(entry => ({ ...entry, prefix })), {
    key: entry => `${entry.index}:${commandText(entry.result.command)}`,
    build: CheckItem,
  });
}

export function checkList(results, prefix) {
  const list = element('ol', undefined, 'check-list');
  reconcileChecks(list, results, prefix);
  return list;
}

function checksSummary({ results, automatic, verifying }) {
  const failed = results.filter(result => !passed(result)).length;
  return [
    automatic && (verifying || results.length) && 'Testing Engineer',
    results.length && `${results.length - failed} passed · ${failed} failed`,
  ].filter(Boolean).join(' · ');
}

export function ChecksCard(data) {
  const card = element('section', undefined, 'card checks');
  card.setAttribute('aria-labelledby', 'checks-heading');
  const head = element('div', undefined, 'card-head');
  const heading = element('h2', 'Checks');
  heading.id = 'checks-heading';
  head.append(heading, element('span', '', 'panel-meta'));
  card.append(head, element('div', undefined, 'checks-body'));
  return updateChecksCard(card, data);
}

export function updateChecksCard(card, data) {
  setText(card.querySelector('.panel-meta'), checksSummary(data));
  const body = card.querySelector('.checks-body');
  if (!data.results.length) {
    body.replaceChildren(element('p', data.verifying ? 'Checks are running…' : 'No checks yet.', 'empty-note'));
    return card;
  }
  let list = body.querySelector('.check-list');
  if (!list) { list = element('ol', undefined, 'check-list'); body.replaceChildren(list); }
  reconcileChecks(list, data.results, `a${data.attempts}:`);
  return card;
}

export function TestingPanel(testing) {
  const question = element('p', '', 'testing-question preserve');
  const findings = element('p', '', 'testing-findings preserve');
  return updateTestingPanel(panel('panel:testing', 'Testing Engineer', '', [question, findings], true), testing);
}

export function updateTestingPanel(details, testing) {
  const status = testing.findings ? 'Findings recorded' : 'Findings pending';
  setText(details.querySelector('.panel-meta'), `Engineer #${testing.engineer} · Attempt ${testing.attempt} · ${status}`);
  setText(details.querySelector('.testing-question'), testing.question);
  const findings = details.querySelector('.testing-findings');
  findings.hidden = !testing.findings;
  setText(findings, testing.findings ?? '');
  return details;
}

export function AttemptsPanel({ attempts }) {
  const list = element('ul', undefined, 'attempt-list');
  for (const attempt of attempts) {
    const item = element('li');
    const body = element('div');
    body.append(element('p', attempt.review?.summary ?? '', 'preserve card-note'), checkList(attempt.results ?? [], `attempt:${attempt.attempt}:`));
    const ok = attempt.review?.passed;
    item.append(disclosure('attempt:' + attempt.attempt, [element('span', `Attempt ${attempt.attempt}`),
      element('span', ok ? 'Passed' : 'Changes requested', 'badge ' + (ok ? 'pass' : 'fail'))], body));
    list.append(item);
  }
  return panel('panel:attempts', 'Previous attempts', String(attempts.length), [list]);
}
