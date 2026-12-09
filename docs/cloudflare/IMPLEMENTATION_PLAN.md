# Cloudflare Companion — Detailed Implementation Plan

**Status:** Planned work packages, **not** deployed features.  
**Baseline:** v0.1.0 with three templates, stateless MCP/API and browser studio.  
**Audience:** Codex, Claude Code, maintainers and ChatGPT agents implementing the **Cloudflare companion** without sacrificing correctness or exposing user data.  
**Release method:** small branch/PR increments with staging tests and user approval before changes to live production.  
**Related:** [Architecture](ARCHITECTURE.md), [API contracts](API_AND_DATA_CONTRACT.md), [Chronicle mode](CHRONICLE_INTEGRATION.md), [tests](TEST_AND_ACCEPTANCE.md), [security](SECURITY_AND_OPERATIONS.md), [overall roadmap](../DEVELOPMENT_ROADMAP.md).

## 0. Product backlog, priorities and dependencies

The cloud companion has three primary user journeys:

**J1 — GPT-assisted standalone asset**
A user asks GPT to create a weapon/armor/character. GPT gets the exact template, creates a structured design, gets actionable validation, shows a real preview, and saves a complete set of files into a review branch using the authorized GitHub connector.

**J2 — Browser art workshop**
A user opens the free Cloudflare site on a phone or desktop, selects assets, edits parameters/custom layers, sees front/back/side views and decal anchors, exports SVG/ZIP, and can resume work without losing edits.

**J3 — Chronicle in-chat illustration**
A narrator working with Chronicle obtains *player-visible* context, resolves recurring appearance locks, requests a small portrait/item/location/scene from the companion, and displays a genuine inline image in the same story interaction when supported. Rendering does not change Chronicle time, cards or canonical events.

**Priority:** Finish J1 reliability first, then J3 as a carefully bounded item-card vertical slice, then character/scene coverage. J2 improves incrementally without becoming a fully featured vector editor.

### Dependency graph

```text
C0 reliability / staging / CI
  -> C1 shared registry + schema/migrations
     -> C2 GPT authoring and GitHub review handoff
        -> C3 safe scene request + output/image adapter + auth boundary
           -> C4 Chronicle item-card in-chat proof
              -> C5 character appearance locks + portrait families
                 -> C6 world components + composed multi-character scenes
                    -> C8 full cloud release and operations hardening
              -> C7 generic items/icons/UI/FX templates
C9 optional local/batch bridge may progress after C1 independently
```

Each package below has a strict **stop condition**. No "done" label without verified files, test receipts and a demonstrable user workflow.

## C0. Stabilize v0.1.0 and establish safe staging

**Objective:** A clean checkout reliably reproduces the deployed code and produces testable, non-destructive releases.

**Implementation tasks**
1. Verify `src/core.mjs`, `src/worker.mjs` and `web/` against current GitHub `main`; confirm bundle generation is deterministic.
2. Add a lockfile and continuous integration that runs Node 22+ build, tests and "generated bundle unchanged" checks.
3. Add unit coverage for invalid inputs, escaping, XML path parsing, required views, male/female fit, palette bounds, ZIP contents and checksums.
4. Add end-to-end browser tests for phone portrait and landscape and desktop, including export of ZIP and stale preview status.
5. Make a separate staging Worker configuration with explicit user-personal Cloudflare account verification; no repository publication secrets.
6. Capture a known-good version + release SHA + smoke-test output for production rollback.
7. Audit dormant `/api/github/publish` path; leave disabled.

**Artifacts:** CI workflow, regression fixtures, browser tests, staging deploy config, short benchmark log.  
**Acceptance:** Fresh checkout passes build/tests, staging executes HTTP/MCP smoke, and four starter asset packages reproduce their manifests. **Do not modify production during C0 until approved.**  
**Next independent task:** "Add clean-checkout CI and a staging-only smoke pipeline for existing v0.1.0 routes."

## C1. Versioned contracts, registry and compositional primitives

**Objective:** Make cloud and future local clients agree on one durable schema.

