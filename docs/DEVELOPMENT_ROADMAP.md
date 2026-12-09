# Fantasy Asset Companion — Product and Development Roadmap

**Status:** Planned. **Baseline:** v0.1.0 on `main` (2026-12-08).  
**Primary purpose:** A low-cost, code-first, AI-agent-friendly procedural 2D fantasy art pipeline, shared by a Cloudflare-hosted GPT companion and a local high-volume generator.  
**Delivery destination:** `Dadybigbuks3/Fantasy-Game-Assets` (public by owner preference).  
**Reference implementations:** `src/core.mjs`, `src/worker.mjs`, `web/`, `art/source/`.  
**Maintainer workflow:** User is creative director and final approver. Codex/Claude implement narrowly scoped changes, test, and submit reviewable code and asset packages.

**Cloudflare implementation architecture (including Chronicle in-chat illustrations):** [Cloudflare documentation hub](cloudflare/README.md) and [C0–C9 implementation plan](cloudflare/IMPLEMENTATION_PLAN.md). These documents are specifications; v0.1.0 has not yet implemented Chronicle scene rendering.  

## 1. Target outcome and design constraints

An authenticated GPT or coding agent should be able to receive a request such as "make a female orc scout with four directional views," obtain all approved style and geometry constraints from the companion, propose a bounded declarative asset recipe or a reviewed drawing-family implementation, validate it, see a useful rendered preview, correct the artwork, and deliver game-ready source files to GitHub. The game can use the files without hand-copying or duplicating the generator's drawing logic.

A separate local command-line mode should eventually make deterministic batches such as "generate 500 female orcs" and "generate 100 male elf armor designs" using the **same** family definitions, race/gender rules, anchors, layer semantics, and schema versions. Batch variation must include structural diversity, not just palette swaps.

### Non-negotiable product decisions

1. **Explicit race and gender.** Race is a first-class authored identity (starting with human, elf, dwarf, orc); fitted anatomy, characters, clothing and armor have explicit **male** or **female** categories, as requested. Never substitute an opaque generic fit category as the external interface. Within each pair, offer constrained height/build/facial variation.
2. **Race-linked visual culture.** Equipment, props and settlement component families can default to a racial style. Architecture can additionally carry a separately named **culture/style** (e.g., an orc living in a human-built town), preserving strong defaults without making exceptions impossible.
3. **Code-first SVG.** GPT authors supported drawing shapes, parameters, layers and other recipe data. No image-generation API, model training, or per-asset external image service is required.
4. **Controlled execution.** Submitted artwork is structured data with allowlisted geometry, paint and metadata. New TypeScript/JavaScript drawing-family code is added through source review, not dynamically executed from an untrusted public MCP submission.
5. **One portable asset contract.** Cloud authoring, local generation, previews and game import share one versioned manifest/definition schema and stable drawing engine.
6. **Reuse composition.** Bodies, heads, equipment, architecture, terrain, UI and effects share low-level shapes/anchors/materials/layers where sensible, but have **distinct category-specific schemas**. Do not force everything into a single giant universal schema.
7. **Art quality is a real acceptance requirement.** Technical validation is necessary but insufficient. Evaluate silhouette, anatomy, face/gender clarity, coherence between directions, minimum playable-size readability, equipment alignment and visible structural diversity.
8. **Handcrafted worlds remain supported.** This application produces modular building assets and optional schematic/footprint metadata; procedural world or settlement **placement** is not part of the cloud companion. The game can hand-place or procedurally place those same modules.
9. **Free-tier-first.** Cloudflare provides a lightweight UI, schema lookup, validation and small package operations. Large rendering, packing, similarity scoring and sprite-sheet generation run locally or in an agent's own execution environment. No assumption of unrestricted free Cloudflare CPU time.
10. **GitHub is the source of truth.** Approved drawing families, recipes and manifests live in version control. When saving, target a reviewable branch/PR, not an unreviewed direct commit into a game release.

### Out of scope

