import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { callerProvider } from './provider.js';
import { chooseSkills, workerSkills, skillDirectory, skillInstructions } from './skills.js';
import { askAgent } from './agent.js';
import { runCommand } from './process.js';
import { getRun, lockProject, runDirectory, saveRun, stopRequestPath } from './store.js';
import type { Command, Run, RunOptions, SessionStatus, Stage, WorkerSession, Workstream } from './types.js';

import { collectChanges, integrate, parseStreams, prepareWorkspace, removeWorkspace } from './workstreams.js';

const git: Command = ['git', '--no-optional-locks'];
const MAX_SESSIONS = 200;
const skill = (name: string) => readFileSync(new URL(`../skills/${name}.md`, import.meta.url), 'utf8');

function parseObject(answer: string): Record<string, unknown> {
  const fenced = /\x60\x60\x60(?:json)?\s*([\s\S]*?)\x60\x60\x60/i.exec(answer);
  const text = fenced?.[1] ?? answer;
  const value = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a JSON object');
  return value;
}

function stringList(value: unknown, label: string, allowEmpty = false): string[] {
  if (!Array.isArray(value) || (!allowEmpty && !value.length) ||
    value.some(item => typeof item !== 'string' || !item.trim())) {
    throw new Error(`Invalid ${label} returned by agent`);
  }
  return [...new Set(value.map(item => item.trim()))];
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

async function defaultChecks(cwd: string): Promise<Command[]> {
  const checks: Command[] = [];
  if (!(await runCommand([...git, 'rev-parse', '--verify', 'HEAD'], { cwd })).code) {
    checks.push([...git, 'diff', '--check', 'HEAD', '--', '.']);
  }
  try {
    const { scripts } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
    for (const name of ['lint', 'typecheck', 'test', 'build']) {
      if (typeof scripts?.[name] === 'string' && !scripts[name].includes('Error: no test specified')) {
        checks.push(['npm', 'run', name]);
      }
    }
  } catch (error) {
    if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return checks;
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
  const checks = options.checks ?? await defaultChecks(cwd);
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
    const save = (event?: string) => saveRun(run, factoryDirectory, event);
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
    async function ask(role: WorkerSession['role'], instructions: string, assignment?: string, stream?: Workstream) {
      checkAdmission();
      const roster = run.roster ??= [];
      let engineer = stream?.engineer;
      if (!engineer || active.has(engineer)) engineer = roster.find(id => !active.has(id));
      if (!engineer) {
        if (roster.length >= run.maxEngineers) throw new Error('Engineer limit reached');
        engineer = roster.length + 1;
        roster.push(engineer);
      }
      active.add(engineer);
      if (stream) stream.engineer = engineer;
      const worker = { ...run, cwd: stream?.workspace ?? run.cwd, readOnly: role !== 'implement',
        session: role === 'implement' ? (stream ? stream.session : run.session) : undefined };
      const hints = role === 'specialist' && assignment ? run.plan?.specialistSkills?.[assignment] : run.plan?.skills;
      const context = role === 'review' ? run.plan?.criteria : role === 'implement' && !assignment ? run.plan?.steps : [];
      const skills = workerSkills([run.objective, ...(context ?? [])].join(' '), role, assignment, hints);
      const usage = run.skillUsage ??= [];
      const entry = { role, assignment, workstream: stream?.id, skills: skills.map(skill => skill.id) };
      const index = usage.findIndex(item => item.role === role && item.assignment === assignment && item.workstream === stream?.id);
      if (index === -1) usage.push(entry);
      else usage[index] = entry;
      const prompt = [`Objective: ${run.objective}`, skill(role), instructions, skillInstructions(skills)].filter(Boolean).join('\n\n');
      const record: WorkerSession = {
        role, engineer, ...(stream ? { workstream: stream.id } : {}), ...(assignment === undefined ? {} : { assignment }), provider: run.provider,
        ...(worker.session ? { id: worker.session } : {}), model: 'unknown', startedAt: new Date().toISOString(), status: 'running',
      };
      const sessions = run.sessions ??= [];
      sessions.push(record);
      while (sessions.length > MAX_SESSIONS) {
        const oldest = sessions.findIndex(session => session.status !== 'running');
        if (oldest < 0) break;
        sessions.splice(oldest, 1);
      }
      save();
      const finish = (status: SessionStatus, error?: unknown) => {
        record.status = status;
        record.endedAt = new Date().toISOString();
        if (error !== undefined) record.error = String((error as Error)?.message ?? error).slice(0, 500);
        save();
      };
      return askAgent(worker, prompt, {
        session(id) {
          worker.session = id;
          if (role === 'implement') {
            if (stream) stream.session = id;
            else run.session = id;
          }
        },
        event: save,
        report(update) { Object.assign(record, update); save(); },
      }, signal, projectLock, !!stream).then(answer => {
        finish('completed');
        return answer;
      }, error => {
        if (signal?.aborted) finish('interrupted');
        else finish('failed', error);
        throw error;
      }).finally(() => active.delete(engineer));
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
            const answer = parseObject(await ask('plan', `Team cap: ${run.maxEngineers} engineers across roles.\nAvailable engineering skills by domain:\n${skillDirectory}`));
            run.plan = { steps: stringList(answer.steps, 'steps'), criteria: stringList(answer.criteria, 'criteria') };
            run.assignments = stringList(answer.assignments, 'assignments', true);
            run.plan.workstreams = parseStreams(answer.workstreams);
            run.plan.skills = chooseSkills('', answer.skills).map(skill => skill.id);
            const choices = answer.specialistSkills;
            run.plan.specialistSkills = Object.fromEntries(run.assignments.map(task => {
              const ids = choices && typeof choices === 'object' ? (choices as Record<string, unknown>)[task] : [];
              return [task, chooseSkills('', ids).map(skill => skill.id)];
            }));
            stage('implement', `Plan ready · ${run.plan.workstreams.length || 1} implementation workstream(s)`);
            break;
          }
          case 'implement': {
            const streams = run.plan?.workstreams ?? [];
            // Saved plans need the same validation as new plans. Keep their session and receipt references.
            parseStreams(streams);
            const findings = run.specialistFindings ??= [];
            const pending = (run.assignments ?? []).filter(task => !findings.some(item => item.assignment === task));
            // Batches join every admitted child before another launch or lock release.
            async function batch<T>(items: T[], work: (item: T) => Promise<void>) {
              const outcomes = await Promise.allSettled(items.map(async item => {
                try { await work(item); }
                catch (error) { failed.abort(error); throw error; }
              }));
              for (const result of outcomes) if (result.status === 'rejected') throw result.reason;
              checkAdmission();
            }
            while (pending.length) {
              await batch(pending.splice(0, run.maxEngineers), async assignment => {
                const result = await ask('specialist', `Assignment: ${assignment}\nPlan: ${planContext()}`, assignment);
                findings.push({ assignment, findings: result });
                save(`Specialist finished · ${assignment}`);
              });
            }
            const instructions = `Plan: ${planContext()}\nSpecialist findings: ${JSON.stringify(findings)}\nPrior checks: ${JSON.stringify(run.results.filter(result => result.code))}\nPrior review: ${JSON.stringify(run.review ?? null)}`;
            if (!streams.length) {
              // A direct writer may have changed files before its last checkpoint.
              // Reconcile the live workspace in the original session before continuing.
              const previous = run.sessions?.some(session => session.role === 'implement');
              const reconcile = previous && !run.review
                ? '\nInspect the current working tree first. Reconcile any partial work from the interrupted attempt and continue from the existing files.' : '';
              run.implementation = await ask('implement', instructions + reconcile);
            } else {
              const selected = streams.filter(stream => !run.repairStreams || run.repairStreams.includes(stream.id));
              const selectedIds = new Set(selected.map(stream => stream.id));
              const round = run.round ??= {};
              while (selected.some(stream => !round[stream.id]?.integrated)) {
                checkAdmission();
                const ready = selected.filter(stream => !round[stream.id]?.integrated &&
                  stream.dependsOn.every(id => !selectedIds.has(id) || round[id]?.integrated)).slice(0, run.serialReason ? 1 : run.maxEngineers);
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
                await batch(writers, async ({ stream, baseline, hasGit }) => {
                  const notes = await ask('implement', `${instructions}\nAssignment: ${stream.assignment}\nOwned paths: ${JSON.stringify(stream.ownedPaths)}`, stream.assignment, stream);
                  round[stream.id] = { stagingId: randomUUID(), notes, changes: collectChanges(stream, baseline, hasGit) };
                  save(`Prepared · ${stream.id}`);
                });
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
            }
            run.attempts++;
            run.results = [];
            delete run.review;
            stage('verify', `Implementation attempt ${run.attempts} ready for checks`);
            break;
          }
          case 'verify':
            if (run.discoverChecks) run.checks = await defaultChecks(run.cwd);
            for (const command of run.checks.slice(run.results.length)) {
              const label = command.join(' ');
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
            stage('review', 'Checking the acceptance criteria');
            break;
          case 'review': {
            const criteria = run.plan!.criteria;
            const answer = parseObject(await ask('review', `Criteria in order: ${JSON.stringify(criteria)}\nChecks: ${JSON.stringify(run.results.map(({ command, code, output }) => ({ command, code, output: output.slice(-4000) })))}\nWorkstream owners: ${JSON.stringify(run.plan?.workstreams?.map(({ id, ownedPaths }) => ({ id, ownedPaths })))}\nImplementation notes: ${run.implementation}`));
            checkAdmission();
            if (typeof answer.summary !== 'string' || !Array.isArray(answer.evidence) || answer.evidence.length !== criteria.length ||
              answer.evidence.some(item => !item || typeof item.passed !== 'boolean' || typeof item.evidence !== 'string' || !item.evidence.trim())) {
              throw new Error('Reviewer did not return evidence for every acceptance criterion');
            }
            const evidence = answer.evidence.map((item, index) => ({ criterion: criteria[index], passed: item.passed, evidence: item.evidence }));
            const passed = evidence.every(item => item.passed) && run.results.every(result => result.code === 0);
            run.review = { passed, summary: answer.summary, evidence };
            run.history = [...(run.history ?? []), { attempt: run.attempts, results: run.results, review: run.review }].slice(-10);
            run.components = Array.isArray(answer.components) ? answer.components
              .filter(item => item && typeof item.name === 'string' && typeof item.summary === 'string' && Array.isArray(item.files))
              .map(item => ({ name: item.name, summary: item.summary, files: item.files.filter((file: unknown) => typeof file === 'string') })) : [];
            const streams = run.plan?.workstreams ?? [];
            run.repairStreams = passed ? undefined : repairOwners(streams, answer.repairStreams);
            if (!passed && streams.length && !run.repairStreams) {
              throw new Error('Review must identify the responsible workstream IDs before a scoped repair can start');
            }
            if (passed) {
              for (const stream of run.plan?.workstreams ?? []) {
                if (stream.workspace) removeWorkspace(run.cwd, data, run.id, stream.workspace);
                delete stream.workspace;
              }
              run.status = 'completed';
              save('Completed with evidence for all acceptance criteria');
            } else if (run.attempts < run.maxAttempts) {
              stage('implement', 'Sending failed checks and review findings back to the implementation session');
            } else {
              run.status = 'blocked';
              run.explanation = 'The attempt limit was reached with failing checks or unmet criteria.';
              save(run.explanation);
            }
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