**Implementation tasks**
1. Extract reusable geometry/renderer/validator into module boundaries without breaking current `src/core.mjs` exports.
2. Define versioned family registry and schema migrations from v0.1.0: identity, race/gender rules, style profile, canvas view, material palette, layers and explicit anchors.
3. Add sockets, decal zones, per-view transforms, clipping masks and declared asymmetric details; preserve correct left/right behavior.
4. Add semantic layers (body, clothes, foreground equipment, hair, decals, occlusion, effects) and stable ordering.
5. Separate style profile from asset identity; add original anime-cel palette, line thickness, material highlights, silhouette/detail rules.
6. Add a minimal scene-graph model **without public scene API yet**: positioning, scale, depth, safe camera templates, fixed background, reusable asset instances.
7. Define size profiles (small inventory icon, portrait, world sprite, illustrated scene) and contract tests against each.
8. Implement migration/compatibility wrappers and reference docs; keep existing recipes byte-stable when compiled under their version.

**Artifacts:** registry/schema/migration modules, fixture manifest v2 examples, compatibility tests, snapshot images.  
**Acceptance:** Existing sword/mace/armor output remains compatible. Two asset categories render with the same primitive/style conventions and correctly anchored decals.  
**Do not:** add a giant universal schema that erases category differences, or a generic "unisex fit" API.

## C2. Complete the GPT-assisted authoring + GitHub handoff

**Objective:** GPT can create/fix/preview/save an asset with minimal manual file handling.

**Implementation tasks**
1. Add concise versioned tool descriptions and accurate input/output schemas; separate read-only, render, package and write tools.
2. Provide an asset patch/repair operation that adjusts a specified JSON pointer and reruns validation without losing valid layers.
3. Improve error messages (code, path, explanation, suggested repair, old/new schema version).
4. Add preview compare views and game-scale samples in the web UI; mark visually unreviewed results explicitly.
5. Return complete dependency manifests and checksums; avoid huge JSON output where a bounded manifest or package ZIP suffices.
6. Implement a GitHub connector handoff guide/feature-branch naming convention; verify all files committed, not just one SVG.
7. Add optional PR creation through an authorized agent connector, *not* by injecting a GitHub token into the public companion.
8. Test with a fresh ChatGPT conversation and confirm plugin discovery, template retrieval, validation feedback and a real verified GitHub commit URL.
9. Offer browser local draft auto-restore/undo (without server-side persistence) to recover accidental page reloads.

**Artifacts:** updated MCP definitions, browser improvements, AI authoring scripted test, end-to-end example PR.  
**Acceptance:** User can request a custom sword, GPT repairs an invalid layer, preview is genuinely human-visible, and the **complete** package is saved to a verified assets branch. Host/plugin and GitHub integration states are accurately reported.  
**Do not:** claim `package_asset` commits to GitHub.

## C3. Scene API, privacy controls and host-verifiable image output

**Objective:** Establish safe underpinnings for Chronicle use **before** handling live campaign context.

**Implementation tasks**
1. Define `scene-brief/1.0.0` and appearance-lock draft schemas with exact limits and a visible-only classification.
2. Add `validate_scene_brief` and deterministic SVG composition for **simple, generic approved assets** (one item + backdrop first).
3. Add a restricted camera/depth/template system and safe resolution profiles; no arbitrary remote images or font loads.
4. Introduce a distinct image-output adapter interface: `svg_source`, `browser_png`, `mcp_png`, `approved_static_image`, `unavailable`.
5. Prototype at least two raster strategies: browser/OffscreenCanvas for human downloads; and an opt-in tested server-side or pinned pre-rendered PNG tool path for in-chat MCP image content.
6. **Measure** CPU, memory, output size, PNG quality and ChatGPT host display. If server PNG exceeds free-tier limits, do not deploy it as a default; ship fallback and a queued later optimization ticket instead.
7. Add authentication/consent before accepting any non-public Chronicle-related request or exposing private appearance lock retrieval. Public anonymous mode may accept **generic sample scenes only**.
8. Ensure no raw Chronicle context is accepted/stored/logged; use only redacted bounded player-visible briefs.
9. Add no-retention defaults and private/signed short-lived output policy if links/storage are required.
10. Test malicious scenes, image content type, CSP and cross-origin requests.