Game simulation, pathfinding, fire propagation, combat rules, music, sound effects, physics, a full particle engine, a bespoke AI model, and automatic procedural world layout. The generator may export data or frames consumed by those systems.

## 2. What is already implemented (do not rebuild)

At v0.1.0 the repository contains:

- `weapon.sword`, `weapon.mace`, `armor.chest` templates, and four example packages.
- An allowlisted declarative geometry vocabulary, parameter and palette validation, seed values, a fixed starter canvas, and runtime SVG assembly.
- Required armor front, side and back views, mirrored left by default, race/male/female fit metadata, anchor points, and a front chest-emblem zone.
- Browser editing, 64px preview, source JSON editing, ZIP and SVG export.
- Stateless MCP commands to list/get templates, draft/check assets, return SVG source and assemble package files.
- A GitHub-backed source repository with tests and deployment notes.

**Known unfinished edges:** public endpoint has no user authentication for reading/submitting; it should not store private assets; the server's optional GitHub publish handler is not a complete end-user OAuth/approval flow; the in-browser "Publish" button is intentionally disabled when credentials are missing; GPT receives SVG source rather than an assured model-inspectable raster image; examples prove packaging rather than finished visual quality; most asset categories are not yet present; a local batch CLI and actual game importer do not yet exist.

## 3. Planned architecture

```text
                     User + GPT / Codex / Claude
                                |
                  Cloudflare Companion (MCP + UI)
                  - template + example retrieval
                  - declarative asset authoring
                  - validate / preview / package
                  - authenticated GitHub handoff
                                |
                Versioned source in GitHub repository
                - drawing-family modules
                - templates + approved style catalog
                - recipes + SVGs + metadata manifests
                - checks + regression fixtures
                       /                   \
            Game importer              Local CLI/batch
        - pinned asset version       - hundreds/thousands
        - directional files          - PNG/sprite atlases
        - anchor/decal metadata      - contact sheets/QA
                       \                   /
                          Same core compiler
```

### Module boundaries (refactor without breaking v0.1 exports)

- `packages/core`: pure geometry/render, deterministic seeded parameters, registry, schema/validation, anchor/decal contracts.
- `packages/families`: characters, equipment, world modules, items, UI and effect definitions plus their category adapters.
- `apps/web`: browser workshop, editor, galleries, previews and source import/export.
- `apps/worker`: Cloudflare MCP/API adapter; no heavy raster jobs and no arbitrary execution.
- `apps/cli`: local scripted/batch generation, raster export, atlasing and contact-sheet generation.
- `packages/game-export`: game-neutral package writer and engine-specific optional adapters.

**Migration rule:** Implement this modular structure incrementally; keep `src/core.mjs` and `src/worker.mjs` as compatibility wrappers until the live deployment and existing fixtures use the new modules successfully. Do not big-bang-rewrite the running tool.

### The shared asset contract (conceptual, not yet implemented)

- Identity: `id`, `kind` (character/equipment/building-piece/prop/terrain/item/icon/ui/effect), `familyId`, template version and generator version.
- Classification: `race` and, for fitted/character assets, required `gender: male|female`; optional `cultureStyle`, faction tags and functional usage.
- Presentation: view set, canvas, standardized scale/zoom profiles, transparent background, palette/material definitions, source layers, render targets.
- Anatomy and compatibility: body/attachment socket contract, family-approved numerical ranges, component exclusions, per-direction anchors and fit rules.
- Decals: named compatible regions, clip/mask, view-specific transformation, permitted layers and scale. Examples: heraldry on a breastplate, scars on a face, insignias on shields, soot on walls.
- State: visual overlays such as damaged, burning, frozen, enchanted, occupied, opened, powered, selected. The game drives state and timing; the asset contract specifies available appearance layers/frames.
- Reproducibility: seed, resolved parameters, exact family and schema versions, stable asset ID, checksums, exported files.
- Spatial metadata for world pieces: tile edges, neighbor rules, wall/door/floor sockets; optional bounding box, footprint, named origin/building node and cell offsets. These are **placement inputs**; spatial planning and simulation happen in the game.

