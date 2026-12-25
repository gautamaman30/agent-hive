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

The hive plans the work, brings in engineers as needed, runs project checks, and reviews the result. Your agent gets a run ID right away and reports back when the run finishes. Run `agent-hive ui` to watch it live.

MCP tools and client options

| Tool | Purpose |
| --- | --- |
| `start_run` | Start a task and get its run ID |
| `get_status` | Check the current stage, engineer activity, and recent handoff status |
| `get_result` | Read the outcome, checks, testing and review evidence, and retained handoffs |
| `stop_run` | Request a stop and keep the checkpoint for resume |
| `resume_run` | Continue an interrupted or blocked run by its existing ID |
| `get_version` | Check the running MCP server version |
| `memory_list` | Find local Codex and Claude Code sessions and memory files |
| `memory_export` | Write a memory selection to a bundle file |
| `memory_inspect` | Read a bundle's version and file manifest |
| `memory_import` | Preview or restore a bundle into native provider layouts |
| `memory_transfer` | Stream a memory selection to an SSH destination |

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

The dashboard shows **Stop** for active runs and **Resume** for interrupted or blocked runs. **Run again** starts a new run with the saved objective, project, provider, engineer cap, and check settings.

Foreground `run` and `resume` print engineer activity and handoffs to stderr and the outcome to stdout. Use `--json` to get the full run record on stdout, or `agent-hive status <id>` to read a saved record.

### Other installation options

- Install in a project with `npm install @aman.gautam55/agent-hive` and run `npx agent-hive`.
- From source, run `npm ci && npm run build`, then `node dist/cli.js --help`.

## Migrate Codex and Claude Code memory

```sh
# Inventory both providers for this project, or across their local stores.
agent-hive memory list --cwd /work/my-project
agent-hive memory list --scope all

# Export the project, or select native session UUIDs or exact inventory file IDs.
agent-hive memory export project.hive-memory.gz --cwd /work/my-project
agent-hive memory export sessions.hive-memory.gz --session "$codex_id" --session "$claude_id"
agent-hive memory export memory.hive-memory.gz --cwd /work/my-project --file 'claude-memory:MEMORY.md'

agent-hive memory inspect project.hive-memory.gz
agent-hive memory import project.hive-memory.gz --cwd /new/my-project --dry-run
agent-hive memory import project.hive-memory.gz --cwd /new/my-project
```

| Scope | Contents |
| --- | --- |
| `project` (default) | Sessions from the working directory and its descendants, matching history and index records, Codex memory rows for those sessions, project instructions, and Claude project memory |
| `sessions` (implied by `--session`) | The selected transcripts, their supported history and index records, and associated Codex memory rows |
| `global` | User instructions, user-level Claude rules and subagent memory, and shared Codex generated memory |
| `all` | Both providers' local session and memory stores, including global items and Claude auto-memory directories for other projects |

Restrict discovery to one provider with `--agent codex` or `--agent claude`. Repeat `--session` for multiple UUIDs, or repeat `--file` with exact IDs from `memory list` in the same scope. If a UUID is ambiguous, narrow the provider or choose file IDs. The `all` scope inventories the provider stores. Use `project` to collect instructions from a source checkout.

Project selections omit Codex prompt history, session-index entries, and SQLite memory for a thread UUID if any of its rollouts belongs to another project or has an unknown project path. Matching transcripts remain selectable. If both plain and compressed copies match the project, the export uses the plain copy. If the selected Codex rollouts conflict, export and transfer fail before sending bundle data. Use exact file IDs to select one of the conflicting rollouts.

The version 1 bundle is a gzip stream with a manifest and file data. A named export requires a new file. Use `-` for raw bundle bytes on export stdout or for bundle input on stdin. The other CLI results are JSON on stdout. For example, `agent-hive memory export - --session "$codex_id" | agent-hive memory inspect -` prints the manifest of the streamed selection.

Use `--dry-run` to preview pending changes, identical entries, and conflicts. A conflict blocks the import and returns exit status 2. `--skip-conflicts` imports eligible entries and reports the rest. History entries are added once, Codex session-index records keep the destination's entry for an existing UUID, and matching files and memory rows are skipped on retries. Imports install individual files and apply SQLite rows in a transaction. Run one import per destination at a time with the destination providers idle.

Codex import checks for the session UUID in both the active and archived directories. It preserves existing rollouts when an incoming copy would duplicate a session across the two directories or duplicate a primary rollout or continuation. A plain `.jsonl` rollout and a `.jsonl.zst` rollout with the same base name also conflict. Distinct continuations of the same session can be imported into the directory that already holds the session.

### Native paths and relocation

