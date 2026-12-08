import { element, glyph, hidden } from '../dom.js';
import { formatCost, formatTokens, passed, sessionTotals, STAGES } from '../format.js';

const VERDICTS = { passed: 'Passed', changes: 'Changes requested', pending: 'Pending' };

/** Plain data for the summary row; it changes only when the run does, so it never rebuilds on a clock tick. */
export function summaryData(run) {
  const results = run.results ?? [];
  const sessions = run.sessions ?? [];
  const good = results.filter(passed).length;
  const totals = sessionTotals(sessions);
  return {
    stage: STAGES.find(([key]) => key === run.stage)?.[1] ?? String(run.stage ?? '—'),
    attempts: run.attempts ?? 0,
    maxAttempts: run.maxAttempts ?? null,
    checks: results.length,
    passed: good,
    failed: results.length - good,
    verdict: run.review ? (run.review.passed ? 'passed' : 'changes') : 'pending',
    met: run.review ? (run.review.evidence ?? []).filter(item => item.passed).length : null,
    criteria: run.review ? (run.review.evidence ?? []).length : (run.plan?.criteria?.length ?? 0),
    sessions: sessions.length,
    running: sessions.filter(session => session.status === 'running').length,
    ...totals,
  };
}

function Tile(label, value, sub, className = '') {
  const tile = element('li', undefined, 'tile ' + className);
  const valueNode = element('div', undefined, 'tile-value');
  valueNode.append(...[value].flat());
  tile.append(element('div', label, 'tile-label'), valueNode);
  if (sub) tile.append(element('div', sub, 'tile-sub'));
  return tile;
}

export function SummaryRow(data) {
  const list = element('ul', undefined, 'card summary');
  list.setAttribute('aria-label', 'Run summary');
  let checks = '—';
  if (data.checks) {
    const good = element('span', undefined, 'good');
    good.append(glyph('✓ '), String(data.passed), hidden(' passed'));
    const bad = element('span', undefined, 'bad');
    bad.append(glyph('✗ '), String(data.failed), hidden(' failed'));
    checks = [good, bad];
  }
  const attempt = data.attempts ? `Attempt ${data.attempts}${data.maxAttempts ? ' of ' + data.maxAttempts : ''}` : null;
  const verdictSub = data.met !== null ? `${data.met} of ${data.criteria} met` : data.criteria ? `${data.criteria} ${data.criteria === 1 ? 'criterion' : 'criteria'}` : null;
  const tokens = data.tokens === null ? '—' : (data.tokensPartial ? '≥ ' : '') + formatTokens(data.tokens);
  const cost = data.cost === null ? '—' : (data.costPartial ? '≥ ' : '') + formatCost(data.cost);
  list.append(
    Tile('Stage', data.stage, attempt),
    Tile('Checks', checks, data.checks ? `${data.checks} run` : 'None yet'),
    Tile('Verdict', VERDICTS[data.verdict], verdictSub, 'verdict-' + data.verdict),
    Tile('Sessions', String(data.sessions), data.running ? `${data.running} running` : null),
    Tile('Tokens', tokens, data.tokens === null ? 'Not reported' : null),
    Tile('Cost', cost, data.cost === null ? 'Not reported' : data.costPartial ? 'Some sessions unreported' : null),
  );
  return list;
}
