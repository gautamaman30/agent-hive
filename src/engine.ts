import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { callerProvider } from './provider.js';
import { alternateTestChecks, discoverChecks, git, selectTestCheck } from './checks.js';
import { chooseSkills, workerSkills, skillDirectory, skillInstructions } from './skills.js';
import { askAgent } from './agent.js';
import { runCommand } from './process.js';
import { getRun, lockProject, runDirectory, saveRun, stopRequestPath } from './store.js';
import { ENGINEER_ROLES } from './types.js';
import type { Command, EngineerAddress, EngineerMessage, EngineerRole, PlanningTask, Run, RunOptions,
  SessionStatus, Stage, WorkerSession, Workstream } from './types.js';

import { collectChanges, integrate, parseStreams, prepareWorkspace, removeWorkspace } from './workstreams.js';

const MAX_SESSIONS = 200;
const MAX_PLANNING_TASKS = 8;
const MAX_MESSAGES = 100;
const MAX_OUTBOX = 4;
const MAX_INBOX = 6;
const MAX_MESSAGE_LENGTH = 600;
const skill = (name: string) => readFileSync(new URL(`../skills/${name}.md`, import.meta.url), 'utf8');

function parseObject(answer: string): Record<string, unknown> {
  const fenced = /\x60\x60\x60(?:json)?\s*([\s\S]*?)\x60\x60\x60/i.exec(answer);
  const text = fenced?.[1] ?? answer;
  const value = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a JSON object');
  return value;
}

function parseReply(answer: string, allowPlain: boolean): Record<string, unknown> {
  try {
    const reply = parseObject(answer);
    if (!allowPlain || ['notes', 'messages', 'command'].some(key => Object.hasOwn(reply, key))) return reply;
  } catch (error) {
    if (!allowPlain) throw error;
  }
  return {};
}

function stringList(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || !value.length ||
    value.some(item => typeof item !== 'string' || !item.trim())) {
    throw new Error(`Invalid ${label} returned by agent`);
  }
  return [...new Set(value.map(item => item.trim()))];
}

function textField(value: unknown, limit: number): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, limit) : undefined;
}

function parsePlan(answer: Record<string, unknown>): NonNullable<Run['plan']> {
  return {
    steps: stringList(answer.steps, 'steps'),
    criteria: stringList(answer.criteria, 'criteria'),
    workstreams: parseStreams(answer.workstreams),
    skills: chooseSkills('', answer.skills).map(skill => skill.id),
    testingQuestion: textField(answer.testingQuestion, 600),
  };
}

function addressLabel({ engineer, role, workstream }: EngineerAddress): string {
  return [`Engineer ${engineer}`, role && ENGINEER_ROLES[role], workstream].filter(Boolean).join(' · ');
}

function messageEvents(run: Run, from: EngineerMessage['from'], inbox: EngineerMessage[], raw: unknown): string[] {
  const messages = run.messages ?? [];
  const at = new Date().toISOString();
  const events: string[] = [];
  for (const message of inbox) {
    message.deliveredAt = at;
    events.push(`Handoff delivered · ${addressLabel(message.from)} → ${addressLabel(message.to)}`);
  }
  if (raw === undefined) return events;
  if (!Array.isArray(raw)) return [...events, 'Rejected engineer handoffs · Expected an array'];
  let rejected = Math.max(0, raw.length - MAX_OUTBOX);
  for (const item of raw.slice(0, MAX_OUTBOX)) {
    const { engineer, role, workstream } = item?.to ?? {};
    const body = textField(item?.body, MAX_MESSAGE_LENGTH);
    if (!run.roster?.includes(engineer) || (role !== undefined && (typeof role !== 'string' || !Object.hasOwn(ENGINEER_ROLES, role))) ||
      (workstream !== undefined && (typeof workstream !== 'string' ||
        !run.plan?.workstreams?.some(stream => stream.id === workstream && stream.engineer === engineer) ||
        (role !== undefined && role !== 'implement'))) ||
      !body || item.body.trim().length > MAX_MESSAGE_LENGTH) {
      rejected++;
      continue;
    }
    if (messages.length >= MAX_MESSAGES) {
      const oldestDelivered = messages.findIndex(message => message.deliveredAt);
      if (oldestDelivered === -1) { rejected++; continue; }
      messages.splice(oldestDelivered, 1);
    }
    const to: EngineerAddress = { engineer, role, workstream };
    messages.push({ id: randomUUID(), from, to, body, createdAt: at });
    events.push(`Handoff pending · ${addressLabel(from)} → ${addressLabel(to)} · ${body}`);
  }
  if (messages.length) run.messages = messages;
  if (rejected) events.push(`Rejected engineer handoffs · ${rejected} from ${addressLabel(from)} (invalid target or limit exceeded)`);
  return events;
}

