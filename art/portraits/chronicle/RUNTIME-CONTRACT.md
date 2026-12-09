# Chronicle portrait runtime contract — 1.0

This document records the implemented protocol for Campaign Chronicle 0.6.9.0. The longer style and catalogue documents remain the authority for art direction and generation. A service release and an artwork release are separate operations.

## 1. Publication entrypoint

Fetch `art/portraits/chronicle/catalog.json` from the `portraits/published` branch of `Dadybigbuks3/Fantasy-Game-Assets`. The index uses `schemaVersion: chronicle-portrait-index/1.0.0` and these fields:

| Field | Meaning |
|---|---|
| `catalogRevision` | Unique revision string, independent of all Chronicle campaign and person-card revisions |
| `releaseId` | Lowercase release directory slug |
| `assetCommit` | Exact 40-character Git commit containing the manifest and its files |
| `manifestPath` | Exactly `art/portraits/chronicle/releases/<releaseId>/manifest.json` |
| `manifestSha256` | SHA-256 of the exact UTF-8 manifest bytes, including final newline if present |
| `repository` | Optional explicit check, if present exactly `Dadybigbuks3/Fantasy-Game-Assets` |

Never reuse a catalogue revision for different content. Chronicle performs a bounded current-pointer check on each relevant call and caches only validated immutable releases. A failed or interrupted new release cannot replace the previous valid snapshot. Network failure is reported as stale/unavailable visual context; gameplay saves retain their ordinary success result.

## 2. Immutable manifest

The manifest uses `schemaVersion: chronicle-portrait-runtime/1.0.0` with the matching `catalogRevision` and `releaseId`.

| Field | Meaning |
|---|---|
| `characters` | Object keyed by exact `<campaignId>/<characterId>`; no display-name matching |
| `templates` | Optional appearance records for explicitly bound shared designs, such as generic clone armor |
| `placeholder` | `null` until an approved placeholder file is published |
| `tombstones` | Retired `<campaignId>/<characterId>` keys; removing a binding also invalidates it at the next refresh |

Every appearance record declares `appearanceId`, `appearanceVersion` (such as `v001`), `availability`, `visibility`, `defaultExpression: neutral`, and `expressionPolicy` (`scene_visible` or `fixed_neutral`). Optional `label` is a player-visible display label. `visibility` must be `player` for any portrait to be returned. Planned, draft, missing or retired records are never treated as ready.

A direct record has the exact `basePath: art/portraits/chronicle/characters/<appearanceId>/<appearanceVersion>/` and a `portraits` object. Each expression entry describes its real file:

```json
{
  "path": "neutral/portrait-96.png",
  "mediaType": "image/png",
  "width": 96,
  "height": 96,
  "bytes": 12345,
  "sha256": "<actual SHA-256 of the image bytes>",
  "transparent": true
}
```

The byte count and digest above are illustrative placeholders. Never publish invented values. Runtime display files are transparent PNG or WebP. Images and manifests are resolved only within the fixed repository and pinned commit. Arbitrary remote URLs, path traversal and cross-repository links are rejected. A ready record must include a valid neutral entry; the publisher must also verify actual bytes, decoding, transparency, appearance continuity and completion of the assigned pack.

A binding may use `templateId` instead of its own portrait files. The template ID and appearance ID must match, with the same appearance version. Shared clone templates do not automatically bind any named clone. `helmetState: helmeted` requires `fixed_neutral`; `unhelmeted` permits the approved six expressions. A character's approved `variants` map can explicitly name allowed template alternatives, such as `helmeted` and `unhelmeted`. Optional expression `aliases` map only to real approved expression keys.

## 3. Chronicle calls and state boundaries

`get_visual_context` is a read-only tool. `prepare_turn`, `resume_campaign`, successful `commit_turn`, `get_state` and `get_cards` also return `visual_context` for scoped existing characters. They accept optional:

