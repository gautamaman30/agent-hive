import { readFileSync } from 'node:fs';
import type { EngineerRole } from './types.js';

export interface EngineeringSkill {
  id: string;
  terms: string[];
  procedure: string;
  verify: string;
}

const directory = new URL('../skills/', import.meta.url);
const domains: Record<string, Record<string, string[]>> = JSON.parse(
  readFileSync(new URL('catalog.json', directory), 'utf8'),
);
const catalog = new Map<string, { id: string; terms: string[]; file: URL }>();
const loaded = new Map<string, EngineeringSkill>();
for (const [domain, entries] of Object.entries(domains)) {
  for (const [id, terms] of Object.entries(entries)) {
    if (catalog.has(id)) throw new Error(`Duplicate engineering skill: ${id}`);
    catalog.set(id, { id, terms, file: new URL(`${domain}/${id}/SKILL.md`, directory) });
  }
}

export const skillDirectory = Object.entries(domains)
  .map(([domain, entries]) => `${domain}: ${Object.keys(entries).join(', ')}`).join('\n');

function loadSkill(id: string): EngineeringSkill {
  const cached = loaded.get(id);
  if (cached) return cached;
  const entry = catalog.get(id)!;
  const source = readFileSync(entry.file, 'utf8').replaceAll('\r\n', '\n');
  const sections = /^## Procedure\n([\s\S]*?)^## Verification\n([\s\S]*)/m.exec(source);
  if (!sections?.[1].trim() || !sections[2].trim()) throw new Error(`Incomplete engineering skill: ${id}`);
  const skill = { id, terms: entry.terms, procedure: sections[1].trim(), verify: sections[2].trim() };
  loaded.set(id, skill);
  return skill;
}

function normalize(text: string) {
  return ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
}

const phrases = [...catalog.values()].map(({ id, terms }) => ({
  id, terms: [...new Set([id, ...terms].map(normalize))],
}));

function rank(task: string, context = '', hints: unknown = [], role = ''): string[] {
  const input = normalize(task);
  const objective = normalize(context);
  const suggested = new Set(Array.isArray(hints) ? hints : []);
  const score = (text: string, terms: string[]) =>
    terms.reduce((sum, term) => sum + (text.includes(term) ? term.length - 2 : 0), 0);
  return phrases.map(({ id, terms }) => ({
    id, primary: score(input, terms), secondary: score(objective, terms),
    affinity: Number((role === 'review' || role === 'testing') && /review|testing|verification/.test(id) ||
      (role === 'plan' || role === 'design') && /design|planning|decomposition/.test(id) ||
      role === 'research' && /research|grounded|documentation/.test(id)),
  })).filter(item => item.primary > 0)
    .sort((a, b) => b.primary - a.primary || b.secondary - a.secondary || b.affinity - a.affinity ||
      Number(suggested.has(b.id)) - Number(suggested.has(a.id)) || a.id.localeCompare(b.id))
    .map(item => item.id);
}

export function workerSkills(objective: string, role: EngineerRole, assignment?: string, hints?: unknown) {
  return rank(assignment || objective, objective, hints, role).slice(0, 5).map(loadSkill);
}

export function chooseSkills(task: string, requested: unknown = [], limit = 5): EngineeringSkill[] {
  const matched = rank(task);
  const ids = [...new Set([...(Array.isArray(requested) ? requested : []), ...matched])];
  return ids.filter(id => catalog.has(id)).slice(0, limit).map(loadSkill);
}

export function skillInstructions(skills: EngineeringSkill[]): string {
  return skills.map(skill => `[${skill.id}] ${skill.procedure}\nVerification: ${skill.verify}`).join('\n\n');
}
