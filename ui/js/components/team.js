import { disclosure, element, glyph, panel, reconcile, setText } from '../dom.js';
import { plural, ROLE_NAMES, roleName, shortName, uniqueKeys } from '../format.js';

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
    roster: run.roster ?? [],
    cap: run.maxEngineers,
    lead: run.leadEngineer,
    sessions: (run.sessions ?? []).map(({ engineer, role }) => ({ engineer, role })),
    assignments: run.assignments ?? [],
    findings: run.specialistFindings ?? [],
    planningTasks: run.planning?.tasks ?? run.planningFindings ?? [],
    skillUsage: run.skillUsage ?? [],
    specialistSkills: run.plan?.specialistSkills ?? {},
    running: run.status === 'running',
  };
}

function Member(data) {
  const item = element('li', undefined, 'member');
  const body = element('div', undefined, 'member-body');
  item.append(disclosure(data.key, [glyph('', 'member-avatar'), element('span', '', 'member-name'),
    element('span', '', 'panel-meta')], body));
  return updateMember(item, data);
}

function updateMember(item, { name, initial, role, assignment, findings, findingsState, skills }) {
  const body = item.querySelector('.member-body');
  const content = [];
  if (role) content.push(element('p', role, 'card-note'));
  if (assignment !== undefined) content.push(element('div', 'Assignment', 'label'), element('p', assignment, 'preserve'));
  if (findingsState) {
    content.push(element('div', 'Findings', 'label'),
      findings ? element('p', findings, 'preserve') : element('p', findingsState, 'card-note'));
  }
  if (skills.length) content.push(element('div', 'Skills received', 'label'), tags(skills));
  body.replaceChildren(...content);
  const status = findingsState ? (findings ? 'Findings ready' : findingsState) : plural(skills.length, 'skill');
  setText(item.querySelector('.member-avatar'), initial);
  setText(item.querySelector('.member-name'), name);
  setText(item.querySelector('.panel-meta'), status);
  return item;
}

function membersFor(data) {
  const members = [];
  for (const role of Object.keys(ROLE_NAMES).filter(role => role !== 'specialist')) {
    const sessions = data.sessions.filter(item => item.role === role);
    const engineers = [...new Set(sessions.map(item => item.engineer).filter(id => id != null))];
    const skills = [...new Set(data.skillUsage.filter(item => item.role === role).flatMap(item => item.skills ?? []))];
    if (!sessions.length && !skills.length && (data.sessions.length || role !== 'implement')) continue;
    const name = roleName(role);
    const identities = engineers.map(id => `Engineer #${id}${role === 'plan' && id === data.lead ? ' (lead)' : ''}`);
    members.push({ key: 'team:@' + role, name, initial: name[0], skills, role: identities.join(' · ') });
  }
  const findingsState = data.running ? 'Findings pending' : 'No findings recorded';
  const taskKeys = uniqueKeys(data.planningTasks.map(task => JSON.stringify([task.engineer, task.role, task.assignment])));
  data.planningTasks.forEach((task, index) => {
    const name = shortName(task.assignment);
    const skills = data.skillUsage.find(item => item.role === task.role && item.assignment === task.assignment)?.skills ?? [];
    members.push({ key: 'team:task:' + taskKeys[index], name, initial: roleName(task.role)[0], skills,
      role: `${roleName(task.role)} #${task.engineer}`, assignment: task.assignment, findings: task.findings, findingsState });
  });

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
      key: 'team:legacy:' + keys[index], name, initial: ([...name.trim()][0] ?? 'S').toUpperCase(), assignment, skills,
      findings: findings.get(assignment)?.shift(), findingsState,
    });
  });
  return members;
}

export function TeamPanel(data) {
  return updateTeamPanel(panel('panel:team', 'Engineering team', '', [element('ul', undefined, 'team')]), data);
}

export function updateTeamPanel(details, data) {
  const members = membersFor(data);
  const count = data.roster.length;
  setText(details.querySelector('.panel-meta'), count && data.cap ? `${count} of ${data.cap} engineers` : plural(count || members.length, 'engineer'));
  reconcile(details.querySelector('.team'), members, { key: member => member.key, build: Member, update: updateMember });
  return details;
}
