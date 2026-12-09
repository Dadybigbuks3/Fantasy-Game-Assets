# Visual Style, Character Authoring, Publishing & Chronicle Guide

**Project Chronicle 1 · Version 1.0 · 9 December 2026**

**Status:** implementation and operating specification. This guide defines a static portrait workflow alongside the developing Fantasy Asset Companion. It does not deploy a renderer, change Chronicle's tools, publish new artwork, or claim that a newly opened campaign already discovers this catalogue.

The user experience is: ask this authoring chat to add a character; establish and approve that character's visual identity; publish a complete portrait pack; then have the next newly rendered speaking block in the campaign display the right portrait on the left. Narration remains immersive and the dialogue remains selectable text.

## A. Deliverables and ownership

The companion **Character Asset Catalogue & Generation Manifest** specifies the initial six appearances and 71 portraits. Its JSON production plan contains complete prompts and deliberately marks every new asset `planned`; runtime URLs and file checksums remain null until real files are approved and verified.

| Responsibility | Owner | What stays separate |
|---|---|---|
| Who a character is, established appearance, visible attire and story facts | Chronicle | No artwork tool rewrites personality or resolves play |
| Neutral master approval, expression art and visual continuity | This authoring chat with user oversight | No image generation during ordinary dialogue |
| Versioned images, approved manifests and provenance | GitHub asset repository | Source masters are not embedded in Chronicle records |
| Selecting an observable expression and actual speaker | Narrator | A portrait does not decide a character's feelings or actions |
| Left-hand portrait and selectable text | Supported chat presentation layer | A downloadable image does not by itself prove inline layout |

The static portrait collection is independent of the experimental SVG converter and expression rig. Do not package a portrait as `armor.chest`, merge utility branches, or require those tools to be finished before this collection works. If a refined tool later produces better assets, those images enter the same neutral-master approval and visual QA process as any other candidates.

The user's new portrait-specific request governs this collection even where older repository guidance describes only procedural SVG output. Existing application code and deployment instructions still govern application changes. A portrait-data publication must not silently deploy a Worker or merge unrelated experimental work.

## B. Style bible

### B1. Match the authoritative image

Use the included canonical party illustration as the design authority for the four party members. Preserve its polished modern fantasy TV-anime linework, adult facial anatomy, delicate hair treatment, coherent costume materials and clean cel shading. An anime adaptation inspired by the earlier requested fantasy television aesthetic is acceptable, but the actual source image is the stronger reference than a show title.

Translate environmental illumination into stable local colors. The inn's warm light does not make Gamma's hair intrinsically pink, Balthazar's white eyes blue, or Beta's blouse red. The source supplies identity and costume; it does not require the breakfast table, props, gestures or view angle.

Reference precedence is: explicit user correction; designated canonical source; approved individual neutral master made from that source; approved derivatives. A user-approved correction creates a new recorded appearance revision. Older artwork never silently overrides a later approved master.

### B2. Framing and render recipe

| Property | Standard | Acceptance check |
|---|---|---|
| Shape and background | Square, transparent, one character | Real alpha transparency; no painted checkerboard |
| Master | Request 1024 × 1024 PNG; record actual output | Do not describe an upscale as a new detailed master |
| Crop | Frontal head, shoulders and upper chest | Complete crown and elf ears; Gamma's pendant visible |
| Head and shoulders | Upright, level, relaxed | No pose changes between expressions |
| Starting alignment | Centered face; eye line near 38% and chin near 65% of height | Freeze approved actual landmarks; never stretch anatomy to a number |
| Lighting | Soft neutral upper viewer-left, gentle fill | Same direction and intensity across the pack |
| Linework | Clean controlled variable weight, readable features | No thick comic outline, plastic 3D skin or photoreal pores |
| Shadows | Restrained cel shading with limited soft transitions | No new dramatic colored light for angry or romantic moods |
| Delivery | Transparent 512 WebP, 192 PNG and 96 PNG | Decode each file; test at actual small size |
| Native chat candidate | 96 PNG in left column | Verify actual client rendering; no promised CSS control in Markdown |
| Dedicated component | 192 PNG at roughly 96 CSS pixels | Maintain left position on narrow screens |

Keep facial features, ear shape, hairstyle, skin color, glasses, ruby, costume lines, framing and shoulder placement consistent. Expressions may coordinate eyelids, brows, gaze, mouth, cheeks and small jaw changes. A large jaw change still must preserve identity. Do not force a laughing mouth onto an unchanged neutral jaw in a way that looks pasted on.

