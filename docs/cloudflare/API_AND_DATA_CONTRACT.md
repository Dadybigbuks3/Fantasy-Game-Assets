# Cloudflare Companion — API and Data Contracts

**Status:** Implementation inventory for v0.1.0 plus **planned** additive interfaces for versioned assets and Chronicle illustrations.  
**Change policy:** Do not silently mutate the live 1.0.0 schema or existing MCP tool meanings. The companion's public API currently accepts only declarative assets; proposed examples below do not work until implemented.  
**Related:** [Architecture](ARCHITECTURE.md), [Chronicle mode](CHRONICLE_INTEGRATION.md), [test plan](TEST_AND_ACCEPTANCE.md).

## 1. Existing HTTP API (verified in `src/worker.mjs`)

Host: `https://fantasy-asset-companion.bsodenkamp-gbit.workers.dev`.

| Route | Method | Actual behavior | Side effects |
| --- | --- | --- | --- |
| `/`, `/index.html`, `/app.mjs`, `/styles.css`, `/core.mjs`, `/zip.mjs` | GET / HEAD | Serves existing embedded web assets | None |
| `/health` or `/api/status` | GET | Returns deployed version, MCP endpoint, server constraints and GitHub-publishing configuration state | None |
| `/api/templates` | GET | Lists implemented families | None |
| `/api/templates/{templateId}` | GET | Versioned template details and a starter recipe | None |
| `/api/schema` | GET | Returns schema assistance for the current recipe format | None |
| `/api/draft` | POST JSON | `{templateId, overrides?}` → starter asset and validation response | None |
| `/api/validate` | POST JSON | `{asset}` or direct asset → `{valid, errors, warnings, stats}` | None |
| `/api/render` | POST JSON | `{asset, view?, showAnchors?}` → sanitized SVG document | None |
| `/api/package` | POST JSON | `{asset}` → complete files, hashes, manifest, `savedToGitHub: false` | None |
| `/api/package.zip` | POST JSON | `{asset}` → ZIP bytes as attachment | None |
| `/mcp` | POST JSON-RPC | Stateless MCP method dispatch and tool calls | None |
| `/api/github/publish` | POST JSON + secret authorization | Dormant direct repository publish path, returns 503 unless all configured env bindings exist | Can create an assets branch **only when safely configured** |

Current environment controls: `GITHUB_TOKEN`, `GITHUB_REPOSITORY` and `PUBLISH_TOKEN` must all be set to enable direct publishing; do **not** configure these casually. Publishing implementation checks a supplied main-branch SHA and creates a new `assets/` branch but does **not** create a pull request or implement browser OAuth. Its presence is not a reason to claim direct publishing is ready.

### Existing HTTP request limits and error semantics

- `Content-Type: application/json` required for POSTs; invalid JSON → 400; missing content type → 415; body over **192 KiB** → 413.
- Invalid asset → 422 on most render/package routes; validation route can return 200 with `valid: false`.
- Unknown family/template → 404.
- Unsupported methods → 405.
- Missing direct publisher configuration → 503.
- Existing response headers restrict embedded SVG and other content, but public anonymous endpoints still need abuse/rate controls.
- Structural asset maximum is **131,072 bytes**, distinct from HTTP request maximum. Canvas is currently exactly **256×256**, views follow each template.

### Existing MCP over `POST /mcp`

JSON-RPC methods supported include `initialize`, `ping`, `tools/list`, `tools/call`, and notifications. The live server currently exposes **seven** tools:

| Tool | Input | Output/contract |
| --- | --- | --- |
| `list_asset_templates` | Empty object | Template summaries |
| `get_asset_template` | `{templateId}` | Exact template, current schema assistance, starter example |
| `create_asset_draft` | `{templateId, overrides?}` | In-memory recipe plus validation |
| `check_asset` | `{asset}` | Validation results and paths to repair |
| `preview_asset` | `{asset, view?, showAnchors?}` | SVG **text**, MIME, flags (`visualReviewPerformed: false`); not a PNG or confirmed viewed image |
| `package_asset` | `{asset}` | All source/manifest/SVG files, hashes and explicit `savedToGitHub: false` |
| `get_project_setup` | Empty object | Current status and GitHub handoff guidance |