Define migrations for old recipes before expanding mandatory fields. Keep versioned examples and a machine-readable schema.

## 4. Ordered implementation phases

Every phase below is designed as a reviewable, independently usable slice. Split any phase into small coding tasks when implementation threatens fidelity. Document precise change lists, pass/fail tests, build/deploy status and outstanding issues in each handoff.

### Phase 1 — Stabilize the deployed prototype (v0.1.x)

**Goal:** Make the existing tool dependable as a base for AI-assisted development.

**Build**
- Audit the actual live Worker, frontend and GitHub source against each other; verify `npm run build` produces deployable equivalent code and no accidental account crossover.
- Add CI for `npm test`, bundle checks, lint/format, coverage of accepted/rejected inputs, schema consistency and deterministic fixtures.
- Exercise invalid SVG path syntax, canvas bounds, clipping, malformed JSON, oversized recipes, palette references and directional view fallbacks. Harden where tests expose actual defects.
- Ensure the editor always indicates when the preview is stale or source JSON edits have not been applied; add browser smoke tests for mobile portrait, landscape and desktop.
- Create a fixture gallery with screenshots/contact-sheet references at actual game scale.
- Ensure published sources and generated assets contain **no secrets**, credentials, or personal login data.

**Done when:** A fresh checkout can install, build, test, preview the starter assets and deploy to a controlled staging Worker; existing ZIP contents match expected manifests. The live public Worker remains operational throughout.

### Phase 2 — Formalize the shared asset specification and style system (v0.2)

**Goal:** Define a stable contract to prevent divergent generators later.

**Build**
- Introduce a registry of category/family definitions, versioned schemas and safe migrations from the v0.1 structure.
- Separate style vocabulary (line thickness, shape language, colors, cel-shading, level of detail) from each character/weapon/building recipe.
- Introduce semantic layers, direction-aware component anchors and view transforms; optional per-view asymmetrical details should not be accidentally mirrored.
- Build bounded component slots, exclusion rules, deformable ranges and silhouette families; favor replacement variants over extreme geometry stretching.
- Adopt explicit race/gender templates for applicable assets, and optional culture metadata for world materials/equipment styles.
- Document asset-size profiles (e.g., 256px authoring, 64px game display, 32px icons) with actual readability checks; preserve view-specific anchors in exports.

**Done when:** Two distinct categories can use the same compiler, versioned contract and palette/material system while retaining category-appropriate fields; old recipes still load through a documented migration.

### Phase 3 — Complete the GPT ↔ GitHub authoring loop (v0.3)

**Goal:** Make GPT use the companion as a real authoring assistant with minimum manual handling.

**Build**
- Expose compact MCP operations: list/filter templates, retrieve a versioned family, draft, patch/repair a recipe, validate, preview and package; return precise JSON-path errors and diffs.
- Provide a model-inspectable **raster preview or other verified visual representation** where supported; the current SVG-source response is not proof that a model has visually reviewed art.
- Add draft history/undo and compare-view previews without a heavy cloud database initially; browser downloads/local storage can preserve recoverable user drafts.
- For GitHub delivery, default to the existing **authenticated GitHub connector or Codex**. Add optional direct publishing only after a complete scoped OAuth/GitHub-App model, CSRF protection, permissions, base-SHA consistency and branch/PR review flow.
- Never expose a permanent GitHub token via MCP tool definitions, asset JSON, web browser storage, or the public repository. Do not enable the existing direct-publish handler without security and end-to-end tests.
- Include clear states: **drafted / technically validated / visually reviewed / packaged / committed / PR opened / merged**. Never report "saved" after mere packaging.

**Done when:** From a new GPT conversation, create an original sword or breastplate, repair a deliberately invalid element, inspect a preview, and commit all related source/manifest/SVG files to a dedicated branch, without file-by-file copying. Verify the commit and report its exact URL.

### Phase 3A — Chronicle in-chat illustration compatibility (cloud companion, phased separately)

