import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { runCommand } from './process.js';
import type { Command } from './types.js';

export const git: Command = ['git', '--no-optional-locks'];
const python = process.platform === 'win32' ? 'python' : 'python3';

function configuration(cwd: string, name: string): string | undefined {
  const path = join(cwd, name);
  try {
    const info = statSync(path, { throwIfNoEntry: false });
    if (info?.isFile()) return readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

function npmScripts(cwd: string): Map<string, string> {
  try {
    const manifest = JSON.parse(configuration(cwd, 'package.json') ?? '{}');
    return new Map(Object.entries(manifest?.scripts ?? {}).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return new Map();
  }
}

function usableScript(script: string | undefined): boolean {
  return Boolean(script?.trim() && !script.includes('Error: no test specified'));
}

// Only offer named test scripts. The model never supplies arguments to a runner
// or expands the set of checks that the project declares.
export function alternateTestChecks(cwd: string): { checks: Command[]; candidateKey: string } {
  const scripts = npmScripts(cwd);
  const names = usableScript(scripts.get('test')) ? [] : [...scripts.keys()]
    .filter(name => /^test:[a-z0-9][a-z0-9:_-]{0,63}$/i.test(name) && usableScript(scripts.get(name)))
    .sort().slice(0, 12);
  // npm runs the corresponding pre and post hooks as part of each check.
  const definitions = names.map(name => [name, scripts.get(name), scripts.get('pre' + name), scripts.get('post' + name)]);
  return {
    checks: names.map(name => ['npm', 'run', name]),
    candidateKey: createHash('sha256').update(JSON.stringify(definitions)).digest('hex'),
  };
}

export function selectTestCheck(proposal: unknown, candidates: Command[]): Command | undefined {
  if (!Array.isArray(proposal)) return;
  return candidates.find(command => command.length === proposal.length &&
    command.every((argument, index) => argument === proposal[index]));
}

// Ask the installed pytest to parse candidates without invoking its CLI,
// which would load project conftest files and plugins.
const pytestConfig = `
import sys
from pathlib import Path

try:
    from _pytest.config import UsageError
    from _pytest.config.findpaths import load_config_dict_from_file
    from _pytest.outcomes import Failed
except ImportError:
    sys.exit(0)

for name in sys.argv[1:]:
    try:
        if load_config_dict_from_file(Path(name)) is not None:
            print(name)
            break
    except (UsageError, Failed, OSError, ValueError, TypeError, AttributeError, ImportError):
        continue
`;

async function probe(command: Command, options: Parameters<typeof runCommand>[1]) {
  try {
    const result = await runCommand(command, { timeoutMs: 5_000, ...options });
    if (result.code === 0) return result.output.trim();
  } catch (error) {
    options.signal?.throwIfAborted();
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

async function pythonCheck(cwd: string, signal?: AbortSignal): Promise<Command | undefined> {
  const configs = ['pytest.toml', '.pytest.toml', 'pytest.ini', '.pytest.ini', 'pyproject.toml', 'tox.ini', 'setup.cfg']
    .filter(name => statSync(join(cwd, name), { throwIfNoEntry: false })?.isFile());
  if (!configs.length) return;
  const config = await probe([python, '-I', '-B', '-c', pytestConfig, ...configs], { cwd, signal });
  if (config && configs.includes(config)) return [python, '-m', 'pytest', '-c', config];
}

async function goCheck(cwd: string, signal?: AbortSignal): Promise<Command | undefined> {
  if (!statSync(join(cwd, 'go.mod'), { throwIfNoEntry: false })?.isFile()) return;
  const env = {
    ...process.env, GOENV: 'off', GOFLAGS: '', GOWORK: 'off', GOTOOLCHAIN: 'local', GOTELEMETRY: 'off',
    GOPROXY: 'off', GONOPROXY: 'none', GOSUMDB: 'off',
  };
  // With no module arguments, Go validates and lists only the current module.
  if (await probe(['go', 'list', '-mod=readonly', '-m'], { cwd, signal, env })) return ['go', 'test', './...'];
}

export async function discoverChecks(cwd: string, signal?: AbortSignal): Promise<{ checks: Command[]; hasTest: boolean }> {
  const [head, pytest, go] = await Promise.all([
    runCommand([...git, 'rev-parse', '--verify', 'HEAD'], { cwd, signal, timeoutMs: 30_000 }),
    pythonCheck(cwd, signal),
    goCheck(cwd, signal),
  ]);
  const scripts = npmScripts(cwd);
  const checks: Command[] = [];
  if (!head.code) checks.push([...git, 'diff', '--check', 'HEAD', '--', '.']);
  for (const name of ['lint', 'typecheck', 'test', 'build']) {
    if (usableScript(scripts.get(name))) checks.push(['npm', 'run', name]);
  }
  if (pytest) checks.push(pytest);
  if (go) checks.push(go);
  return { checks, hasTest: usableScript(scripts.get('test')) || Boolean(pytest || go) };
}
