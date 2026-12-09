# Chronicle dialogue portrait catalogue

This collection supplies recurring dialogue portraits to Campaign Chronicle. It is independent of Fantasy Asset Companion's experimental generation and expression tools.

## Current release

The bootstrap release registers Balthazar, Alpha, Beta and Gamma by their existing campaign and character IDs, plus two unbound generic clone appearance templates. All artwork is **planned**. No portrait, neutral master, placeholder or clone-to-person binding is represented as approved or available.

- Production target: **71 distinct portraits** (21 for each elf, one for Balthazar, one helmeted clone, six unhelmeted clone expressions).
- Runtime entrypoint: `art/portraits/chronicle/catalog.json` on `portraits/published`.
- Generation queue and exact appearance/expression prompts: [production-plan.json](production-plan.json).
- Character design specification: [CHARACTER-CATALOGUE.md](CHARACTER-CATALOGUE.md).
- Art direction, approvals, new-character and publication workflow: [STYLE-AND-WORKFLOW.md](STYLE-AND-WORKFLOW.md).
- Narrator project instructions: [PROJECT-INSTRUCTIONS.md](PROJECT-INSTRUCTIONS.md).
- Runtime wire contract and publication steps: [RUNTIME-CONTRACT.md](RUNTIME-CONTRACT.md).

The two long-form specifications preserve the original design proposal. The runtime contract records the implemented field names and is authoritative for integration details. Artwork remains pending independently of service deployment.

## How a new character appears during play

Resolve the correct campaign and stable character ID. Fill missing visual details in Chronicle before generation, using a narrow zero-time appearance update. Generate a neutral master using the authoritative reference and locked brief, obtain the user's approval, then complete the assigned expression pack and visual QA. Publish the image files and immutable manifest first; activate their commit through `catalog.json` second.

The next successful Chronicle visual refresh can discover that binding without a character-card revision change or a service deployment. Ordinary Chronicle context and save responses carry visual information. A speaking turn with no ordinary service call needs one read-only visual refresh. Images never create fictional events or inferred feelings.

Use approved URLs from the response for a portrait on the left of **each contiguous speaking block**, with speaker name and selectable dialogue on the right. Repeat the portrait when a speaker returns. Choose only a scene-established visible expression. Missing expressions use the same person's neutral; missing artwork preserves readable dialogue and the existing presentation until a placeholder is approved.

Balthazar always uses his neutral image. Opaque clone helmets always use their one neutral image. Generic clone templates are not identities: never bind a named soldier to one merely because the character is a clone. Confirm visible attire and any individual features first.

## Publication boundary

Only player-visible visual metadata belongs in this public catalogue. Never copy complete narrator cards, private motives, concealed identities, credentials, campaign saves or operational secrets into this repository. Keep artwork changes on portrait branches; do not alter the application on `main` as a side effect.
