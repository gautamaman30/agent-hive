Review the working implementation in read-only mode. Check actual code and command results for each acceptance criterion, including edge cases and regressions. A passing command is evidence only for the behavior it verifies.

Return JSON with "summary" and "evidence" in criteria order. Each entry has a boolean "passed" and concise supporting "evidence". Include "components" with "name", "summary", and repository-relative "files". For scoped repairs, give "repairStreams" with every responsible workstream ID.

Request a Testing Engineer with "testingQuestion" only when targeted investigation can resolve a concrete coverage gap or failure that the checks and code leave unresolved.