**Goal:** Add a safe, optional way to illustrate player-visible Chronicle narrative moments *inside the chat* using the same SVG art library, without moving or duplicating Chronicle state. **This is planned, not implemented.**

**Architecture:** The narration assistant reads Chronicle's authoritative state/cards when needed, extracts **only player-visible visual details**, and calls the companion with a validated scene brief. Chronicle is the source of truth for canon, hidden knowledge, character identities, events, time and mechanics. The art companion owns only appearance recipes and rendering. No direct Cloudflare-to-Chronicle access or implicit game-state writes are assumed.

**Delivery sequence:** First prove a **genuine client-visible PNG** for a small item card through a supported MCP image result; then add recurring race/gender-specific appearance locks and portraits; then environment modules and composed 2–4-character scenes. Reuse appearance/seed/style versions for continuity and leave image-generation failures nonfatal to narration. If only SVG source is returned, the feature is **not complete**.

**Privacy:** Never send narrator-only Chronicle cards or uncommunicated plot facts to the public renderer; never put private campaign scenes in this public GitHub repo. Before processing non-public scene context, implement appropriate consent/authentication or keep the visual brief fully safe and public. The image path is read-only with respect to Chronicle and never calls `commit_turn` on its own.

**Acceptance:** In a synthetic Chronicle scenario, the player actually sees an illustrated item in chat, the image omits a narrator-only trap/secret, a returning NPC's portrait remains recognizable later, and generation makes zero Chronicle write calls. Measure Cloudflare Free quotas; fall back to approved static art/SVG when a PNG renderer cannot fit.

**Detailed technical spec and task gates:** [Chronicle integration](cloudflare/CHRONICLE_INTEGRATION.md), [Cloudflare architecture](cloudflare/ARCHITECTURE.md), and [packages C3–C6](cloudflare/IMPLEMENTATION_PLAN.md).

### Phase 4 — Establish original anime-style art direction and equipment coverage (v0.4)

**Goal:** Move beyond geometric placeholders into visually compelling assets.

**Build**
- Define original 2D fantasy anime style references and an art-direction rubric (silhouette, readable materials, appealing faces, clean cel shading, coherent detail density).
- Build parametric **families**, not merely preset recolors, for blades, axes, polearms, bows, shields, helms, cuirasses, gloves, leg armor, boots, cloaks and robes; expand as representative cases pass review.
- Race-linked variants for each component family; for fitted equipment use explicit male/female fit definitions and geometry-compatible anchors.
- Implement emblem/decal attachment zones on armor and shields; support separate left/right view metadata and configurable decorative asymmetry.
- Keep class/rarity/faction coloring distinct from physical race/culture identity, so equipment can be reused appropriately.

**Done when:** At least two clearly distinguishable structural designs per representative weapon and armor family are possible; each demonstrates compatible silhouettes, appropriate equipment anchors and legibility at game scale. Export an emblem on both a chest and shield without changing the base drawing functions.

### Phase 5 — Full character/NPC generator (v0.5)

**Goal:** Produce visually coherent humanoid NPCs from controlled parametric components.

**Build**
- Implement male and female body/anatomy archetypes for human, elf, dwarf and orc first. Add new races through explicit topology/fit packages, not special-casing every generator call.
- Add head/face families (eyes, brows, noses, mouths, ears, jaws), hair, facial hair, skin/material palettes, age/height/build ranges, and race-specific features (e.g., tusks/ears/horns where applicable).
- Build all required directional render views; align eyes, facial profiles, hairstyle mass, shoulders, hands and equipment sockets between views.
- Support expressions, idle/interaction poses and layer order. Scar/tattoo/war paint use the general decal system.
- Add bounded family inheritance/heredity as a future extension; not a gate for initial NPC coverage.
- Validate combinations such as large horns + hair, beard + collar, weapons + arm pose. Prefer compatible variants to stretching incompatible art.
- Build an automated character contact sheet across the initial race × male/female matrix for the user's artistic approval.

