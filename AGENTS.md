# VoxTask development instructions

## Project references

- Read `PROJECT.md` for product scope, architecture, and technology choices. Read `ROADMAP.md` for the active phase, implementation plan, and verification status.
- Inspect the relevant source and configuration before proposing a change. Treat the code and verification results as the record of what is implemented. Update the documents when approved changes alter scope, architecture, or progress.

## Working agreement

- Work on one milestone at a time. Before implementation, describe the proposed changes, affected files, behavior to preserve, and verification plan. Obtain the project owner's approval before starting an application milestone or making major product or technology decisions.
- Preserve working manual and voice workflows, including manual input on unsupported browsers, ambiguity handling, and access to existing saved tasks. Establish a recoverable Git baseline before restructuring. Preserve the task storage key and shape until an approved migration handles legacy data.
- Keep the target development and deployment cost at zero. Use technologies with usable free options. Verify current eligibility, quotas, billing requirements, and relevant limits against official provider documentation before integration. Obtain permission before introducing paid dependencies or enabling billing.
- Keep UI, task logic, browser integration, and storage responsibilities clear. Reuse existing logic, use the smallest maintainable design, and introduce dependencies when the approved milestone needs them.
- Keep secret API keys and privileged database credentials on the server. Validate assistant output and user authorization before task operations. Route approved AI actions through backend services and keep the rule-based command path available.
- Test each milestone before advancing. Run lint, build, and checks appropriate to the behavior changed. For voice changes, cover matching and ambiguity with deterministic inputs and verify microphone behavior in a supported browser when available. Record the checks actually run, their results, and remaining gaps in `ROADMAP.md`.
- Explain major implementation choices and their trade-offs so the project owner can learn from the work. Report unresolved issues and mark features complete only after verification.
- Keep Git commits focused and meaningful. Preserve the owner's existing changes and obtain permission before pushing to any remote.