- `visual_character_ids`: up to 20 exact speaking character IDs; an empty array requests only a revision check.
- `known_visual_revision`: the last catalogue revision retained by the narrator.

When IDs are omitted, Chronicle uses the current scene and explicit participants. The protagonist is read from `state.character`, not a duplicate person card. Existing `known_cards` behavior stays independent: an unchanged person card can receive newly published artwork immediately after a successful registry refresh.

Visual options do not enter the committed gameplay payload or stored turn receipt. Changing a visual revision on an otherwise identical retry must not create a new turn or an idempotency conflict. A dedicated visual read advances no fictional time, changes no campaign revision and saves no turn.

Full person cards can have `visibility: narrator` because their private profile fields are narrator-only. This does not block an explicitly approved, player-visible catalogue binding. Chronicle sends no person-card data, names, motives or campaign state to GitHub: the registry downloads the same public index and manifest regardless of the speaker.

Explicit `visual_assets` metadata on a person record (or on `state.character`) controls visible selection:

```json
{
  "visual_assets": {
    "visible_appearance_id": "clone-standard-helmeted",
    "helmet_state": "helmeted",
    "concealed": false
  }
}
```

Only write these fields when established by the scene or an authorized visual-authoring update. An explicit concealed/hidden selection suppresses identifying art. A visible variant must be permitted by the catalogue binding. Helmet changes are not inferred from prose: record the established change through the normal narrative commit when one occurs. Do not manufacture an unrelated save merely to refresh the catalogue.

## 4. Narrator response and display

`visual_context` reports its status, catalogue revision, whether the current release was checked, stale state and the scoped bindings. Ready bindings identify the character, appearance version, default expression, expression policy and available expressions. Missing bindings give a reason and an approved placeholder or readable-text fallback.

To avoid repeating long GitHub URLs, a bounded response may provide an exact `base_url` and `expression_paths` map. Concatenate only the supplied base with a listed path; never guess a path or expression. Otherwise use the full listed expression URL. A neutral-only or omitted visual payload explicitly requests a dedicated `get_visual_context` read if fuller expression information is needed. Preserve the authoritative gameplay response when a response budget is exhausted.

The narrator displays a portrait on the left of each contiguous speaking block, with speaker name and selectable dialogue on the right. A returning speaker gets a new row. Surrounding narration remains ordinary prose. Use the expression visibly established by the scene; hidden motives, private emotions and inferred consent do not select art. A missing expression uses that same character's neutral. Balthazar and opaque helmets are fixed neutral.

Catalogue readiness is not a browser-layout test. Native Markdown table rendering must be verified in the actual chat client before claiming consistent portrait alignment. Preserve readable dialogue if the host cannot display an image or the layout fails. This implementation does not introduce a screenshot-based dialogue renderer or claim CSS control over ChatGPT.

## 5. Publish a character pack

1. Resolve the exact campaign/person ID and read only relevant narrative context. A brief new NPC description is expanded in Chronicle before its first master image is generated; preserve established identity, personality and mechanics.
2. Use the current canonical source and locked prompt. Obtain approval for the individual neutral master once, then produce the assigned expression set from that same master. Perform the style guide's visual and file QA.
3. Create the image files, metadata and a new complete immutable manifest. Preserve all other active bindings. Use a new release ID and catalogue revision. Include explicit tombstones when retiring a binding.
4. Commit the images and manifest on a portrait work branch. Call that commit **A**. Verify the exact files and digest at A. Do not place A's SHA inside the manifest itself.
5. In a second commit, update `catalog.json` to A and the manifest's exact SHA-256. Advance `portraits/published` with a checked expected branch head. Keep unrelated application changes out of this publication.
6. Perform one read-only Chronicle visual lookup for the character. Confirm the new catalogue revision, correct existing identity, expected expressions and immutable image URLs. Recheck the actual image files at the pinned URLs. Publication is not complete until this consumer read succeeds.

Future additions use this data workflow. A new approved character or expression pack does not require another Chronicle service deployment.
