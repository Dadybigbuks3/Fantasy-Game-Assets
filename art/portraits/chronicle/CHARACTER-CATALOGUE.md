# Character Asset Catalogue & Generation Manifest

**Project Chronicle 1 · Version 1.0 · 9 December 2026**

**Status:** complete production specification, not a claim that new portraits exist. The accompanying JSON contains all **71 planned portrait records**, their exact prompts, references, filenames and checks. No new artwork, repository publication, Chronicle write or deployment was performed to produce this specification.

## Quick scope

| Appearance | Chronicle identity | Core | Adult context | Unique | Total |
|---|---|---:|---:|---:|---:|
| Alpha | `P-ALPHA` | 12 | 6 | 3 | 21 |
| Beta | `P-BETA` | 12 | 6 | 3 | 21 |
| Gamma | `P-GAMMA` | 12 | 6 | 3 | 21 |
| Balthazar | `state.character.id = PC` | 1 | 0 | 0 | 1 |
| Standard clone, helmeted | Shared template; bind the actual speaker separately | 1 | 0 | 0 | 1 |
| Standard clone, unhelmeted | Same template without helmet | 6 | 0 | 0 | 6 |
| **Total** | | | | | **71** |

The neutral image is included in each count: **six neutral masters plus 65 expression variants**. Sizes and file formats are derivatives of those images, not extra expressions. Only portraits are commissioned; full-body reference sheets, scenes, maps, equipment and procedural asset work are outside this first release.

The authoritative party image is included unchanged as [canonical-party.webp](references/canonical-party.webp). The supplied layout example is included as [dialogue-layout.webp](references/dialogue-layout.webp); it establishes the left-image/right-text arrangement, not landscape art or exact pixel dimensions for character portraits.

The twelve-expression set uses `pleased` as the stable key for the originally proposed pleased/happy expression. The six adult-context faces remain non-explicit. `attracted` is the face-focused interpretation of the requested arousal-related expression; it is not an explicit sexual depiction.

## 1. Appearance authority and production method

The project source `Cannonical Character Appearances.webp` is the visual authority for Balthazar, Alpha, Beta, and Gamma. Its breakfast setting, lighting, gestures, and props are not portrait requirements. Preserve the characters depicted in it while adapting them to a common frontal portrait pose. Earlier GitHub portraits and utility exports are candidates, not automatic replacements for this source. Explicit user requirements resolve interpretation: Balthazar has white eyes; Alpha green eyes; Beta blue eyes and spectacles; Gamma violet eyes and the ruby necklace. All three elves are adult women, apparent age eighteen, with mature adult facial proportions.

Approve one neutral master per appearance before deriving expressions. The neutral master is one of the required portraits, not an extra twenty-second elf image. Produce every expression directly from the same approved master. Do not create a chain in which amused becomes the reference for angry and angry becomes the reference for sad: each link can introduce additional drift. Record the actual reference file and its digest, exact prompt, output file, and any disclosed generation settings. A seed or repeated wording does not guarantee identical appearance.

The first release is a static portrait library. It does not depend on the experimental tracing, SVG rig, expression editor, or batch-generation tool. Those tools may later produce replacement candidates that pass the same appearance checks.

## 2. Common visual specification

- **Canvas:** square, transparent background; request a 1024 × 1024 lossless source master when supported. Retain the actual output dimensions. Deliver a 512 × 512 transparent WebP derived from the approved source; a 192 × 192 PNG serves a 96-pixel high-density layout, and a separate 96 × 96 PNG is the native Markdown delivery candidate. Do not call an upscale a higher-detail master.
- **Framing:** a frontal head-and-shoulders portrait extending to the upper chest, with both pointed ears visible for elves. Keep the complete crown, ear tips, and shoulder silhouette inside the canvas with approximately 5% margin. Lower hair and torso may meet the bottom crop deliberately.
- **Alignment:** face centered horizontally, eye line near 38% canvas height, chin near 65%; use these as starting composition targets, then freeze each approved master's actual landmarks. Preserve that approved scale and position across its expression set. Do not distort a character's anatomy to meet a coordinate.
- **Pose:** upright natural posture, level head, gaze generally toward the viewer, shoulders relaxed. No hands, weapons, floating accessories, speed effects, background scenery, captions, or interface borders. A claymore and boots are outside this portrait crop rather than missing character equipment.
- **Art:** polished modern fantasy television anime; restrained line weight, fine hair strands grouped into readable locks, natural adult anatomy, expressive eyes, clean two-level cel shading with limited soft transitions. Match the source's face rendering and material treatment. No chibi proportions, plastic 3D skin, photorealism, or thick Western-comic outlines.
- **Light:** broad soft light from upper viewer-left, gentle neutral fill, modest shadow under chin and hair. Translate the source's warm environmental light into stable local colors; white hair and pale skin should not become pink or gold. No dramatic light change between expressions.
- **Detail priorities:** recognizable face, exact eyes and hair, elf ears, glasses, necklace, and visible clothing. At dialogue size these matter more than microtexture. Clothing remains consistent with the source; the crop and pose emphasize the face.