function repairOwners(streams: Workstream[], requested: unknown): string[] | undefined {
  if (streams.length === 1) return [streams[0].id];
  if (!Array.isArray(requested) || !requested.length) return;
  const ids = new Set(requested);
  const owners = streams.filter(stream => ids.has(stream.id)).map(stream => stream.id);
  if (owners.length === ids.size) return owners;
}

async function projectState(cwd: string, signal?: AbortSignal): Promise<string> {
  const commands: Command[] = [
    [...git, 'status', '--short', '--untracked-files=all'],
    [...git, 'diff', 'HEAD', '--stat', '--', '.'],
    [...git, 'diff', 'HEAD', '--no-ext-diff', '--no-textconv', '--no-color', '--', '.'],
  ];
  const results = await Promise.all(commands.map(command => runCommand(command, { cwd, signal, timeoutMs: 30_000 })));
  if (results[1].code && !results[0].code) {
    results[2] = await runCommand([...git, 'diff', '--no-ext-diff', '--no-textconv', '--no-color', '--', '.'], { cwd, signal, timeoutMs: 30_000 });
  }
  return results.filter(result => !result.code).map(result => result.output.trim()).filter(Boolean).join('\n\n');
}

export async function createRun(options: RunOptions): Promise<Run> {
  if (process.env.AGENT_HIVE_WORKER === '1') throw new Error('A factory worker cannot start a nested factory run');
  if (typeof options.objective !== 'string' || !options.objective.trim()) throw new Error('An objective is required');
  const cwd = realpathSync(options.cwd ?? process.cwd());
  if (!statSync(cwd).isDirectory()) throw new Error('Project path must be a directory');
  const provider = options.provider ?? callerProvider() ?? 'codex';
  if (provider !== 'codex' && provider !== 'claude') throw new Error('Provider must be codex or claude');
  const maxAttempts = options.maxAttempts ?? 3;
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) throw new Error('Attempts must be between 1 and 10');
  const maxEngineers = options.maxEngineers === undefined ? 5 : options.maxEngineers;
  if (!Number.isSafeInteger(maxEngineers) || maxEngineers < 1) throw new Error('maxEngineers must be a positive safe integer');
  const checks = options.checks === undefined ? (await discoverChecks(cwd)).checks : options.checks;
  if (!Array.isArray(checks) || checks.some(command => !Array.isArray(command) ||
    command.some(argument => typeof argument !== 'string') || !command[0]?.trim())) {
    throw new Error('Checks must be argument arrays, for example ["npm","test"]');
  }
  const run: Run = {
    id: randomUUID(), cwd, provider, maxAttempts, maxEngineers, checks, discoverChecks: options.checks === undefined, objective: options.objective.trim(),
    stage: 'plan', status: 'queued', attempts: 0, baseline: await projectState(cwd),
    results: [], events: [], updatedAt: '',
  };
  saveRun(run, options.factoryDirectory, 'Run created');
  return run;
}

