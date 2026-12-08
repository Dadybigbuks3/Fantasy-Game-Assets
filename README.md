# Fantasy Game Assets

A reusable, AI-assisted procedural SVG asset pipeline for a 2D fantasy game. This repository contains the **Fantasy Asset Companion** source, its asset templates, validation conventions, and example game-ready source packages.

**Hosted workshop:** https://fantasy-asset-companion.bsodenkamp-gbit.workers.dev/  
**ChatGPT plugin:** https://chatgpt.com/plugins/Plugin_7e10d34fdebc8191a170af1540647462  
**Version:** 0.1.0 (December 2026).

## What works now

- A web workshop for previewing, editing, checking, and exporting declarative SVG assets.
- Shared drawing and validation code for the browser, Cloudflare Worker, and future local batch generator.
- Starter templates: sword, mace, and fitted chest armor.
- Explicit race categories (human, elf, dwarf, orc), with male/female fit categories for armor.
- Front/side/back/left armor exports, including a mirrored left view by default.
- Preserved placement anchors and a front-chest emblem/decal zone.
- JSON definitions, directional SVGs, and manifests exported as a ZIP.
- A stateless remote MCP endpoint at `/mcp` with template lookup, drafts, technical validation, SVG preview source, and package assembly.

This is a **technical prototype**, not a complete anime-art production pipeline. Technical validation does **not** certify visual quality. The starter artwork is illustrative and meant to be extended.


## Planned: Chronicle in-chat illustrations

The Cloudflare companion is also being designed to work alongside the **Chronicle** narrative tool. In a supported chat, GPT would retrieve player-visible story context from Chronicle, apply stable character appearance rules, compose a bounded vector illustration, and display a genuine image alongside the narration. This work is **not yet implemented**: today's MCP preview returns SVG source and does not prove inline image display. The companion must never reveal narrator-only data or alter Chronicle game state. See [Chronicle integration architecture](docs/cloudflare/CHRONICLE_INTEGRATION.md).

## Repository layout

- `src/core.mjs`: canonical definitions, SVG compiler, validation, and packaging logic.
- `src/worker.mjs`: Cloudflare HTTP and MCP API.
- `src/zip.mjs`: dependency-free ZIP writer.
- `src/static-assets.mjs`: generated static bundle (regenerate with `npm run build`).
- `web/`: source files for the browser workshop.
- `scripts/build-static.mjs`: bundles the workshop into the deployed worker.
- `tests/`: core contract checks.
- `art/source/`: initial reusable asset packages.
- `docs/`: authoring and repository integration conventions.

## Run locally

Requires Node.js 22+.

```bash
npm install
npm run build
npm test
npm run dev
```

Deploy to your own Cloudflare account after verifying the Worker name and account authorization:

```bash
npm run deploy
```

The hosted deployment already exists. Do not run a deployment command against a different Cloudflare account accidentally.

## GPT workflow

1. Ask the companion to list available templates and fetch the exact template for the asset.
2. Have GPT create or revise the returned JSON asset recipe, using the supported shape vocabulary.
3. Call `check_asset`; repair any errors.
4. Call `preview_asset` and visually inspect the rendered SVG in the workshop or a rendering tool.
5. Call `package_asset`; write **all** returned files into the game repo, ideally on an asset branch.

The MCP endpoint **does not directly commit to GitHub** in this initial version. The authenticated GitHub connector or coding agent handles commits. The web workshop offers ZIP export without credentials.

## Security & limitations

- Only constrained declarative shapes are accepted, not executable JS or arbitrary SVG markup.
- This server is publicly accessible; do not paste secrets or private game content into public tools.
- GitHub publishing through the Worker is **disabled** until explicitly configured with secure server-side credentials.
- No server-side persistence of draft assets.
- Heavy batch rendering, rasterization, appearance QA, and full game integration are future work.

**Cloudflare companion architecture and development:** [Full documentation hub](docs/cloudflare/README.md)  
**Development plan:** [Complete roadmap, release gates, and next task](docs/DEVELOPMENT_ROADMAP.md)  
**For Codex/Claude:** [Agent handoff instructions](AGENTS.md)

See [Authoring contract](docs/asset-contract.md) for how to extend the library.