The existing MCP tool definitions mark operations read-only and idempotent because none of these seven commits or persists files. Do not add a write action under the existing read-only annotations. Tool outputs use `content` text and `structuredContent` where supported; a future PNG tool must carry actual MCP `type: "image"` bytes and be verified in the intended chat client.

### Example: current valid draft (abridged)

```json
{
  "schemaVersion": "1.0.0",
  "id": "sample-guard-sword",
  "name": "Guard Sword",
  "template": "weapon.sword",
  "race": "human",
  "seed": 42,
  "palette": {
    "outline": "#273443", "metal": "#8195A5", "highlight": "#DBE4E8",
    "shadow": "#4E6478", "trim": "#D6B574", "cloth": "#425E79",
    "wood": "#966747", "leather": "#735346", "gem": "#72BEC2"
  },
  "parameters": {
    "bladeLength": 132, "bladeWidth": 22, "guardWidth": 66,
    "gripLength": 36, "tip": "spear", "ornament": "gem"
  },
  "views": {
    "front": {"mode": "template", "layers": []}
  }
}
```

This matches the kind of data accepted by the **current sword family**; exact parameters for other families must come from `get_asset_template`.

## 2. Proposed v2 API design (NOT implemented)

Keep current endpoints for old clients. Add a namespace for larger art and scene requests only after shipping a shared schema registry.

| Proposed HTTP route | Method | Responsibility |
| --- | --- | --- |
| `/api/v2/catalog` | GET | Lightweight list of supported families/style profiles, versions and demo-ready samples |
| `/api/v2/templates/{familyId}` | GET | Versioned family schema, compatibility constraints, example and appearance presets |
| `/api/v2/assets/validate` | POST | Structural, semantic and compatibility validation with typed error paths |
| `/api/v2/assets/preview` | POST | Small resolved SVG, sprite/anchor metadata and image-support negotiation |
| `/api/v2/assets/package` | POST | Git-ready file list with digests; **no save implied** |
| `/api/v2/scenes/validate` | POST | Validate a sanitized scene brief and composition graph |
| `/api/v2/scenes/preview` | POST | Deterministic SVG scene plus render metadata; no game-state mutation |
| `/api/v2/scenes/image` | POST | Optional tested PNG path or typed fallback; likely separately rate-limited |
| `/api/v2/projects/status` | GET (authenticated) | Authorized repository/config status, never return credentials |
| `/api/v2/github/prepare` | POST (authenticated) | Prepare patch/branch plan, no git write yet |
| `/api/v2/github/commit` | POST (authorized write) | Optional GitHub App branch and PR flow, with success receipt |

The same use cases may be exposed over MCP with concise names such as `list_art_styles`, `get_appearance`, `validate_scene_brief`, `illustrate_scene` and `prepare_asset_commit`. **Tool names and payloads are provisional.** Register only those whose code, permissions and tests exist.

## 3. Planned scene illustration input contract

No direct Chronicle card is accepted as a scene input. The assistant passes a **sanitized, player-visible** object. The structure is designed to allow deterministic reuse across turns without storing secrets.

```json
{
  "schemaVersion": "scene-brief/1.0.0",
  "requestId": "illustrate-turn-0042",
  "mode": "scene",
  "presentation": {"width": 768, "height": 432, "aspect": "16:9"},
  "style": {"profileId": "anime-cel-01", "version": "1.0.0"},
  "source": {
    "type": "chronicle",
    "visibleOnly": true,
    "chronicleRevision": 42
  },
  "setting": {
    "placeLabel": "A warm harbor inn at sunrise",
    "weather": "clear",
    "timeOfDay": "morning",
    "cultureStyle": "human-coastal"
  },
  "subjects": [
    {
      "instanceId": "party-leader",
      "role": "foreground",
      "appearanceId": "hero-appearance-v3",
      "pose": "seated",
      "orientation": "three_quarter",
      "expression": "curious",
      "outfitRef": "travel-coat-04",
      "position": {"x": 0.35, "y": 0.65, "scale": 1.0}
    }
  ],
  "props": [
    {"assetRef": "wooden-breakfast-table-01", "position": {"x": 0.5, "y": 0.74, "scale": 1.0}}
  ],
  "visibility": {"classification": "player-visible", "allowSpoilers": false},
  "output": {"preferred": ["image/png", "image/svg+xml"], "transient": true}
}
```

