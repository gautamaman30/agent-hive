# Agent Hive

A local software factory for Codex and Claude Code.

- Turn a coding prompt into a plan, implementation, and independent review.
- Scale the worker team to the task and draw from 217 engineering skills.
- Track changes, checks, and retries in a local dashboard.

## Install the package

- Requires Node.js 22.13+, Git, and a signed-in Codex or Claude Code CLI.
- Once published, install globally with the commands below.

```sh
npm install -g @aman.gautam55/agent-hive
agent-hive --help
agent-hive --version
```

- Install in a project with `npm install @aman.gautam55/agent-hive` and run `npx agent-hive`.
- From source, run `npm ci && npm run build`, then `node dist/cli.js --help`.

## Run a task

```sh
agent-hive run "Add CSV export to the reports page" --agent codex --check '["npm","test"]'
agent-hive ui
```

- Run from the working tree you want Agent Hive to edit.
- Open the address printed by `agent-hive ui` to see progress and verification results.
- Use `--background` to get a run ID. Inspect it with `agent-hive status <id>` or continue with `agent-hive resume <id>`.
- Use `agent-hive stop <id>` to request interruption. Check `agent-hive status <id>` for `interrupted` before resuming.
- Repeat `--check` to supply multiple commands. Defaults include available npm checks and a diff check in Git repositories with commits.

## Worker selection

- The planner sets acceptance criteria and decides which parts need specialist investigation.
- Up to four specialists investigate concurrently and save findings for resume.
- The implementation engineer owns the edits and revises them after failed checks or review.
- A run completes when all checks pass and the reviewer confirms the criteria are met. Resuming verification reruns checks on the current files.

## Engineering skills

- 217 skills cover algorithms, systems, application engineering, machine learning, and more. [Browse the skill index](skills/README.md)
- Each worker gets up to five relevant skills with procedures and verification steps.
- The dashboard and MCP results show which skills workers received.
- Each run records every worker session (role, provider, session ID, model, timing, status, and token usage or cost when the CLI reports them). See `sessions` in `agent-hive status`, `get_status`, `get_result`, and the dashboard.

## Call it from a coding agent

### Codex

```toml
[mcp_servers.agent-hive]
command = "agent-hive"
args = ["mcp"]
```

### Claude Code

```sh
claude mcp add agent-hive -- agent-hive mcp
```

- Ask your agent to start a run and return its ID. Use `start_run`, `get_status`, and `get_result` to run and inspect work, `stop_run` to request interruption by run ID, and `get_version` to check the server version.
- Workers use the recognized calling provider. For clients with a generic name, set `--agent claude` or `--agent codex`.
- Use absolute paths for the executable or `cwd` when your client starts outside your shell environment or project.

## Call it from Node

```js
import { createRun, executeRun, getRun } from '@aman.gautam55/agent-hive';

const run = await createRun({
  objective: 'Add CSV export to the reports page',
  cwd: process.cwd(),
  provider: 'claude',
  checks: [['npm', 'test']],
});

const finished = await executeRun(run.id);
console.log(finished.status, getRun(run.id).review);
```

- Pass an `AbortSignal` to `executeRun` or press Ctrl+C in a foreground CLI run to interrupt and save progress.

## Local data

- Run records can contain prompts, paths, diffs, and command output.
- The default directory is `~/.agent-hive`. Override it with `AGENT_HIVE_HOME` or `--data-dir`.
- The dashboard listens on loopback. Agent Hive sends no telemetry, and model requests follow the provider’s data settings.

## Release

- For a manual release, run `npm ci`, `npm test`, and `npm pack --dry-run`, then sign in and run `npm stage publish --access public`.
- For GitHub Actions, configure `gautamaman30/agent-hive` and `publish.yml` as a trusted publisher with staged publishing permission. [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
- Commit each version bump and push a matching tag, such as `v0.1.1`, to have GitHub Actions stage it.
- Review and approve the version with 2FA in npm’s Staged Packages page. [npm staged publishing](https://docs.npmjs.com/staged-publishing/)

## License

[MIT](LICENSE)
