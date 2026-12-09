import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { availableParallelism, tmpdir } from 'node:os';
import { callerProvider } from './provider.js';
import { chooseSkills, skillDirectory, skillInstructions } from './skills.js';
import { askAgent } from './agent.js';
import { runCommand } from './process.js';
import { getRun, lockProject, saveRun, stopRequestPath } from './store.js';
import type { Command, Run, RunOptions, SessionStatus, Stage, WorkerSession } from './types.js';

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
  const checks = options.checks ?? await defaultChecks(cwd);
  if (!Array.isArray(checks) || checks.some(command => !Array.isArray(command) ||
    command.some(argument => typeof argument !== 'string') || !command[0]?.trim())) {
    throw new Error('Checks must be argument arrays, for example ["npm","test"]');
  }
  const run: Run = {
    id: randomUUID(), cwd, provider, maxAttempts, checks, discoverChecks: options.checks === undefined, objective: options.objective.trim(),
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
  let release;
  try {
    release = await lockProject(join(lockDirectory, `${key}.sqlite`));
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
    const signal = options.signal ? AbortSignal.any([options.signal, stop.signal]) : stop.signal;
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
    if (run.stage === 'verify' || run.stage === 'review') {
      run.results = [];
      delete run.review;
      stage('verify', 'Rechecking the working tree after resume');
    }
    function ask(role: 'plan' | 'specialist' | 'implement' | 'review', instructions: string, assignment?: string) {
      const worker = role === 'implement' ? run : { ...run, session: undefined, readOnly: true };
      const requested = assignment ? run.plan?.specialistSkills?.[assignment] : run.plan?.skills;
      const skills = chooseSkills(assignment ?? run.objective, requested);
      const usage = run.skillUsage ??= [];
      const entry = { role, assignment, skills: skills.map(skill => skill.id) };
      const index = usage.findIndex(item => item.role === role && item.assignment === assignment);
      if (index === -1) usage.push(entry);
      else usage[index] = entry;
      save();
      const prompt = [`Objective: ${run.objective}`, skill(role), instructions, skillInstructions(skills)].filter(Boolean).join('\n\n');
      // Keep a reference to this launch's entry: up to four specialists update their own entries concurrently.
      const record: WorkerSession = {
        role, ...(assignment === undefined ? {} : { assignment }), provider: run.provider,
        ...(worker.session ? { id: worker.session } : {}), model: 'unknown', startedAt: new Date().toISOString(), status: 'running',
      };
      const sessions = run.sessions ??= [];
      sessions.push(record);
      if (sessions.length > MAX_SESSIONS) sessions.splice(0, sessions.length - MAX_SESSIONS);
      save();
      const finish = (status: SessionStatus, error?: unknown) => {
        record.status = status;
        record.endedAt = new Date().toISOString();
        if (error !== undefined) record.error = String((error as Error)?.message ?? error).slice(0, 500);
        save();
      };
      return askAgent(worker, prompt, {
        session(id) { worker.session = id; if (worker === run) save(); },
        event: save,
        report(update) { Object.assign(record, update); save(); },
      }, signal).then(answer => {
        finish('completed');
        return answer;
      }, error => {
        if (signal?.aborted) finish('interrupted');
        else finish('failed', error);
        throw error;
      });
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
            const answer = parseObject(await ask('plan', `Available engineering skills by domain:\n${skillDirectory}`));
            run.plan = { steps: stringList(answer.steps, 'steps'), criteria: stringList(answer.criteria, 'criteria') };
            run.assignments = stringList(answer.assignments, 'assignments', true);
            run.plan.skills = chooseSkills(run.objective, answer.skills).map(skill => skill.id);
            const choices = answer.specialistSkills;
            run.plan.specialistSkills = Object.fromEntries(run.assignments.map(task => {
              const ids = choices && typeof choices === 'object' ? (choices as Record<string, unknown>)[task] : [];
              return [task, chooseSkills(task, ids).map(skill => skill.id)];
            }));
            stage('implement', `Plan ready · ${run.assignments.length + 1} engineering workers`);
            break;
          }
          case 'implement': {
            const findings = run.specialistFindings ??= [];
            const pending = (run.assignments ?? []).filter(task => !findings.some(item => item.assignment === task));
            async function work() {
              for (let assignment = pending.shift(); assignment; assignment = pending.shift()) {
                signal?.throwIfAborted();
                save(`Specialist started · ${assignment}`);
                const result = await ask('specialist', `Assignment: ${assignment}\nPlan: ${JSON.stringify(run.plan)}`, assignment);
                findings.push({ assignment, findings: result });
                save(`Specialist finished · ${assignment}`);
              }
            }
            const pool = Array.from({ length: Math.min(4, availableParallelism(), pending.length) }, work);
            const outcomes = await Promise.allSettled(pool);
            const failure = outcomes.find(outcome => outcome.status === 'rejected');
            if (failure?.status === 'rejected') throw failure.reason;
            run.implementation = await ask('implement', `Plan: ${JSON.stringify(run.plan)}\nSpecialist findings: ${JSON.stringify(run.specialistFindings)}\nPrior checks: ${JSON.stringify(run.results.filter(result => result.code))}\nPrior review: ${JSON.stringify(run.review ?? null)}`);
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
                result = await runCommand(command, { cwd: run.cwd, signal, timeoutMs: 300_000 });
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
            const answer = parseObject(await ask('review', `Criteria in order: ${JSON.stringify(criteria)}\nChecks: ${JSON.stringify(run.results.map(({ command, code, output }) => ({ command, code, output: output.slice(-4000) })))}\nImplementation notes: ${run.implementation}`));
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
            if (passed) {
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
      run.status = signal?.aborted ? 'interrupted' : 'blocked';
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
