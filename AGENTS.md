# Agent instructions — Fantasy Game Assets

This is a **public** repository containing the source of the Cloudflare-hosted Fantasy Asset Companion. The user is creative director and gives final approval for live changes.

## Start here

1. Read `docs/DEVELOPMENT_ROADMAP.md` (phases, release gates, progress ledger, next package).
2. Read `docs/asset-contract.md`, `docs/github-workflow.md`, `docs/deployment.md`.
3. Check the repository's actual main branch and inspect current tests/source before altering a template.
4. Work on **one narrowly scoped development package at a time**. Current default is **P1 / v0.1.1: reliability, regression, and deploy safety** from the roadmap.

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

## Verification and handoff

Run `npm run build`, `npm test`, and available browser/integration tests for changed features. Include invalid inputs and per-view metadata tests. Commit on a feature branch and provide a reviewable PR. Never claim a GitHub save, deployment, visual QA, or test pass without verifying that action.

At completion update the roadmap's progress ledger and report: changed files, test results, demo/preview artifacts, limitations, any deployment performed, the exact commit/PR, and the **next self-contained task**.

If the project context is incomplete or contradicts chat history, prefer current version-controlled source and document the mismatch.