No face-obscuring hands, weapons, text, borders, action effects or background scenery are included in the recurring portraits. The source's clothing remains recognizable in the upper-chest crop; the face carries the scene. Alpha's claymore, boots, and Beta's tool pack remain part of their larger design without being required in this crop.

### B3. Exact features that should trigger rejection

Reject a portrait if Alpha's hair shifts away from crimson or her green eyes change; Beta loses glasses or blue eyes, or the lens shape changes; Gamma loses her ruby, violet eyes, white-silver hair or source hair fastening; Balthazar acquires blue irises, glowing sockets, a different rank plaque or an emotional variant. Reject childish proportions for the adult elves, generic interchangeable faces, unexpected body or neckline changes, added ears or accessories, and inconsistent illumination.

For clones, reject stormtrooper/First Order/Mandalorian substitutions, mixed Phase I/II helmet geometry, a visor that expresses emotion, invented unit markings, or transferring one named clone's scars to every soldier. Plain white Phase II is the proposed generic art default, not a conclusion about every existing campaign uniform.

### B4. Non-explicit contextual expression library

The three adult elves receive `tipsy`, `drunk`, `flirtatious`, `attracted`, `lovestruck` and `tender` in addition to twelve core and three individual expressions. They remain clothed portraits with no explicit sexual activity or expression. `attracted` is a non-explicit interpretation of the user's arousal-related example.

The renderer selects the observed face. It must not infer consent, intoxication or a relationship event from a thumbnail. Tipsy/drunk require the underlying scene to establish intoxication. A friendly social mask must not be replaced by a sinister face because the narrator knows a hidden motive. Neither named NPC adulthood nor permission for this contextual pack should be inferred from an unknown portrait; new NPCs default to the standard core set.

## C. Understand natural authoring requests

| User request and state | Required behavior |
|---|---|
| “Generate Mereth” / “Add Mereth” with no approved master | Resolve the real character; enrich visual details in Chronicle; generate one neutral master and show it for approval |
| Same request with an approved master and incomplete pack | Complete the assigned missing portraits; preserve the approved master |
| “Generate full images for Mereth” | Complete her assigned portrait set; the word “full” does not create a full-body or scene-image commission |
| “Make Alpha annoyed” with approved master | Use `annoyed` from the existing pack, or produce that missing expression from the master |
| “Change her hair” | Clarify only if the target or intended permanence is ambiguous; treat an intentional redesign as a new appearance version |
| Request for an already-complete set | Return the existing pack or make the specifically requested correction; do not regenerate a new identity |
| Two people share the same name | Resolve by campaign context and stable ID; ask only if still ambiguous |

A newly added ordinary named NPC receives the **core12** pack by default. Incidental soldiers may use an explicitly assigned six-expression support pack. The three initial elves use **elf21**. Extra contextual or unique expressions for a later character are added when requested or clearly authorized by the character brief. “Complete” always means that character's assigned pack, not the largest pack in the repository.

The accepted workflow has one deliberate user checkpoint: approval of a new neutral master. After that approval, the authoring agent can generate, validate and publish the assigned set without repeated permission questions. A later rejected expression is repaired from the same master. An instruction explicitly authorizing an already approved design can skip redundant approval.

## D. Character intake and appearance enrichment

1. Resolve the campaign and exact character ID using Chronicle and relevant narrative context. Read only the relevant person, appearance, attire and recent scene material. For a reference to the other project chat, use its available narrative context when it adds a missing visual fact; a prior summary must not override a newer authoritative record.
2. Separate **established appearance** from **newly authored detail**. Preserve existing age, species, face markings, hairstyle, equipment and any explicit user corrections. Do not erase a scar because an image model produces a prettier face.
3. Fill gaps needed for a stable illustration: face shape, brow and nose shape, hair part/length, eye color if truly unspecified, visible attire, accessory geometry and palette. Make choices appropriate to the established person and setting. Do not infer hidden heritage, social status, secret affiliations, powers or relationships from appearance.
4. **Before generating the first image**, save those authored visual details to Chronicle as a narrow, zero-time OOC enrichment using the current revisions. This is the user's authorized authoring workflow, not a new in-world event. Preserve existing profile fields and make the origin of new details clear.
5. Generate the proposed neutral master with the exact locked brief and appropriate references. Show it and a short note of the newly chosen details. Obtain the user's master approval.
6. If the user changes an authored detail, reconcile that specific Chronicle description at zero time and revise the master. If the image merely failed the approved brief, correct the image; do not change canon to match the mistake.
7. Publish only after the approved image and authoritative appearance agree. Save the approved reference lineage and visual binding without adding unrelated story facts.

