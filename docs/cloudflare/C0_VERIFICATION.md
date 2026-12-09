# C0 verification record

Development version `0.1.1`. Production baseline `0.1.0`. The source branch starts at `ac0cfbe4e75b990592ac799cbcd33dcfc467aae6`. The original source and production configuration were introduced in `c295bc795b43b0228fa72b00bddc73f9105cdf23`.

## Changes and compatibility

- Tightened SVG path separator and coordinate checks and XML text validation. All four existing recipes, their 18 packaged files and the renderer/schema versions reproduce byte for byte.
- Made unapplied JSON edits and last valid renders visible in the workshop. Exports use an applied, valid recipe. The game-scale preview displays at 64 px and isolates SVG clip IDs from the larger preview.
- Preserved seven MCP tools and the existing HTTP asset routes. The legacy GitHub publish route returns 503 even if old credentials exist in an environment. GitHub publishing uses the separate authenticated connector.
- Added clean-install checks, deterministic static compilation, a read-only CI workflow, and an isolated staging deploy command. Production deployment configuration is retained under an explicit filename. The staging entry module exposes only the default Worker handler. The local Workers runtime rejected the scalar `VERSION` export when using the shared Node/Worker module directly.

## Production rollback reference

A read-only production smoke on December 8, 2026 Mountain Time confirmed version `0.1.0`, three templates, schema `1.0.0`, disabled direct publishing and seven discoverable tools. The five static responses exactly matched GitHub's baseline HTML, CSS, app, core and ZIP modules. The production armor left SVG matched the fixture and the ZIP contained its six files. This identifies the tested Git baseline for rebuilding. An authenticated Cloudflare deployment/version ID and proof of which commit was originally deployed still require access to the personal dashboard.

| Probe | Result | Response |
| --- | --- | --- |
| `GET /health` | HTTP 200, v0.1.0 | 758 B |
| `GET /api/templates` | HTTP 200, three templates | 988 B |
| `GET /api/schema` | HTTP 200, schema 1.0.0 | 5,026 B |
| `POST /mcp` initialize / list / validate | HTTP 200 each, seven tools and a valid armor result | 1,240 / 3,685 / 290 B |
| `POST /api/render` armor left | HTTP 200, matched fixture | 1,825 B |
| `POST /api/package.zip` armor | HTTP 200, six files | 14,671 B |

## Test evidence

| Check | Result |
| --- | --- |
| Baseline build and unit suite | 11 passed. Initial `npm ci` identified the missing lockfile. |
| Candidate `npm test` | 38 passed, including independent XML parsing and ZIP extraction, CRC and SHA-256 checks, explicit and mirrored views, rejection cases, and all seven MCP tools. |
| Rebuild and regenerate checked-in examples | All 18 fixture files byte-identical. |
| Candidate HTTP and MCP smoke through a local HTTP socket | 9 passed using the same Worker handler. |
| GitHub Actions on Node 22 | Clean install, lint, build, regeneration check, unit suite and Wrangler dry-run succeeded. Wrangler reported 153.64 KiB uncompressed and 44.40 KiB gzip. [Initial run](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/actions/runs/48192899830) |
| Browser projects | Four passing checks in GitHub Actions: desktop and iPhone-sized portrait/landscape workshop flows, plus all 10 views at 32, 64 and 256 px on desktop. Contact-sheet duplicates intentionally skipped on the two phone projects. |
| Personal staging deployment | Pending verified personal Cloudflare access. The expected staging host returned 404 before deployment. |
| Staging smoke and Workers quota measurements | Pending an actual separate staging deployment. |

The [starter contact sheet](c0-starter-contact-sheet.webp) was rasterized from the committed SVGs and inspected at all three sizes. Directional silhouettes held up at 64 px. Fine sword runes and small armor decoration fade at 32 px. The C0 candidate preserves the source artwork.

Observed local ZIP timings through the Node 24 Worker handler, over 20 iterations after warm-up. This measures local wall time including hashing and ZIP assembly.

| Recipe | JSON request | ZIP | p50 | p95 |
| --- | ---: | ---: | ---: | ---: |
| Orc female starter armor | 608 B | 14,556 B | 1.22 ms | 2.03 ms |
| Armor with 384 path shapes | 42,629 B | 166,452 B | 6.55 ms | 9.50 ms |

Production changes, paid services, private publishing credentials and Chronicle capabilities are excluded from this candidate.

## C1 handoff

After the C0 staging gate passes, work on one C1 branch. Extract shared geometry, validation and rendering with compatibility exports from `src/core.mjs`. Add a versioned category/family registry and a migration from schema `1.0.0`. Preserve legacy recipe, SVG and manifest bytes when rendered with the legacy versions. Add an original anime-cel style profile, deterministic semantic layers, directional anchor transforms, clipping, decal zones and explicit asymmetry on sword and chest armor. Add internal scene positioning, scale, depth and fixed camera primitives with no public scene endpoint. Define icon, portrait, world sprite and illustration size profiles. Verify two family categories, both armor gender labels and all directional fixtures before requesting review.