### Universal master prompt

> Create ONE square transparent head-and-shoulders anime portrait of the specified adult character. Use the supplied authoritative group illustration to reproduce this exact character's facial identity, hair design, complexion, ears, clothing, and identifying accessories. Adapt only the pose: level frontal head, upright relaxed shoulders, gaze toward the viewer. Frame the complete crown and both ear tips with generous padding, upper chest visible, centered face, consistent eye line. Match the reference's polished fantasy television anime linework, natural adult proportions, detailed hair, expressive eyes, and clean cel shading. Use soft upper-left neutral studio light. Show the character alone. Neutral attentive expression, closed relaxed mouth, natural brows. Preserve the character-specific requirements below. Transparent background; no scenery, props, text, watermark, decorative frame, extra person, or exaggerated posing.

Append the appropriate character block below. Attach the actual source image; a filename in prose is not a substitute for supplying the reference.

### Universal expression-edit prompt

> Edit the supplied APPROVED NEUTRAL MASTER of this character. Produce ONE portrait showing [EXPRESSION DIRECTION]. Preserve the same identity, age, head angle, face proportions, ear shape, hairstyle and hairline, eye colors, complexion, outfit, accessories, shoulder position, crop, scale, lighting, transparency, and art treatment. Change only the expression-related features required: eyebrows, lids, gaze, mouth, and small coordinated cheek or jaw changes. Preserve any existing glasses and jewelry; add none. Do not restyle or beautify the face, enlarge the eyes, shorten the chin, repaint the clothes, add symbols, or invent props. Hair and ears should remain fixed. A permitted expression is not permission to change the body pose or appearance. Keep the face clear and readable at small size.

This prompt controls intent; it does not promise pixel-identical unedited regions. Review each output against the master. Facial masks or lossless compositing may provide stronger preservation when the chosen authoring tool actually supports them; never claim they were used when they were not.

## 3. Character-specific master blocks and continuity locks

### Alpha — `P-ALPHA`

> Alpha is the adult red-haired female elf at the LEFT of the supplied group reference. Pale skin; vivid GREEN irises; long pointed ears; long straight crimson-red hair with the same swept fringe, face-framing locks, crown shape, and red-to-shadow palette as the source. Preserve her youthful but unmistakably adult face, slim feminine jaw, and confident direct gaze. Her upper-chest outfit is the source's black crossed cloth combat wraps: copy the visible strap crossings and coverage. She has a curvy adult build, represented only through the natural shoulder and upper-chest crop. Do not add armor, braids, horns, face markings, jewelry, or a new hairstyle. No sword in the portrait. Neutral Alpha should look alert and self-possessed, without a broad grin.

Locks: hair remains crimson rather than orange, pink, or auburn; eyes stay green; black wraps retain their arrangement; ears remain long and exposed. Ordinary pleased or amused expressions can be bolder than her companions' without changing her facial design.

### Beta — `P-BETA`

> Beta is the adult brown-haired female elf wearing glasses to the RIGHT of the officer in the source. Pale skin; BLUE irises; long pointed ears; long straight medium-brown hair, preserving the source's part, fine fringe, and face-framing locks. Reproduce her thin warm-metal round-to-oval spectacles, bridge, lens shape, and scale; both blue eyes remain visible through clear lenses. She wears the reference's mustard gold-orange short-sleeved blouse under dark indigo denim engineer overalls, with the visible shoulder straps and brass buckles intact. Preserve her soft adult face and slightly reserved attentive manner. No hand adjusting her glasses, no tool held near the face, and no oversized reflections. Neutral Beta is thoughtful and quietly engaged rather than frightened or childlike.