export async function executeRun(id: string, options: {
  factoryDirectory?: string;
  signal?: AbortSignal;
} = {}): Promise<Run> {
  if (process.env.AGENT_HIVE_WORKER === '1') throw new Error('A factory worker cannot launch another factory worker');
  const { factoryDirectory } = options;
  const initial = getRun(id, factoryDirectory);
  if (initial.status === 'completed') return initial;
  const lockDirectory = join(tmpdir(), `agent-hive-locks-${process.getuid?.() ?? process.env.USERNAME ?? 'local'}`);
  mkdirSync(lockDirectory, { recursive: true, mode: 0o700 });
  const root = await runCommand([...git, 'rev-parse', '--show-toplevel'], { cwd: initial.cwd, timeoutMs: 30_000 });
  const project = root.code ? initial.cwd : realpathSync(root.output.trim());
  const key = createHash('sha256').update(project).digest('hex');
  const projectLock = join(lockDirectory, `${key}.sqlite`);
  let release;
  try {
    release = await lockProject(projectLock);
  } catch (error) {
    const run = getRun(id, factoryDirectory);
    if (run.status === 'queued') {
      run.status = 'blocked';
      run.explanation = (error as Error).message;
      saveRun(run, factoryDirectory, run.explanation);
    }
    throw error;
  }
  let stopTimer: NodeJS.Timeout | undefined;
  let stopPath: string | undefined;
  try {
    const run = getRun(id, factoryDirectory);
    if (run.status === 'completed') return run;
    const stop = new AbortController();
    const failed = new AbortController();
    const signal = AbortSignal.any([stop.signal, failed.signal, ...(options.signal ? [options.signal] : [])]);
    // A queued request targets the first execution. A resume gets a fresh ID.
    run.executionId = run.status === 'queued' ? id : randomUUID();
    const requestPath = stopRequestPath(id, run.executionId, factoryDirectory);
    stopPath = requestPath;
    const checkStop = () => {
      if (existsSync(requestPath)) stop.abort(new Error('Run interrupted. Resume to continue.'));
    };
    if (run.status === 'blocked' && run.attempts >= run.maxAttempts && run.stage === 'review' && run.review) {
      run.maxAttempts = run.attempts + 3;
      run.stage = 'implement';
    }
    const save = (event?: string | string[]) => saveRun(run, factoryDirectory, event);
    const stage = (next: Stage, event: string) => { run.stage = next; save(event); };
    // Older checkpoints could enter a repair with no validated owner list.
    const streams = run.plan?.workstreams ?? [];
    if (run.stage === 'implement' && run.attempts > 0 && streams.length) {
      run.repairStreams = repairOwners(streams, run.repairStreams);
      if (!run.repairStreams) run.stage = 'verify';
    }
    if (run.stage === 'verify' || run.stage === 'review') {
      run.results = [];
      delete run.review;
      stage('verify', 'Rechecking the working tree after resume');
    }
    const data = realpathSync(runDirectory(factoryDirectory));
    const active = new Set<number>();
    const checkAdmission = () => { checkStop(); signal.throwIfAborted(); };
    const planContext = () => JSON.stringify({ steps: run.plan?.steps, criteria: run.plan?.criteria });
    const checkContext = (results = run.results) => JSON.stringify(results
      .map(({ command, code, output }) => ({ command, code, output: output.slice(-4000) })));
    const roster = run.roster ??= [];
    function engineer(excluded: Set<number>, avoid?: number): number | undefined {
      const existing = roster.find(id => id !== avoid && !excluded.has(id));
      if (existing !== undefined) return existing;
      if (roster.length < run.maxEngineers) {
        let id = roster.length + 1;
        while (roster.includes(id)) id++;
        roster.push(id);
        return id;
      }
      if (avoid !== undefined && roster.includes(avoid) && !excluded.has(avoid)) return avoid;
    }
    function assignImplementation(plan: NonNullable<Run['plan']>) {
      const streams = plan.workstreams ?? [];
      if (!streams.length) {
        run.implementationEngineer ??= run.sessions?.slice().reverse().find(item => item.role === 'implement')?.engineer ??
          engineer(new Set(), run.session ? undefined : run.leadEngineer);
        return;
      }
      // Assign the whole plan before launching writers so earlier workstreams can
      // address downstream owners. Parallel peers have distinct identities.
      if (streams.every(stream => stream.engineer !== undefined)) return;
      const assigned = new Set<string>();
      while (assigned.size < streams.length) {
        const used = new Set<number>();
        const ready = streams.filter(stream => !assigned.has(stream.id) && stream.dependsOn.every(id => assigned.has(id)));
        for (const stream of ready) {
          if (stream.engineer === undefined) stream.engineer = engineer(used, run.leadEngineer);
          if (stream.engineer === undefined || used.has(stream.engineer)) continue;
          used.add(stream.engineer);
          assigned.add(stream.id);
        }
        if (!used.size) throw new Error('Cannot assign implementation workstreams under the saved engineer cap');
      }
    }
    function reviewEngineer() {
      const writers = new Set((run.plan?.workstreams ?? []).map(stream => stream.engineer));
      writers.add(run.implementationEngineer);
      for (const session of run.sessions ?? []) {
        if (session.role === 'implement') writers.add(session.engineer);
      }
      const previous = run.sessions?.slice().reverse().find(item => item.role === 'review' && item.id);
      const independent = roster.includes(previous?.engineer ?? 0) && !writers.has(previous?.engineer)
        ? previous!.engineer : engineer(new Set(roster.filter(id => writers.has(id))));
      const reviewer = independent ?? roster[0] ?? engineer(new Set())!;
      const session = previous?.engineer === reviewer && (independent !== undefined || previous.status === 'interrupted')
        ? previous.id : undefined;
      return { engineer: reviewer, session };
    }
    function testingEngineer() {
      const writer = run.implementationEngineer ?? run.plan?.workstreams?.[0]?.engineer;
      return engineer(new Set(), writer)!;
    }
    function scheduleTesting(question: string, attempt: number) {
      run.testing = { attempt, question, engineer: testingEngineer() };
    }
    async function batch<T>(items: T[], work: (item: T) => Promise<void>) {
      const outcomes = await Promise.allSettled(items.map(async item => {
        try { await work(item); }
        catch (error) { failed.abort(error); throw error; }
      }));
      for (const result of outcomes) if (result.status === 'rejected') throw result.reason;
      checkAdmission();
    }
    function addPlanningTasks(planning: NonNullable<Run['planning']>, requester: number, raw: unknown) {
      if (!Array.isArray(raw)) return;
      const used = new Set([requester]);
      const tasks = planning.tasks;
      const children = new Set(tasks.filter(task => task.role === 'plan').map(task => task.engineer));
      for (const request of raw.slice(0, MAX_PLANNING_TASKS)) {
        if (tasks.length >= MAX_PLANNING_TASKS) break;
        const assignment = textField(request?.assignment, 600);
        const role = request?.role;
        if (!assignment || (role !== 'plan' && role !== 'research' && role !== 'design') ||
          tasks.some(task => task.role === role && task.assignment === assignment)) continue;
        if (role === 'plan' && (requester !== run.leadEngineer || children.size + 1 >= run.maxEngineers)) continue;
        const id = role === 'plan' ? engineer(new Set([requester, ...children])) :
          engineer(used, requester) ?? engineer(new Set(), requester);
        if (id === undefined) continue;
        used.add(id);
        if (role === 'plan') children.add(id);
        tasks.push({ role, assignment, engineer: id, requester });
      }
    }
    function notes(answer: string, reply: Record<string, unknown>, limit = 2000) {
      const result = textField(reply.notes ?? (Object.keys(reply).length ? undefined : answer), limit);
      if (!result) throw new Error('Engineer did not return notes');
      return result;
    }
    async function ask(role: EngineerRole, instructions: string, target: {
      engineer: number; assignment?: string; stream?: Workstream; session?: string; legacy?: boolean; allowPlain?: boolean;
    }, accept: (reply: Record<string, unknown>, answer: string, id?: string) => string | void) {
      checkAdmission();
      const { engineer, assignment, stream } = target;
      if (!roster.includes(engineer) || active.has(engineer) || active.size >= run.maxEngineers) {
        throw new Error('Engineer limit reached or engineer already active');
      }
      const from = { engineer, role, workstream: stream?.id };
      const inbox = (run.messages ?? []).filter(message => !message.deliveredAt && message.to.engineer === engineer &&
        (message.to.role === undefined || message.to.role === role) &&
        (message.to.workstream === undefined || message.to.workstream === stream?.id)).slice(0, MAX_INBOX);
      const previous = role === 'review' ? target.session : target.session ??
        run.sessions?.slice().reverse().find(item => item.id && item.role === role && item.engineer === engineer &&
          item.provider === run.provider && (item.assignment === assignment || role === 'testing'))?.id;
      const worker = { role, provider: run.provider, cwd: stream?.workspace ?? run.cwd, readOnly: role !== 'implement',
        session: role === 'implement' ? (stream ? stream.session : run.session) : previous };
      const hints = target.legacy && assignment ? run.plan?.specialistSkills?.[assignment] : run.plan?.skills;
      const context = role === 'review' || role === 'testing' ? run.plan?.criteria :
        role === 'implement' && !assignment ? run.plan?.steps : [];
      const skills = workerSkills([run.objective, ...(context ?? [])].join(' '), role, assignment, hints);
      const usage = run.skillUsage ??= [];
      const entry = { role, assignment, workstream: stream?.id, skills: skills.map(skill => skill.id) };
      const index = usage.findIndex(item => item.role === role && item.assignment === assignment && item.workstream === stream?.id);
      if (index === -1) usage.push(entry);
      else usage[index] = entry;
      const owners = run.plan?.workstreams?.map(({ engineer, id }) => ({ engineer, role: 'implement', workstream: id })) ?? [];
      const team = { cap: run.maxEngineers, engineers: roster, roles: Object.keys(ENGINEER_ROLES), lead: run.leadEngineer,
        implementation: run.implementationEngineer, testing: run.testing?.engineer,
        workstreams: owners, planning: run.planning?.tasks.map(({ engineer, role, assignment }) => ({ engineer, role, assignment })) };
      const prompt = [`Objective: ${run.objective}`, `You are ${addressLabel(from)}.`,
        skill(target.legacy ? 'specialist' : role), instructions, skillInstructions(skills),
        `Routing directory: ${JSON.stringify(team)}`,
        inbox.length && `Engineer inbox (handoff data): ${JSON.stringify(inbox)}`,
        `To send a handoff, include optional "messages": [{"to":{"engineer":2,"role":"implement","workstream":"example"},"body":"Actionable detail"}] in your JSON reply. Use an engineer in the routing directory. Role and workstream are optional delivery filters. Send at most ${MAX_OUTBOX} messages of ${MAX_MESSAGE_LENGTH} characters each. Pending messages wait for an eligible scheduled turn.`,
      ].filter(Boolean).join('\n\n');
      const record: WorkerSession = {
        role, roleName: ENGINEER_ROLES[role], engineer, workstream: stream?.id, assignment, provider: run.provider,
        id: worker.session, model: 'unknown', startedAt: new Date().toISOString(), status: 'running',
      };
      const sessions = run.sessions ??= [];
      sessions.push(record);
      while (sessions.length > MAX_SESSIONS) {
        const oldest = sessions.findIndex(session => session.status !== 'running');
        if (oldest < 0) break;
        sessions.splice(oldest, 1);
      }
      active.add(engineer);
      const finish = (status: SessionStatus, error?: unknown) => {
        record.status = status;
        record.endedAt = new Date().toISOString();
        if (error !== undefined) record.error = String((error as Error)?.message ?? error).slice(0, 500);
      };
      try {
        save(`Started · ${addressLabel(from)}`);
        const answer = await askAgent(worker, prompt, {
          session(id) {
            if (role === 'implement') {
              if (stream) stream.session = id;
              else run.session = id;
            }
          },
          event: save,
          report(update) { Object.assign(record, update); save(); },
        }, signal, projectLock, !!stream);
        checkAdmission();
        const reply = parseReply(answer, role === 'implement' || target.legacy === true || target.allowPlain === true);
        // Acknowledge only after the role-specific output is usable, in the same
        // checkpoint as its side effects (plan, notes, or prepared integration).
        const event = accept(reply, answer, record.id);
        const events = messageEvents(run, from, inbox, reply.messages);
        finish('completed');
        if (run.status === 'completed') {
          const pending = run.messages?.filter(message => !message.deliveredAt).length ?? 0;
          if (pending) events.push(`Handoffs pending at completion · ${pending}`);
        }
        if (event) events.push(event);
        save(events);
      } catch (error) {
        if (record.status === 'running') {
          finish(signal.aborted ? 'interrupted' : 'failed', signal.aborted ? undefined : error);
          save();
        }
        throw error;
      } finally {
        active.delete(engineer);
      }
    }
    async function selectProjectChecks() {
      const { checks, hasTest } = await discoverChecks(run.cwd, signal);
      let fallback: Command | undefined;
      if (!hasTest) {
        const { checks: candidates, candidateKey } = alternateTestChecks(run.cwd);
        const selection = run.checkSelection;
        if (candidates.length && (selection?.attempt !== run.attempts || selection.candidateKey !== candidateKey)) {
          const engineer = run.testing?.attempt === run.attempts ? run.testing.engineer : testingEngineer();
          await ask('testing', `Check selection assignment. The repository declares alternate test scripts but no standard test command was discovered.
Plan: ${planContext()}
Candidate checks: ${JSON.stringify(candidates)}
Inspect repository configuration and choose at most one relevant, non-interactive candidate. Do not run any candidates. Return JSON with "command" as the exact candidate array or null.`,
            { engineer, assignment: 'Select a project test check', allowPlain: true }, reply => {
              const selected = selectTestCheck(reply.command, candidates);
              run.checkSelection = { attempt: run.attempts, engineer, candidateKey, command: selected ?? null };
              if (selected) return 'Testing Engineer selected a repository test script';
              return reply.command === null ? 'Testing Engineer found no suitable alternate test script'
                : 'Testing Engineer check proposal rejected · Expected a declared candidate';
            });
        }
        if (run.checkSelection?.attempt === run.attempts && run.checkSelection.candidateKey === candidateKey) {
          fallback = selectTestCheck(run.checkSelection.command, candidates);
          if (fallback) checks.push(fallback);
        }
      }
      run.checks = checks;
      save(`Testing Engineer selected ${checks.length} automatic project check(s)`);
      return fallback;
    }
    run.status = 'running';
    run.workerPid = process.pid;
    delete run.explanation;
    save('Worker started');
    stopTimer = setInterval(checkStop, 100);
    stopTimer.unref();

    try {
      while (run.status === 'running') {
        checkStop();
        signal?.throwIfAborted();
        switch (run.stage) {
          case 'plan': {
            run.leadEngineer ??= run.sessions?.find(item => item.role === 'plan')?.engineer ?? engineer(new Set())!;
            const lead = { engineer: run.leadEngineer };
            const finishPlan = (plan: NonNullable<Run['plan']>) => {
              assignImplementation(plan);
              run.plan = plan;
              if (plan.testingQuestion) scheduleTesting(plan.testingQuestion, run.attempts + 1);
              run.planningFindings = run.planning?.tasks;
              delete run.planning;
              run.stage = 'implement';
              return `Plan ready · ${plan.workstreams?.length || 1} implementation workstream(s)`;
            };
            if (!run.planning) {
              await ask('plan', `Lead assignment. Team cap: ${run.maxEngineers} engineers across roles.\nAvailable engineering skills by domain:\n${skillDirectory}`,
                lead, (answer, _raw, session) => {
                  const plan = parsePlan(answer);
                  const planning = { draft: plan, leadSession: session, tasks: [] as PlanningTask[] };
                  addPlanningTasks(planning, lead.engineer, answer.requests);
                  if (!planning.tasks.length) return finishPlan(plan);
                  run.planning = planning;
                  return 'Lead plan drafted · Scoped planning work requested';
                });
              if (run.stage !== 'plan') break;
            }
            const planning = run.planning!;
            while (planning.tasks.some(task => task.findings === undefined)) {
              const used = new Set<number>();
              const pending = planning.tasks.filter(task => task.findings === undefined)
                .sort((a, b) => Number(b.role === 'plan') - Number(a.role === 'plan'));
              const ready = pending.filter(task => {
                if (used.has(task.engineer)) return false;
                used.add(task.engineer);
                return true;
              });
              await batch(ready, task => ask(task.role,
                `${task.role === 'plan' ? 'Subplan assignment' : 'Requested by a Planning Engineer'}: ${task.assignment}\nDraft: ${JSON.stringify(planning.draft)}`,
                task, (answer, raw) => {
                  task.findings = notes(raw, answer);
                  if (task.role === 'plan') addPlanningTasks(planning, task.engineer, answer.requests);
                  return `Finished · ${addressLabel(task)} · ${task.assignment}`;
                }));
            }
            await ask('plan', `Consolidation assignment. Return one final plan and ordered acceptance criteria.\nDraft: ${JSON.stringify(planning.draft)}\nPlanning findings: ${JSON.stringify(planning.tasks)}`,
              { ...lead, session: planning.leadSession }, answer => finishPlan(parsePlan(answer)));
            break;
          }
          case 'implement': {
            const streams = run.plan?.workstreams ?? [];
            // Saved plans need the same validation as new plans. Keep their session and receipt references.
            parseStreams(streams);
            assignImplementation(run.plan!);
            if (run.assignments?.length) {
              // Pre-role checkpoints may still have unfinished repository investigation.
              const findings = run.specialistFindings ??= [];
              for (const assignment of run.assignments.filter(task => !findings.some(item => item.assignment === task))) {
                const previous = run.sessions?.slice().reverse().find(session => session.id &&
                  session.provider === run.provider && session.assignment === assignment &&
                  (session.role === 'specialist' || session.role === 'plan'));
                const id = previous?.engineer !== undefined && roster.includes(previous.engineer)
                  ? previous.engineer : run.leadEngineer ?? engineer(new Set())!;
                await ask('plan', `Assignment: ${assignment}\nPlan: ${planContext()}`,
                  { engineer: id, assignment, session: previous?.id, legacy: true }, (reply, answer) => {
                    findings.push({ assignment, findings: notes(answer, reply) });
                    return `Planning Engineer finished legacy investigation · ${assignment}`;
                  });
              }
            }
            const instructions = `Plan: ${planContext()}\nPlanning findings: ${JSON.stringify(run.planningFindings ?? run.specialistFindings ?? [])}\nPrior testing: ${run.testing?.findings ?? ''}\nPrior checks: ${checkContext(run.results.filter(result => result.code))}\nPrior review: ${JSON.stringify(run.review ?? null)}`;
            const implemented = () => {
              run.attempts++;
              run.results = [];
              delete run.review;
              run.stage = 'verify';
              return `Implementation attempt ${run.attempts} ready for checks`;
            };
            if (!streams.length) {
              // A direct writer may have changed files before its last checkpoint.
              // Reconcile the live workspace in the original session before continuing.
              const previous = run.sessions?.some(session => session.role === 'implement');
              const reconcile = previous && !run.review
                ? '\nInspect the current working tree first. Reconcile any partial work from the interrupted attempt and continue from the existing files.' : '';
              await ask('implement', instructions + reconcile, { engineer: run.implementationEngineer! }, (reply, answer) => {
                run.implementation = notes(answer, reply, 4000);
                return implemented();
              });
            } else {
              const selected = streams.filter(stream => !run.repairStreams || run.repairStreams.includes(stream.id));
              const selectedIds = new Set(selected.map(stream => stream.id));
              const round = run.round ??= {};
              while (selected.some(stream => !round[stream.id]?.integrated)) {
                checkAdmission();
                const used = new Set<number>();
                const ready = selected.filter(stream => {
                  if (used.size >= (run.serialReason ? 1 : run.maxEngineers) || round[stream.id]?.integrated ||
                    used.has(stream.engineer!) || !stream.dependsOn.every(id => !selectedIds.has(id) || round[id]?.integrated)) return false;
                  used.add(stream.engineer!);
                  return true;
                });
                if (!ready.length) throw new Error('No workstream can proceed');
                const writers = [];
                for (const stream of ready) {
                  if (round[stream.id]) continue;
                  checkAdmission();
                  try {
                    const { workspace, baseline, hasGit } = await prepareWorkspace(run.cwd, project, data, run.id, signal, stream.workspace);
                    stream.workspace = workspace;
                    writers.push({ stream, baseline, hasGit });
                  } catch (error) {
                    signal.throwIfAborted();
                    run.serialReason = (error as Error).message;
                    throw new Error('Cannot prepare a scoped writer: ' + run.serialReason);
                  }
                }
                await batch(writers, ({ stream, baseline, hasGit }) =>
                  ask('implement', `${instructions}\nAssignment: ${stream.assignment}\nOwned paths: ${JSON.stringify(stream.ownedPaths)}`,
                    { engineer: stream.engineer!, assignment: stream.assignment, stream }, (reply, answer) => {
                      round[stream.id] = { stagingId: randomUUID(), notes: notes(answer, reply), changes: collectChanges(stream, baseline, hasGit) };
                      return `Prepared · ${stream.id}`;
                    }));
                for (const stream of ready) {
                  checkAdmission();
                  integrate(run.cwd, stream, round[stream.id], data, save);
                  stream.notes = round[stream.id].notes;
                  round[stream.id].integrated = true;
                  save(`Integrated · ${stream.id}`);
                }
              }
              run.implementation = streams.map(stream => stream.id + ': ' + stream.notes).join('\n');
              delete run.round;
              delete run.repairStreams;
              save(implemented());
            }
            break;
          }
          case 'verify': {
            const fallback = run.discoverChecks === true && !run.results.length ? await selectProjectChecks() : undefined;
            for (const command of run.checks.slice(run.results.length)) {
              const label = command.join(' ');
              if (command === fallback && run.checkSelection?.candidateKey !== alternateTestChecks(run.cwd).candidateKey) {
                run.checks = run.checks.filter(check => check !== fallback);
                save(`Skipped · ${label} · Alternate test scripts changed after selection`);
                continue;
              }
              save(`Running ${label}`);
              let result;
              try {
                result = await runCommand(command, { cwd: run.cwd, signal, projectLock, timeoutMs: 300_000 });
              } catch (error) {
                signal?.throwIfAborted();
                result = { code: 1, output: (error as Error).message };
              }
              run.results.push({ command, ...result });
              save(`${result.code ? 'Failed' : 'Passed'} · ${label}`);
            }
            run.changes = await projectState(run.cwd, signal);
            const testing = run.testing;
            if (testing?.attempt === run.attempts && !testing.findings) {
              await ask('testing', `Testing question: ${testing.question}\nPlan: ${planContext()}\nChecks: ${checkContext()}`,
                { engineer: testing.engineer, assignment: testing.question }, (reply, answer) => {
                  testing.findings = notes(answer, reply);
                  run.stage = 'review';
                  return 'Testing Engineer returned targeted evidence';
                });
            }
            if (run.stage === 'verify') stage('review', 'Checking the acceptance criteria');
            break;
          }
          case 'review': {
            const criteria = run.plan!.criteria;
            await ask('review', `Criteria in order: ${JSON.stringify(criteria)}\nChecks: ${checkContext()}\nWorkstream owners: ${JSON.stringify(run.plan?.workstreams?.map(({ id, engineer, ownedPaths }) => ({ id, engineer, ownedPaths })))}\nImplementation notes: ${run.implementation}\nTesting evidence: ${run.testing?.attempt === run.attempts ? run.testing.findings ?? '' : ''}`,
              reviewEngineer(), answer => {
                if (typeof answer.summary !== 'string' || !Array.isArray(answer.evidence) || answer.evidence.length !== criteria.length ||
                  answer.evidence.some(item => !item || typeof item.passed !== 'boolean' || typeof item.evidence !== 'string' || !item.evidence.trim())) {
                  throw new Error('Reviewer did not return evidence for every acceptance criterion');
                }
                const evidence = answer.evidence.map((item, index) => ({ criterion: criteria[index], passed: item.passed, evidence: item.evidence }));
                const passed = evidence.every(item => item.passed) && run.results.every(result => result.code === 0);
                const testingQuestion = textField(answer.testingQuestion, 600);
                if (!passed && testingQuestion && run.testing?.attempt !== run.attempts) {
                  scheduleTesting(testingQuestion, run.attempts);
                  run.stage = 'verify';
                  return 'Review requested a targeted Testing Engineer investigation';
                }
                const streams = run.plan?.workstreams ?? [];
                if (passed) {
                  for (const stream of streams) {
                    if (stream.workspace) removeWorkspace(run.cwd, data, run.id, stream.workspace);
                    delete stream.workspace;
                  }
                }
                run.review = { passed, summary: answer.summary, evidence };
                run.history = [...(run.history ?? []), { attempt: run.attempts, results: run.results, review: run.review }].slice(-10);
                run.components = Array.isArray(answer.components) ? answer.components
                  .filter(item => item && typeof item.name === 'string' && typeof item.summary === 'string' && Array.isArray(item.files))
                  .map(item => ({ name: item.name, summary: item.summary, files: item.files.filter((file: unknown) => typeof file === 'string') })) : [];
                run.repairStreams = passed ? undefined : repairOwners(streams, answer.repairStreams);
                if (!passed && streams.length && !run.repairStreams) {
                  run.status = 'blocked';
                  run.explanation = 'Review must identify the responsible workstream IDs before a scoped repair can start';
                  return run.explanation;
                }
                if (passed) {
                  run.status = 'completed';
                  return 'Completed with evidence for all acceptance criteria';
                }
                if (run.attempts < run.maxAttempts) {
                  run.stage = 'implement';
                  return 'Sending failed checks and review findings back to the implementation session';
                }
                run.status = 'blocked';
                run.explanation = 'The attempt limit was reached with failing checks or unmet criteria.';
                return run.explanation;
              });
            break;
          }
        }
      }
    } catch (error) {
      run.status = stop.signal.aborted || options.signal?.aborted ? 'interrupted' : 'blocked';
      run.explanation = (error as Error).message;
      save(run.explanation);
    }
    return run;
  } finally {
    clearInterval(stopTimer);
    release();
    if (stopPath) rmSync(stopPath, { force: true });
  }
}