An appearance-only update should not rewrite `character_profile.baseline`. Use revision-checked partial data changes where supported; protected baseline corrections use the documented evidence-backed profile mechanism only when genuinely needed. Do not submit a stale complete person card. For Balthazar, use his existing `state.character` identity; do not manufacture a second `PC` person card.

No such enrichment was performed while writing these documents. “Mereth” here is a workflow example, not a request executed in the live campaign.

## E. Generation, inspection and publication workflow

### E1. Generate from one approved root

The catalogue JSON supplies one full `compiledPrompt` for every planned image. Supply its required reference images to the generation tool; file names alone do not pass visual context. Read a new local reference before using it. The neutral master is the reference for every expression, even if another expression looks superficially closer to the desired mood.

Run a small visual check after the first few expressions before completing a large pack. If face identity drifts, revise the constrained editing method or the master reference handling, rather than accepting a family of inconsistent faces. A seed, identical prompt, masked edit request or JSON schema does not prove continuity. Record what the tool actually exposes and what was actually checked.

The catalogue freezes the face and style; it does not promise deterministic image generation. Exact reproducibility means retaining the approved source bytes and the recorded export process. New generative attempts remain candidates until compared and approved under the same rules.

### E2. Review criteria

| Gate | Pass condition | Failure action |
|---|---|---|
| Identity | Face proportions, eyes, hair, ears and signature items match approved master | Regenerate that image from master |
| Expression | Mood is distinguishable without its label at 96 pixels | Improve coordinated facial changes; do not enlarge random features |
| Character voice | Alpha, Beta and Gamma show the same emotion in their established manner | Adjust direction, not personality canon |
| Crop | Consistent face scale, shoulder position and transparent padding | Re-export or regenerate without stretching anatomy |
| Alpha/transparency | No opaque rectangle, halo or clipped hair on light and dark surfaces | Repair export or regenerate source |
| Artifacts | No malformed eyes, glasses, duplicate jewelry, stray facial strokes or mismatched teeth | Reject the asset |
| File integrity | Correct decode, MIME, dimensions, file bytes and checksum | Fix export and update metadata before publication |
| Runtime | The exact published delivery URL loads in the intended chat path | Keep prior approved image/placeholder and report display work incomplete |

Use full-size inspection and contact sheets at dialogue size. A precise face mask can support stronger unchanged-region checks if the actual tool supplies that capability, but do not claim pixel identity for generative edits. Coordinate tolerances are screening aids; visual recognition remains the deciding check.

### E3. Repository structure

Use the existing `Dadybigbuks3/Fantasy-Game-Assets` repository with a distinct collection root. The proposed stable publication ref is `portraits/published`. Both the narrator bootstrap and publisher index activation must use this exact branch. Work branches start from its current head once it exists; bootstrap it from the inspected default branch without altering application files. The main application branch is not the portrait publication target. The paths below are **proposed**, not already published by these documents.

| Path | Contents |
|---|---|
| `art/portraits/chronicle/catalog.json` | Small mutable publication index: release ID, manifest path, exact asset commit, catalogue revision |
| `art/portraits/chronicle/production-plan.json` | Full authoring plan; planned/draft assets never treated as runtime-ready |
| `art/portraits/chronicle/releases/<release-id>/manifest.json` | Approved runtime entries and exact file metadata only |
| `art/portraits/chronicle/characters/<appearance-id>/v001/<expression-id>/` | Source PNG plus 512 WebP, 192 PNG and 96 PNG |
| `art/portraits/chronicle/characters/<appearance-id>/v001/appearance.json` | Public visible design lock, reference hashes and master approval |
| `art/portraits/chronicle/characters/<appearance-id>/v001/prompts.json` | Exact generation/edit prompts and available provenance |
| `art/portraits/chronicle/characters/<appearance-id>/v001/review/` | Contact sheet and concise visual QA receipt |
| `docs/chronicle-portraits/` | These authoring and narrator contracts |

Use stable ASCII appearance IDs and expression keys. `alpha/v001/amused` is an asset identity; `balthazar-sounding-sea/P-ALPHA` identifies a campaign speaker. Preserve old `tavern-party` paths and aliases. New artwork does not require renaming the existing assets or merging the SVG utility branch.

A generic clone's shared appearance ID does not replace actual named clone IDs. The runtime must also know which visible outfit/helmet variant is appropriate. A named clone with different armor, uniform, hair or markings gets a specific override.