**Done when:** A character can be specified as "female orc" or "male elf" and generated with plausible category-specific body/face features in matching directions, with compatible outfit and equipment and without manual SVG editing. The user can clearly distinguish male/female representations in the chosen visual style. Do not use only recolors to represent a new race or body.

### Phase 6 — World components, props and settlement visual styles (v0.6)

**Goal:** Build rich reusable environments without committing to a procedural world.

**Build**
- Tile-aware structural families: exterior/interior walls, corners, doors, windows, floors, roofs, stairs, fences, furniture, workshop apparatus and defensive pieces.
- Terrain families: ground covers, soil/stone/water, vegetation, rocks, paths/roads, fields, resource nodes and their edge/corner/transition variants.
- Map default architectural cultures to race categories, with an override allowing a mixed or conquered settlement to use another style.
- Define adjacency, tiling, footprint, orientation, collision/occlusion hints and attachment slots in schemas. Add optional **building-node** anchor with occupied-cell offsets so a game can associate a placed structure with its cells.
- Support schematic-driven assembly of a human/elf/orc/dwarf workshop using compatible parts, as well as deliberate handcrafted placement.
- Reserve damage, fire, ruined and restoration overlay locations in metadata; do **not** implement combustion, spread or building placement algorithms in this app.

**Done when:** One functional workshop schematic is rendered in at least two visibly distinct architectural styles while retaining its footprint and doors; tiles connect with valid adjacency; the manifest exposes node-relative occupied coordinates and state overlay anchors.

### Phase 7 — Items, inventory icons and UI themes (v0.7)

**Goal:** Cover the non-character graphics necessary for a playable simulation.

**Build**
- Props/items: food, potions, tools, books, containers, materials, loot and crafting stations, with common source definitions and multiple presentation profiles (world, equipped, inventory).
- Small-size-safe icons: skills, resources, statuses, abilities, building affordances, inventory categories. Simplify/outline at 32–64px rather than blindly shrinking full illustrations.
- UI asset families: buttons, panels, inventory frames, health/status bars, tooltips, menus, cursors, selection outlines, dialogue windows; use nine-slice/tiling metadata for scalable frames.
- Provide coherent human/elf/orc/dwarf decorative motifs without tying usability or UI layout logic to race.
- Export variant states such as selected, disabled, focused, hovered and damaged where visually applicable.

**Done when:** One item definition produces recognizable inventory and in-world forms; a panel frame scales without distorting its corners; icons and buttons remain legible on a phone.

### Phase 8 — Animations, spell effects and environment feedback (v0.8)

**Goal:** Deliver visual building blocks for movement and gameplay effects.

**Build**
- Layered animation metadata: frame timeline, looping, timing, direction, sockets and event cues. Support deterministic frame generation and export, with Godot/other engine adapters later.
- Reusable effect families for fire, smoke, sparks, lightning, impact, dust, weather, healing, runes, aura, projectiles and summoning patterns.
- Separate vector/sprite-sheet effects from declarative runtime particle-emitter presets (the game does the actual simulation).
- Define collision or layer ordering, anchor-relative positioning, light/emission hints and persistent-state overlays.
- Keep effect output bounded in the cloud companion; batch frame rendering and atlasing run locally.

**Done when:** At least one original fireball, magic circle, impact burst and environmental fire overlay can be previewed, exported as static or frame-based art, and attached to their declared anchors without inventing gameplay physics.

### Phase 9 — Local batch generator and asset QA pipeline (v0.9)

**Goal:** Enable the desired large-scale production and repeatable agent-run workflows.

**Build**
- Headless Node CLI using shared family registry and compiler. Example intent: `assets generate --category npc --race orc --gender female --count 500 --seed 2026`.
- Batch filters for race/gender, equipment and culture; unique deterministic IDs, seed derivation and structural-variation quotas; track reruns.
- Bounded concurrency, memory limits, cancellation/resume manifests, batch validation reports, local PNG/sprite sheet export, optional atlasing and contact sheets.
- Verify actual differences in silhouette/feature families; simple duplicate hashes plus manually reviewed samples before using heavyweight similarity/AI scoring.
- Import/export exact schemas used by the cloud companion. Source code and recipes versioned; output snapshots retained where the game needs stable renders.
- Provide a safe Codex/Claude task command with no manual browser clicking.

