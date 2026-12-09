# C1 versioned asset contracts

C1 is developed on a branch based on the verified C0 source. The hosted personal staging gate remains open. The existing workshop and draft creation continue to use recipe schema `1.0.0`.

## Asset recipes

Import `migrateAssetV1`, `validateAssetV2`, `renderAssetV2` and `packageAssetV2` from `src/asset-v2.mjs`. Family, style and size lookups live in `src/registry.mjs`. The browser, Worker and local modules share the same geometry factories, family drawings and geometry validation. The legacy `src/core.mjs` entrypoint still emits the original recipe, manifest and SVG bytes.

| Field | Version 2 contract |
| --- | --- |
| `schemaVersion` | `2.0.0`. Migration is explicit and returns a new recipe. |
| `kind` and `family` | Weapon or armor, with a pinned `{id, version}`. The sword, mace and chest armor start at family version `1.0.0` and retain distinct parameter schemas. |
| `identity` | Explicit human, elf, dwarf or orc. Fitted armor requires male or female. Weapon recipes omit gender. |
| `style` and `palette` | Pin `{profile, version}`. `legacy-cel` preserves original paint and stroke widths. `anime-cel-01` uses a darker outline, crisp highlights and a thinner stroke. A recipe can override hex palette tokens. |
| `views` | Each view uses template or custom mode, semantic layers, optional socket overrides and optional rectangle decal zones in a 256-unit coordinate space. |
| `sizeProfile` | Inventory icon 64 × 64, world sprite 128 × 128, portrait 256 × 256. Output dimensions set SVG presentation size while the logical canvas stays fixed. |

The compiler orders layers back to front as body, clothes, foreground equipment, hair, decals, occlusion and effects. Layers with the same role keep their input order. A decal layer names a zone for its own view and is clipped to that rectangle. Sword front has a guard emblem zone. Armor front has a chest emblem zone. Per-view metadata can define further zones and sockets.

Chest armor uses front, side and back views. In the absence of a left definition, it mirrors the side around x = 128 and reflects authored sockets and decal rectangles in the manifest. Mark a side layer as `asymmetric: true` to require an independent left definition. For an explicit left definition the authored layers, zones and sockets are already in left-view coordinates. In template mode the compiler mirrors the family silhouette behind those authored layers.

Migration retains the exact palette, named identity, parameters, seed, view data and authored layer order. It pins `legacy-cel` and assigns existing authored layers the foreground equipment role. Version 2 packages have their own manifest, presentation dimensions and metadata. Preserve a v1 recipe to reproduce its original package byte for byte.

### HTTP and MCP

`GET /api/schema?version=2.0.0` returns the version 2 authoring schema. The existing validate, render, package and ZIP routes and corresponding MCP tools choose the compiler from the recipe's `schemaVersion`. Default schema, template and draft requests continue to return version 1 data. The workshop's form editor continues to use v1. Use the versioned modules or the existing API to compile v2 recipes during this phase.

## Internal composition

`renderScene(scene, assets)` in `src/scene.mjs` accepts a `scene/1.0.0` descriptor and a bounded map of version 2 assets. It accepts up to four instances, with explicit views, placement, scale and depth. Optional sockets align an asset point to the instance position. The renderer picks a fixed camera and backdrop from allowlists, draws at 768 × 512, and namespaces each instance's clips. Equal-depth instances keep their input order. Scene data stays inside this local module. No scene route, MCP scene tool, storage or Chronicle state processing has been added.

## Review fixtures

- [Sword recipe](../../tests/fixtures/v2/sword-definition.json) and [manifest](../../tests/fixtures/v2/sword-manifest.json)
- [Armor recipe](../../tests/fixtures/v2/armor-definition.json) and [manifest](../../tests/fixtures/v2/armor-manifest.json)
- [Composed SVG](../../tests/fixtures/v2/scene.svg)

Run `node scripts/generate-v2-fixtures.mjs` to reproduce the version 2 fixtures and scene. The C1 tests cover migration of all four v1 starters, legacy byte equality, both v2 asset categories, actual clipping, mirrored and explicit left views, profile dimensions, composition and invalid inputs. The CI workflow also verifies the existing workshop on desktop and phone-sized viewports against a local Worker.