**Artifacts:** scene schema/validator/composer, renderer capability negotiation, real chat image proof or documented blocker, auth plan + implementation for any private data.  
**Acceptance:** A synthetic generic asset image can be delivered as **actual visible image content** in the tested ChatGPT client, or the gate is explicitly marked blocked with a truthful fallback. No private narrative context is processed through an anonymous unsafe path.  
**Do not:** use Cloudflare Browser Run's free ten-minute daily quota as the presumed per-turn production renderer.

## C4. Chronicle vertical slice — item illustration in the chat

**Objective:** End-to-end *real* Chronicle story context → safe illustration → normal narration, first with an item.

**Implementation tasks**
1. Build an **assistant-side** Chronicle adapter specification for `get_state`, `prepare_turn`, `get_cards`, and visible-field filtering.
2. Use a **synthetic** Chronicle campaign fixture with one known sword/shield item and narrator-only decoy information.
3. From user request "show the shield," prepare a minimal illustration brief with only player-visible item description and approved appearance assets.
4. Send it to companion; produce validated art, render output and actually display it in a real in-chat test.
5. Prove the illustration route does **not** call Chronicle `commit_turn`; if a separate narrative action requires commit, illustration uses the confirmed visible result.
6. Include a 10-turn scenario with illustration on explicit request and on a configured scene trigger; compare narration quality and response time to a control run.
7. Surface a useful fallback if image delivery is unavailable (existing item art, SVG link or no illustration), with no false "image generated" statement.

**Artifacts:** mock Chronicle adapter/fixtures, plugin tool guidance, actual in-chat smoke log and visual output.  
**Acceptance:** The player sees the correct sword/shield in a chat turn, no hidden card detail is present, no world-state change is made by art rendering.  
**Dependency:** C3 host-visible image/consent/privacy gate must be passed, not assumed.

## C5. Character anatomy, locked appearances and portraits

**Objective:** Recurring NPCs remain identifiable in Chronicle illustrations and in game output. The [portrait utilities design](PORTRAIT_UTILITIES.md) defines the reference-tracing and expression-authoring pilot, with a shared batch contract for C9.

**Implementation tasks**
1. Build human/elf/orc/dwarf male and female anatomical/body/face templates with limited, approved proportions and race-specific features.
2. Add hairstyle, ears, tusks/horns where relevant, eyes, mouth, complexion palettes, facial expressions and direction-aware features.
3. Implement `appearanceId` and immutable appearance version locks, preserving face/hair/permanent marks while allowing outfit/pose changes.
4. Reuse existing equipment assets and new attachment anchors for character portraits.
5. Reserve scar/tattoo/emblem/decal zones with correct per-view occlusion and no accidental mirroring.
6. Generate a contact sheet for the initial 4 races × 2 gender categories at real portrait size.
7. Add tests where the same NPC appears twice in different scenes; visually compare immutable features and character attractiveness.
8. Make any persistent private appearance registry **opt-in and authenticated**; keep conversation-local use possible.

**Artifacts:** appearance families, lock schema, starter gallery, continuity tests, at least two working NPC portrait examples.  
**Acceptance:** Returning female orc and male elf are visually distinct, consistent across two scenes, and their gear/decals align. The player can correct a visual feature without changing Chronicle canon.  
**Art approval:** The user reviews aesthetics; structural passing alone is insufficient.

## C6. Locations, props and small story scenes

**Objective:** Produce coherent indoor/exterior setting illustrations using reusable modules.

**Implementation tasks**
1. Add tile-aware wall, door, window, roof, floor, furniture, vegetation, road, stone/water and settlement style families.
2. Assign default architecture culture to race with optional overrides, without modifying the game map.
3. Define reusable scene layout templates: interior conversation, inn table, workshop, town exterior, forest encounter, harbor view.
4. Add depth ordering, simple perspective families, occlusion masks and consistent scale between items, rooms and characters.
5. Compose a visible location with 1–4 existing locked NPCs, limited props and correct equipment.
6. Validate node/footprint and anchor metadata as exported art **only**. Building placement/fire simulation belongs to the game.
7. Test spoiler filters on "hidden passage" and "unseen enemy" fixture; neither should appear in the scene.
8. Benchmark Cloudflare rendering before raising subject count, scene resolution or number of composited shapes.

**Artifacts:** building/terrain/prop families, scene templates, composition tests, preview fixtures and galleries.  
**Acceptance:** Two different settlement cultures produce recognizably different visuals from a shared schematic, and a 2-character room scene displays with stable identity and no hidden objects.