**Done when:** A reproducible 500-NPC sample batch (and 100-armor-design sample) completes on a supported local development environment, stays within configured resource limits, produces no invalid recipes, and contains meaningful structural variation. The same chosen seed/definition produces equivalent SVG across local and cloud modes.

### Phase 10 — Game integration, reliability and v1.0 release

**Goal:** Make generated assets straightforward to consume in an actual project.

**Build**
- Finalize game-neutral asset manifests, pin library/renderer versions and add an import command or package interface for a game repository.
- Produce one practical integration adapter for the chosen game engine (Godot if selected, otherwise a minimal demonstrator). Maintain view, animation, world footprint, decal and material semantics.
- Configure CI to verify source/build consistency, exports, generated fixtures and game import. Add responsive editor/accessibility checks, rollback, migration/backup guidance and GitHub release tags.
- Test a playable showcase: a character with equipment/emblem, an item+icon, a small modular structure, and a simple combat/magic FX sequence, all sourced from this repo.
- Document app and plugin permissions, free-tier operating assumptions, public/private workflows and full acceptance checklist.

**Done when:** A fresh Codex or developer environment can clone, test, create, validate, package and import sample assets into a sample game without undocumented manual steps. Existing shipped recipes load and the live companion can be rolled back safely.

## 5. Release gates and sequencing

| Gate | Complete phases | A useful demonstrable result |
| --- | --- | --- |
| **A: Reliable GPT authoring** | 1–3 | GPT drafts, validates, previews and commits a complete original item on an approved branch. |
| **B: Characters and gear** | 4–5 | Explicit race/gender NPCs wearing compatible, visually distinct equipment with decals and multiple views. |
| **C: Full environment/UI art coverage** | 6–7 | Styled settlement modules, items, icons and UI assets built from the same versioned engine. |
| **D: End-to-end game asset pipeline** | 8–10 | Effects, local batch jobs, repeatable QA and a verified game import vertical slice. |

**Recommendation:** Do not jump to procedural settlement generation or large-batch NPC creation until **Gate A** is reliable. It will be far cheaper to establish a safe, stable asset contract and GitHub review cycle before dozens of asset families depend on it.

## 6. Cross-phase definition of done

For every increment:

1. Updated drawing/template contract or family implementation **with a version bump/migration where needed**.
2. Automated tests and at least one intentionally failing validation case.
3. Rendered preview(s) at authoring resolution and actual game-display size; compare visual expectations manually.
4. Correct required directional exports, origin/scale, anchors, decals and a tested manifest.
5. A clean CI build and local/cloud determinism check for affected fixtures.
6. A linked reviewable branch/PR or an explicit, user-approved direct push. Never merge or deploy against a separate cloud account by accident.
7. Updated docs/roadmap progress so Codex can resume in a new session without chat context.
8. A short handoff: changed files, test commands/results, screenshots/preview links, known issues and **next exact task**.

Technical checks do not establish artistic adequacy. The user gives final creative approval; QA automation can be enriched after the core workflow is sound.

## 7. Recommended first development package

**Package P1 — v0.1.1: regression + deployment safety.** See the [C0 verification record](cloudflare/C0_VERIFICATION.md) for implementation evidence and remaining release gates. For cloud-specific execution, this same first package is called **C0** in [the Cloudflare implementation plan](cloudflare/IMPLEMENTATION_PLAN.md).

