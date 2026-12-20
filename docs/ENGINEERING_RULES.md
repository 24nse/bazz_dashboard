# Engineering workflow

## Conversation and change control

Use Single Repository Execution. Limit inspection, implementation and verification to bazz_dashboard. Cross-project architecture, shared business decisions, integration analysis and roadmap planning belong in the dedicated ChatGPT project conversation. Report the exact dependency and required contract or artifact before crossing a repository boundary. Opening another checkout, directly or through a script or link, requires explicit authorization. Discuss technical choices and summarize results in Arabic. Use English for identifiers and developer documentation.

- **حلل** — Read-only analysis. Check applicable instructions, dashboard Git state, the [current phase](CURRENT_PHASE.md), relevant reports and actual affected code. Trace the root cause, consumers, risks, races, alternatives and smallest safe recommendation.
- **ناقش** — Discuss options without edits. **راجع** — Review evidence and identify issues without automatically correcting them. **المرحلة التالية** — Analyze prerequisites and propose a scope only.
- **اعتمد** — The user's explicit approval of one clearly identified preceding proposal authorizes that scope only. Ask which proposal if ambiguous. A quoted command, previous phase approval, report, casual acknowledgement or handover cannot trigger execution. This Arabic gate supersedes the handover's English shorthand.
- **نفذ** — Execute an already approved scope. Carry out routine steps autonomously and respect mandatory tool approvals. If a new policy, contract, access requirement or change of scope arises, pause that portion and explain the decision needed.
- Each proposal names Dashboard, Customer App, Trusted Functions, Firebase Rules and Storage, even when unaffected. Specify behavior, files, dependencies, test cases, evidence and exclusions. Separate authorization is required for commits, push, merge, reset, destructive actions, migrations, staging, production access, deployment and checkout enablement.

## Implementation

Protect staged, unstaged, untracked and in-editor work. Use the inherited RTK convention. Verify executable versions, existing commands and active targets before use. Preserve original reports and evidence. Never reset to a historical hash or overwrite a user's changes to obtain a clean tree.

Apply Minimal Fix. Confirm the contract and edge cases before editing. Use a small vertical slice from trusted operation to stored data to reader and UI. Reuse existing components, services, providers, controllers and authorization. Avoid unrelated upgrades, design changes, fallback data, silent permission failures and speculative abstractions. Keep display-only metrics clearly separated from connected features. Never infer a new business policy.

## Verification by impact

- **Jaspr UI** — Analyze affected Dart, run relevant Dart and JS checks, build Jaspr and exercise real Chrome workflows. Capture logs and screenshots for changed UI. Check affected RTL desktop widths, typically 900, 1024 and 1440 px. Use Chrome for the dashboard.
- **Identity or access** — Exercise the real isolated Auth, callable and rules paths. Test direct IDs, owner and admin scope, unauthorized and revoked users, stale claims, delayed responses and logout or store changes. Broaden security regression when shared authorization or rules change.
- **Catalog and media** — Write through the actual authorized workflow. Compare saved documents, types and links against the approved contract and available local fixtures. Verify isolated object access, decode, denial, replacement and failure cleanup.
- **Order and inventory** — Use real isolated trusted functions and Firestore transactions. Cover authoritative totals, grouping, concurrency, oversell, idempotent replay, access controls, movement atomicity, rollback and stock conservation. Broaden affected regressions when shared checkout changes.
- **Flutter** — Prefer focused analyzer, model, controller and widget tests. Use the existing Pixel_7 x86_64 only when a specific mobile runtime question remains. Limit the run to affected features and stop the device afterward. Reserve full journeys for justified shared impacts or approved integration gates.
- **Documentation** — Check references, formatting and working-tree preservation. Documentation changes alone need no application build or emulator.

Use only required local Firebase services. Check launcher dependencies first. If a launcher needs another checkout, report that dependency and use compatible isolated dashboard artifacts where available. Verify [project, host, bucket, ports and flags](PROJECT_CONTEXT.md) before connecting. Fail closed on mismatch. Never use real accounts, customer orders, production endpoints or real push delivery for local checks. Protect tokens and personal data. Keep assertions intact. Restore temporary flags, safe binaries and changed test inputs. Verify the restored state and identify any unconfirmed runtime reset. Stop only processes started for the task and retain evidence.

## At the boundary

Record baseline and final Git state, scope, cause, file changes by repository, assumptions, commands actually executed, outputs and evidence links, security impact, cleanup and limitations. Separate fresh verification from inherited results. Use PASS for verified success, FAIL for observed failures, PARTIAL for incomplete acceptance, BLOCKED for an unmet prerequisite and NOT TESTED for unexecuted checks.

Provide an Arabic summary and English technical report as appropriate. Update [current phase](CURRENT_PHASE.md) and relevant local documentation after approved work. Keep cross-project planning in the dedicated project conversation. End with a recommendation and await approval. Never continue automatically into the next phase.