### E4. Safe binary publication

Use an authorized Git checkout or the currently exposed GitHub Git-data operations. The inspected connector supports binary `create_blob` with `encoding: base64`, then `create_tree`, `create_commit`, and revision-checked `update_ref`. Its text-only `create_file`/`update_file` wrappers are not a way to store image bytes as an actual PNG. Never upload the base64 text itself with an image extension.

Prepare all binary files and metadata locally, then publish a coherent tree. Preserve the current base tree, include only the intended portrait paths, and retain the branch parent. Keep dependent blob/tree/commit/ref operations in order; a rejected expected branch head requires rereading and reconciling the actual head rather than overwriting another agent's work.

A two-step release avoids a self-referential commit hash:

1. Commit the approved image files and release manifest with relative paths. Verify the resulting immutable asset commit.
2. Update `catalog.json` on `portraits/published` to point to that exact asset commit and release-manifest path. The publication index is the activation step.

Only complete approved character packs enter the release. A failed expression batch remains draft while the previous pack stays available. Refresh the consumer registry and verify the published image before reporting a character ready for the narrator. Keep the previous release pointer for rollback; do not rewrite historical image files under the same immutable URL.

The accepted master-and-pack workflow authorizes scoped artwork publication after approval and QA. It does not authorize unrelated application code, deployment, credentials, or replacing other agents' branches. Follow repository-specific publication controls using the already established user authorization rather than asking the same approval again.

### E5. Public versus private data

The repository is public. Publish visible appearance, prompts, appropriate public character labels and image provenance. Keep hidden motives, private knowledge, secret identities, unpublished outcomes and unrelated user information out of prompts, commit messages and manifests. For a disguised or unknown person, store a safe public appearance ID; the authoritative internal identity binding can remain inside Chronicle.

The art authoring agent may read a narrator-only person card to find already visible hair or clothing, but must extract only the relevant player-visible design. It must not forward or publish the whole card. Image filenames and alternative text should not reveal concealed identities or motives.

## F. Proposed Chronicle implementation

The following contract specifies the changes needed for an existing campaign to use the library. It is a design for implementation, not an assertion that these response fields or endpoints already exist.

### F1. Responsibilities and identity

The asset authoring chat produces and reviews artwork, publishes complete releases, and records their provenance. GitHub holds source masters, delivery images, prompts, and versioned manifests. Chronicle consumes published visual metadata and returns the appropriate references alongside ordinary narrative context. The presentation layer displays those references with dialogue. None of these responsibilities requires the art generator to become part of Chronicle.

Use `(campaign_id, character_id)` as the identity key. Names, visual descriptions, and aliases help a person find a record; they must not determine a match at rendering time. The campaign is `balthazar-sounding-sea`.

| Character | Authoritative Chronicle identity | Legacy portrait alias | Required delivery portraits |
|---|---|---|---:|
| Balthazar | `state.character.id = PC` | `pale-eyed-officer` | 1 |
| Alpha | Person card `P-ALPHA` | `crimson-haired-elf` | 21 |
| Beta | Person card `P-BETA` | `bespectacled-elf` | 21 |
| Gamma | Person card `P-GAMMA` | `silver-haired-elf` | 21 |
| Standard clone, helmeted | Shared appearance template; bind actual campaign speaker IDs separately | New stable template ID | 1 |
| Standard clone, unhelmeted | Shared appearance template; bind actual campaign speaker IDs separately | New stable template ID | 6 |

The initial delivery set therefore contains **71 unique portraits**, including the six neutral masters but excluding additional file renditions and contact sheets. Each elf's 21 portraits comprise 12 core expressions, six non-explicit adult/social contextual expressions, and three personality-specific expressions. The catalogue defines their exact keys and prompts; Chronicle must consume those keys rather than maintain another expression list.

`PC` is stored in campaign state and was not found as a person card in the inspected records. Do not create a duplicate person card to attach a portrait. A campaign-level visual binding table can treat `PC` and person-card IDs uniformly while preserving their different storage locations.

The two clone appearances are reusable visual templates, not invented NPC identities. Bind a named clone's verified campaign ID to the proper template and variant. A distinct haircut, scar, rank marking, or armor decoration requires a specific variant; it must not silently appear on every clone sharing the template. Helmet removal is selected only when established in the scene.

### F2. Manifest and binding contract