## C7. Items, UI, icons and FX (cloud-friendly portions)

**Objective:** Complete major visual asset categories needed by a narrative/Game UI.

**Implementation tasks**
1. Add common item definitions with two presentation profiles: in-world and inventory icon.
2. Add 32–64px-readable ability, buff/debuff, resource and status icons with simplified detail rules.
3. Add nine-slice UI frames, buttons, tooltip backgrounds and state variants; do not implement game layout logic.
4. Add effect-family definitions for flame, spark, runes, impact, lightning, smoke and magic overlays.
5. Export lightweight key-frame SVG and timing/anchor metadata; actual particle simulation belongs to the game.
6. Keep long animated sprite sheets, atlasing and batch raster exports outside the free Worker path.
7. Test item/card/icon scene render modes inside ChatGPT where the host supports inline images.

**Artifacts:** items, icon/UI/FX families, sample set and size-profile tests.  
**Acceptance:** A potion renders as legible icon + world asset from one definition; a scalable frame does not stretch corners; a spell effect attaches to a named target anchor.

## C8. Cloud release hardening / v1.0 companion

**Objective:** Make the cloud-hosted companion repeatable, maintainable and recoverable.

**Implementation tasks**
1. Audit tool schemas, permissions, OAuth/token revocation, content classification and denial behavior.
2. Verify no unapproved repository writes, no private Chronicle data persistence, no secret in logs or deployed frontend.
3. Finalize mobile UI, accessibility, error states, documentation and rollback runbook.
4. Run the full contract/visual/narrative/host-image test matrix; performance test representative free-tier cases.
5. Test all release targets on staging, then obtain approval and deploy a pinned artifact to the user's personal production Worker.
6. Update plugin release/version **separately** if tool signatures change; verify discovery and image rendering in real ChatGPT.
7. Publish change log, versioned examples, deterministic re-run commands, known limitations and next backlog.

**Artifacts:** release candidate PR, test report, live deployment receipt, client evidence, rollback tag.  
**Acceptance:** An authorized GPT can complete the standalone asset loop; Chronicle can show a tested in-chat item and a recurring locked portrait; web workshop remains usable; security and free-tier gates pass.  
**Note:** Full painted scene quality is not a Cloud v1 requirement; mark it as future capability unless the user approves the actual art results.

## C9. Bridge to local mass-production tooling (parallel optional)

**Objective:** Allow heavy work without turning Cloudflare into a rendering farm.

**Tasks:** Headless Node CLI, seed-derived batch profiles, local raster/atlas/sprite sheets, deterministic manifests, contact sheets, resumable packages, exact output compatibility with cloud version.  
**Acceptance:** A local agent generates and verifies multiple assets from the same family manifest used by the Cloudflare tool. Large-batch quotas are proven locally, not inferred from server tests.  
**Reference:** overarching roadmap `Phase 9`.

## 1. Cloud v1.0 functional acceptance matrix

| User story | Must pass by | Test/evidence |
| --- | --- | --- |
| Existing game assets remain readable | C1 | v0.1.0 regression fixtures and schema migration |
| GPT makes and saves a sword package | C2 | Verified branch and commit URL containing all files |
| User makes an asset from phone | C2 | Responsive screenshot, valid exported ZIP |
| Public tools do not leak/commit secrets | C3 | Abuse/secret fixture tests |
| Chat actually displays an on-demand item illustration | C4 | True image MIME/content and host screenshot |
| Chronicle hidden fact stays hidden in picture | C4 | Narrator-only decoy fixture |
| Returning NPC is recognizable | C5 | Two-scene portrait comparison and user approval |
| Room/background looks coherent at intended size | C6 | Multi-character composition fixture |
| Icon/FX/UI artwork exports correctly | C7 | Size/anchor/nine-slice/animation smoke |
| Production deploy/rollback repeatable | C8 | Staging and production receipts |
| Mass batch workflow uses shared contracts | C9 | Local CLI results and cloud hash equivalence |

## 2. Mandatory definition of done per package

Before declaring any task complete:

