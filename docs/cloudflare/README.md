# Cloudflare Fantasy Asset Companion — Documentation Hub

**Scope:** Detailed architecture and development documentation for the Cloudflare-hosted GPT asset companion, including **Chronicle-compatible on-the-fly in-chat 2D illustrations**. Written 2026-12-08.

**Release status:** **Documentation complete; planned features are not deployed.** Live v0.1.0 is a working SVG prototype with sword/mace/chest-armor templates, a workshop, validation, ZIP export and seven stateless MCP tools. It does **not** yet provide scene composition, authenticated private campaign handling, recurring NPC appearance locks, real ChatGPT-inline PNG results, or automatic direct GitHub publishing.

## Documents and reading order

| File | Read it for |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | End-to-end component diagram, responsibilities, storage/rendering tiers, source code boundaries, Cloudflare Free constraints and design decisions |
| [API_AND_DATA_CONTRACT.md](API_AND_DATA_CONTRACT.md) | **Exact current endpoints/tools** versus planned APIs, example asset/scene/appearance schemas, errors and compatibility |
| [CHRONICLE_INTEGRATION.md](CHRONICLE_INTEGRATION.md) | Narration-to-art workflow, visibility/spoiler safeguards, persistent NPC appearance, scene triggers, cost/fallback strategy and test requirements |
| [SECURITY_AND_OPERATIONS.md](SECURITY_AND_OPERATIONS.md) | Threat model, auth/privacy, disabled direct publishing, personal vs organization account separation, staging, production promotion, rollback and incidents |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | Independently deliverable packages C0–C9, dependencies, exact scope, acceptance criteria, release gates and ready-to-paste first Codex request |
| [TEST_AND_ACCEPTANCE.md](TEST_AND_ACCEPTANCE.md) | Synthetic Chronicle fixture, test IDs, UI/API/MCP/security/visual gates and evidence reporting |
| [../DEVELOPMENT_ROADMAP.md](../DEVELOPMENT_ROADMAP.md) | Project-wide 10-phase plan including a later local batch generator and game engine integration |
| [../../AGENTS.md](../../AGENTS.md) | Repo-level AI coding conventions and handoff |
| [../asset-contract.md](../asset-contract.md) | **Currently implemented** 256×256 SVG recipe rules |
| [../deployment.md](../deployment.md) | **Currently implemented** Worker routes and development commands |

## Core product decision

**One renderer/asset-schema library; two execution styles.**

- **Cloudflare companion:** lightweight GPT-driven authoring, image previews/scene composition when supported, versioned style templates and GitHub handoff. No heavy sprite-sheet batch generation.
- **Local CLI:** hundreds of deterministic variations, heavy raster export, contact sheets, atlas packing and QA, sharing identical family code and manifest formats.

**Chronicle uses an assistant-mediated adapter**, not a Cloudflare server connection to the Chronicle database. Chronicle owns story canon. The assistant filters player-visible context and calls the companion to draw it. The companion does not own campaign state or trigger gameplay turns.

## What counts as a genuine on-the-fly illustration

A real ChatGPT turn demonstrates **actual image output displayed in the chat**, with the correct visible narrative details, a style profile and no spoiler leakage. `preview_asset` currently returns SVG **source text**; it does not satisfy this gate. A future MCP tool may return `content: [{type:"image", mimeType:"image/png", data:"..."}]` or a tested supported equivalent. The actual host must accept/display it. If it cannot, report fallback; do not pretend an image was shown.

For the first vertical slice, demonstrate an **item illustration** from a synthetic Chronicle scene. Character portraits and multi-person scenes follow only after the source art, identity lock and composition systems are mature.

## Immediate next action

**Start implementation package C0** in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md):
1. Audit/rebuild the baseline and add CI tests.
2. Establish a safe staging Worker under the **personal** Cloudflare account.
3. Run actual browser/API/MCP smoke and deterministic package tests.
4. Leave production and direct GitHub publishing untouched.
5. Submit one focused reviewable PR and update the progress ledger with results.

This is a planning/documentation milestone only. No code or Cloudflare deployment was changed as part of creating these documents.

## Authoritative external references

- Cloudflare Workers platform constraints: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Static Assets: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Cloudflare Browser Run Free quotas: https://developers.cloudflare.com/browser-run/pricing/
- Cloudflare OAuth MCP: https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/
- OpenAI plugin MCP implementation: https://developers.openai.com/plugins/build/mcp-server
- MCP image content: https://modelcontextprotocol.io/specification/2025-11-25/server/tools

**Usage note:** These external facts were checked when the documents were authored. Confirm pricing, limits and SDK contracts again at implementation time.