Locks: glasses always present with unchanged geometry; no blue-light opaque glare; blouse stays mustard/gold-orange, denim stays indigo. The utility pack is unnecessary in this frontal crop. Intellectual expressions must not turn her into a different, sterner face.

### Gamma — `P-GAMMA`

> Gamma is the adult white-haired female elf at the RIGHT edge of the source. Pale skin; VIOLET/PURPLE irises; long pointed ears; long white-silver hair with the exact source's delicate side-braid or pinned-back detail, loose lengths, and small gold fastening. Keep her composed adult face, graceful jawline, and calm gaze. Her visible dress is ivory silk with gold leaf-like trim and the source's purple accent where the crop includes it. Retain the important RED RUBY pendant in its gold setting centered on the upper chest; frame the crop to show the complete pendant. Match the source neckline and clothing rather than redesigning them. No crown, tiara, additional necklace, or pink hair. Neutral Gamma is poised and attentive, with a closed relaxed mouth.

Locks: hair is intrinsically white-silver, not colored pink by a new lighting scheme; eyes remain violet; ruby is red and centered; clothing ornament stays restrained and matches the source. Her expressions are controlled but still distinct at small size.

### Balthazar — `PC`

> Balthazar is the adult HUMAN male officer at the CENTER-LEFT of the source. Age thirty, pale skin, moderately long medium-brown hair with the same swept part, separated fringe, and volume. Reproduce his handsome adult face and natural masculine jaw. His distinctive irises are WHITE/pale near-white, visibly different from ordinary blue or dark eyes, with enough subtle contour to preserve gaze direction; no supernatural light beams or blank eyeless sockets. He wears the same charcoal-black high-collared officer uniform, precise seams, colored rectangular rank plaque, and visible code-cylinder details as the source. Copy the badge layout instead of inventing a new rank. Neutral expression: calm, attentive, relaxed closed mouth. No smirk, anger, flirtation, or imposed emotional reaction.

Only one Balthazar portrait is commissioned. Its reuse does not authorize the narrator to invent his speech, decisions, gestures, or emotions. Keep it neutral even when narration describes an NPC reacting strongly.

## 4. Shared twelve-expression set for each elf

These are directions for an outwardly visible face, not hidden mental states. Use one slug per expression; aliases belong in the lookup map.

| ID | Required facial direction |
|---|---|
| `neutral` | Relaxed brows, attentive eyes, closed natural mouth; the approved master. |
| `pleased` | Gentle closed smile, slightly lifted cheeks, relaxed eyes; quiet satisfaction. |
| `amused` | Small asymmetric smile, subtly narrowed eyes, one lightly raised brow. |
| `laughing` | Clearly joyful raised cheeks and happy lids; natural open laughing mouth, modest jaw movement. |
| `thoughtful` | Focused eyes, slight brow concentration, closed mouth; no hand or thinking icon. |
| `concerned` | Inner brows lift slightly, lips gently tense, attentive worried gaze. |
| `surprised` | Raised brows, wider eyes, small rounded or parted mouth; no giant eye distortion. |
| `annoyed` | Mild inward brow tension, narrowed eyes, compressed closed mouth. |
| `angry` | Stronger coherent brow and lid tension, firm jaw and mouth; no red aura or veins. |
| `sad` | Slightly raised inner brows, downturned mouth, softened eyes; no compulsory tears. |
| `embarrassed` | Subtle cheek blush, small hesitant smile, slightly averted eyes; head remains level. |
| `determined` | Focused steady gaze, lowered firm brows, compressed confident mouth. |

## 5. Six adult-context expressions for each elf

All remain fully clothed, face-focused and non-explicit. `attracted` is the supported non-explicit interpretation of the requested arousal-related face; no orgasmic expression, panting, drooling, sexual activity, or nudity. Expressions never establish consent or invent intoxication.