Keep three concepts separate: the speaker's campaign identity; the approved appearance version; and the expression selected for one dialogue turn. The approved appearance is persistent. A transient expression selection does not need a new campaign fact or a database write for every line.

The following is a **proposed binding shape**, with illustrative release values:

```json
{
  "campaign_id": "balthazar-sounding-sea",
  "character_id": "P-ALPHA",
  "portrait_id": "alpha",
  "appearance_version": "v001",
  "outfit_id": "default",
  "published_release": "party-portraits-v1",
  "default_expression": "neutral",
  "availability": "ready",
  "visibility": "player",
  "source_character_revision": 237
}
```

The recorded character revision is provenance for the approved appearance, not a claim that the live card will remain at that revision. A later location or mood update must not invalidate unchanged artwork. An appearance-changing update should mark the relevant binding for review.

Each published expression entry needs an exact expression key, MIME type, pixel dimensions, alpha/transparency flag, byte count, checksum, master-reference ID, and immutable delivery URL. Optional alternate renditions may provide compact dialogue images and larger inspection images. Store the master and generation history in GitHub; send only the compact display metadata the narrator needs.

Useful availability values are `missing`, `draft`, `ready`, and `retired`. Only `ready` images are eligible for normal narration. A draft must not replace a working approved image. Keep legacy portrait IDs as stable IDs or explicit aliases so existing links do not break when labels improve.

### F3. Enrich the character profile before producing a new NPC

“Add this character” begins by resolving the existing campaign identity and reading that record, relevant appearance facts, and current visible attire. Do not make a second character because the art request uses a nickname. If several matches remain, ask which person the user means.

Create an appearance specification that distinguishes established facts from newly authored details. Established facts take precedence over an attractive but inconsistent image. Under the user's authoring workflow, fill the visual gaps necessary for reproducibility—such as facial structure, hairstyle, palette, and clothing construction—before generating the master. Record those additions as deliberate visual authorship rather than claiming that an earlier scene established them.

Use a zero-time OOC correction with the current campaign and card revisions. Preserve the complete existing personality and mechanics. Where appearance lives under ordinary person data, use a narrow `card_patches` update; if a protected baseline genuinely needs correction, use the documented `profile_changes` mechanism with the appropriate evidence. The protagonist requires the corresponding narrow state update. Do not use an image request to change loyalties, knowledge, relationships, inventory, powers, or the protagonist's actions.

Before generating the first new NPC master, save the authored appearance details in the authoritative character record through the narrow zero-time enrichment described above. Record which details were newly authored. The master-approval checkpoint reviews the rendered design; it does not postpone the user-requested appearance enrichment until publication. If the user rejects a visual decision, reconcile the appearance specification and master deliberately; do not quietly let the picture and character record disagree.

Record the source card revision, authoring decision, approved master ID, and appearance version. Avoid changing a protected baseline merely to attach URLs. Asset bindings belong in presentation metadata; narrative descriptions belong in the character's established appearance.

### F4. Publication and automatic discovery

Publish immutable image files and a complete versioned manifest first. Update the small current-release index only after every required path, checksum, and identity binding has passed validation. Readers should see either the previous complete release or the next complete release.

A practical GitHub layout uses relative paths in the versioned manifest and a separate publication index pointing to an exact commit. The resolver combines the pinned commit and relative path into an immutable raw URL. This avoids trying to embed a commit's own unknown hash inside that same commit. Never expose a partially uploaded directory as the published collection.

Separate the **visual catalogue revision** from Chronicle's campaign revision. Uploading images does not advance fictional time, and changing an expression file must not require rewriting a character's personality card. The mutable publication index is the discovery point; the resolved image URLs remain immutable and cacheable.

The next-dialogue promise requires explicit synchronization. A narrator retaining an old placeholder cannot discover a GitHub change from memory. Likewise, Chronicle's existing `known_cards` behavior can suppress unchanged character contents. The visual refresh must operate independently of character-card caching.

Add a compact `visual_context` section to normal `prepare_turn`, `resume_campaign`, and successful compact/lean `commit_turn` responses. Scope it to the active scene and explicitly supplied participants. Proposed contents:

```json
{
  "visual_context": {
    "catalog_revision": "<published-manifest-commit>",
    "checked_current_release": true,
    "changed_bindings": [
      {
        "character_id": "P-ALPHA",
        "portrait_id": "alpha",
        "appearance_version": "v001",
        "availability": "ready",
        "default_expression": "neutral",
        "expressions": {
          "neutral": {
            "url": "<immutable-image-url>",
            "alt": "Alpha, neutral expression"
          }
        }
      }
    ],
    "removed_bindings": []
  }
}
```

