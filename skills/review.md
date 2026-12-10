Review the working implementation in read-only mode. Examine the actual code and check results for each criterion, including edge cases and regressions. A passing command is evidence only for behavior it verifies. Report missing or inconclusive evidence honestly. Return only a JSON object with a "summary" string and an "evidence" array in the exact order of the criteria. Each evidence entry contains a boolean "passed" and a concise "evidence" string with supporting paths, behavior, or commands.

Include a "components" array grouping actual code changes by user-facing area or engineering responsibility. Each component contains "name", "summary", and "files" (an array of repository-relative paths). Use plain-language descriptions.

When scoped implementations need repairs, include "repairStreams" with the IDs responsible for failed checks or criteria. Include every affected owner.
