# Agent Hive

A software factory for Codex and Claude Code. Describe a feature, and a team of AI workers plans, builds, tests, and reviews it using 219 engineering skills.

![Bee workers moving a task through plan, build, test, and review in Agent Hive](https://raw.githubusercontent.com/gautamaman30/agent-hive/main/docs/agent-hive.gif)

## Quickstart with MCP

### 1. Install Agent Hive

You need Node.js 22.13+, Git, and a signed-in Codex or Claude Code CLI.

```sh
npm install -g @aman.gautam55/agent-hive
```

### 2. Connect your coding agent

| Client | Command |
| --- | --- |
| Claude Code | `claude mcp add -s user agent-hive -- agent-hive mcp` |
| Codex | `codex mcp add agent-hive -- agent-hive mcp` |

Restart your session so the new tools load.

Configure Codex with TOML

Add this to `~/.codex/config.toml`.

```toml
[mcp_servers.agent-hive]
command = "agent-hive"
args = ["mcp"]
```



### 3. Open a session and ask

Open `codex` or `claude` in your project and describe the feature. Mention Agent Hive and leave the rest to the hive.

```text
Use agent-hive to add a dynamic integration layer for connectors, should be versioned, sandboxed
```

The hive plans the work, splits it across engineers, writes and runs the tests, and reviews the result. Your agent gets a run ID right away and reports back when the run finishes. Run `agent-hive ui` to watch it live.

MCP tools and client options

| Tool | Purpose |
| --- | --- |
| `start_run` | Start a task and get its run ID |
| `get_status` | Check the current stage and recent events |
| `get_result` | Read the outcome, checks, and review evidence |
| `stop_run` | Request a stop and keep the checkpoint for resume |
| `resume_run` | Continue an interrupted or blocked run by its existing ID |
| `get_version` | Check the running MCP server version |

- Agent Hive detects Codex and Claude Code and uses the matching workers. For other MCP clients, launch with `agent-hive mcp --agent codex` or `--agent claude`.
- If your client starts outside your shell or project, use the full path to `agent-hive` or pass `--cwd`.



## Run a task from the terminal

```sh
agent-hive run "Add CSV export to the reports page" --agent codex --check '["npm","test"]'
```

Run from the working tree you want to edit. Use `--agent claude` for Claude Code. Repeat `--check` to add verification commands. Defaults include available npm checks and a diff check in Git repositories with commits.

| To | Run |
| --- | --- |
| Start a task in the background | Add `--background` to the run command to get its ID |
| Inspect a run | `agent-hive status <id>` |
| Request a stop | `agent-hive stop <id>` |
| Continue from a checkpoint | `agent-hive resume <id>` |
| Open the dashboard | `agent-hive ui`, then open the printed URL |
| List commands or check the version | `agent-hive --help` or `agent-hive --version` |

After requesting a stop, check for `interrupted` before resuming. Press Ctrl+C to interrupt and save progress on a foreground run.

The dashboard shows **Stop** for active runs and **Resume** for interrupted or blocked runs. **Run again** starts a new run with the saved objective, project, provider, and check settings. Reload the page or return to it to see the latest saved state.

### Other installation options

- Install in a project with `npm install @aman.gautam55/agent-hive` and run `npx agent-hive`.
- From source, run `npm ci && npm run build`, then `node dist/cli.js --help`.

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

Pass an `AbortSignal` to `executeRun` to interrupt and save progress.

## How the factory works

1. A planner sets acceptance criteria and decides where specialist input is needed.
2. Specialists investigate concrete questions when needed. Simple work uses one engineer across successive roles.
3. Independent scoped implementations use private working directories. The coordinator validates ownership and integrates changes in stable dependency order before checks and review.
4. The run completes when checks pass and an independent reviewer verifies the criteria. Resuming verification reruns checks against the current files.

Set the team cap with CLI `run --max-engineers 2`, MCP `start_run` argument `"maxEngineers": 2`, or Node option `maxEngineers`. It defaults to 5 and must be a positive safe integer. Planning, design, investigation, implementation, and review share the same roster. Retries reuse engineer slots and the relevant implementation session. When several workstreams exist, a failed review must identify the responsible owners before another writer can start. Background workers and resume inherit the saved cap. The CLI rejects cap overrides on resume. Older runs default to 5.

Scoped writers copy the current working files into private directories. Before admitting scoped writers, the coordinator checks that their private copies can preserve the starting layout. Staged Git changes, work started below the Git root, and external symlinks block admission. The run records the reason. Resume checks the layout again and can continue one private writer at a time once the layout is supported. Integration reserves private scratch directories on the destination filesystem, which must support hard links. When replacing a file, it briefly moves the original aside, checks its contents, and installs the new file only if the destination is still vacant. If another editor changes the file, integration stops and preserves the edit. Resume uses the saved receipt to finish an interrupted replacement.

The 219 skills cover algorithms, systems, application engineering, machine learning, and more. Each worker gets up to five relevant guides with procedures and verification steps. [Browse the skill index](skills/README.md)

The dashboard and MCP results show the skills selected. Run records include worker roles, providers, session IDs, models, timing, and status, plus token usage or cost when the provider reports them. Look for `sessions` in the dashboard, `agent-hive status`, `get_status`, or `get_result`.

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