| ID | Required facial direction and use |
|---|---|
| `tipsy` | Mild rosy cheeks, relaxed lids, easy slightly crooked smile; use only when mild intoxication is established. |
| `drunk` | More visibly unfocused gaze and loose lopsided grin; coherent adult face, no saliva or caricature. |
| `flirtatious` | Intentional playful eye contact, subtle asymmetric smile, gently lifted brow. |
| `attracted` | Warm blush, softened attentive gaze, restrained shy smile; affectionate attraction without explicit sexual display. |
| `lovestruck` | Open warmth in eyes, small delighted smile, relaxed brows; no hearts or sparkles. |
| `tender` | Gentle attentive eyes and soft closed smile; quiet intimate warmth distinct from excitement. |

## 6. Three additional expressions per elf

| Character | ID | Direction |
|---|---|---|
| Alpha | `bloodlust` | Fierce delighted battle grin with a slight show of teeth, sharp focused green eyes; no blood, gore, glowing pupils, or implied injury. Only use when this visible relish is actually portrayed. |
| Alpha | `mischievous` | Knowing crooked grin, one raised brow, bright conspiratorial eyes; more playful than the shared amused face. |
| Alpha | `triumphant` | Broad proud closed smile, assertive eyes, lifted brows; no head toss or victory hand. |
| Beta | `eureka` | Suddenly brightened eyes, raised brows, small delighted open smile; discovery without lightbulb symbols. |
| Beta | `overthinking` | Concentrated brows, slightly uncertain sideways gaze, tiny tense mouth; analytical worry without infantilization. |
| Beta | `quiet_pride` | Small restrained satisfied smile, softened brows, gently confident eye contact. |
| Gamma | `diplomatic_smile` | Precisely courteous closed smile, composed eyes, relaxed symmetrical brows; the observed social face conveys no secret motive. |
| Gamma | `appraising` | Steady evaluating gaze, subtle single-brow lift, nearly neutral mouth; no visual assertion of hidden plans. |
| Gamma | `unguarded` | Unforced warm smile and softened eyes; genuine visible ease when established, not automatically selected because Balthazar is present. |

## 7. Review gate and total

Check every expression beside its neutral master at full resolution and intended dialogue size, on light and dark backgrounds. Reject changed eye colors, face shape, hairline, glasses, earrings, pendant, outfit crossings, crop, lighting, or missing ears. Check that expressions are distinguishable without their labels. Approve the face first, then readability; a technically valid transparent file can still be an incorrect portrait.

Required unique portraits: **Alpha 21 + Beta 21 + Gamma 21 + Balthazar 1 + helmeted clone 1 + unhelmeted clone 6 = 71**. Lossless masters and multiple delivery sizes are file derivatives, not additional commissioned expressions. The helmeted and unhelmeted clone can share a design lineage, but their selection must follow observed helmet state rather than inferred identity or mood.

## 8. Clone appearance catalogue

The helmeted and unhelmeted entries are two presentations of **one generic adult clone template**, not two new people. Their expression sets do not invent any clone NPCs. Individual campaign names and identities remain distinct.

**Art default:** plain white Phase II armor, without unit colors, tattoos, scars, pauldron or named-character insignia. This is a proposed design choice because the inspected clone person cards do not establish armor phase. It is approved or corrected with the neutral master. Do not write it into every clone's campaign profile automatically.

