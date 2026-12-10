import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { chooseSkills, workerSkills, skillDirectory, skillInstructions } from '../dist/skills.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const catalog = JSON.parse(read('../skills/catalog.json'));
const entries = Object.entries(catalog).flatMap(([domain, skills]) =>
  Object.entries(skills).map(([id, terms]) => ({ id, terms, path: `${domain}/${id}/SKILL.md` })));
const skillIds = task => chooseSkills(task).map(skill => skill.id);

test('skill catalog, files, index, and documented counts stay synchronized', () => {
  const paths = entries.map(entry => entry.path).sort();
  const links = [...read('../skills/README.md').matchAll(/\]\(([^)]+\/SKILL\.md)\)/g)].map(match => match[1]).sort();
  const files = readdirSync(new URL('../skills/', import.meta.url), { recursive: true })
    .filter(path => path.endsWith('/SKILL.md')).sort();
  assert.deepEqual(links, paths);
  assert.deepEqual(files, paths);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  const counts = [...read('../README.md').matchAll(/\b(\d+) (?:engineering )?skills\b/g)].map(match => Number(match[1]));
  assert.deepEqual(counts, [entries.length, entries.length]);
  const directoryIds = skillDirectory.split('\n').flatMap(line => line.split(': ')[1].split(', '));
  assert.deepEqual(directoryIds, entries.map(entry => entry.id));

  for (const { id, terms, path } of entries) {
    const source = read(`../skills/${path}`);
    const lines = source.trimEnd().split('\n').length;
    assert.ok(lines >= 30 && lines <= 40, `${id} has ${lines} lines`);
    const frontmatter = /^---\nname: ([\w-]+)\ndescription: "(.+)"\n---\n/.exec(source);
    assert.equal(frontmatter?.[1], id, path);
    const [skill] = chooseSkills('', [id]);
    assert.equal(skill?.id, id, path);
    assert.deepEqual(skill.terms, terms, path);
    assert.ok(terms.length >= 2 && terms.every(term => /[a-z0-9]/i.test(term)), path);
    const procedure = /^### When to use\n\n(.+)\n\n### Steps\n([\s\S]+)\n### Common pitfalls\n([\s\S]+)$/m.exec(skill.procedure);
    assert.ok(procedure, path);
    assert.equal(procedure[1], JSON.parse(`"${frontmatter[2]}"`), path);
    assert.ok((procedure[2].match(/^\d+\. .+/gm) ?? []).length >= 3, path);
    assert.ok((procedure[3].match(/^- .+/gm) ?? []).length >= 2, path);
    assert.ok((skill.verify.match(/^- .+/gm) ?? []).length >= 2, path);
  }
});

test('skill selection preserves priority, normalization, deduplication, and the five-skill cap', () => {
  const task = 'Review module boundaries in checkout. Its policy imports infrastructure and needs to invert dependency direction.';
  const related = skillIds(task);
  assert.equal(related[0], 'dependency-inversion');
  assert.ok(related.includes('component-boundaries'));
  assert.equal(skillIds('Apply dependency inversion to checkout.')[0], 'dependency-inversion');
  assert.equal(skillIds('Clarify module boundaries around the export service.')[0], 'component-boundaries');
  const design = skillIds('Review the OOP design and apply SOLID and clean code before extending billing.');
  assert.equal(design[0], 'solid-design-review');
  assert.ok(design.includes('clean-code-review'));
  assert.equal(skillIds('The DOMAIN-OWNS-THE-PORT, but checkout still imports the database adapter.')[0],
    'dependency-inversion');
  assert.deepEqual(skillIds('Write a limerick about a purple umbrella.'), []);
  const requested = ['missing-skill', 'atomic-files', 'atomic-files', 'dependency-inversion',
    'adapter-pattern', 'ux-task-flows', 'observer-pattern', 'test-isolation'];
  assert.deepEqual(chooseSkills(task, requested).map(skill => skill.id),
    ['atomic-files', 'dependency-inversion', 'adapter-pattern', 'ux-task-flows', 'observer-pattern']);

  const [skill] = chooseSkills('An event may resume an interrupted agent after remote success.');
  assert.equal(skill.id, 'durable-agent-execution');
  assert.match(skillInstructions([skill]), /\[durable-agent-execution\][\s\S]*Persist the run ID[\s\S]*Verification:[\s\S]*before checkpointing the receipt/);
});

