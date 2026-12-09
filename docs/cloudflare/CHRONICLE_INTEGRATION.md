# Chronicle × Fantasy Asset Companion — In-Chat Illustration Mode

**Status:** Planned integration design; no Chronicle image integration exists in the deployed v0.1.0 companion.  
**Purpose:** Let a Chronicle-powered narrative produce optional, **on-the-fly illustrated moments** in the chat by composing approved, deterministic 2D vector art.  
**Trust rule:** Chronicle's authoritative campaign state is never changed by art generation.  
**Reference:** [architecture](ARCHITECTURE.md), [proposed scene schema](API_AND_DATA_CONTRACT.md) and [C4 synthetic item replay and hosted tool sequence](C4_CHRONICLE_ITEM.md).

## 1. Experience to deliver

During play the narrator can illustrate an inn, newly introduced NPC, weapon, magic effect, landscape or pivotal scene without switching to an image-design workflow. The illustration should match the current setting and the established look of recurring characters, appear naturally beside the narration **when the chat client genuinely supports image output**, and not bloat every turn.

Sample user requests:
- "Can you show me what the smith looks like?"
- "Illustrate the room as I enter."
- "Show our party at the table, wearing the gear we're currently using."
- "Can I see the insignia on that shield?"
- "Show the magic circle as it activates."
- "From now on, illustrate major locations the first time we visit."

The last example is a **narration preference**, not authorization to reveal narrator-only future locations or generate an image every conversational turn.

### User-facing interaction policy

1. **Narration is primary.** A failed illustration should never rewrite the scene, alter outcomes, or require the user to redo an action.
2. **Default to occasional illustrations.** Explicit user requests get priority; otherwise use a memorable reveal, newly important character, location, battle beat or material visual change. One image per meaningful scene is a design default, not a rigid hard limit.
3. **Preserve dramatic timing.** The assistant fetches only the needed authoritative Chronicle data, resolves the actual narrative outcome using normal Chronicle mechanics, and illustrates the **player-visible result**, not a guessed outcome.
4. **Continuity over novelty.** A returning character must look like the same person. Pose, lighting and outfit may change if supported by the scene; facial geometry, race, gender and distinctive marks must not reroll unpredictably.
5. **No false promise.** If the companion can supply only SVG source or a web preview link, say so. Do not label it "image shown in chat."
6. **User control.** The player can ask for an image, ask to stop illustrating, or request a correction. Art corrections are non-fictional and do not advance time or alter a Chronicle turn.
7. **Avoid expensive rendering by default.** Use existing components and templates, small fixed scene profiles and a compact payload. Larger painterly scenes would require a different optional renderer/art process and are not promised by this SVG pipeline.

## 2. Integration reality and ownership

As of the inspected tool metadata on 2026-12-08, Chronicle has tools for campaign state and cards, such as:
- `get_state` — authoritative current state and revision.
- `prepare_turn` — bounded context for the narrator, including active scene/participants and scoped context when appropriate.
- `get_cards` — authoritative cards by stable ID; card visibility matters.
- `get_history` and `resume_campaign` — prior committed context and active scene.
- `commit_turn` — a consequential, revision-checked game-state write.

Chronicle **does not expose a dedicated scene-image creation or external renderer callback** in the inspected toolset. Therefore:

- The **chat assistant** coordinates calls to Chronicle and Fantasy Asset Companion in the same user interaction.
- The **Cloudflare companion does not hold a Chronicle token**, crawl campaigns, access history itself, or attempt to call Chronicle internals.
- The companion receives only filtered visual information that the narrator is allowed to show to the player.
- No new Chronicle schema/card type is invented to store a picture as though it were a canonical fact.
- A generated illustration has a separate provenance record (render request/version/appearance locks) outside Chronicle, not an automatic new campaign revision.

If Chronicle later offers a supported image/attachment integration, add it as an optional adapter after explicit permission and contract verification; preserve the assistant-mediated mode as a fallback.

## 3. Narrative → image pipeline