**Important:** The current repository knows neither `scene-brief/1.0.0` nor most of these family/pose/style IDs. They are **illustrative contract proposals**, not real templates. Do not expose an endpoint accepting these keys until the category registries and sanitization tests exist.

### Proposed schema rules

- `requestId` is an idempotency key **within one invocation**; bounded length and character vocabulary, no player account identifiers.
- `mode` is one of `portrait`, `equipment`, `location`, `scene`, `icon` or `overlay`.
- `width/height` are from a versioned whitelist of preview profiles, with pixel/subject maximums determined by measured renderer costs. Start with modest sizes.
- `source` stores only a coarse provenance type and non-sensitive revision; direct card contents, narrator-only labels and secret IDs are never permitted in output.
- `appearanceId` references a fixed public/approved appearance lock or a conversation-local ephemeral mapping; missing references return `missing_appearance`, not a random unrelated substitute unless the narrator explicitly requested a new identity.
- `subjects` require a unique instance ID, approved asset/appearance reference, supported pose/orientation/scale and normalized coordinates. Cap count by render tier.
- `props` reference approved assets or bounded reusable geometry. Require a reasoned layering order; no network image sources.
- `visibility.classification` is mandatory and cannot be caller-overridden to access hidden Chronicle data. The **narrator** filters facts first; the server cannot inspect Chronicle card permissions.
- `style` version pins palettes, cel shading, stroke weights and shape language; a new palette alone is not a new scene variant.
- `output.transient` tells the service not to persist campaign context or images by default. Permanent archival requires explicit user approval and a separate authenticated storage operation.
- Default fallbacks can reduce detail or omit unsupported decorative props, but **must not** silently remove core named participants or render a false location.

### Proposed validated composition result

```json
{
  "valid": false,
  "errors": [
    {
      "code": "missing_appearance",
      "path": "$.subjects[0].appearanceId",
      "message": "No accessible appearance lock exists for hero-appearance-v3.",
      "repair": "Provide an approved appearance recipe or create a visible appearance lock first."
    }
  ],
  "warnings": [],
  "capabilities": {"svg": true, "png": false, "chatInlineImage": false},
  "status": "needs_repair"
}
```

### Proposed render result

```json
{
  "status": "rendered_svg",
  "requestId": "illustrate-turn-0042",
  "recipeHash": "sha256-of-canonical-sanitized-brief",
  "sceneVersion": "scene-brief/1.0.0",
  "renderedMime": "image/svg+xml",
  "imageDisplayedInChat": false,
  "visualReviewPerformed": false,
  "provenance": {"chronicleRevision": 42, "visibleOnly": true},
  "fallback": {
    "reason": "No host-verified image/png renderer is configured",
    "instruction": "Use an available browser preview or approved raster adapter; do not claim an inline image."
  }
}
```

The real image tool may add a **separate** MCP `content` item of type `image` with `mimeType: image/png` and base64 data. Merely setting `renderedMime` to PNG or returning a URL does not prove the chat displayed it. Never include secrets in image metadata, URL paths or exposed cache keys.

## 4. Appearance-lock contract

A recurring character should have a persistent appearance record (distinct from game state):

