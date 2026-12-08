# Cloudflare Companion — Technical Architecture

**Status:** Proposed target architecture, not an assertion of completed features.  
**Baseline reviewed:** repository v0.1.0 on `main`, 2026-12-08.  
**Scope:** Cloudflare-hosted visual workshop and remote GPT/agent asset interface, including Chronicle-compatible in-chat illustrations. Mass-production rendering is a separate local mode.  
**Companion:** https://fantasy-asset-companion.bsodenkamp-gbit.workers.dev/  
**Related:** [Chronicle integration](CHRONICLE_INTEGRATION.md), [API and schema contract](API_AND_DATA_CONTRACT.md), [security and deployment](SECURITY_AND_OPERATIONS.md), [implementation packages](IMPLEMENTATION_PLAN.md).

## A. Goals, supported workflows, and boundaries

### Product goals

1. GPT or another authorized coding agent requests the correct versioned art specification; authors or modifies **bounded declarative vector definitions**; gets machine-readable validation and visual preview; creates a complete source/manifest/SVG package; then optionally commits the package with the authenticated GitHub connector.
2. A human creator opens a lightweight, mobile-friendly web workshop to modify templates, check directional views/anchors, inspect previews, and export a reusable ZIP. It must not require a powerful desktop or a paid image service.
3. During an in-chat Chronicle campaign, the **narrating assistant** can request an illustration of player-visible characters, places, equipment or a scene. The companion renders using a reproducible style catalog. The assistant embeds or links the result when the chat host supports that image representation, without changing Chronicle's canonical game state.
4. The same versioned registry and render core are later used by a local Node CLI for large batches. A recipe exported in chat must not silently generate different geometry locally.

### Architectural invariants

- **Chronicle owns gameplay:** character identity, canon, location, revisions, events, combat and elapsed time. The companion owns drawings and reusable appearance IDs. Neither derives game outcomes from images.
- **Explicit race and male/female classification** for characters and fitted armor. Internals may reuse shape code but must never replace those external identity labels with anonymous fit categories. Appearance varies within constrained anatomy families.
- **Cultural style separately tagged** for architecture and world props, with race-linked defaults but intentional overrides.
- **Artwork is code/data, not a downloaded raster-generation model.** Randomness must be seeded; style, template version and geometry engine version must be pinned.
- **Creative output is distinct from verified output:** structured validation is not aesthetic review, and SVG source returned to GPT is not automatically a visually inspected image.
- **Public endpoint is untrusted.** No arbitrary JavaScript, SVG script tags, CSS imports, external references, credentials, or storyteller-private context may be executed/served/persisted by public handlers.
- **GitHub is the durable source of truth** for templates, approved asset recipes, drawing code, schemas and packaged exports. Public repository contents must be safe to publish; private campaign content stays outside it.
- **Cloudflare Free is a constraint.** CPU-heavy rasterization, image atlasing, optical QA and bulk generation run in the browser/local agent/CLI unless measured free-tier workloads can support a specific operation.

### Not part of the companion

Game engine runtime, physics, simulating fire or status effects, procedural map/world creation, full 3D rendering, media/audio production, narrative rules, turn persistence, or a general-purpose hosted image diffusion model. The art library can export overlays, tile sockets, frame timelines and particle presets for a game to consume.

## B. Current deployment versus target design