Official reference sources are [Clone Troopers](https://www.starwars.com/databank/clone-troopers), [Clone Armor](https://www.starwars.com/news/star-wars-inside-intel-clone-armor), and [Jango Fett](https://www.starwars.com/databank/jango-fett). They establish the Jango-derived clone foundation and Phase II helmet reference; the precise anime face and palette are art-direction adaptations. Use official imagery as reference, not as the delivered portrait.

### Unhelmeted clone master — exact prompt

> Create ONE square transparent head-and-shoulders portrait in the same polished hand-drawn fantasy television-anime style as the supplied canonical party illustration. Adapt the official Star Wars clone references into that rendering style; do not copy photorealistic film lighting or the angular 3D television style. Front-facing upright pose, level shoulders, centered head, complete crown with padding, upper chest visible, soft neutral upper-left light, clean cel shading, clear small-size silhouette. One adult male human clone only, no weapon, background, text, watermark or ornamental frame.
>
> An adult Republic clone trooper based on the Jango Fett-derived clone facial foundation: warm medium-tan complexion, short dark military haircut, dark brown eyes, strong brow, broad nose and square jaw, clean-shaven with no invented scars or tattoos. These precise styling choices are proposed art direction derived from the official visual reference, not retrieved campaign appearance facts. Wear plain white Phase II upper chest and shoulder armor over a black undersuit. Neutral professional expression. No helmet in frame, no unit markings, no named-character decorations. Do not substitute Boba Fett, a stormtrooper or Captain Rex.

Approve this adult face first. Derive the remaining five expressions from it using the universal expression-edit prompt.

| Expression key | Facial direction |
|---|---|
| `neutral` | Calm professional neutral expression; closed relaxed mouth and attentive brown eyes. This is the approved master. |
| `attentive` | A focused direct gaze with mildly raised brows and a relaxed closed mouth; listening carefully. |
| `concerned` | A restrained tightening around the eyes with slightly raised inner brows and firm lips; professional concern. |
| `stern` | A firm level gaze, slightly lowered brows and compressed mouth; restrained military seriousness, no rage caricature. |
| `surprised` | Brief raised brows and moderately widened eyes with a very small mouth opening; controlled surprise. |
| `faint_amusement` | A subtle closed half-smile, softened eyes and one barely raised brow; understated dry humor. |

### Helmeted clone master — exact prompt

> Create ONE square transparent head-and-shoulders portrait in the same polished hand-drawn fantasy television-anime style as the supplied canonical party illustration. Adapt the official Star Wars clone references into that rendering style; do not copy photorealistic film lighting or the angular 3D television style. Front-facing upright pose, level shoulders, centered head, complete crown with padding, upper chest visible, soft neutral upper-left light, clean cel shading, clear small-size silhouette. One adult male human clone only, no weapon, background, text, watermark or ornamental frame.
>
> The same standard adult male clone and the same approved shoulder/chest armor arrangement, with a plain white Phase II clone helmet worn. Accurately reproduce the opaque black T-shaped visor, paired lower breath-filter vents and recognizable cheek structure from the official Phase II reference. No face, visible human eyes, facial emotion in the helmet, glowing visor, unit markings, rank decorations or weathering change. Do not substitute Imperial or First Order stormtrooper, Mandalorian or Captain Rex armor. Preserve the approved unhelmeted master armor, lighting, crop and scale while fitting the helmet naturally; then approve and freeze this helmeted master.

There is one helmeted image only. When dialogue is angry or amused behind an opaque helmet, the helmet stays unchanged. Helmet removal must be established by the scene; it must never be used merely to make an expression visible.

## 9. Exact prompt assembly and production order

The companion [Chronicle-Portrait-Manifest-v1.json](Chronicle-Portrait-Manifest-v1.json) is the machine-readable production plan. Every row has a complete `compiledPrompt`; an authoring agent does not need to improvise the core prompt from prose. Required references are separate fields because the actual image bytes must be attached to the generation or edit request. Mentioning a reference filename does not supply that image.

1. Resolve and attach the user-designated canonical party image. For clones, also inspect and supply the official face/helmet references.
2. Generate neutral masters for Alpha, Beta, Gamma, Balthazar and the unhelmeted clone. Generate the helmeted partner from the approved clone armor design and official helmet reference. Each is an individual square output.
3. Show each proposed master at useful size and at dialogue scale. Obtain the user's appearance approval once per new master. Do not silently promote a legacy portrait or experimental SVG export.
4. Store the exact approved source, its checksum, approved reference lineage and prompt. A replacement neutral master starts a new appearance version.
5. Generate all non-neutral expressions directly from that master. Preserve the common crop; change only coordinated facial features. Never use a previous expression as the next expression's source.
6. Review the full set beside the master. Regenerate only failed images from the same master. A sprite sheet may be used for review, but it is not a substitute for individual delivery images.
7. Export each approved portrait as source PNG, transparent 512 WebP, 192 PNG and 96 PNG. Record actual pixel dimensions and hashes. A generation request size is not proof of output size.
8. Publish complete approved character packs using the guide. A character may go live independently once its assigned pack is complete; do not require all 71 to be finished before any useful portrait appears.

The workflow uses the available image-generation/editing tool for new artwork and expression changes. Mechanical export, resizing and lossless packaging may use a supported image-export tool once authorized; they must not redraw the identity or hide a failed generation. If generation returns a different size, retain the true source dimensions and produce labelled delivery derivatives.

### File pattern

`art/portraits/chronicle/characters/<appearance-id>/v001/<expression-id>/` contains `source.png`, `portrait-512.webp`, `portrait-192.png` and `portrait-96.png`. Each approved image therefore has four required file representations; the planned release has **284 such files** plus manifests, prompts and review sheets. The public runtime selects a compact delivery image, not the large source master.

The portrait ID is independent of the speaker's canonical identity. The JSON explicitly binds `P-ALPHA` to `alpha`, for example; it never guesses from a name. Existing `tavern-party` IDs remain aliases/candidates and their old paths are not deleted.

### Per-image provenance

Record appearance version, exact prompt and prompt version, reference IDs and SHA-256 hashes, requested and actual dimensions, generator/tool/model when disclosed, generation date, disclosed seed/settings or null, approval decision, reviewer, source hash, each export's hash and bytes, published commit, and URL verification result. Never invent a seed or model version. Never claim byte-for-byte reproducible generative editing. The approved source bytes and deterministic exports are the reproducible artifacts.

## 10. Complete required-image inventory

All entries below are **planned**. Neither a planned path nor a populated prompt makes an asset available to the narrator. Runtime publication includes only approved, verified images.

| # | Appearance | Expression | Planned asset ID |
|---:|---|---|---|
| 1 | alpha | `neutral` | `alpha.v001.neutral` |
| 2 | alpha | `pleased` | `alpha.v001.pleased` |
| 3 | alpha | `amused` | `alpha.v001.amused` |
| 4 | alpha | `laughing` | `alpha.v001.laughing` |
| 5 | alpha | `thoughtful` | `alpha.v001.thoughtful` |
| 6 | alpha | `concerned` | `alpha.v001.concerned` |
| 7 | alpha | `surprised` | `alpha.v001.surprised` |
| 8 | alpha | `annoyed` | `alpha.v001.annoyed` |
| 9 | alpha | `angry` | `alpha.v001.angry` |
| 10 | alpha | `sad` | `alpha.v001.sad` |
| 11 | alpha | `embarrassed` | `alpha.v001.embarrassed` |
| 12 | alpha | `determined` | `alpha.v001.determined` |
| 13 | alpha | `tipsy` | `alpha.v001.tipsy` |
| 14 | alpha | `drunk` | `alpha.v001.drunk` |
| 15 | alpha | `flirtatious` | `alpha.v001.flirtatious` |
| 16 | alpha | `attracted` | `alpha.v001.attracted` |
| 17 | alpha | `lovestruck` | `alpha.v001.lovestruck` |
| 18 | alpha | `tender` | `alpha.v001.tender` |
| 19 | alpha | `bloodlust` | `alpha.v001.bloodlust` |
| 20 | alpha | `mischievous` | `alpha.v001.mischievous` |
| 21 | alpha | `triumphant` | `alpha.v001.triumphant` |
| 22 | beta | `neutral` | `beta.v001.neutral` |
| 23 | beta | `pleased` | `beta.v001.pleased` |
| 24 | beta | `amused` | `beta.v001.amused` |
| 25 | beta | `laughing` | `beta.v001.laughing` |
| 26 | beta | `thoughtful` | `beta.v001.thoughtful` |
| 27 | beta | `concerned` | `beta.v001.concerned` |
| 28 | beta | `surprised` | `beta.v001.surprised` |
| 29 | beta | `annoyed` | `beta.v001.annoyed` |
| 30 | beta | `angry` | `beta.v001.angry` |
| 31 | beta | `sad` | `beta.v001.sad` |
| 32 | beta | `embarrassed` | `beta.v001.embarrassed` |
| 33 | beta | `determined` | `beta.v001.determined` |
| 34 | beta | `tipsy` | `beta.v001.tipsy` |
| 35 | beta | `drunk` | `beta.v001.drunk` |
| 36 | beta | `flirtatious` | `beta.v001.flirtatious` |
| 37 | beta | `attracted` | `beta.v001.attracted` |
| 38 | beta | `lovestruck` | `beta.v001.lovestruck` |
| 39 | beta | `tender` | `beta.v001.tender` |
| 40 | beta | `eureka` | `beta.v001.eureka` |
| 41 | beta | `overthinking` | `beta.v001.overthinking` |
| 42 | beta | `quiet_pride` | `beta.v001.quiet_pride` |
| 43 | gamma | `neutral` | `gamma.v001.neutral` |
| 44 | gamma | `pleased` | `gamma.v001.pleased` |
| 45 | gamma | `amused` | `gamma.v001.amused` |
| 46 | gamma | `laughing` | `gamma.v001.laughing` |
| 47 | gamma | `thoughtful` | `gamma.v001.thoughtful` |
| 48 | gamma | `concerned` | `gamma.v001.concerned` |
| 49 | gamma | `surprised` | `gamma.v001.surprised` |
| 50 | gamma | `annoyed` | `gamma.v001.annoyed` |
| 51 | gamma | `angry` | `gamma.v001.angry` |
| 52 | gamma | `sad` | `gamma.v001.sad` |
| 53 | gamma | `embarrassed` | `gamma.v001.embarrassed` |
| 54 | gamma | `determined` | `gamma.v001.determined` |
| 55 | gamma | `tipsy` | `gamma.v001.tipsy` |
| 56 | gamma | `drunk` | `gamma.v001.drunk` |
| 57 | gamma | `flirtatious` | `gamma.v001.flirtatious` |
| 58 | gamma | `attracted` | `gamma.v001.attracted` |
| 59 | gamma | `lovestruck` | `gamma.v001.lovestruck` |
| 60 | gamma | `tender` | `gamma.v001.tender` |
| 61 | gamma | `diplomatic_smile` | `gamma.v001.diplomatic_smile` |
| 62 | gamma | `appraising` | `gamma.v001.appraising` |
| 63 | gamma | `unguarded` | `gamma.v001.unguarded` |
| 64 | balthazar | `neutral` | `balthazar.v001.neutral` |
| 65 | clone-standard-unhelmeted | `neutral` | `clone-standard-unhelmeted.v001.neutral` |
| 66 | clone-standard-unhelmeted | `attentive` | `clone-standard-unhelmeted.v001.attentive` |
| 67 | clone-standard-unhelmeted | `concerned` | `clone-standard-unhelmeted.v001.concerned` |
| 68 | clone-standard-unhelmeted | `stern` | `clone-standard-unhelmeted.v001.stern` |
| 69 | clone-standard-unhelmeted | `surprised` | `clone-standard-unhelmeted.v001.surprised` |
| 70 | clone-standard-unhelmeted | `faint_amusement` | `clone-standard-unhelmeted.v001.faint_amusement` |
| 71 | clone-standard-helmeted | `neutral` | `clone-standard-helmeted.v001.neutral` |

## 11. Initial identities and reference provenance

Party mappings were checked against Chronicle campaign `balthazar-sounding-sea`, revision 242 on 9 December 2026. Alpha is `P-ALPHA` (card revision 237), Beta `P-BETA` and Gamma `P-GAMMA` (238). `PC` is the protagonist in `state.character`, not an existing person card; attaching portraits must not create a duplicate. These are observation timestamps, not versions to reuse in future writes.

The clone cards inspected were `P01` Lieutenant Keel, `P03` Corporal Latch, `P04` Sergeant Shim, `P05` Sergeant Brisk and `P06` Chief Torque. They establish separate people and duties; they do not supply an approved common armor portrait. In particular, a watch officer or maintenance specialist must not automatically acquire infantry armor. Bind a matching generic template only when the visible outfit is appropriate, otherwise create an override.

The existing [tavern-party catalog](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/blob/8a08308b05c6fbe6075b77c02d6c9695e4b2f508/art/portraits/tavern-party/catalog.json) and [front-facing Alpha experiment](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/blob/982b527c0970d671d1808722318b62b3c7c04f87/art/portraits/tavern-party/crimson-haired-elf/front/README.md) are prior assets. They are not silently counted as approved members of this new set. Their use requires visual comparison against the user's chosen source and approval of the resulting individual master.

Source image SHA-256: `69996be7123800a6e7ecd2902ee334b106d8951bd459c4b185bcefdc0c2ecf7c`. Layout reference SHA-256: `b68f61c21d1f1fd56f41f42239884e18994a1b877c63c37ac09abfb94711db87`.