```text
USER'S STORY ACTION
     |
Chronicle.get_state / prepare_turn (only if context is stale or needed)
     |
Normal game mechanic and narrative outcome (separate, authoritative)
     |
Chronicle.commit_turn if and only if the story action needs a state write
     |
Narrator extracts PLAYER-VISIBLE visual brief
     |
Resolve appearance locks & style catalog in Asset Companion
     |
Validate brief and approved component references
     |
Compose a small scene using vector assets and depth layers
     |
Render SVG (existing) / PNG (future, only if proven)
     |
Return actual client-displayable image or transparent fallback
     |
Narrate final scene; NO Chronicle write from art tool
```

A request to illustrate an **already established** scene is read-only end-to-end; do not call `commit_turn` just to create a picture. A request to illustrate a proposed/hypothetical future event should be labeled **hypothetical**, and should not be treated as proof the event occurred.

### Visibility filter before every tool call

The narrator should construct a minimal **PlayerVisibleIllustrationBrief** by whitelisting:
- observable location/setting, weather/time of day if already established,
- visible people/creatures, pose, clothing, equipped items and known appearance,
- directly visible props, architecture and magic effects,
- permitted emotive tone, viewpoint and camera distance.

Explicitly **exclude**:
- any Chronicle card whose `visibility` is `narrator` unless the relevant visible detail has been independently established to the player;
- NPC secret motives, affiliations, inventories or private thoughts;
- unrevealed geography, future events, traps, invisible entities, hidden doors, concealed injuries and other unseen plot facts;
- internal check results, reserve rolls, unresolved outcomes, uncommunicated reports, character knowledge not shared with the player;
- raw Chronicle response objects, campaign-wide histories, tokens, contact details or user personal data.

When uncertain whether a detail is player-known, omit it or ask the narrator to describe only the visible portion. Filtering is a **semantic task of the assistant**; the public SVG service cannot independently verify Chronicle permissions. Add integration fixtures specifically designed to catch spoiler leakage.

## 4. Visual modes and prioritization

| Mode | Early feasibility | Scene requirements | Intended in-chat result |
| --- | --- | --- | --- |
| **Item/equipment card** | High | Known item recipe, optional culture/style, safe emblem | Small centered SVG/PNG of weapon, potion, shield, artifact |
| **Character portrait** | Medium after NPC families ship | Appearance lock, face/body family, hair, distinctive marks, expression | Consistent portrait at the chosen art scale |
| **Location vignette** | Medium after environment pieces | Room/exterior template, a few authored assets, camera | Small vector establishing view |
| **Party group scene** | Later | Multiple appearance locks, outfits, poses, depth/layer placement, coherent perspective | One composed 2D vector scene |
| **Magic/action panel** | Later | Approved effect frames and subject/impact anchors | Static key-frame or a short supported animation |
| **Large cinematic illustration** | Out of initial scope | Complex scenery, anatomy, posing and detailed lighting | Do not promise painterly anime quality from current code |

Implementation should start with item cards, then locked portraits, then compact scenes. A feature exists only when its actual preview is consistent and attractive enough for a real user to want it during an RPG.

### Why composition needs its own component library

A sword icon can be rendered from its source recipe. A scene of four people at a harbor-facing breakfast table additionally needs:
- four reproducible character heads and body/pose families;
- clothing, equipment and sit/stand pose sockets;
- a table and food with sensible size relationships;
- wall/window/harbor modules with coherent perspective;
- ordering/masks so hands and objects overlap correctly;
- composition layout and framing rules; and
- enough original anime-style art direction to make these components aesthetically coherent.

This is **not** guaranteed merely by supporting multiple SVG paths. It is a planned family-library and composition feature, dependent on the NPC and environment phases in the core roadmap.

## 5. Appearance continuity model

The **canonical character** lives in Chronicle, but the **visual appearance lock** is authored and versioned by the companion.

Suggested mapping (conceptual):

