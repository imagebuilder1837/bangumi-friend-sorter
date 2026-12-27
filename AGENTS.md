## Agent skills

- Use the terms in `GLOSSARY.md`. Read relevant decisions in `docs/adr/` and flag conflicts.
- For behavior changes, start with `docs/architecture.md` and read the relevant maintained source. Inspect targeted parts of generated `src/index.user.js` only for build debugging, review, or artifact acceptance.
- Before adding CSS, inspect current Bangumi styles and reuse suitable rules.
- Userscript metadata requires explicit per-item approval. See `docs/agents/metadata.md` for changes, versioning, and delivery checks.
- Before every commit, run `npm run check` on the final state, fix failures and rerun. Use Conventional Commits.

## Documentation

Read and maintain relevant documentation as its knowledge is used or changed. Create files when actual knowledge exists:

- `README.md`: modify only when explicitly requested by the user.
- `docs/user/`: extended user documentation beyond the README.
- `docs/product.md`: product positioning, mental model, design principles, and explicit non-goals.
- `docs/architecture.md`: overall architecture, module responsibilities, code entry points, and key runtime flows.
- `docs/development.md`: setup, build, and debugging (omit pinned dependency versions).
- `docs/external/`: reusable findings about external systems.

Maintained source defines concrete behavior; verify expectations with behavior tests. Explain non-obvious local decisions beside the code when the rationale matters for maintenance. Reserve ADRs for consequential, hard-to-reverse trade-offs.

## Work Records

Change-specific decisions and multi-session progress live in GitHub Issues. Use `gh`; write only on explicit request or within an authorized skill workflow. See `docs/agents/issue-tracker.md` for ticket creation and linked work.