The example includes one expression only to show the shape. Production responses include the approved keys needed by that character, or a compact retained-map delta. New proposed request metadata can carry the narrator's known catalogue revision, but it must not overload `known_cards` or impersonate a character-card revision.

On each relevant existing tool call, Chronicle conditionally checks the publication index or consults a registry already confirmed current by the publisher. A time-based cache alone cannot guarantee the next dialogue receives a new image. Publication is complete only after the consumer can read the new index and resolve its assets. A failed visual refresh may use the last approved binding, with an internal stale status; it must not claim that the new asset was verified.

If a speaking turn legitimately requires no ordinary Chronicle call, use one zero-time, read-only visual refresh through an extended routine `prepare_turn` or a narrowly scoped proposed visual read operation. Do not create a fictional event, dummy commit, or elapsed-time change just to refresh artwork. The extra read is necessary in this case; do not promise both unconditional next-turn discovery and zero communication with the updated source.

Acceptance scope is the next newly rendered dialogue after successful publication and refresh. Already displayed historical messages need not change. Artwork failures should not prevent an otherwise valid game turn from being resolved and saved.

### F5. Dialogue presentation

For **every contiguous instance of a character speaking**, render a portrait on the left and the character's name and selectable dialogue text on the right. If Alpha speaks, Beta replies, and Alpha speaks again, show Alpha's portrait twice. Do not suppress repeated portraits merely because the character appeared earlier in the response.

Keep environmental narration and ordinary action description outside speaker rows unless the short action directly introduces that speaker's line. Never turn narration into invented dialogue to fill a visual layout. Balthazar's portrait can accompany the player's actual quoted speech or an explicitly requested transcript; it does not authorize writing new protagonist dialogue or emotions.

A renderer should accept structured speech items, for example:

```json
{
  "speaker_id": "P-ALPHA",
  "expression": "neutral",
  "appearance_version": "v001",
  "text": "<resolved dialogue text>",
  "delivery": "<optional observable delivery>"
}
```

Keep text as actual text. Do not bake dialogue into PNGs or screenshots. Resolve the speaker's image from the approved catalogue; never let model-written dialogue supply arbitrary image URLs.

For a dedicated renderer, use a two-column row with a fixed portrait area, flexible text column, top alignment, accessible alternative text, and consistent spacing. Preserve the left-hand portrait on narrow screens with a smaller rendition. Match the chosen display size to the actual delivery rendition so transparent padding and faces remain consistent.

For native ChatGPT, first test an ordinary Markdown table containing the exact image and dialogue text. An image URL by itself does not establish reliable layout, sizing, or loading in the chat client. Previous DIL components are not an available implementation. If native rendering cannot reliably preserve the requested left-hand layout, report that limitation and use a supported dialogue component or a user-approved fallback. A portrait above the dialogue is a fallback, not a pass for the left-hand requirement.

### F6. Expression selection and visibility

Select from the character's approved expression keys using observable delivery and the resolved scene. Prefer a neutral or restrained expression when the evidence is unclear. Never infer a facial expression from hidden motives merely because the narrator knows them. Gamma can look warm while concealing hostility; the portrait must show the warm expression.

The six adult/social contextual expressions remain non-explicit presentation choices. They are not automatic signals of consent, attraction, emotional commitment, or relationship progression. Select one only when the actual scene supports the visible expression. A portrait must not invent a development that the narrative has not established.

For the helmeted clone, use the approved single helmet portrait. Do not generate facial expressions through opaque armor, change the helmet's construction, or remove it to display emotion. For the unhelmeted clone, choose only among the six approved facial expressions. Attire and helmet state follow the scene independently of expression.

If a requested expression is unavailable, use that character's approved neutral image. If the character has no ready portrait, use the established placeholder. If a particular image fails, retain a safe last-known approved image or the placeholder and preserve readable dialogue. Never substitute a different character or fabricate a URL.

Only player-visible display fields should reach the dialogue renderer. Do not send secret identities, private profile text, true allegiance, hidden abilities, or undiscovered appearance variants. Filenames and alt text should use the public identity appropriate to the scene. A disguise or concealed face needs its own authorized visible variant rather than exposing the hidden master portrait.

### F7. Focused acceptance tests