- Clone and run the documented build/test commands; report exact failures instead of silently altering expected outputs.
- Confirm build output matches the checked-in bundle; add a CI job (test + build + assert no uncommitted generated output).
- Add contract edge-case tests: malformed path data, coordinate limits, missing views, explicit male/female requirements, assets with custom layers, asymmetrical side/left views, and ZIP round trips.
- Verify the public web app works at mobile/desktop sizes and exports a ZIP with correct definition/manifest/SVG files. Use real browser checks if available.
- Audit the dormant direct GitHub publishing code and UI assumptions; **do not enable public write operations**. Record security requirements for Phase 3.
- Keep the deployed v0.1.0 untouched unless a specific tested patch is approved; prefer staging deployment and preview links.
- Mark P1 complete in this roadmap with evidence, and identify P2 tasks for the shared contract/registry.

**Expected deliverable:** One PR for the checked/tested v0.1.1 foundation, with reliable reproduction instructions and a small regression report. No scope expansion into new races, hairstyles, procedural settlements or extra UI themes.

## 8. Backlog after v1.0 (explicitly deferred)

Advanced artistic similarity/beauty/continuity QA; automated style scoring from screenshots; full heredity/genetics; nonhumanoid anatomy families requiring new topology; sophisticated cloth/hair physics; procedural town/world placement; generative floor plan optimization; full animated visual-effects editor; optional durable online project galleries; and large unattended Cloudflare rendering. Evaluate these only after real usage exposes the need.

## 9. Progress ledger (maintain this section)

| Milestone | State | Evidence |
| --- | --- | --- |
| v0.1.0 initial cloud companion + repo | **Existing baseline** | `README.md`, `src/core.mjs`, `src/worker.mjs`, starter asset fixtures |
| Cloudflare/Chronicle architecture documentation | **Completed (docs only)** | [Cloudflare docs hub](cloudflare/README.md); code and deployment unchanged |
| P1 / v0.1.1 reliability pass | **Candidate implemented** | [C0 verification record](cloudflare/C0_VERIFICATION.md). The [C4 staging deployment](cloudflare/C4_CHRONICLE_ITEM.md#hosted-acceptance) now verifies the shared public foundation. |
| C1 shared registry and contracts | **Candidate implemented** | [Version 2 contracts and fixtures](cloudflare/C1_VERSIONED_CONTRACTS.md). Review branch based on C0. |
| Phase 2 shared contract | **Planned** | This roadmap |
| C2 / Phase 3 GPT-to-GitHub authoring | **Candidate implemented** | [Authoring, repair, preview and connector handoff](cloudflare/C2_AUTHORING.md). Hosted ChatGPT smoke pending. |
| C3 scene API and private render boundary | **Candidate implemented, hosted gate open** | [C3 scene delivery](cloudflare/C3_SCENE_DELIVERY.md). Public staging scene and PNG verified. Hosted private authentication and ChatGPT display pending. |
| C4 Chronicle item illustration | **Synthetic replay verified, hosted gate open** | [C4 tool sequence and evidence](cloudflare/C4_CHRONICLE_ITEM.md). Ten-turn test with zero art-driven writes. Public staging smoke passed, and real chat proof is pending. |
| Phase 4 equipment/style | **Planned** | This roadmap |
| Phase 5 characters/NPCs | **Authoring pilot implemented, follow-up designed** | [Portrait utilities and verification](cloudflare/PORTRAIT_UTILITIES.md#run-the-pilot). The [layered authoring architecture](cloudflare/PORTRAIT_AUTHORING_ARCHITECTURE.md) defines the next likeness and reproducibility pilot. Hosted and Chronicle verification remain open. |
| Phase 6 world modules | **Planned** | This roadmap |
| Phase 7 icons/UI/items | **Planned** | This roadmap |
| Phase 8 effects/animation | **Planned** | This roadmap |
| Phase 9 local batch generator | **Planned** | [Portrait batch and catalog handoff](cloudflare/PORTRAIT_UTILITIES.md#batch-authoring-and-chronicle-lookup). |
| Phase 10 game integration/v1.0 | **Planned** | This roadmap |

Review this file when starting and ending every feature package. Keep completed increments linked to their exact PR/commit; never mark planned work as implemented.