| Area | Implemented today (v0.1.0) | Target |
| --- | --- | --- |
| Hosting | A single Worker routes HTTP and embeds HTML/CSS/JS in `src/static-assets.mjs` | Worker routes plus preferably native Workers Static Assets after equivalence tests |
| Rendering | `src/core.mjs` compiles allowlisted declarative SVG; canvas 256×256 | Versioned asset-family registry plus optional composition renderer for scenes |
| Assets | Sword, mace, fitted chest armor with four exported armor views | NPCs, equipment, buildings, terrain, props, items, UI, icons and effects |
| Editing | Browser form, source JSON and SVG preview/ZIP export | Asset gallery, versioned presets, diff/review and drafts/undo |
| MCP | Stateless JSON-RPC `POST /mcp`; template, draft, check, SVG preview, package, setup | Typed results, compact replies, scene tool family, host-tested image content |
| Art checks | Structural validation, required views, palettes, shape limits | Visual-scale checks, composition constraints, anchor/decal alignment, human review |
| GitHub | `package_asset` returns files; an optional publish handler is dormant unless secrets configured | Default: authorized connector creates branch/PR; direct publishing only after full auth/security review |
| Chronicle | No integrated scene API or linkage | GPT-mediated, read-only context handoff, identity locks, spoiler filtering, inline illustration |
| Persistence | Stateless; user exports drafts | Prefer GitHub for approved work, browser-local draft for editing; optional private short-lived image cache |

**Do not mark the target capabilities implemented merely because this document describes them.**

## C. Component topology

```text
ChatGPT / Chronicle narrator / Codex / Claude
  |     Chronicle tools: get_state, prepare_turn, get_cards (read only for images)
  |     Companion tools: get_template, check, preview, compose_scene, package
  v
GPT orchestration / permissions boundary
  |     constructs player-visible illustration brief, never raw hidden card dump
  v
Cloudflare HTTPS
  ├─ Static workshop (HTML/CSS/JS, draft editor, client SVG preview)
  ├─ API Worker / MCP
  |    ├─ request size, rate and permission checks
  |    ├─ template and manifest registry
  |    ├─ declarative SVG validator + scene composer
  |    ├─ package writer and checksums
  |    ├─ optional short-lived rendered resource delivery
  |    └─ (later) authorized GitHub branch/PR adapter
  └─ Optional separate OAuth Worker / auth service
         |
         v
  GitHub asset repository (approved source, not private campaign state)
         |
      game import / local CLI renderer & batch jobs
```

**Integration pattern:** This is **not** a direct Cloudflare-to-Chronicle API integration. The Chronicle MCP toolset currently exposes narrative state tools but not a native image creation action or a documented cross-server callback. The assistant acting in the same chat is the trusted coordinator: it reads authorized Chronicle information, filters it, and calls the companion. A direct server integration would require a separately approved Chronicle API/credential contract and is explicitly deferred.

### Trust and data boundaries

1. **Narrator boundary:** Chronicle data may include narrator-only secrets, hidden plans, private thoughts, character claims or player-unknown locations. Only a sanitized `PlayerVisibleIllustrationBrief` crosses into the art tool.
2. **Rendering boundary:** The companion accepts JSON data; validates shape commands, palette tokens, coordinates, sizes and presentation choices; then renders internally controlled XML. It never executes supplied code and does not trust SVG strings from agents.
3. **GitHub boundary:** Source/asset code or approved public artwork goes into the public repository. Temporary Chronicle briefs, character secrets, generated private campaign images, and account identifiers are not checked in.
4. **Account boundary:** The user's personal Cloudflare deployment is separate from any organization/workspace Cloudflare resources. All deployment workflows check the account and Worker name before modifying traffic.

## D. Service and package responsibilities

### Current implementation (verified paths)

- `src/core.mjs` — templates; `listTemplates`, `getTemplate`, `createExample`, `getAssetSchema`, `validateAsset`, `renderAsset`, `packageAsset`. All output from bounded data.
- `src/worker.mjs` — public API, stateless MCP handler, GitHub publishing stub/handler, security headers and responses.
- `src/zip.mjs` — package ZIP builder.
- `web/index.html`, `web/app.mjs`, `web/styles.css` — browser studio.
- `scripts/build-static.mjs` — embeds web assets as `src/static-assets.mjs`.
- `art/source/<asset-id>/` — editable JSON definition, manifest, directional SVGs.

### Target structure (incremental migration only)

