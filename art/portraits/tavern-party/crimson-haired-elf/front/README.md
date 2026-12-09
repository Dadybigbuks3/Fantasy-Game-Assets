# Crimson-haired elf, front view

The three transparent PNG files are 192 × 192 dialogue exports. Their 96 × 96 versions are ready for display at the original dialogue size. The comparison is composed from the renderer's image files. The [catalog](catalog.json) lists the neutral default and the exact hashes for each dialogue PNG. This pose has its own catalog alongside the original tavern portrait.

- [Neutral PNG](neutral.png)
- [Amused PNG](amused.png)
- [Annoyed PNG](annoyed.png)
- [Detailed SVG exports](detailed-svg-exports.tar.xz)
- [Editable portrait rig and expressions](front-rig.zip)
- [Compact SVG](companion-front.svg) and [Companion recipe](companion-v2.json)

The [portrait utilities](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/tree/47e17fceb4faf7d032d1642eeb7a79d9c870e5e7) traced the approved transparent reference and applied a manually placed front-facing face map. The annoyed preset uses tuned brow, lid, gaze, and mouth corner settings. Import the rig first and the expression JSON second in the editor to recreate the published expressions.

The detailed draft repeated byte for byte. The Companion recipe produced the same compact SVG locally and through the Worker render handler. At 256 px, amused changed 1,392 pixels and annoyed changed 1,390. All changed pixels were inside the face masks or their two-pixel antialiasing margin. Alpha was identical across the full portraits.

![Portrait exports at authoring and dialogue size](expression-comparison.png)
