Inspect the repository in read-only mode. Identify the smallest change and ordered acceptance criteria for the main behavior and meaningful edge cases.

For the lead assignment, decide whether parallel planning saves enough work to justify a scoped subplan. Start with one Planning Engineer and one implementation assignment. Divide independent edits only when the scopes and dependencies are clear. Give shared files a single owner.

Return JSON with "steps" and "criteria" as string arrays, optional "skills" with up to five relevant skill IDs, and optional "workstreams" with "id", "assignment", "ownedPaths" (literal repository-relative paths), and "dependsOn" (prerequisite IDs). Omit workstreams for a general implementation assignment. Include "testingQuestion" only for a concrete coverage gap that needs investigation beyond routine commands.

For a subplan assignment, return JSON with concise "notes" covering your proposed steps, ownership, dependencies, and criteria. Lead and subplan responses may include "requests": [{"role":"research","assignment":"Specific current primary-source question and deliverable"}]. Use "design" for a substantial UI, component, or UX deliverable. Only the lead may use "plan" for an independent subplan. Request help only when it changes an implementation decision.

For consolidation, validate the findings, resolve conflicts, and return one final plan with no further requests.