```json
{
  "schemaVersion": "appearance-lock/1.0.0",
  "appearanceId": "captain-mara-01",
  "race": "human",
  "gender": "female",
  "styleProfileId": "anime-cel-01",
  "bodyFamily": "human-female-adult",
  "faceFamily": "oval-03",
  "hairFamily": "braid-02",
  "paletteRef": "coastal-guard-01",
  "distinctiveDecals": ["left-cheek-scar"],
  "seed": 613,
  "familyVersions": {"humanoid": "1.0.0"},
  "publicLore": ["Has a small visible scar on left cheek"]
}
```

This is **planned**, not current. Source of truth for canonical identity remains Chronicle. Do not infer unseen information from visible descriptors; use only confirmed details, with unmentioned visual features assigned stable creative defaults that do not affect game canon.

An appearance lock is immutable for one version. Actual haircut/armor/scar changes create a new presentation revision referencing the same `appearanceId`, with a reversible source edit; death/injury/promotion are not simulated by art.

## 5. Planned package contract for approved scene assets

When a user wants to keep a visual asset in GitHub, distinguish:

- **Game-library asset:** approved reusable character/weapon/building component, saved to public repo with definition, manifest, SVGs and optional preview.
- **Campaign illustration:** transient scene graphic, kept only in the conversation/render result unless the user explicitly requests safe export. Do not publish a spoiler-bearing scene in a public repo.
- **Reusable scene layout:** generic composition template with placeholder instances and no campaign-specific hidden lore; safe to publish after review.

Proposed file manifest:

```text
art/source/<asset-id>/definition.json
art/source/<asset-id>/manifest.json
art/source/<asset-id>/front.svg
art/source/<asset-id>/<other-required-view>.svg
art/previews/<asset-id>.png                 (optional, explicitly generated)
art/scenes/templates/<template-id>.json     (only approved generic templates)
```

Packages must include exact source schema version, renderer version, resolved dependencies, checksums and model/human review status. GitHub write responses must include repository, branch, commit SHA/URL and whether a PR exists; `package_asset` alone must never return `savedToGitHub: true`.

## 6. Error and failure conventions for v2

Prefer machine-readable failures with a stable `code`, JSON pointer/path, short `message` and actionable `repair` field. Suggested codes:
- `invalid_schema_version` / `migration_required`
- `unsupported_asset_family` / `unsupported_view` / `unsupported_pose`
- `missing_appearance` / `missing_template` / `asset_version_conflict`
- `visibility_not_confirmed` / `narrator_only_content_rejected`
- `scene_subject_limit` / `render_complexity_limit` / `content_size_limit`
- `image_renderer_unavailable` / `inline_image_unverified`
- `authentication_required` / `insufficient_scope`
- `git_head_changed` / `publication_not_authorized`

Failures should be idempotent and should never trigger a new Chronicle turn, create a new NPC in Chronicle, alter a canonical fact, or claim a saved GitHub commit. Retrying the same pure render request produces the same output or an explicitly disclosed renderer/version mismatch.

## 7. Contract test vectors

1. Existing sword and fitted armor JSON still validate/compile identically after a v2 code change.
2. A malformed custom path produces precise `path_vocabulary`/`path_syntax` errors and no SVG response.
3. Missing explicit male/female label on fitted armor fails; weapon recipe omits gender as appropriate.
4. Left-side view and asymmetric decals do not mirror incorrectly; manifests hold correct per-view anchors.
5. Two requests with the same versioned appearance lock and seed render identical character features.
6. A Chronicle brief with a narrator-only flag or unconfirmed visibility fails before rendering.
7. An unsupported appearance ID returns a correction request and no invented NPC identity.
8. A user-visible scene with only approved assets produces an SVG and, once implemented, a genuine PNG result visible in the supported chat host.
9. A valid package returns `savedToGitHub: false` until a separate authorized GitHub write is verified.
10. Render output size, scene complexity and request bodies stay within versioned limits; overflow returns a typed failure, not a timeout.

## 8. References

- Source: `src/worker.mjs` and `src/core.mjs` in this repository.
- MCP tools/image content: https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- OpenAI plugin MCP results: https://developers.openai.com/plugins/build/mcp-server
- Cloudflare MCP auth: https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/
