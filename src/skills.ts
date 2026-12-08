import { readFileSync } from 'node:fs';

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

export function chooseSkills(task: string, requested: unknown = [], limit = 5): EngineeringSkill[] {
  const input = normalize(task);
  const scored = [...catalog.values()].map(skill => {
    const terms = new Set([skill.id, ...skill.terms].map(normalize));
    const score = [...terms].reduce((sum, term) => input.includes(term) ? sum + term.trim().length : sum, 0);
    return { skill, score };
  });
  const matched = scored.filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.skill.id.localeCompare(b.skill.id))
    .map(item => item.skill.id);
  const ids = [...new Set([...(Array.isArray(requested) ? requested : []), ...matched])];
  return ids.filter(id => catalog.has(id)).slice(0, limit).map(loadSkill);
}

export function skillInstructions(skills: EngineeringSkill[]): string {
  return skills.map(skill => `[${skill.id}] ${skill.procedure}\nVerification: ${skill.verify}`).join('\n\n');
}
