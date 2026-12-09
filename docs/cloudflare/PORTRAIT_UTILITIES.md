# Portrait converter and expression editor

Implementation guide and design specification for C5 portrait authoring and the C9 local batch runner. The [portrait authoring architecture](PORTRAIT_AUTHORING_ARCHITECTURE.md) proposes artist-drawn neutral features, reusable expression controls and a repeatable two-character quality gate.

## Run the pilot

The converter targets 64-bit Linux with Potrace 1.16 and Python 3.12. Install the platform's `libpotrace0` package, then run these commands from the repository root. Use an approved PNG with a transparent background.

```sh
python3 -m venv .portrait-venv
. .portrait-venv/bin/activate
pip install -r scripts/requirements-portrait.txt
python scripts/trace-portrait.py reference.png portrait-detailed.json
node scripts/export-portrait.mjs svg portrait-detailed.json portrait-master.svg
python scripts/trace-portrait.py reference.png portrait-compact.json --mode compact
node scripts/export-portrait.mjs companion portrait-compact.json portrait-front.svg portrait-v2.json \
  --id crimson-haired-elf --name 'Crimson-haired elf' --race elf --gender female
npm ci
npm run build
node scripts/dev-http.mjs
```

Open [the local portrait editor](http://127.0.0.1:8787/portrait-editor.html). It loads the crimson-haired elf. **Open local portrait** accepts a converter draft, a saved rig, or an expression for the active rig revision. Use **Prepare face** to map the near eye, far eye and mouth on a new draft. A cleanup polygon sets the part of the trace that receives new skin and feature strokes. Foreground polygons show through from the original trace and preserve hair and glasses. Apply each feature map, then download the rig. Keep the saved rig and its expression JSON together to reopen the exact settings. The editor exports a full SVG and a transparent 192 px PNG cropped for the 96 CSS px dialogue thumbnail. Input portrait files and expression settings stay in the browser.

The converter fits rectangular sources inside the square canvas and thresholds the alpha channel to a vector silhouette. The local master retains substantially more contours. The compact export uses an existing v2 `armor.chest` compatibility envelope for its custom front view until there is a portrait asset kind. This envelope is for front-view validation and rendering. The original trace and the rig remain separate from it.

| Local pilot check | Result |
| --- | --- |
| Detailed converter repeated with the same PNG | Byte-identical 1,117,096-byte drafts, 24 colors, 222 paths. Standalone master SVG was 1,127,120 bytes. |
| Compact converter and existing Worker handler | V2 validator accepted the 115,782-byte recipe. Worker front render matched the 116,790-byte local SVG byte for byte. |
| Locked appearance and mask coverage | The crimson elf and glasses fixture each kept the same alpha channel across neutral, amused and annoyed. At 256 px, no edited pixels fell outside the facial mask plus its 2 px margin. |
| Appearance review | Rendered and inspected the crimson elf at authoring size and 96 px. Creator likeness approval and independent mood checks remain open. |
| Local tool verification | The pinned converter tests, Node suite, static build, lint and Wrangler staging dry run passed. Browser tests are in the existing CI suite. Local Chrome Headless Shell installation returned HTTP 403. |
| Deployment | Personal staging remains on the prior deployment. Hosted editor and live Chronicle display remain open. |

The pilot uses a command-line converter and manual feature placement. Automatic landmark suggestions, synchronized reference overlays, multi-pose jaw shapes, contact sheets and batch publication remain later work.

## Workflow

```mermaid
flowchart LR
    A["Reference image"] --> B["Convert to SVG"]
    B --> C["Mark facial features"]
    C --> D["Edit and export expressions"]
    D --> E["Chronicle selects a portrait"]
```

An authoring session converts an approved reference, prepares its facial layers, reviews the expressions and saves a complete set. A gameplay session selects a saved portrait by appearance ID and expression. It places the transparent thumbnail beside selectable dialogue using the host's verified layout.

| Evidence from the prototypes | Design consequence |
| --- | --- |
| The crimson-haired elf's exact 512 px trace repeated and preserved fine contours using 24 colors. The detailed SVG was 1,113,484 bytes. | Retain a detailed local vector master. Color regions alone are insufficient for a face rig. |
| A simplified 116,810-byte SVG returned from staging matched the local render byte for byte. Fine eye and hair edges softened. | Provide a separate compact output validated against the existing asset contract. Preserve the detailed master during export. |
| Three hand-authored expressions passed staging and all SVG bytes outside the expression group matched. A warm local run rendered that fixed set 300 times in 210.6 ms. | Use one immutable base and small per-expression changes. Measure authoring, conversion, raster export, lookup and chat display separately. |
| A test thumbnail sat beside selectable reply text. The live Chronicle plugin path remains unverified. | Include a live host display check as its own delivery gate. |

## Utility 1. Reference-to-SVG converter

### User workflow

1. Open an approved transparent PNG. Review the crop, face placement and alpha edge before tracing. The first slice accepts a single portrait with transparency. An opaque reference needs an alpha version or a local background mask before conversion.
2. Select **Detailed master** or **Companion draft**. Show the reference and trace with synchronized zoom, plus the 96 px dialogue crop. Preview the alpha on light and dark backgrounds. Offer separate views of the outlines, color fills and a source-image overlay.
3. Adjust simplification and dust removal. Show output bytes, tone count, shape count and the applicable recipe limit. If a compact export needs simplification, show the proposed output and size savings before acceptance. Keep the detailed draft available.
4. Save the vector draft and open **Prepare face** in the expression editor. Save the source hash, converter version, crop, normalized coordinates and settings. Repeating the input and settings with pinned versions yields identical geometry.

The local converter treats the alpha silhouette, linework and colored regions as different inputs. Quantize the fills with face and accessory colors reserved so a large hair region cannot consume the whole palette. Trace each binary mask into curves, retain holes, and simplify paths with tighter tolerances around the eyes and thin details. Use the same crop and edge alignment for both presets. Potrace traces monochrome masks. Color grouping, boundary overlap, feature labeling and quality checks belong to our workflow. [Peter Selinger's Potrace manual](https://www.mathstat.dal.ca/~selinger/potrace/potrace.1.html)

### Export and limits

| Output | Contents and boundary |
| --- | --- |
| `portrait-draft/1.0.0` | Local vector draft with path groups, contour metadata, alpha bounds, source digest and suggested facial regions. Opens at the approved crop in the expression editor. |
| Detailed master SVG | Sanitized vector export at a 256 × 256 viewBox. Proposed initial local guardrails are 2 MiB, 512 paths and 150,000 coordinate pairs per portrait. Trace computation, cleanup and raster export run in the local tool. |
| Compact Companion draft | Use the existing v2 limits of 128 KiB of recipe JSON, 24 palette tokens, 384 submitted shapes and 6,000 characters per path. Respect the separate 192 KiB HTTP submission limit where applicable. |
| Preview | Rasterized display from the compiled SVG. The author checks fine detail at full size and expression readability at 96 px. |

Proposed local intake caps are 8 MiB of PNG data and 16 megapixels after decoding. Verify actual image format and dimensions. Block scripts, foreign objects, external resource references and executable SVG attributes in the importer and compiler. Resolve groups and masks within the document, validate all local references, and compile from allowed shapes and finite coordinates. Require an approved, sanitized artifact before publication. Keep reference images and unapproved campaign artwork local by default. Use the authenticated GitHub handoff for approved public assets.

## Utility 2. Expression editor

### Prepare and lock a face

1. Mark the pose and visible facial regions. Place the face centerline, brow line, eye corners, jaw hinge, mouth corners and chin on the reference. Give features character-left and character-right IDs. Record which side is nearer the viewer so each control follows its own perspective and local axes.
2. Label brows, lid contours, sclera, iris, pupils, lip corners, mouth opening, teeth and selected cheek shading. Lock hair, head proportions, complexion, ear shape, clothes, glasses, scars and permanent marks. Keep foreground bangs and accessory occluders above the appropriate facial features.
3. Remove the original eye, brow and mouth marks from beneath the editable features. Rebuild the skin beneath them using neighboring skin and shadow contours. Toggle the original trace, skin underpaint and occlusion masks separately to check for ghost features, patch edges and holes.
4. Approve a neutral reference and save an immutable appearance revision. Keep race explicit and use male or female in the existing identity contract. Expression edits can move approved control points within mapped regions. A new pose or permanent appearance change gets its own authored variant or revision.

The preparation screen can suggest local regions after landmarks are set. The author confirms the assignments and clearance before the first export. The detailed trace groups paths by color, so a region can cross an eye, hair and skin. The author must be able to split paths at the region boundary and assign the resulting pieces to the appropriate layer.

### Drawing lessons applied to controls

| Drawing lesson | Editor decision | Visual check |
| --- | --- | --- |
| Manga-style expressions coordinate the brow line and eye area. Swapping individual features helps find a character-specific expression. [Character Expressions, CLIP STUDIO TIPS](https://tips.clip-studio.com/en-us/articles/11319) | Link brow and lid controls by default. Add independent near and far adjustments and reset for each feature. | At 96 px the annoyed brow angle agrees with the upper lid. A skeptical look can keep its asymmetry. |
| Happiness lifts the cheeks and changes the eyelids along with the mouth. [Myles Jackson, Animation Mentor](https://www.animationmentor.com/blog/tutorial-how-to-animate-facial-expressions-and-emotion/) | **Amused** raises mouth corners and cheeks, narrows the lids and relaxes the brows. Expose cheek lift and lower-lid shape separately. | Read the amused expression with the mouth hidden. Recheck using the full face and no mood label. |
| Anger changes with intensity. A restrained glare can use narrowed eyes and a closed mouth, and a stronger reaction can use a wide, fixed gaze and bared teeth. [Basics of animating different facial expressions, CLIP STUDIO TIPS](https://tips.clip-studio.com/en-us/articles/10736) | **Annoyed** uses inward/downward brows, a fixed gaze and a tense mouth. Use separate authored controls for stronger reactions in a later slice. | Annoyed stays distinct from surprise. The first preset has a clear maximum and keeps the scream mouth out of its range. |
| Brow, eye and mouth angles can be offset to create intentional asymmetry. [Facial Animation 101, Animation Mentor](https://www.animationmentor.com/blog/facial-animation-101/) | Start with a coordinated preset. Add optional one-sided emphasis for brows, lids and mouth corners. Keep gaze independently adjustable. | A smirk remains recognizable and coherent. Keep the pose's near/far proportions when adjusting one side. |
| Surprise can drop the jaw. A smile lifts and widens the cheeks. The head angle changes how features read. [Recipe for Expressions, CLIP STUDIO TIPS](https://tips.clip-studio.com/en-us/articles/11341) | Bind cheek and lower-face motion to specific regions. Author eye and mouth contours per view. Use only a small, approved range of jaw travel for the first slice. | The mouth interior and teeth stay inside the opening. Strong jaw changes require an approved key shape for that pose. |

### Editor controls

| Area | Behavior |
| --- | --- |
| Portrait canvas | Show the locked neutral as an optional alignment overlay. Provide canvas zoom, a background toggle and named face masks. Support touch and keyboard selection for landmarks and features. |
| Expression controls | Offer **Neutral**, **Amused** and **Annoyed**, intensity from neutral to the preset, gaze and optional independent near/far adjustments. Preserve the exact values and intended mood in the recipe. |
| Shape editor | Use bounded curve controls for brows, upper and lower lids, iris aim, lip corners, mouth opening, cheeks and minor jaw travel. Clip irises to lid openings and teeth and tongue to the mouth interior. A closed eye uses a lid contour. A closed mouth omits the mouth interior. |
| Preview strip | Keep approved neutral alongside the active expression at authoring size and at 96 px beside selectable dialogue. Compare on light and dark backgrounds. On phones use a bottom control panel and keep the portrait preview visible above it. |
| History and export | Provide undo and redo for feature edits. Save the appearance revision, pose, exact control values and compiler version. Export transparent SVGs, 192 px PNGs for high-density displays, a contact sheet and a lookup catalog. Show thumbnails at about 96 CSS pixels in the dialogue layout. |

When a shape changes topology, switch at an authored state, such as moving from an eye opening to a closed lid line. Interpolate only between shapes with corresponding points and compatible topology. A different viewing angle or a wider jaw movement goes through pose authoring.

### Shared rig contract

Use `portrait-rig/1.0.0` to bind the editor and batch runner to one compiler. Keep the C3 appearance draft as the identity reference and store the rig separately with the corresponding locked revision. Example expression record:

```json
{
  "schemaVersion": "portrait-expression/1.0.0",
  "appearanceId": "crimson-haired-elf",
  "appearanceRevision": 1,
  "poseId": "three-quarter-right",
  "id": "amused",
  "preset": "amused",
  "intensity": 0.65,
  "gaze": { "x": 0, "y": 0 },
  "overrides": { "nearBrowLift": 0.08, "nearMouthCornerLift": 0.16 }
}
```

The example uses normalized controls. Each rig maps them to approved point ranges and shapes. The compiler resolves the preset, applies bounded adjustments, preserves layer order, and exports identical geometry from the editor and runner. Reject unknown fields, duplicate IDs, unsupported feature keys and out-of-range values before changing the last valid preview. Preserve the immutable layer hash across expression variants. Give an authorized GPT the same list-controls, preview-patch and export operations as the editor.

## Batch authoring and Chronicle lookup

The local runner opens approved rigs, generates compatible expressions, and writes a resumable per-character results manifest. Use stable paths from appearance ID, revision, pose and expression. Extend the existing portrait catalog with pose, revision, output dimensions and exact file hashes while preserving the neutral default and named expression files.

During play, the lookup selects an approved appearance and expression. An unknown expression on a known pose falls back to that pose's neutral image. An unknown appearance continues with dialogue alone. Resolve private appearances only in an authorized session. This art path performs no Chronicle writes. Record whether the host actually rendered the portrait beside the dialogue. A verified art link is a fallback when inline display is unavailable.

## Build order and acceptance

| Slice | Scope | Gate |
| --- | --- | --- |
| A. Converter | Pin the local tracing backend and add source hashing, transparency handling, detailed export and compact mode. | The same alpha portrait yields identical vectors on a pinned build. Reference and trace compare at 256 px and 96 px. Report both sizes. Validate the compact recipe locally and verify byte equivalence with staging. Reject malformed images and unsafe SVG inputs. |
| B. Expression editor | Prepare the detailed crimson-haired elf in her existing three-quarter pose. Ship neutral, amused and annoyed with clean underpaint. Add the brown-haired elf with glasses as an occlusion fixture. | Creator approves the neutral likeness. Locked hashes match and rendered pixel diffs at 256 px stay inside approved face regions plus a 2 px antialias margin. Closed lids hide the whole iris and teeth stay inside the mouth. Glasses, bangs, permanent marks and perspective stay stable. In a blind comparison at 96 px, two reviewers independently identify the intended moods. |
| C. Batch and chat | Compile the same pack from the CLI and editor, then enable lookup of approved thumbnails. Verify cancel/resume, selected export and neutral fallback. | Compile 25 rigs × 3 expressions with deterministic hashes and no missing files. Resume from a partial result without recompiling verified variants. Verify one regular ChatGPT turn with a prebuilt portrait to the left of readable selectable dialogue. Confirm a later turn uses the same appearance. Record rendering, retrieval, chat-turn latency and fallbacks separately. |

Start with slices A and B for the crimson-haired elf. The focused pilot verifies drawing quality and compatibility before broader portrait batches.