- Codex uses `~/.codex` or `CODEX_HOME`. The bundle can include active and archived rollout JSONL files, session indexes, history, `AGENTS.md` and `AGENTS.override.md`, and Markdown under `memories` and `memories_v2`. Discovering or relocating Zstandard rollout files requires Node's Zstandard support, available from Node 22.15 in the Node 22 line. [Codex instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md) · [Node zlib reference](https://nodejs.org/download/docs/v22.15.0/api/zlib.html)
- Codex SQLite migration copies compatible `stage1_outputs` memory rows from `memories_<N>.sqlite` or older `state_<N>.sqlite` layouts. Agent Hive uses `CODEX_SQLITE_HOME` if set. Initialize a compatible database with Codex on the destination before importing these rows. Legacy schemas with a thread reference also require the corresponding thread to be indexed there. Codex manages its own thread indexes, so resume-picker visibility and reindexing depend on the installed Codex version. [Codex memory storage](https://github.com/openai/codex/blob/main/codex-rs/state/src/runtime/memories.rs)
- Claude Code uses `~/.claude` or `CLAUDE_CONFIG_DIR`. Supported files include `projects/<slug>/<uuid>.jsonl`, its JSONL subagent transcripts, history, instruction Markdown, and Markdown auto-memory. Agent Hive looks up auto-memory using the common Git checkout for worktrees. For a configured auto-memory directory, pass `--claude-memory-dir` at export or import as appropriate. Agent Hive accepts `CLAUDE_CODE_PROJECT_DIR_NAME` as a slug override for a long hashed project directory. Set it to the existing source slug for export or to the known destination slug for import. Use separate selections for projects that require different slug overrides. [Claude Code memory](https://code.claude.com/docs/en/memory) · [Claude Code sessions](https://code.claude.com/docs/en/sessions)
- Project bundles place instructions under the destination `--cwd`, which defaults to the current directory. Session and all-store bundles keep native paths by default. Pass `--cwd` to relocate known project metadata and Claude project directories. For a multi-project bundle without a single source base, also pass `--from-cwd /old/project` to map that subtree. Entries for other projects keep their original paths. Paths embedded in conversation content stay intact.
- For an all-store import with a custom Claude auto-memory directory, specify the source project with `--cwd` at export, or select memory files from a single project. The export records the common Git checkout for auto-memory even when the source is a subdirectory or worktree. The import's `--claude-memory-dir` can redirect that project's memory while keeping session paths intact.
- The file allowlist excludes provider authentication stores, runtime configuration, caches, Claude file-history snapshots, and ordinary repository files. The bundle retains native transcript and instruction contents, which may themselves contain sensitive text.

### Stream over SSH

```sh
agent-hive memory transfer user@host --session "$claude_id" --to-cwd /work/my-project --dry-run
agent-hive memory transfer user@host --session "$claude_id" --to-cwd /work/my-project
```

Transfer uses the installed `ssh` command, your SSH configuration, and batch authentication. The remote shell needs a compatible `agent-hive` on `PATH` and access to the remote provider stores. Use `--cwd` and `--claude-memory-dir` for source paths and `--to-cwd` and `--to-claude-memory-dir` for destination paths. The bundle streams to the remote importer on stdin. The command prints its result and reports blocking conflicts with exit status 2.

MCP exposes the same operations. Selection arguments are `provider`, `scope`, `cwd`, `sessionIds`, `files`, and `claudeMemoryDir`. Supply a `bundle` file path for export, inspect, or import. Use `cwd`, `fromCwd`, `claudeMemoryDir`, `dryRun`, and `skipConflicts` to control import. For `memory_transfer`, supply `host` and use `toCwd` and `toClaudeMemoryDir` for remote paths. MCP resolves local relative paths from the server's working directory or its `--cwd`.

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

1. A lead **Planning Engineer** sets acceptance criteria and chooses the smallest team the task warrants. Additional Planning Engineers can take bounded parts of a complex plan.
2. Any planner can request a **Research Engineer** for a concrete question that needs current primary sources, or a **Design Engineer** for substantial UI, component, or UX work. The lead combines the findings into one plan.
3. **Implementation Engineers** make the changes. Independent scoped writers work in private directories, and the coordinator validates ownership and integrates in stable dependency order.
4. The **Testing Engineer** selects checks from the repository, and Agent Hive runs them in the project working tree. Discovery includes Git whitespace checks, standard npm scripts, declared pytest configuration, and Go modules. When standard discovery finds alternate npm test scripts but no standard test, a read-only Testing Engineer can select one declared script. A Testing Engineer can also investigate a specific coverage gap or failure. Resuming verification rediscovers automatic checks against the current files and revisits alternate npm selections when their scripts or lifecycle hooks change.
5. A **Review Engineer** verifies the criteria independently when the team cap permits. The run completes when the checks and review pass. Repairs go back to the responsible implementation owners.

Set the team cap with CLI `run --max-engineers 2`, MCP `start_run` argument `"maxEngineers": 2`, or Node option `maxEngineers`. It defaults to 5 and must be a positive safe integer. All six roles share the cap on distinct engineers and concurrent work. An engineer can take on successive roles, and repairs reuse the relevant implementation session. Background workers and resume inherit the saved cap. The CLI rejects cap overrides on resume. Older runs default to 5.

Use CLI `--check` or pass a `checks` array through MCP or Node to override discovery. An explicit empty array skips command execution. Legacy runs with saved checks and no discovery setting keep their saved commands. Automatic pytest discovery uses the configuration formats supported by pytest installed in the local Python environment. Go discovery uses the local Go toolchain.

Scoped writers copy the current working files into private directories. Before admitting scoped writers, the coordinator checks that their private copies can preserve the starting layout. Staged Git changes, work started below the Git root, and external symlinks block admission. The run records the reason. Resume checks the layout again and can continue one private writer at a time once the layout is supported. Integration reserves private scratch directories on the destination filesystem, which must support hard links. When replacing a file, it briefly moves the original aside, checks its contents, and installs the new file only if the destination is still vacant. If another editor changes the file, integration stops and preserves the edit. Resume uses the saved receipt to finish an interrupted replacement.

The 219 skills cover algorithms, systems, application engineering, machine learning, and more. Each worker gets up to five relevant guides with procedures and verification steps. [Browse the skill index](skills/README.md)

The dashboard and MCP results show the skills selected. Session records identify the engineer, role, workstream, provider, model, and status. They also include token usage or cost when the provider reports them.

Engineers can send targeted handoffs across roles and workstreams. Each handoff identifies the sender, recipient, optional scope, and delivery state. Agent Hive delivers pending messages on the recipient's next eligible turn. The dashboard and full run record show retained messages, including any that remain pending when work ends. MCP `get_status` returns metadata for the latest ten handoffs and the total pending count. Use `get_result` to read the retained message bodies and testing findings.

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