const prompts = [
  ['branch-by-abstraction', 'We need to replace implementation incrementally while both invoice engines run for comparison.'],
  ['command-query-separation', 'The account query has side effects and updates a receipt timestamp every time it reads.'],
  ['dead-code-removal', 'Help remove unreachable code left behind the permanently disabled CSV importer.'],
  ['domain-naming', 'Use the business glossary to make the settlement variables match what accounting calls them.'],
  ['duplicate-rule-extraction', 'The API and importer have the same validation rule for overdue invoices. Give it one owner.'],
  ['extract-function', 'Break up a long function that parses the upload, checks permissions, and starts a job.'],
  ['guard-clauses', 'Flatten nested conditions in the save handler while preserving which validation error appears first.'],
  ['move-method', 'This discount calculator shows feature envy and mostly reads the invoice fields.'],
  ['parameter-object', 'The report constructor has a long parameter list and callers keep swapping the two dates.'],
  ['split-phase', 'Separate parsing from evaluation so one parsed filter can run against multiple datasets.'],
  ['adapter-pattern', 'Adapt a vendor client so the shipping service can keep using its existing response contract.'],
  ['builder-pattern', 'Construct an object in stages because the test fixture has six optional configuration fields.'],
  ['chain-of-responsibility', 'Use an ordered handler chain for importing attachments with different supported formats.'],
  ['command-pattern', 'Represent each editor change as an undoable action that can be saved to history.'],
  ['composite-pattern', 'Treat groups and leaves uniformly when calculating total weight in a nested packing list.'],
  ['decorator-pattern', 'Stack optional wrappers around a billing client and make cache and logging order explicit.'],
  ['factory-method', 'A subclass chooses what to instantiate when creating a connector, while base initialization stays shared.'],
  ['observer-pattern', 'Views subscribe to object changes and must release their subscriptions when closed.'],
  ['strategy-pattern', 'Select a policy at runtime for each market while keeping invoice totals calculated through one interface.'],
  ['visitor-pattern', 'Visit each syntax node to collect names without adding another method to every AST class.'],
  ['durable-agent-execution', 'An agent crash after a tool call can leave a successful export without a local receipt.'],
  ['composition-over-inheritance', 'Replace subclass with delegation so thumbnail jobs can share resizing without inheriting storage.'],
  ['dependency-inversion', 'Our invoice policy imports infrastructure directly, so testing rules requires a running database.'],
  ['encapsulation', 'Hide mutable internal state so callers cannot invalidate a reservation by editing its items.'],
  ['entity-identity', 'Confirm it is the same entity after changes to the customer address and display name.'],
  ['interface-segregation', 'Read-only clients implement unused methods because the storage interface requires write operations.'],
  ['liskov-substitution', 'This subtype breaks caller contract by rejecting empty files that the base uploader accepts.'],
  ['open-closed-principle', 'Find an extension seam for new variants of statement export without rewriting the existing formatters.'],
  ['single-responsibility', 'Our Orders class has multiple reasons to change because it prices orders and formats receipts.'],
  ['valid-construction', 'Prevent partially initialized objects when a booking needs both a check-in and a check-out date.'],
  ['value-objects', 'Use equality by value for an immutable postal address so duplicate detection works.'],
  ['characterization-testing', 'We have legacy code without tests and need to preserve how it rounds refunds before replacing it.'],
  ['failure-minimization', 'Help reduce a failing input from a thousand records to the rows that still trigger the parser error.'],
  ['hang-diagnosis', 'The process is hung after a successful export and never exits. Capture where it waits.'],
  ['heap-retention', 'A growing heap across repeated thumbnail requests suggests images are still retained after cleanup.'],
  ['mutation-testing', 'Identify a surviving mutant in the invoice rounding rules and add an assertion to catch it.'],
  ['pairwise-testing', 'Build a pairwise test matrix from browser, locale, and billing region for the checkout release.'],
  ['regression-bisection', 'Find the first bad revision where export started dropping the final row.'],
  ['snapshot-testing', 'Review a snapshot diff after adding a status field to the public report response.'],
  ['test-double-fidelity', 'The in-memory fake diverges from storage on duplicate filenames and tests pass incorrectly.'],
  ['virtual-clock-testing', 'Advance a fake clock to verify that a cancelled reminder never fires at its deadline.'],
  ['ux-task-flows', 'Map the user journey for inviting a teammate and show how an expired invite can be recovered.'],
  ['responsive-visual-design', 'The settings layout overflows on phones when a translated label wraps to three lines.'],
  ['always-on-agent-controls', 'Set an agent spend cap and check that concurrent scheduled invoice summaries honor it.'],
  ['agent-harness-antipatterns', 'Audit the agent harness because forced delegation makes every support ticket repeat the same lookup.'],
  ['provider-documentation-lookup', 'Our OpenAI SDK version rejects a tool option copied from a different endpoint. Check the supported behavior.'],
  ['provider-documentation-lookup', 'A Claude API version header changed and our Messages request now fails. Check the first-party guidance.'],
  ['provider-documentation-lookup', 'The Gemini API version in production rejects the option that works in our preview client.'],
  ['adaptive-navigation', 'The account portal must collapse navigation on mobile without losing a partially completed billing form.'],
  ['client-form-validation', 'Design accessible validation errors for a signup form that sometimes receives a duplicate-email response.'],
  ['mobile-offline-sync', 'We need offline edits sync for mobile notes, including concurrent edits on two devices.'],
  ['mobile-lifecycle-state', 'Restore app after process death without dropping an unsaved expense draft.'],
  ['design-token-theming', 'Replace hardcoded panel colors with semantic color tokens and validate the dark theme.'],
  ['ci-cache-correctness', 'Investigate a stale CI cache that restored native dependencies built under the previous compiler.'],
  ['progressive-delivery', 'Define a canary rollout abort when the new checkout build increases failed payments.'],
  ['container-image-builds', 'Reduce container image size while preserving native image processing and startup behavior.'],
  ['restore-drills', 'Plan a database recovery drill to prove we can restore orders to just before a mistaken import.'],
  ['sql-plan-analysis', 'Read an EXPLAIN plan for a report whose rare status is fast but whose common status scans the table.'],
  ['sql-join-grain', 'A join duplicates report rows when orders have both several payments and multiple tags.'],
  ['outbox-relay', 'Publish after database commit without losing invoice events if the relay restarts.'],
  ['dataset-leakage-audit', 'Run a feature leakage audit on a churn model that appears to use refund events recorded after its prediction time.'],
  ['model-error-slicing', 'Compare model errors by slice because the invoice parser improved overall but may have regressed on handwritten totals.'],
  ['asymptotic-complexity', 'Derive time complexity for merging nested records and analyze auxiliary space when input lengths vary independently.'],
  ['linear-algebra-shapes', 'Trace tensor dimensions in a batched attention calculation where an accidental broadcast expands memory use.'],
  ['typescript-discriminated-unions', 'Add a TypeScript exhaustive switch for upload states so a new cancelled variant forces updates to its UI consumers.'],
  ['python-context-managers', 'Fix Python context manager cleanup when opening the second of several optional inputs fails.'],
  ['web-rendering-performance', 'Profile browser rendering for the slow sidebar toggle and reduce layout thrashing.'],
  ['optimistic-ui-updates', 'Rollback optimistic UI updates on a failed label edit without removing the later successful label.'],
  ['accessible-dialogs', 'Verify dialog focus restoration when deleting an item removes the control that opened the modal.'],
  ['infrastructure-drift', 'Review an infrastructure drift plan after an operator manually expanded a development storage volume.'],
  ['readiness-and-shutdown', 'Configure readiness versus liveness and drain connections on shutdown during a rolling deploy.'],
  ['schema-backfills', 'Make a resumable data backfill that populates invoice totals while writes continue.'],
  ['database-connection-limits', 'Review database pool sizing after a rollout doubled replicas and exhausted shared database connections.'],
  ['training-serving-parity', 'Investigate training serving skew for orders with a missing region code.'],
  ['decision-threshold-selection', 'Choose a classification threshold for invoice review with a fixed daily reviewer capacity.'],
  ['hash-table-invariants', 'Check our hash and equality contract after mutable order keys became unfindable in a map.'],
  ['disjoint-set-union', 'Use union-find connectivity to answer whether pairs of towns connect as roads are added.'],
  ['go-error-wrapping', 'Preserve wrapped Go errors when the repository returns a missing-record sentinel through several layers.'],
  ['rust-borrowed-apis', 'Avoid unnecessary Rust clones in a parser that only inspects request bodies and returns a span into the input.'],
  ['javascript-async-errors', 'Find a JavaScript unhandled promise rejection in the parallel thumbnail job.'],
  ['table-driven-tests', 'Add table-driven edge cases around the minimum and maximum allowed file sizes.'],
  ['exception-boundaries', 'Translate dependency errors so a temporary storage outage no longer returns an empty successful customer report.'],
  ['solid-design-review', 'Review this OOP design and apply SOLID principles to a billing module that creates its own mail and storage clients.'],
  ['design-pattern-selection', 'Review design patterns for a billing service that needs selectable tax calculations and incompatible vendor clients.'],
  ['clean-code-review', 'Do a clean code review of the invoice import path where variable names and retry branches obscure what happens.'],
  ['debugging-workflow', 'Help debug a failing test where an invoice uses the previous customer\'s address only after a second import.'],
];