1. Source changes are on a named feature branch with a commit and reviewable PR (unless the user explicitly authorizes a different path).
2. Every changed schema/tool includes examples, structured validation and migration/compatibility guidance.
3. Unit/negative and e2e tests run successfully; show the exact command and result, not a vague "tests passed".
4. All affected views and appearance/decal anchors are visually checked at usable size; screenshot/reference output attached if relevant.
5. Server CPU/memory/request/output limits measured for any new rendering.
6. Chronicle artwork changes prove narrator-only filtering, continuity and **zero unintended Chronicle writes**.
7. Real image-delivery features must be verified in a supported ChatGPT client.
8. Update [main roadmap](../DEVELOPMENT_ROADMAP.md), this progress table, `AGENTS.md` if workflows change, and release notes.
9. Deployment receipt and exact Cloudflare account/Worker given **only if deployed**. Otherwise state "source changes only."
10. Provide one self-contained next task so a new agent session needs only the repository, not previous chat history.

## 3. Project progress ledger

| Package | State as of 2026-12-09 | Evidence / blocker |
| --- | --- | --- |
| v0.1.0 companion | Existing, deployed | `README.md` and deployed Worker; source + starter assets |
| Cloud architecture/API/Chronicle planning | **Documentation completed** | Files in `docs/cloudflare/` (not implementation) |
| C0 staging/CI stabilization | Candidate implemented | [C0 verification record](C0_VERIFICATION.md). Personal staging deployment and smoke remain open. |
| C1 shared registry | Candidate implemented | [Versioned contracts, scene fixture and verification](C1_VERSIONED_CONTRACTS.md). Built on the verified C0 source. The C0 hosted staging gate remains open. |
| C2 GPT + GitHub authoring | Candidate implemented | [Authoring workflow and verification](C2_AUTHORING.md). Local MCP and GitHub example. Hosted ChatGPT smoke pending. |
| C3 scene API/privacy/renderers | Candidate implemented, hosted gate open | [C3 scene delivery](C3_SCENE_DELIVERY.md). Public staging PNG verified. Live private authentication and ChatGPT display pending. |
| C4 Chronicle in-chat item proof | Synthetic replay implemented, hosted gate open | [C4 item replay](C4_CHRONICLE_ITEM.md). Public staging smoke passed. Live Chronicle, private authentication and inline ChatGPT display pending. |
| C5 locked NPC portraits | Authoring pilot implemented, follow-up designed | [Run and verify the converter and editor](PORTRAIT_UTILITIES.md#run-the-pilot). The [layered-rig proposal](PORTRAIT_AUTHORING_ARCHITECTURE.md) defines the next likeness and two-character pilot. Hosted verification and Chronicle lookup remain open. |
| C6 environment/scene composition | Planned | Requires C5 and modular world assets |
| C7 icons/UI/effects | Planned | Builds on C1/C3 |
| C8 Cloud v1.0 | Planned | Integrates validated earlier packages |
| C9 local batch bridge | Planned optional parallel | Builds on C1 shared registry. [Portrait batch design](PORTRAIT_UTILITIES.md#batch-authoring-and-chronicle-lookup). |

## 4. Next Codex request (ready to paste)

> In `Dadybigbuks3/Fantasy-Game-Assets`, read `AGENTS.md` and every file in `docs/cloudflare/`. Execute **only package C0** from `IMPLEMENTATION_PLAN.md`: baseline regression, Node build/test CI, tested staging configuration, and reproducibility checks. Do not add new asset types, image APIs, or GitHub token publishing. Do not deploy to production. Show failing tests and precise patches, then submit one reviewable PR with test evidence and update the progress ledgers. Confirm the Cloudflare account before any staging write.

This request intentionally starts with a manageable slice; subsequent sessions can take C1, C2 and so on independently.

## 5. Known unresolved engineering decisions (make ADRs when encountered)

- Which OAuth identity provider and scopes should govern private scene/appearance data?
- Which raster strategy can produce **real host-visible** PNG on Cloudflare Free within measured budgets?
- Whether to use Workers native static assets or preserve embedded assets until file count warrants migration.
- Which original anime visual reference samples the user approves as the art-direction target.
- What initial supported game engine/importer will consume the manifests.
- Whether to use private D1/R2 storage at all, and only after privacy, cost and retention review.

**Rule:** Never pretend these decisions were already made. Use an adapter interface and a small experimental PR to gather evidence, then record a decision before turning it into production behavior.
