# Agent instructions — Fantasy Game Assets

This is a **public** repository containing the source of the Cloudflare-hosted Fantasy Asset Companion. The user is creative director and gives final approval for live changes.

## Start here

1. Read `docs/DEVELOPMENT_ROADMAP.md` (phases, release gates, progress ledger, next package).
2. For Cloudflare/MCP/Chronicle work, read **all** files indexed in `docs/cloudflare/README.md`, especially `IMPLEMENTATION_PLAN.md`, `CHRONICLE_INTEGRATION.md`, and `SECURITY_AND_OPERATIONS.md`.
3. Read `docs/asset-contract.md`, `docs/github-workflow.md`, `docs/deployment.md`.
4. Check the repository's actual main branch and inspect current tests/source before altering a template. Use `npm ci` from the checked-in lockfile.
5. Work on **one narrowly scoped development package at a time**. Current default is **P1 / Cloudflare C0 / v0.1.1: reliability, regression, and deployment safety**. Follow the detailed acceptance criteria in `docs/cloudflare/IMPLEMENTATION_PLAN.md`.

## Essential constraints

- This is **code-generated SVG**, not an image-generation API.
- Keep `race` an explicit first-class identity; characters and fitted gear must use **male** or **female** categories. Do not replace them with generic internal fits in external recipes.
- Architecture and other asset styles may have culture/style tags, defaulting from race while allowing intentional exceptions.
- Cloud MCP/workshop and local CLI must share the same schema, versioned drawing families, anchors, decals, palettes and deterministic rendering.
- Do not execute arbitrary code supplied in public asset recipes.
- No passwords, tokens, or personal credentials in commits, logs, prompts, manifests, or frontend code. Do not enable unauthenticated GitHub writes.
- Preserve the existing deployed Worker until a tested staging update and explicit release approval.
- Do not assume a programmatically valid SVG is attractive or coherent; inspect at both authoring and gameplay resolution.
- The user favors clean anime-style art, real structural variability, low cost, lightweight browser use, and reliable AI-agent interoperability.
- Handcrafted and procedural world placement must both remain possible; game simulation is outside the generator.
- **Chronicle integration is planned, not implemented.** The narrator/assistant reads authoritative Chronicle state and filters to **player-visible** data before any art request. The Cloudflare tool must never receive raw narrator-only cards, make gameplay decisions, advance fictional time, or silently write Chronicle state.
- An SVG string from `preview_asset` is **not** an in-chat image. Add host-verified MCP PNG image output (or an explicitly supported equivalent), and test actual user-visible rendering before claiming Chronicle illustration support.
- Appearance locks must preserve recurring NPCs' race, male/female category, face, hair and stable marks across scenes; outfit/pose changes are presentations, not regenerated identities.
- Treat Chronicle campaign image requests as ephemeral/private by default; this repository is public. Never commit player-private context, unpublished scenes or credentials.

## Verification and handoff

Run `npm run lint`, `npm run build`, `npm test`, `npm run build:worker` and `npm run test:browser` for changed features. Follow the [staging runbook](docs/deployment.md) before a Cloudflare write. Include invalid inputs and per-view metadata tests. Commit on a feature branch and provide a reviewable PR. Never claim a GitHub save, deployment, visual QA, or test pass without verifying that action.

At completion update the roadmap's progress ledger and report: changed files, test results, demo/preview artifacts, limitations, any deployment performed, the exact commit/PR, and the **next self-contained task**.

If the project context is incomplete or contradicts chat history, prefer current version-controlled source and document the mismatch.