test('realistic prompts route to the intended skills without explicit selection', () => {
  for (const [id, prompt] of prompts) {
    const chosen = skillIds(prompt);
    assert.ok(chosen.includes(id), `${id} missing from [${chosen.join(', ')}] for ${prompt}`);
  }
});

const expansionPrompts = [
  ['user-research-interviews', 'Write a research discussion guide for a discovery interview with finance staff about their last refund.'],
  ['moderated-usability-testing', 'Run a moderated usability session on the returns prototype and observe task completion after a seeded shipping error.'],
  ['interaction-states', 'Build a component state matrix for the confirm button, including hover, focus, pressed, and pending states. Check keyboard modal interaction too.', 'accessible-dialogs'],
  ['indexeddb-migrations', 'Handle a blocked IndexedDB upgrade when an older tab stays open during an IndexedDB version upgrade that adds a notes index.'],
  ['browser-storage-eviction', 'The browser storage quota is exhausted after downloading attachments. Check how drafts recover after origin storage eviction.'],
  ['native-deep-linking', 'Open receipts from iOS Universal Links and Android App Links. Check links after restoring the app and after sign-in.'],
  ['gitops-sync-order', 'Use Argo CD sync waves to keep checkout on the previous revision when GitOps dependency health checks report a failed migration job.'],
  ['database-lock-diagnosis', 'Trace a Postgres lock wait to the blocking transaction. Queries now queue during a migration even though database pool sizing stayed the same.', 'database-connection-limits'],
  ['agent-delegation-handoffs', 'Define an agent handoff contract for delegated invoice audits and require specialist handoff evidence when a worker returns partial results.'],
  ['agent-harness-replay', 'Replay agent tool traces for a failed receipt lookup. Use an agent replay fixture to test bounded retries while keeping tools offline.', 'bounded-retries'],
  ['paired-model-evaluation', 'Compare models on the same examples using a paired bootstrap. Does the candidate improve receipt extraction enough to ship?'],
  ['online-ab-experiments', 'For an online A/B test of a checkout change, investigate a sample ratio mismatch before interpreting the conversion lift.'],
  ['inference-streaming-latency', 'Time to first token spiked behind a proxy and inter-token latency rose for long requests. Profile continuous batching alongside client disconnects.', 'inference-batching'],
];

