import { disclosure, element, glyph, panel } from '../dom.js';
import { plural, ROLE_NAMES, shortName, uniqueKeys } from '../format.js';

const ROLE_DESCRIPTIONS = {
  plan: 'Breaks the objective into steps and criteria.',
  implement: 'Writes the change in your working tree.',
  review: 'Independently checks the result against the criteria.',
};

function tags(skills) {
  const list = element('div', undefined, 'tags');
  list.append(...skills.map(skill => element('span', skill.replaceAll('-', ' '), 'tag')));
  return list;
}

export function PlanPanel({ steps, skills }) {
  const list = element('ol', undefined, 'steps');
  list.append(...steps.map(step => element('li', step)));
  const children = [list];
  if (skills.length) children.push(element('h3', 'Planned skills', 'subhead'), tags(skills));
  return panel('panel:plan', 'Plan', plural(steps.length, 'step'), children);
}

export function teamData(run) {
  return {
    assignments: run.assignments ?? [],
    findings: run.specialistFindings ?? [],
    skillUsage: run.skillUsage ?? [],
    specialistSkills: run.plan?.specialistSkills ?? {},
    running: run.status === 'running',
  };
}

function Member({ key, name, initial, role, assignment, findings, findingsState, skills }) {
  const item = element('li', undefined, 'member');
  const body = element('div', undefined, 'member-body');
  if (role) body.append(element('p', role, 'card-note'));
  if (assignment !== undefined) body.append(element('div', 'Assignment', 'label'), element('p', assignment, 'preserve'));
  if (findingsState) {
    body.append(element('div', 'Findings', 'label'),
      findings ? element('p', findings, 'preserve') : element('p', findingsState, 'card-note'));
  }
  body.append(element('div', 'Skills received', 'label'), skills.length ? tags(skills) : element('p', 'None', 'card-note'));
  const status = findingsState ? (findings ? 'Findings ready' : findingsState) : plural(skills.length, 'skill');
  item.append(disclosure(key, [glyph(initial, 'member-avatar'), element('span', name, 'member-name'),
    element('span', status, 'panel-meta')], body));
  return item;
}

export function TeamPanel(data) {
  const roleSkills = role => data.skillUsage.filter(item => item.role === role && !item.assignment).flatMap(item => item.skills ?? []);
  const members = [];
  for (const role of ['plan', 'implement', 'review']) {
    const skills = roleSkills(role);
    if (role === 'implement' || skills.length) {
      members.push({ key: 'team:@' + role, name: ROLE_NAMES[role], initial: ROLE_NAMES[role][0], skills, role: ROLE_DESCRIPTIONS[role] });
    }
  }
  const findings = new Map();
  for (const item of data.findings) {
    if (!findings.has(item.assignment)) findings.set(item.assignment, []);
    findings.get(item.assignment).push(item.findings);
  }
  const keys = uniqueKeys(data.assignments);
  data.assignments.forEach((assignment, index) => {
    const planned = Object.hasOwn(data.specialistSkills, assignment) ? data.specialistSkills[assignment] : [];
    const used = data.skillUsage.find(item => item.assignment === assignment)?.skills;
    const skills = Array.isArray(used) ? used : Array.isArray(planned) ? planned : [];
    const name = shortName(assignment);
    members.push({
      key: 'team:' + keys[index], name, initial: ([...name.trim()][0] ?? 'S').toUpperCase(), assignment, skills,
      findings: findings.get(assignment)?.shift(), findingsState: data.running ? 'Findings pending' : 'No findings recorded',
    });
  });
  const list = element('ul', undefined, 'team');
  list.append(...members.map(Member));
  return panel('panel:team', 'Engineering team', plural(members.length, 'worker'), [list]);
}