1. **Identity:** Each of the four established party IDs resolves correctly; `PC` works without creating a person card. Similar names cannot select another character's image.
2. **Coverage:** The release contains 21 approved portraits per elf, one PC portrait, one helmeted clone portrait, and six unhelmeted clone portraits: 71 deliverables. Masters and thumbnails do not inflate that count.
3. **New character:** A missing visual profile is enriched through a documented zero-time correction before the first image generation. Existing personality, knowledge, inventory, and fictional time remain intact.
4. **Next-turn replacement:** Start with a cached placeholder, publish a complete new asset, and keep the character card unchanged. The next normal context/commit response supplies the updated visual binding and the next dialogue uses it.
5. **No-read dialogue:** Repeat the previous test when no ordinary read or commit is needed. The zero-time read fallback refreshes the binding without a fictional save.
6. **Atomicity:** Interrupt publication before the current-release pointer changes. The narrator continues using the preceding complete release; it never receives a manifest with missing images.
7. **Every speaker instance:** Render Alpha → Beta → Alpha. Each block has the correct portrait on its left, with selectable text and readable narrow-screen layout.
8. **Expression and disguise:** Missing expressions fall back to the same character's neutral image. Concealed emotions, an opaque helmet, and a hidden identity are not revealed by the portrait.
9. **Failure:** Break one image URL or make the registry unavailable. Dialogue remains readable, gameplay remains functional, and refresh status does not falsely report success.
10. **Native-client proof:** Verify actual rendering in the intended campaign chat. A successful public download or a standalone browser mockup does not by itself pass this test.

## G. Runtime lookup, exact paths and dialogue format

### G1. Keep authoring and runtime manifests distinct

The provided JSON is an **authoring production plan** with 71 planned entries and full prompts. It must not be consumed as though it were an approved runtime image list. A publication step filters approved images into the runtime release manifest, while `catalog.json` points to that immutable release.

The production plan uses camelCase asset keys, compatible with the style of the existing asset catalog. Chronicle's proposed response uses snake_case. The adapter explicitly maps `characterId` to `character_id`, `appearanceId` to `portrait_id`, `appearanceVersion` to `appearance_version`, and `expressionId` to the approved expression-map key. Do not expose two independent editable sources for these associations.

A compact runtime record can hold one immutable base URL plus an explicit expression-to-file map. The adapter resolves those exact published paths into delivery URLs. This is deterministic concatenation of supplied fields, not permission to invent an expression filename. Full source prompts, hashes for every rendition and private appearance notes need not be sent to the narrator on every turn.

Illustrative runtime release entry, with placeholders intentionally not usable as live URLs:

```json
{
  "schemaVersion": "chronicle-portrait-runtime/1.0.0",
  "releaseId": "<approved-release-id>",
  "characters": {
    "balthazar-sounding-sea/P-ALPHA": {
      "appearanceId": "alpha",
      "appearanceVersion": "v001",
      "defaultExpression": "neutral",
      "basePath": "art/portraits/chronicle/characters/alpha/v001/",
      "portraits": {
        "neutral": "neutral/portrait-96.png",
        "amused": "amused/portrait-96.png"
      },
      "availability": "ready"
    }
  }
}
```

This abbreviated example shows two of Alpha's 21 required keys; a real full Alpha pack must contain all 21. The public index supplies the verified repository and exact asset commit. Prefer an allowlisted HTTPS raw asset host; no credentials, arbitrary executable content or secret-bearing URLs belong in the image path.

Resolve the current index from `portraits/published`, then resolve in this order: campaign and actual character ID; approved visible appearance/outfit variant; exact supported expression or approved alias; character-neutral fallback; approved placeholder. A clone variant selection comes before expression selection. Never use a generic armored clone image to contradict a named officer's known uniform.

### G2. Every speaking instance gets a row

The target matches the user's screenshot: image to the left, name and lines to the right. Apply it to **each contiguous speaking block**, including repeated appearances of the same speaker after someone else speaks. Several uninterrupted sentences by the same person form one block; a new sentence alone does not require another portrait. A change of speaker, or a later return after intervening narration, creates a new block.

A native Markdown table is the first portable implementation candidate. Use the actual verified delivery URL, not a GitHub blob HTML page. Example syntax only:

```markdown
| | |
|:--|:--|
| ![Alpha](VERIFIED_ALPHA_AMUSED_IMAGE_URL) | **Alpha** — “Her actual resolved line.” |
| ![Beta](VERIFIED_BETA_THOUGHTFUL_IMAGE_URL) | **Beta** — “Her actual resolved reply.” |
| ![Alpha](VERIFIED_ALPHA_NEUTRAL_IMAGE_URL) | **Alpha** — “Her next resolved line.” |
```

