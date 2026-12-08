const main = document.querySelector('#main');
const navigation = document.querySelector('#runs');
const stages = { plan: 'Plan', implement: 'Implement', verify: 'Verify', review: 'Review' };
let rendered = '';
let navigationKey = '';
let refreshing = false;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function section(title, ...children) {
  const panel = element('section', undefined, 'panel');
  panel.append(element('h2', title), ...children);
  return panel;
}

function detail(title, content, key = title) {
  const details = element('details');
  details.dataset.key = key;
  details.append(element('summary', title), content);
  return details;
}

function textList(items) {
  const list = element('ul');
  list.append(...items.map(item => element('li', item)));
  return list;
}

function render(run) {
  const open = new Set([...main.querySelectorAll('details[open]')].map(node => node.dataset.key));
  const title = element('div', undefined, 'run-title');
  title.append(element('span', run.provider === 'codex' ? 'Codex' : 'Claude Code', 'provider'),
    element('h1', run.objective), element('p', run.cwd, 'muted'),
    element('span', run.status, 'status ' + run.status));

  const progress = element('ol', undefined, 'stages');
  for (const [stage, label] of Object.entries(stages)) {
    const item = element('li', label);
    if (stage === run.stage) item.setAttribute('aria-current', 'step');
    progress.append(item);
  }
  const panels = [];
  if (run.explanation) panels.push(element('p', run.explanation, 'callout'));

  if (run.components?.length) {
    panels.push(section('Changed components', ...run.components.map(component => {
      const body = element('div');
      body.append(element('p', component.summary), textList(component.files));
      return detail(component.name, body, 'component:' + component.name);
    })));
  }
  if (run.plan) {
    const assignments = run.assignments ?? [];
    const findings = new Map(run.specialistFindings?.map(item => [item.assignment, item.findings]));
    panels.push(section('Engineering team', element('p', 'Implementation engineer'),
      ...assignments.map(assignment => detail(assignment, element('p', findings.get(assignment) ?? 'Findings pending'), 'team:' + assignment))));
    const applied = (run.skillUsage ?? []).filter(item => item.skills.length);
    if (applied.length) {
      panels.push(section('Engineering skills', ...applied.map(item => {
        const label = item.assignment ?? ({ plan: 'Planner', implement: 'Implementation', review: 'Review' }[item.role] ?? item.role);
        return detail(label, textList(item.skills.map(id => id.replaceAll('-', ' '))), 'skills:' + label);
      })));
    }
    panels.push(section('Plan', textList(run.plan.steps), detail('Acceptance criteria', textList(run.plan.criteria))));
  }
  if (run.results.length || run.review) {
    const checks = run.results.map((result, index) => {
      const label = (result.code === 0 ? 'Passed' : 'Failed') + ' · ' + result.command.join(' ');
      return detail(label, element('pre', result.output || 'No output'), 'check:' + index);
    });
    const evidence = run.review ? [
      element('p', run.review.summary),
      ...run.review.evidence.map((item, index) =>
        detail((item.passed ? 'Met' : 'Unmet') + ' · ' + item.criterion, element('p', item.evidence), 'criterion:' + index)),
    ] : [];
    panels.push(section('Verification', ...checks, ...evidence));
  }
  const previous = (run.history ?? []).filter(attempt => attempt.attempt !== run.attempts);
  if (previous.length) {
    panels.push(section('Previous attempts', ...previous.map(attempt => {
      const body = element('div');
      body.append(element('p', attempt.review.summary));
      for (const [index, result] of attempt.results.entries()) {
        body.append(detail((result.code ? 'Failed' : 'Passed') + ' · ' + result.command.join(' '),
          element('pre', result.output || 'No output'), 'attempt:' + attempt.attempt + ':' + index));
      }
      return detail('Attempt ' + attempt.attempt, body, 'attempt:' + attempt.attempt);
    })));
  }
  if (run.changes || run.implementation) {
    const children = [];
    if (run.implementation) children.push(element('p', run.implementation, 'preserve'));
    if (run.changes) children.push(detail('Working tree and diff', element('pre', run.changes)));
    if (run.baseline) children.push(detail('Working tree at start', element('pre', run.baseline)));
    panels.push(section('Implementation', ...children));
  }
  const events = element('ol', undefined, 'events');
  for (const event of [...run.events].reverse()) {
    const entry = element('li');
    const time = element('time', new Date(event.at).toLocaleTimeString());
    time.dateTime = event.at;
    entry.append(time, element('span', event.message));
    events.append(entry);
  }
  panels.push(section('Activity', events));
  const grid = element('div', undefined, 'grid');
  grid.append(...panels);
  main.replaceChildren(title, progress, grid);
  for (const node of main.querySelectorAll('details')) node.open = open.has(node.dataset.key);
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load the run');
  return response.json();
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const runs = await fetchJson('/api/runs');
    const requested = location.hash.slice(1);
    const id = runs.some(run => run.id === requested) ? requested : runs[0]?.id;
    const key = JSON.stringify([id, runs.map(({ id, objective, status }) => [id, objective, status])]);
    if (navigationKey !== key) {
      navigation.replaceChildren(...runs.map(run => {
        const link = element('a');
        link.href = '#' + run.id;
        if (id === run.id) link.setAttribute('aria-current', 'page');
        link.append(element('span', run.objective), element('small', run.status, 'status ' + run.status));
        return link;
      }));
      navigationKey = key;
    }
    if (!id) return;
    const run = await fetchJson('/api/runs/' + id);
    const version = JSON.stringify(run);
    if (version !== rendered) {
      render(run);
      rendered = version;
    }
  } catch (error) {
    main.replaceChildren(element('p', error.message, 'callout'));
    rendered = '';
  } finally {
    refreshing = false;
  }
}

window.addEventListener('hashchange', refresh);
refresh();
setInterval(refresh, 1200);