```text
packages/
  contracts/                # versioned JSON schemas, error codes, migrations
  geometry/                 # validated primitives, styles, layers, clipping, transforms
  families/                 # race/gender anatomy, equipment, buildings, world tiles, items, FX
  composition/              # scene graph, depth, camera, background and foreground layout
  exporter/                 # svg package/manifest/checksum, optional raster adapter
apps/
  worker/                   # lightweight API, MCP, read-only scene endpoint
  web/                      # editor, previews, local drafts, gallery
  cli/                      # local batch export, contact sheets, raster/sprite packing
integrations/
  github/                   # authorized connector contract / optional GitHub App implementation
  chronicle/                # host-level brief adapter + mock fixtures, no direct secrets
tests/
  fixtures/
  contracts/
  visual/
  integration/
```

Maintain the legacy exports as compatibility facades through the transition. Do not move code just for aesthetics: move it when two consumers need the same module or a bounded test requires isolation.

## E. Data architecture

### Immutable/reproducible identities

- `assetId`: stable slug of one art asset; never use a human-facing name as a unique key.
- `familyId` plus `familyVersion`: exact geometry family and parameter compatibility.
- `styleProfileId` plus `styleVersion`: palettes, line weight, shading, motifs and readability rules.
- `schemaVersion` + `generatorVersion` + `seed` + **resolved** parameters: full determinism input.
- `appearanceId`: persistent visual identity for a named character independent of scene or outfit.
- `sceneRecipeId` + `sceneRevision`: composition only; does **not** indicate Chronicle world-state mutation.
- `sourceRevision`: optional Chronicle revision accompanying the **visible** brief so illustrations can be traced without leaking the underlying hidden source.
- `contentHash`: collision-resistant checksum over a normalized versioned definition plus resolved dependencies.

Use a style registry so different NPCs can share visual language, while the same NPC preserves face, hair, markings and proportions across scenes. A wardrobe/equipment change is a new **presentation** of the locked appearance, not a reroll of identity.

### Planned asset-family schema

Do not replace the live 1.0.0 schema in place. Add versioned schemas/migrations; the following is a design outline:

```json
{
  "schemaVersion": "2.0.0",
  "id": "orc-guard-042",
  "kind": "character",
  "family": {"id": "humanoid.orc", "version": "1.0.0"},
  "identity": {"race": "orc", "gender": "female"},
  "appearance": {"seed": 1842, "archetype": "soldier", "build": "sturdy"},
  "style": {"profile": "anime-cel-01", "version": "1.0.0"},
  "views": {"front": {}, "left": {}, "right": {}, "back": {}},
  "sockets": {"hand_right": {}, "head": {}, "torso_front": {}},
  "decals": {"face_scar_left": {}, "faction_emblem": {}},
  "export": {"profile": "game-npc-small", "transparent": true}
}
```

These are **planned fields and placeholder family IDs**, not an accepted current API payload. Each category should extend a small common identity/rendering header with domain-specific fields; e.g. buildings need adjacency, occupancy and cultureStyle; icons need semantic contrast rules; effects need timeline/emissive metadata.

### Scene graph (separate from individual asset recipe)

Scenes are **compositions**, not a new character generator: choose a camera, background, visible set pieces, subject instances and depth/layers, then resolve each instance to the exact appearance/asset definition. Use a limited template set first (portrait, equipment inspection, character-in-room, exterior establishing shot). Set explicit bounds and safe counts. Distinguish:
- authored reusable assets (GitHub-approved),
- requested instance state (outfit, pose, orientation, expression, decals),
- layout (anchors, position, scale, depth, lighting),
- transient render artifact (MCP image content or ephemeral preview URL).

A scene must not silently overwrite an asset recipe or mark a Chronicle turn resolved.

### Caching and storage

- **Currently:** no server-side persistence; browser can export ZIP.
- **First target:** signed or per-conversation transient render token and short TTL for player-visible scene image; never guess a stable public URL from a campaign ID. Avoid public R2/cache storage of spoiler-rich art.
- **Optional later:** user-scoped D1 records for image revisions/style locks and R2 for approved files, only with authentication, private read authorization and deletion/retention policies.
- **GitHub:** canonically stores **approved art assets and code**, not plot notes, raw Chronicle exports, private character cards or user credentials.
- **Local CLI:** can use disk cache, portable manifests and deterministic inputs; Cloudflare must not be the exclusive store of render state.