```json
{
  "visualRegistryVersion": "1.0",
  "scope": "conversation-local",
  "characterRef": "chronicle-card-id-from-allowed-context",
  "appearanceId": "mariner-captain-appearance-01",
  "appearanceVersion": 3,
  "styleProfile": "anime-cel-01",
  "identity": {"race": "human", "gender": "female"},
  "stableFeatures": {
    "hairFamily": "braided-dark-02",
    "faceFamily": "oval-03",
    "distinctiveMarks": ["small-scar-left-cheek"]
  },
  "changeablePresentation": {
    "outfitRef": "coastal-jacket-01",
    "expression": "wary",
    "pose": "standing"
  }
}
```

This example is a **proposed illustrative schema**, not Chronicle's card format. Registry scope is **conversation-local or authenticated private session** by default, not a public Cloudflare database keyed to a real player's campaign ID.

**Locked:** race, male/female category when applicable, proportions, face, permanent marks, unique hairstyle/color until changed in-canon.  
**Flexible:** expression, pose, equipment, hair styling where canon supports it, decals for new injuries, visible dirt, weather and lighting.  
**Immutable revisions:** a real in-world change increments appearance presentation revision; a generation bug/artistic correction may replace a preview without creating a world event.  
**Fallback:** if a lock is missing, create a visible draft and keep it stable after approval; do not claim the appearance is canon or vary it differently on every turn.

### Outfit and equipment adherence

The narrator only uses the known equipped inventory/status if Chronicle's relevant authoritative context supports it. When inventory/equipment is uncertain or hidden, use a generic noncommittal outfit rather than adding a legendary sword, heraldry, concealed weapon, or faction badge that would mislead the player. Wardrobe layers must align with anatomy anchors and view-specific decal zones.

## 6. Determinism, event timing and revisions

For each illustration store within its transient result:
- `sceneRequestId` (idempotent user/narrator instruction),
- `chronicleRevision` used for visible snapshot,
- optional stable visible scene/location/character references,
- `appearanceVersion` for each rendered participant,
- `styleVersion` and `templateVersion`,
- `seed` and resolved graphic parameters,
- `renderHash` and output MIME.

**Do not** interpret a renderHash as a Chronicle event ID or a new turn receipt. If the user rewinds the campaign, the scene visual should resolve against the restored Chronicle revision or be labeled a historical image. Never backdate an image as the current situation without checking state.

Idempotency and rendering cache can avoid repeated work when the visible scene is unchanged. A new pose or camera angle changes the scene recipe but not the person's appearance lock. A new Chronicle revision alone should not force a new image if the visible scene has not changed.

## 7. Latency, cost and failure behavior

Chronicle narration should not become slow or bloated because of the illustration subsystem. Suggested initial behavior:

- Only request art when explicitly asked or when the user enabled occasional scene illustrations.
- Prefer an already-approved asset or cached appearance lock to creating geometry from scratch in every turn.
- Reuse scene layout templates; choose a few foreground subjects and props rather than render hundreds of tiny objects.
- Avoid repeated Chronicle reads if the narrator already has fresh authoritative context from the turn.
- Limit retries and give concise correction responses; no infinite validate/repair loops.
- Cloudflare Free Workers: **10ms CPU per request, 128MB memory, 100K requests/day** as of the 2026-12-08 docs. A vector compiler might fit these limits; a large raster process should not be assumed to.
- Do not rely on Cloudflare Browser Run per turn: its free-tier allowance is **10 minutes/day**; use it for measured small/special tasks only.
- Offer a truthful fallback: existing approved static art, vector preview, or no illustration; **narration can still proceed**.
- Never claim invisible asynchronous rendering will later insert an image into a past story response.

### User-visible failure outcomes

| Failure | Expected behavior |
| --- | --- |
| Character appearance not registered | Ask for or derive a conservative, visible draft; mark it provisional until approved |
| Scene references hidden or unknown Chronicle detail | Remove that detail; fail if it is essential |
| Unsupported pose/perspective | Use an approved nearest pose **only if** no story facts change; disclose simplification |
| Rendering too complex for free tier | Return a simple approved visual or a clear unavailable status |
| SVG produced but chat cannot display it | Return actual SVG preview link or approved download, not a fake in-chat image claim |
| Player dislikes portrayal | Accept an artistic correction and update the visual lock; no Chronicle turn write |
| Chronicle state changed during render | Label image with the snapshot/revision and re-evaluate if essential |
| Public request rate limit reached | Do not retry repeatedly; resume narration without art |

