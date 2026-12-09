---
name: cli-contracts
description: "Use when scripts depend on a command's arguments, output channels, or exit status."
---

# Cli contracts

## Procedure

### When to use

Use when scripts depend on a command's arguments, output channels, or exit status.

### Steps

1. Define argument precedence, stdout versus stderr, machine-readable output, and termination semantics.

2. Describe precedence for flags and defaults and validate ambiguous combinations before work begins.

3. Keep machine output complete on stdout and route progress and diagnostics to stderr.

### Common pitfalls

- A banner before JSON breaks downstream parsers. Run the command under a pipe as well as a terminal.

- Swallowing child failure returns a false success. Translate execution and signal failures to documented statuses.

## Verification

- Pipe output to a parser and exercise invalid input, cancellation, and a failed command.

- Capture stdout, stderr, and exit code separately for one successful invocation and one invalid option.