These lines are formatting examples, not campaign dialogue. Escape literal table pipes in dialogue. Keep narration outside the table unless a brief observable action belongs with the line. The real client must prove loading, sizing, selectable text and narrow-screen usability. Markdown does not promise a custom borderless card design or precise CSS widths; unsupported DIL components must not appear in new instructions.

If the native host supports an established side-by-side component, use that verified capability. If it does not, a dedicated supported dialogue component may be needed. A standalone browser mockup, a screenshot of a rendered row, or a link to an image is not proof that the campaign chat meets the left-hand layout requirement. Maintain readable dialogue during a display failure and report the limitation outside roleplay; an above-text fallback does not count as acceptance of the requested layout.

### G3. Interim operation and optimized operation

Before Chronicle's response changes exist, the narrator can retrieve the published catalog through the GitHub connector once per relevant turn and reuse it across all speaking blocks. This is a straightforward interim mode, provided the images and native layout have actually been verified. It carries additional lookup latency and must be described honestly.

The optimized implementation includes current visual metadata in the Chronicle calls already required by the turn. A read-only revision check remains necessary for a speaking turn with no ordinary Chronicle call. Refreshing only when a cache miss occurs is insufficient: a cached placeholder or a changed expression pack can otherwise remain stale forever. Use the separate visual revision even when character profiles are returned as unchanged references.

The promise applies to the **next new speaking block after successful publication and consumer refresh**, not to already-rendered historical messages. If GitHub publication succeeded but consumer refresh failed, report that split outcome and retain the previous visible pack; do not claim the character is ready everywhere.

## H. Implementation checklist and delivery gates

| Work package | Concrete change | Completion evidence |
|---|---|---|
| Catalog bootstrap | Publish the collection index, reference IDs and initial identity bindings | Exact branch/commit, readable index, correct four party IDs |
| Art authoring | Six neutral approvals, then required expression packs | 71 approved unique portraits when initial library is complete; no false counted derivatives |
| Binary publication | Image files, checksums, release manifest, then index activation | Actual public binary fetch and decode for every declared runtime file |
| Chronicle metadata | Optional visual bindings and authored appearance detail, PC-aware | Existing identities preserved; zero-time appearance correction verified |
| Context refresh | Separate visual revision in resume/routine/compact or lean responses | Cached-placeholder test passes while person card remains unchanged |
| No-tool turn refresh | One bounded read-only revision lookup | Newly published character appears without a dummy game commit |
| Narrator selection | Visible expression, exact enum and neutral fallback | Helmet, disguise, unknown expression and player agency cases pass |
| Presentation | Portrait-left row for every speaking block | Real campaign test on target desktop and phone, readable selectable dialogue |
| Regression | Failed download, partial release, changed branch head, stale index | Old approved artwork or placeholder remains; story save is unaffected |

Do not run generic or intrusive application tests for an asset-only change. Validate the artifact contract and the live display path that changed. Broader backend tests are appropriate when modifying Chronicle's response schemas or publication code. Tests belong in an isolated fixture campaign if they need campaign state; never create QA records in the actual game.

The source documentation for current tooling includes the [existing portrait catalog](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/blob/8a08308b05c6fbe6075b77c02d6c9695e4b2f508/art/portraits/tavern-party/catalog.json), [portrait utilities](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/blob/47e17fceb4faf7d032d1642eeb7a79d9c870e5e7/docs/cloudflare/PORTRAIT_UTILITIES.md), and [earlier integration design](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/blob/ac0cfbe4e75b990592ac799cbcd33dcfc467aae6/docs/cloudflare/CHRONICLE_INTEGRATION.md). Those sources describe prototypes or planned work, not proof that this specification is deployed. The current user-approved scope is portrait-first and takes precedence over the older occasional-scene-illustration default.

## I. Operating checklist for the next authoring request

- Resolve the actual character and read relevant narrative/appearance context.
- Enrich genuinely missing visual details in Chronicle at zero time before generating.
- Use the correct assigned pack and authoritative source; generate or reuse the neutral master.
- Ask for the new master approval once; after approval complete the pack without repetitive confirmations.
- Check identity, expression readability, transparency, dimensions and provenance.
- Publish binaries and the immutable release, then activate the current index.
- Verify consumer refresh and a real next-dialogue display; report any blocked part precisely.

The updated project-instructions file is designed to replace the user's pasted block, not to be appended to it. It is supplied as text for the project setting; creating this file does not change that setting automatically.