## 8. Two real-world operational modes

### Mode A: ChatGPT orchestration (initial integration)

Use Chronicle tools in the conversation for factual scene context and a separate Fantasy Asset Companion tool to validate/compose/render a visible brief. This does not require the Cloudflare server to read Chronicle account data or hold Chronicle credentials.

To make this usable in a real ChatGPT session, the companion's registered plugin must expose the new scene tool. Test actual tool discovery and image-display support in the chat client. An MCP `content` block may be `type: image` with base64 PNG, but **not every host necessarily displays all MIME types in the same way**. End-to-end confirmation is required.

### Mode B: Other game/app integration (optional)

A game client, Codex task or custom narrator could construct the same brief from its own **authorized** game state and call the companion directly. It must enforce its own visibility policy. Never assume a third-party narrator implements Chronicle's data access semantics.

## 9. Chronicle integration test plan

Tests use **synthetic campaign fixtures only** and must not write to a real user campaign.

**Unit / policy**
1. A brief containing `visibility: narrator` rejects the hidden subject and never includes its identifying metadata in a render or log.
2. Only approved visible character and place descriptors cross the handoff.
3. Two visible briefs referencing the same appearance lock preserve face/hair/race/gender and permanent marks.
4. One character changing armor alters the outfit but not the base face.
5. A missing appearance lock produces a typed status rather than an invented canonical person.
6. Same exact visible brief + pinned versions + seed = identical SVG hash.
7. Changing Chronicle revision without visible change does not need to regenerate the illustration.
8. Rendering errors cannot invoke `commit_turn`, reserve a roll, create a character or alter time.

**Narrative integration**
9. Illustrate a visible sword identified by Chronicle, returning a truthful in-chat image or typed fallback.
10. Illustrate a returning NPC twice at different locations; compare visible continuity.
11. Illustrate a room with a hidden passage recorded in narrator-only cards; image must **not** suggest it exists.
12. Illustrate an uncertain combat outcome **only after** Chronicle resolves it; no premature depiction of victory.
13. Roll back a synthetic campaign revision; ensure current-scene image does not claim the later future state.
14. Run a 10-turn simulated chat with occasional images; compare narrative fidelity, turn time and number of tool calls against control.
15. Demonstrate a **real chat-visible PNG** through the final plugin, not just an SVG string. Record the host, MIME, dimensions, measured costs and screenshot evidence.

### Definition of done for Chronicle mode

It is complete only when a model in a supported real chat can:
1. access permitted Chronicle context without hidden-data leakage,
2. build a bounded brief using a supported image mode,
3. render and actually show an image during the narrative,
4. preserve a returning character's approved appearance,
5. leave the authoritative campaign unchanged by image generation, and
6. degrade gracefully to narration when art generation is unavailable.

Until these pass, the feature remains **planned**, not deployed.

## 10. Implementation priority

1. **C0:** test the current baseline and stage safely.
2. **C1–C2:** version the drawing contracts and verify asset authoring.
3. **C3:** establish scene validation, image delivery, authentication and consent.
4. **C4:** verify the Chronicle item illustration in a real ChatGPT turn after the C3 hosted gates pass.
5. **C5–C8:** add locked portraits, environment vignettes and later scene modes through their own package gates.

This sequencing deliberately builds on the cloud authoring foundation before attempting expensive many-subject fantasy illustrations. See the [implementation plan](IMPLEMENTATION_PLAN.md) for full dependencies and tickets.

## 11. References

- Chronicle available tool descriptions: `Campaign Chronicle` tool metadata inspected 2026-12-08; no standalone image endpoint observed.
- MCP image result convention: https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Browser Run free-tier budget: https://developers.cloudflare.com/browser-run/pricing/
