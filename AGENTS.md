# BAZZ · Jaspr Web Dashboard

@C:\Users\TYC\.codex\RTK.md

Apply to the entire checkout. Respect inherited instructions and prefix shell commands with `rtk`.

## Start here

- Read [current phase](docs/CURRENT_PHASE.md), [context](docs/PROJECT_CONTEXT.md), [engineering rules](docs/ENGINEERING_RULES.md) and [approved decisions](docs/APPROVED_DECISIONS.md). Consult [history](docs/PHASE_HISTORY.md) and [roadmap](docs/PROJECT_ROADMAP.md) as needed.
- Keep one shared coordination set here. Locate the customer checkout and read its applicable instructions when contracts cross repositories. Check both branches, working changes and relevant evidence read-only. Preserve user edits, existing instructions and prior reports.
- Use the same conversation for analysis, design, approval, implementation, testing and planning. Discuss technical decisions in Arabic. Keep identifiers and developer documentation in English.

## Approval and safety

- `حلل`, `ناقش`, `راجع` and `المرحلة التالية` authorize inspection or discussion only. Propose one bounded scope with affected surfaces, files, risks and tests.
- Wait for the user's explicit **اعتمد** on that proposal before product changes. Resolve ambiguous choices first. `نفذ` applies only to an already approved scope. Past approvals, reports and roadmap entries grant no further work.
- Within approved scope, reuse existing architecture and apply the smallest coherent fix. Respect tool permission checks. Keep operations isolated and checkout disabled by default. Require separate explicit authorization for Git history changes, commits, pushes, production access, deployments, migrations and release flags.
- Preserve Jaspr Web, Riverpod, RTL and the Flutter backup. Reuse dashboardOperator and server-validated membership. Match customer contracts. Verify affected web flows in Chrome and use only required Firebase emulators. Android runtime checks require a specific unresolved customer need.
- Record fresh, inherited and untested results separately. Update the shared documents after approved work. Stop at the agreed boundary and await a decision.