test('new guides rank first for their tasks and supply procedure and verification', () => {
  for (const [id, prompt, related] of expansionPrompts) {
    const selected = chooseSkills(prompt);
    const [first] = selected;
    assert.equal(first?.id, id, prompt);
    assert.equal(skillInstructions([first]), `[${id}] ${first.procedure}\nVerification: ${first.verify}`, id);
    if (related) {
      assert.ok(selected.some(skill => skill.id === related), `${related} should also match ${prompt}`);
      assert.deepEqual(chooseSkills(prompt, [], 1).map(skill => skill.id), [id], prompt);
      assert.deepEqual(chooseSkills(prompt, [related], 1).map(skill => skill.id), [related], prompt);
    }
  }
});

test('worker suggestions require assignment evidence and cannot displace stronger matches', () => {
  const ui = 'composite-widget-keyboard-navigation';
  const io = 'child-process-io-pipelines';
  const objective = 'Fix toolbar keyboard navigation and the child process I/O pipeline';
  const hints = ['atomic-files', 'formal-invariants', ui, io, io, 'unknown', null];
  for (const suggestions of [hints, hints.toReversed()]) {
    const selected = assignment => workerSkills(objective, 'implement', assignment, suggestions).map(s => s.id);
    assert.deepEqual(selected('Implement roving tabindex for the toolbar'), [ui]);
    assert.deepEqual(selected('Drain stdout and stderr after closing child stdin'), [io]);
    assert.deepEqual(selected('Correct the spelling of the release title'), []);
  }
});