## F. Render pipeline and quality gates

### Static asset

```text
get template → create/edit JSON → structural validate → render each required view
→ game-scale preview → human/model visual inspection where supported
→ manifest + checksums → ZIP and/or authorized GitHub handoff
```

### Chronicle on-demand illustration

```text
Chronicle read → narrator filters player-visible scene facts
→ resolve locked appearance/style references → illustration brief validate
→ scene composition or single asset render → game-scale visual review
→ deliver supported in-chat image content / ephemeral authorized link
→ narration continues; no Chronicle state write from rendering
```

The current `preview_asset` returns SVG **source text** only, with `visualReviewPerformed: false`. This cannot be called verified in-chat image creation. Planned `illustrate_scene` should return a genuine supported image block when the client can render it. The Model Context Protocol defines base64 image content (for example `image/png`); client-specific acceptance and actual display must be verified in a real ChatGPT conversation. If not available, return clear `svg_only`/`preview_link`/`unsupported` state and do not claim the user saw an inline image.

### Image output tiers

| Tier | Rendering location | Expected fit | Constraint |
| --- | --- | --- | --- |
| 0: recipe + SVG source | Worker | Low CPU; technical fallback | Not inherently a visible image for GPT or user |
| 1: approved asset/small composition SVG | Worker with SVG compiler | Icons, items, 2D diagrams, consistent character portrait components | Host may not display SVG as inline tool image |
| 2: PNG/browser preview | Browser UI via canvas; optional approved local or pinned raster renderer | Human-visible PNG, previews | Browser export is not automatically sent back into chat |
| 3: model-visible PNG tool result | Pinned renderer/service whose actual output fits budget | Chronicle in-chat thumbnail or scene | Must prove accepted by the client and within quota |
| 4: batch/atlas | Local CLI/Codex runtime | Hundreds of NPCs, animation sequences | Not a free-tier Worker job |

Cloudflare Browser Run is a **possible optional** raster adapter, not the default. The free allowance is **10 browser minutes/day** (as documented Nov. 2026) and therefore unsuitable for assuming frequent automatic illustrations in long RPG sessions. Prefer pinned pre-rendered approved assets, browser-rendering when the user explicitly opens the studio, or tested lightweight raster technology where practical.

### Artistic expectations

The current programmatic art is a geometric prototype. Rich cinematic anime backgrounds and highly detailed character paintings are **not guaranteed** by a compositional SVG pipeline. Initial Chronicle output should be honestly scoped as stylized vector character portraits, item cards, simplified room/exterior scenes and reusable background components. Raise fidelity through additional authored family libraries and measured scene composition QA, not by relabeling simple shapes as fully illustrated anime artwork.

## G. Performance budgets and Cloudflare placement

**Verified platform constraints, as of 2026-12-08:** Workers Free has 100,000 requests/day, 10 ms CPU per request, 128 MB memory and 50 subrequests/request; network wait does not count toward CPU. Static assets routed through Cloudflare's native static-asset service are free/unlimited. The current implementation embeds static files in Worker JavaScript, so **its asset responses invoke Worker code**: do not assume the native static-asset benefit applies until the migration is implemented and tested.

Current application bounds: request body **192 KiB** (server `readJson`), JSON asset size **128 KiB** (`MAX_ASSET_BYTES`), maximum 16 layers/view, 64 shapes/layer and 384 shapes total; 256×256 canvas. These are code limits, not future compositional scene limits. Scene requests need their own tested input/subject/pixel quotas.

### Proposed engineering objectives (targets, not measured results)

