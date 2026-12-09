# Reproducible portrait authoring architecture

**Design proposal reviewed December 9, 2026.** This follows the C5 authoring pilot and gives C9 an asset pack to rebuild. It covers front-facing still portraits first. The same pack can later support additional poses, dialogue delivery and other layered game assets.

## Design decision

Build **an approved neutral master per character and pose, with named SVG features that expressions can deform or replace**. Keep the existing tracer for the hair, outfit, silhouette and other stable artwork where its output passes review. Rebuild the eyes, brows, lips and nearby skin from the reference in editable layers. Transfer expression controls between characters while preserving each character’s own drawings.

The current v1 editor demonstrates deterministic composition and localized edits. It builds the face from a traced base, three feature regions, gradient skin fills and shared formulas for the lids, brows and mouth. The [front-facing pilot exports](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/tree/982b527c0970d671d1808722318b62b3c7c04f87/art/portraits/tavern-party/crimson-haired-elf/front) show why both art and engineering checks matter. The trace repeated byte for byte, the alpha channel stayed fixed, and expression edits stayed inside their masks plus the test margin. The neutral face still lost crisp lashes and iris detail. Amused reads at 96 px with a visible style change between the new lines and the surrounding face. Annoyed reads closer to a mild glare. [Existing pilot and operating instructions](PORTRAIT_UTILITIES.md#run-the-pilot)

## Research and choices

| Technique | What we would use | Evidence |
| --- | --- | --- |
| Artist-drawn key shapes | Approve neutral before building keyed lids, brows and mouth in the same artwork. Clip the iris to the eye opening. Preserve each eye's own shape and lash silhouette. | Live2D demonstrates locking unaffected parts, keying the existing eye art and clipping the eyeball during closure. [Live2D facial-expression tutorial](https://docs.live2d.com/en/cubism-editor-tutorials/expression/) |
| Geometry interpolation and discrete swaps | Interpolate compatible control points locally for small changes. Use authored alternatives for a fully closed eye, an exposed tooth row or a shape with a different outline. A preset may combine both. | SVG path interpolation requires corresponding commands. Adobe Character Animator supports mutually exclusive layer choices and reuse when the target has matching layer names. [SVG 2 paths](https://www.w3.org/TR/SVG2/paths.html#TheDProperty), [Adobe trigger and swap sets](https://helpx.adobe.com/adobe-character-animator/desktop/creating-and-controlling-puppets/triggering-and-controlling-puppets.html) |
| Color tracing by region | Keep Potrace plus the current palette pass as the comparison baseline. Experiment with a tighter curve and color budget around a selected lash or iris. Evaluate VTracer in the same regions with the same output-size budget. The tracer supplies an authoring candidate and the artist approves the final paths. | Potrace traces bitmaps into curves. VTracer adds color clustering and supports a stacked SVG representation. Neither tool supplies this project's feature names, artwork locks or expression controls. [Potrace](https://potrace.sourceforge.net/), [VTracer](https://github.com/visioncortex/vtracer) |
| Image-guided curve fitting | If hand cleanup is the dominant cost, fit a small set of artist-seeded Bézier curves and colors against the original eye crop. Keep corners and topology fixed. Use contour, color and curve complexity costs together, and preview neighboring skin and hair through the seam. | DiffVG demonstrates raster-based optimization of vector geometry. Its results motivate a bounded local fitter, with no evidence yet that it improves this portrait workflow. [Li and colleagues, Differentiable Vector Graphics Rasterization](https://dspace.mit.edu/entities/publication/08629fca-9ebb-4f5f-bf9c-79abb51d85e4) |
| Landmark proposals and deformation | Mark a small set of semantic landmarks by hand for the first two portraits. Later measure whether a model can suggest them accurately enough to save time. For larger accessory or cloth bends, test a constrained mesh around fixed anchors. | MediaPipe estimates face landmarks and blendshape scores on human face input. AnimeCeleb addresses an animation-specific data domain. As-rigid-as-possible deformation uses handles and tries to minimize local triangle distortion. [MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker), [AnimeCeleb](https://www.ecva.net/papers/eccv_2022/papers_ECCV/html/6068_ECCV_2022_paper.php), [Igarashi and colleagues](https://cs.brown.edu/people/jhughes/papers/Igarashi-ASM-2005/main.htm) |

Start with hand-authored, layered key shapes. Region-specific fitting, computer-vision suggestions and mesh deformation are measured authoring experiments. Promote one only if it reduces correction time at the same approval standard. Keep all such tools local to authoring.

## From reference to dialogue

```mermaid
flowchart LR
  A["Approved reference"] --> B["Neutral vector rig"]
  B --> C["Expression compile"]
  C --> D["Review and publish"]
  D --> E["Dialogue lookup"]
```

### 1. Prepare and approve the neutral rig

Use a fixed pose, crop and coordinate system. Set the face centerline, inner and outer corners of each eye, lid apexes, iris centers, brow endpoints, nose base, both mouth corners and chin. Store **the character’s** anatomical left and right. Record the near side separately for three-quarter views. Define each feature’s local axes and scale from neutral landmarks, with nonzero scale even when a lid later closes.

Build the following layers in a reviewed order.

| Layer | Ownership and behavior |
| --- | --- |
| Locked artwork | Hair mass, clothing, silhouette, ear shapes, scars and other permanent marks remain part of the approved appearance. A distinct pose or outfitting layer can have its own revision. |
| Clean underlying skin | Prepare a continuous once-per-pose skin plate where old eyes, brow marks and lips would otherwise show through. Use local skin shading sampled across the cut boundary. Toggle the feature layers off to reveal remnants early. Keep clean plates inside the approved edit regions. |
| Editable local features | Hand-author brows, upper and lower eyelids, eye whites, irises, catchlights, lips and mouth interior as named paths. Sample their colors, stroke weight and shading from the source. Own the lash shape in the lid group so the lash moves with it. |
| Foreground occluders | Keep bangs, frames, jewelry and opaque lenses above moving features. Clip the features at their intended boundaries. A transparent glasses lens can show different underlying pixels while its geometry and compositing rules stay fixed. |

The neutral expression is the assembly of these same layers at their neutral keys. At zero intensity, every expression returns that same SVG. This closes the visual gap between the current traced neutral and its redrawn variants. Evaluate the master against the source at aligned scale before creating expressions. Keep the licensed or user-approved reference and its digest under the project's visibility rules. The public GitHub repository holds approved assets only.

### 2. Reuse expressions across different faces

Define a small shared vocabulary such as brow inner raise or lower, brow outer lift, lid closure, lower-lid lift, gaze, lip-corner lift or press, and mouth opening. The sliders are normalized. Each character binds them to their own approved shape keys and ranges.

For a compatible local adjustment, express the displacement in the source feature's own local axes and scale, then apply it in the target feature's axes and scale. For example, transfer the amount that the inner brow lowers relative to that eye's width. Keep the target eye’s outline, iris and lash style. The editor should show an overlaid candidate and let an author adjust the target range before approval. Avoid losing asymmetry by treating the eyes and mouth corners as independently authored parts.

- **Amused** lifts the mouth corners, narrows the lids or closes them at the strongest key, and lifts the lower-lid/cheek line. Keep the mouth opening and tooth shapes intentional at 96 px.
- **Annoyed** lowers and angles the inner brows, adds controlled lower-lid tension, and presses or slightly tightens a mouth corner. Judge the brow and mouth together. Narrow lids alone produced a sleepy or skeptical read in the pilot.
- Each control resolves in a fixed order. Start with one named expression plus a bounded gaze. Compose within owned path groups. Use an authored corrective key when two controls need the same points or a combination self-intersects. Use deterministic switches for topology changes, with preview on both sides of the switch. Keep the iris clipped to the eye and teeth clipped to the mouth throughout.

Transfer **controls and local motion**, then record the resolved target geometry as versioned data. A target that lacks a required feature or exceeds its approved range returns an explicit authoring diagnostic. The same mechanism can retain a reusable intent while accommodating glasses, differently shaped eyes or eventually a tusked mouth. A new head pose requires its own reviewed assembly; it can reuse the expression controls and identity marks.

### 3. Share one compiler and publish from a pinned build

| Responsibility | Implementation direction |
| --- | --- |
| Browser editor | Reuse `web/portrait-editor.mjs` for local preview and import/export. Add aligned reference, isolated neutral features, separate occluder toggle and 96 px previews. Capture the final authored paths and any edits to landmarks or key ranges as data. |
| Shared Node/browser compiler | Add a versioned reader and resolver beside the existing `src/portrait-rig.mjs` entry points. Continue reading v1 pilot files with their existing renderer. Map existing landmarks and occluder hints to draft v2 input, with eyes, lips and clean plates requiring author review. Use the same compilation and validation functions from the editor and local CLI. |
| Bounded SVG | Accept structured paths and palette or style tokens. Restrict geometry, transforms, masks and local references to the approved subset. Validate coordinates, point budgets, references, layer ownership and path compatibility before export. Reject script, event handlers, external resource URLs, unknown operators and arbitrary XML. |
| Canonical export | Pin the compiler commit, dependency lock, rasterizer build and container platform, output scale, crop, resampling, color space and PNG encoder settings. Evaluate resvg against our clips and masks as a candidate local rasterizer. Use stable serialization, coordinate precision and SVG IDs, and omit volatile times from hashed output. [resvg](https://github.com/linebender/resvg), [RFC 8785 canonical JSON](https://www.rfc-editor.org/rfc/rfc8785.html) |
| Chronicle and games | Select a prebuilt PNG from the approved catalog using appearance, revision, pose and intended expression. Use that pose's neutral if the expression is unavailable. Omit the image if no authorized approved portrait resolves. Use the existing player-visible brief boundary and keep Chronicle state read-only. A live client-visible image and dialogue layout must be verified in Chronicle before claiming that integration. [Chronicle integration](CHRONICLE_INTEGRATION.md) |

Keep heavy tracing and raster work in the local CLI and CI. The Worker can continue to serve the existing compact preview and legacy asset contract within its current limits. The detailed portrait pack is a separate approved asset with its own source and exports. This design has no runtime dependency on the research tools above.

### 4. Record enough to rebuild and audit

Add the following records to the approved portrait package. An independently checked-out revision should contain all required editable inputs and obtain the exact pinned toolchain. The opening reference may stay in access-controlled source storage when it cannot be published. Shipped geometry must still rebuild from the approved rig without access to that image.

| Record | Minimum useful contents |
| --- | --- |
| Appearance | `appearanceId`, `appearanceRevision`, race, male/female identity category, stable marks, approved poses and source digest. Give a deliberate likeness change a new appearance revision. |
| Rig | `rigSchemaVersion`, `rigRevision`, pose, coordinate space, neutral geometry, protected layer hashes, authored part IDs, ordered layers, local anchor frames, masks, control ranges and keyed geometry. Bump the rig revision when editable shapes or control behavior change. |
| Preset | `presetId`, `presetVersion`, compatible rig capabilities, bounded control values, optional corrective geometry and target-specific overrides. Store the resolved values alongside the output. |
| Render manifest | Input digests, compiler and raster profile IDs, ordered operation list, frame and crop, SVG file digest, decoded pixel digest, PNG file digest and byte counts for each published size. Hash canonical data. Use fixed file ordering and timestamps if building deterministic archives. |
| Release catalog | Approved revision, pose, default expression, available variants, exact commit or immutable asset URLs, dimensions and hashes. Keep the current pilot catalog readable. Include the asset owner or release metadata only when authorized for the catalog's visibility. |

Use byte equality for the approved reference compiler and pinned PNG encoder. Report decoded pixel equality separately so that metadata or encoding changes can be separated from visible drift. Browser previews have their own visual regression checks at CSS 96 px. They serve interactive authoring; the pinned export supplies the canonical downloadable image. A CI or publish check rejects stale hashes. Keep a detached review record so that adding reviewer comments or wall-clock times does not change artwork hashes.

## Pilot and decision gates

| Step | Work and evidence |
| --- | --- |
| 1. Establish the control | Freeze the existing front-facing elf outputs and exact rig as the A/B baseline. Record the aligned source, full render, actual 96 px crop, and existing issue list. |
| 2. Rebuild one front-facing master | Clean the skin plate and vector the neutral eyes, brows and lips by hand. Build neutral, amused and annoyed from that master. Measure setup time, expression time and manual path edits. Compare the old and new neutral against the source at 256 px, with emphasis on lash shapes, iris highlights and the edge where bangs cross the brows. |
| 3. Repeat on a second character | Use the existing glasses-wearing elf where the source is available and approved. Author her neutral features and map the same controls. Begin with the locked expression preset definitions, record each target-specific correction and compare the results with her own source. Keep a tusked or otherwise different anatomy as a later stress test. |
| 4. Rebuild and deliver | Run a clean checkout twice on the pinned platform. Compare SVG, PNG and pixel digests. Import and export both rigs through the editor, verify the local CLI produces the same SVG, and publish the PNGs through the authorized asset handoff. Exercise real dialogue lookup on a player-visible fixture after the host delivery gate. |

Before batch expansion, require the following pilot checks. These are proposed thresholds for this test, with results to be recorded when the prototype is built.

- **Likeness and boundaries.** The creator approves each neutral against its own reference. Check hair and outfit layer digests plus pixel equality outside the edit region, with a documented antialias allowance of at most two pixels at 256 px. Check alpha and silhouette stability, intended opacity under glasses, absence of ghost marks, and continuity at the skin seam.
- **Expression clarity.** Show old and new portraits in randomized order without preset names at 96 px. Start with three reviewers and require at least two to classify each final expression correctly on each character before release. Record common confusions such as annoyed versus tired. Check light and dark backgrounds and preview at 256 px for broken brows, teeth outside the mouth or exposed iris under a closed lid.
- **Reproduction and workload.** Require exact rebuild digests on the pinned platform and valid manifests for every variant. Compare time to prepare the two rigs and time per added expression, including edits after transfer. If reused controls still require redrawing most of the second face for every expression, investigate the shared feature bindings before expanding volume.
- **Technique experiments.** Only after the baseline comparison, test a region-specific trace or curve fit against the hand-authored pilot. Track contour landmarks, small-size readability, path counts, and total correction minutes. A higher image similarity score alone is insufficient.

The next implementation task is to author **one** neutral master and the three expression keys, using a versioned layered rig. The second-character run establishes that the same workflow can produce another approved set. C9 can then automate exports across approved rigs. Recorder notes and comparative sheets can be private when the underlying references are private.

## Other uses of the same pattern

Each opportunity preserves a reviewed asset and exposes only the controls relevant to it. The tests below can start small after the portrait structure is proven.

| Application | Reuse the portrait design | First experiment and acceptance |
| --- | --- | --- |
| Fitted clothing and armor | Replace facial landmarks with existing neck, shoulder and torso anchors. Reuse offsets in the receiving body’s local frame, with attachment rules per approved race, gender and view. Keep body, stable marks and base gear locked. | Fit one approved collar to two approved compatible bodies in the front view. Check contact at both shoulders, emblem clearance and unchanged identity layers at portrait and game sizes. |
| Weapons, tools and inventory states | Keep silhouettes and attachment points. Swap approved states for holstered, held, worn, lit or broken parts, with compatible anchor and clearance metadata. | Export one lantern with off, lit and damaged options. Verify the handle anchor stays put, damage and light stay within allowed regions, and each state reads in a small inventory slot. |
| Modular building and map assets | Use grid sockets, seam boundaries and occluder layers as the reusable controls. Swap door, window, roof or weather states while keeping adjacency constraints fixed. | Place an open door and a boarded door between the same two walls. Check exact socket alignment and a continuous seam in all supported directions. |
| Dialogue animation and game sprites | Reuse the feature groups for keyed blinks, discrete mouth shapes and optional cutout bone animation. Drive them from explicit game states or authored speech cues. | Produce a short offline blink and mouth-shape strip from a single approved portrait. Check eye clipping, neutral return and consistent identity before exploring runtime animation. [Godot cutout animation](https://docs.godotengine.org/en/stable/tutorials/animation/cutout_animation.html) |

The first shared abstraction should stay small. Use a versioned asset, named anchors, protected layers, allowed local edits and a reproducible export manifest. Let each asset family own its geometry and review gates. Wait for familiar shapes to recur across at least two families before extracting a general editor.
