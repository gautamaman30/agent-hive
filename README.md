# Agent Hive

Agent Hive turns a coding objective into a local run with a plan, an automatically sized engineering team, implementation, verification, and review. It uses the Codex or Claude Code CLI already installed on your machine.

## Install the package

Requires Node.js 22.13 or newer, Git, and a working login for your chosen coding agent. The initial release can be built and installed from a tarball.

```sh
npm ci
npm pack
npm install -g ./agent-hive-0.1.0.tgz
```

For a project-local install, run `npm install /path/to/agent-hive-0.1.0.tgz` in the project and invoke the CLI with `npx agent-hive`.

## Run a task

```sh
agent-hive run "Add CSV export to the reports page" --agent codex --check '["npm","test"]'
agent-hive ui
```

Open the loopback address printed by the UI command. The dashboard shows affected components, acceptance criteria, check output, previous attempts, and activity. Start a run with `--background` to return its ID immediately. Use `agent-hive status <id>`, `agent-hive list`, and `agent-hive resume <id>` to inspect or continue work.

Checks are executable-and-argument arrays. Repeat `--check` for multiple commands. A resumed verification or review reruns checks against the current files. With no explicit checks, the factory discovers applicable npm lint, typecheck, test, and build scripts and adds a diff check for a committed Git project. A review evaluates every criterion, and the run completes only if the review and every configured command pass. Revisions resume the implementation session with failed checks and review findings. Run this in the working tree you want the agent to edit.

## Worker selection

The planner creates independent specialist assignments only when the task benefits from them. Simple work goes straight to the implementation engineer. Larger tasks queue all planned assignments and run up to four specialists concurrently, bounded by available CPU parallelism. Completed specialist findings are saved individually for resume. Specialists investigate their assigned code, identify invariants and edge cases, and report complexity tradeoffs where relevant. The implementation engineer integrates the findings and owns the edits. A separate reviewer checks the result. The CLI and API choose the team without a worker-count argument.

## Engineering skills

The package includes 120 engineering skills across algorithms, systems, concurrency, distributed systems, data engineering, programming languages and foundations, machine learning, LLM systems, model serving, verification, application engineering, and network reliability.

Browse the [engineering skill index](skills/README.md). Each skill lives in its own `skills/<domain>/<skill>/SKILL.md` file with a procedure and verification method. The planner receives the catalog of skill IDs and chooses up to five per assignment. The runtime supplements those choices using task vocabulary. For example, an inference batching change might use `inference-batching`, `kv-cache`, and `performance-experiments`. The worker receives the selected procedures, while the dashboard and MCP result record which skills were supplied. Execution evidence appears in the check results and criterion review.

## Call it from a coding agent

Register a local stdio MCP server named `agent-hive` with command `agent-hive` and arguments `["mcp"]`. Use an absolute path to the installed executable if your coding client's PATH differs from your terminal's. The tool exposes `start_run`, `get_status`, and `get_result`. Pass the target project as an absolute `cwd` in `start_run` when the client starts the server outside that project.

For example, add this MCP configuration to Codex.

```toml
[mcp_servers.agent-hive]
command = "agent-hive"
args = ["mcp"]
```

For Claude Code, use a local server declaration.

```sh
claude mcp add agent-hive -- agent-hive mcp
```

Ask the calling agent to start a factory run and give you its run ID. When Codex or Claude Code identifies itself at MCP initialization, every worker uses that provider. For clients with a generic name, configure the MCP server with `--agent claude` or `--agent codex`. Direct CLI and Node calls use an explicit provider first, then a recognizable calling-agent environment, with Codex as the default.

## Call it from Node

```js
import { createRun, executeRun, getRun } from 'agent-hive';

const run = await createRun({
  objective: 'Add CSV export to the reports page',
  cwd: process.cwd(),
  provider: 'claude',
  checks: [['npm', 'test']],
});

const finished = await executeRun(run.id);
console.log(finished.status, getRun(run.id).review);
```

Pass an AbortSignal to `executeRun` to interrupt the worker and keep its checkpoint. For the CLI, Ctrl+C interrupts a foreground run.

## Local data

Run records can contain prompts, file paths, diffs, and command output. They are stored in `~/.agent-hive` unless overridden with `AGENT_HIVE_HOME` or `--data-dir`. Existing runs in `~/.factory-workbench` or `~/.software-factory` remain available when the new default directory does not exist. The dashboard listens on loopback and the factory has no telemetry. Codex and Claude Code still send their model requests through their configured providers and follow their own data settings.