- Template lookup/validation: lightweight enough to remain within free Workers CPU cap on reference fixtures.
- Static studio load: served by native static-asset route if adopted; avoid expensive JS bundle on every request.
- Chronicle "small art" target: preferably one extra companion call after existing Chronicle reads, with response suitable for same-turn display; success and latency must be measured on real devices/clients.
- Compose scenes with a small fixed number of approved sprites/characters (initial ceiling suggested: 4 primary subjects + 12 props, pending benchmarking).
- Every path has request size, frame count, scene complexity and output size ceilings with meaningful error messages.
- No background promises or hidden jobs: one request returns a finished artifact, a concrete partial result, or a typed failure; no waiting for Cloudflare to deliver images later.

Monitor Worker CPU/exceptions and rendering failure rate before enabling any raster adapters. If visual output exceeds the free limit, fall back to SVG or pre-rendered assets and report that downgrade.

## H. Public APIs, plugin and compatibility

The **actual existing** HTTP paths and MCP tools are inventoried in [API and data contract](API_AND_DATA_CONTRACT.md). Planned scene operations are versioned separately; no developer should route a new payload into `/api/render` and silently assume its old structure changed.

- Prefer backwards-compatible additive fields and new endpoints. Migrate schemas explicitly.
- Tool definitions should be compact, typed and honest about side effects.
- Validate tool JSON once at the trust boundary and after migration; do not trust friendly agent descriptions.
- GitHub `package_asset` prepares files; only an authenticated GitHub connector/agent or secure reviewed publishing route **commits** them.
- Plugin release and Worker deployment are separate. The same plugin ID can point at an updated MCP endpoint, but a code push is not proof the host plugin accepted a changed tool signature.

## I. Deployment topology and updates

- **Production:** the existing personal `fantasy-asset-companion` Worker; leave it untouched during documentation work.
- **Staging:** a separate named Worker/review deployment in the verified personal Cloudflare account, with no production GitHub publishing secrets.
- **Build:** Node 22+, `npm run build`, `npm test`, then staging deploy + browser/MCP smoke. Keep snapshots and a known-good Worker version.
- **Promotion:** only after staging tests, client MCP tool discovery, renderer proof and explicit release approval.
- **Recovery:** roll back Worker version or redeploy pinned known-good commit; versioned manifest migrations must support existing exported assets.

### Mandatory production gate for Chronicle

A tested ChatGPT narrative turn, using a **synthetic** Chronicle campaign fixture, must produce a coherent image actually visible in the chat; retain a character's appearance across the next scene; prevent a private fact from influencing the image; and prove zero Chronicle write tool calls from the illustration path. If the image is only an SVG string or a web link, mark the gate **not passed**.

## J. Architectural decisions / open questions

| Decision | Resolution |
| --- | --- |
| One giant generator or two? | One common compiler, separate lightweight cloud companion and high-volume local CLI |
| Direct Chronicle server dependency? | No: assistant-mediated, filtered, read-only adapter; revisit only with supported API/consent |
| Is "scene" an individual asset? | No: versioned composition of instances of existing/approved assets |
| Is Cloudflare a permanent campaign image store? | No by default; transient/private cache only if needed and secured |
| Can arbitrary GPT SVG or JS be accepted? | No: bounded geometry data; new executable family code through reviewed source PR |
| Can public Cloudflare host direct GitHub writes now? | No: dormant endpoint must stay disabled until scoped auth, review and abuse protection |
| What counts as inline image success? | Real client-visible image content confirmed in integration tests |
| Can this produce full painted anime scenes immediately? | Not with current assets; gradually improve the vector library and style fidelity |
| Which game importer first? | Adapter interface first; choose exact engine only when a real game repo is ready |
| What remains undecided? | Auth provider, scene rasterizer, short-lived storage, specific game adapter and art acceptance references — isolate decisions behind adapters rather than blocking phase 1 |

## K. Reference links

- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Static Assets billing: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Cloudflare Browser Run pricing: https://developers.cloudflare.com/browser-run/pricing/
- Cloudflare MCP OAuth: https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/
- OpenAI plugin MCP implementation: https://developers.openai.com/plugins/build/mcp-server
- MCP tool result image content: https://modelcontextprotocol.io/specification/2025-11-25/server/tools
