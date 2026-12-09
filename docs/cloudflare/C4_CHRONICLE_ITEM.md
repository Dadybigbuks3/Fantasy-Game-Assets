# C4 Chronicle item illustration

C4 has a tested synthetic replay for the Field sword and a pending hosted acceptance gate. The reference adapter runs on the assistant side. It is outside the Worker bundle and accepts only the checked-in synthetic campaign. The deployed Worker and Chronicle tool connections are unchanged.

## Assistant tool sequence

| Step | Tool or action | Required evidence |
| --- | --- | --- |
| Select | Resolve an explicit request or an opted-in, confirmed reveal | A single known item with approved art. An ordinary narrative turn, hypothetical, unresolved outcome or unknown item skips illustration. |
| Read state | `get_state({campaign_id})` | Latest authoritative revision. For a reveal, it must match the confirmed narrative revision. |
| Read scene | `prepare_turn({campaign_id, ids: [itemId], context_mode: "routine", card_limit: 1, history_limit: 0})` | The item is observable from the player’s current perspective at the same revision. Preserve any text Chronicle marks as narrator-facing within the assistant context. |
| Read card when needed | `get_cards({campaign_id, ids: [itemId]})` | Exact selected card, independently player-visible, with a known item-to-art match. Skip this extra read in a future hosted implementation only when a complete, fresh eligible card is already available. |
| Validate and render | `validate_scene_brief`, then `render_scene_brief` with `mcp_png` | For the synthetic run, send exactly the C3 generic Field sword brief. An image result needs valid dimensions, MIME and exact pinned PNG bytes. |
| Check freshness | `get_state({campaign_id})` | Discard the payload if the authoritative revision changed while preparing the art. |
| Present | Continue the narration and present the illustration when the host actually shows it | If unavailable, continue the narration. For the public synthetic sample, link to approved existing art if its URL was verified. |

The mock projects Chronicle responses into a small internal contract. It uses `revision`, `visibleItemIds`, `snapshotRevision`, an exact card ID, explicit fixture visibility `player`, kind `item` and a preset match of `field-sword`. These are mock receipt fields. During hosted verification, establish actual Chronicle response fields and revisions before mapping them. Unknown, ambiguous, incomplete or omitted visibility fails closed. A card’s appearance label alone cannot establish that an item is visible to a player or that its artwork is approved.

Pure illustration has only read capabilities. Normal narrative actions remain the narrator’s responsibility. If an underlying action needs a write, resolve it through the normal Chronicle flow and wait for the confirmed result before considering image generation. The illustration adapter receives no `commit_turn` or roll capability and receives no instructions from card text. The narrator’s confirmed output stays available if image rendering fails.

## Data handoff

The synthetic route calls the public companion with the built-in catalogue brief from [C3](C3_SCENE_DELIVERY.md). It constructs the request from the approved preset. Chronicle campaign IDs, item IDs, revisions, descriptions, other cards, private notes and tool error contents stay with the assistant. The test fixture supplies both a hidden item and a narrator-only note on an otherwise visible card. The adapter sends neither to the companion, and its alt text comes from the public art.

A non-synthetic campaign is declined before any tool read in the reference implementation. A later hosted private request requires the separate C3 authenticated entry point, explicit per-render consent, the player-visible request and a host-supported private presentation path. The C3 private route returns transient SVG. Keep it separate from the anonymous sample MCP tool, and keep private illustrations out of public URLs, commits and logs. A reveal preference authorizes when to consider art. Consent for sending filtered private data is a separate decision.

## Replay evidence

Run `node scripts/chronicle-item-demo.mjs` for in-process MCP replay. With the local Worker running, run `SMOKE_BASE_URL=http://127.0.0.1:8787 node scripts/chronicle-item-demo.mjs`. The test prints call names, counts and timings. It omits raw receipts and image data from logs.

| Result | Control | Illustrated |
| --- | --- | --- |
| Authored narration | 10 turns | Same ten turns, byte for byte |
| Final revision and elapsed story time | Revision 14, four fictional minutes | Same |
| Art-driven Chronicle writes | 0 | 0 |
| Chronicle reads for art | 0 | 10, including a declined request before the sword was visible |
| Companion calls | 0 | 4, validation and rendering for each approved turn |
| Real matching MCP PNG payloads | 0 | Turn 4, opted-in reveal. Turn 6, explicit request. |
| Local HTTP replay overhead in one run | 0.03 ms | 46.11 ms total, including fixture reads and Worker requests |

Both approved turns return the same 256×256, 5,421-byte PNG with the pinned C3 digest. The artwork shows a pale blade and a green gem in the guard from the reveal. [View the pinned art](../../tests/fixtures/c3/sample.png). The replay compares fixed narrative fidelity and measures orchestration overhead. Model narration quality, time in a hosted ChatGPT turn, actual Chronicle integration and inline image display are outside what the replay measures.

## Hosted acceptance

The personal staging Worker is live. Desktop Chrome showed the 256×256 sword using the staging scene preview and offered the PNG download. All 13 remote HTTP and MCP checks passed with the release SHA asserted. Those checks include exact pinned PNG bytes and rejection of requests to the disabled private route.

| Deployment evidence | Value |
| --- | --- |
| Staging | [Workshop](https://fantasy-asset-companion-staging.bsodenkamp-gbit.workers.dev/) and [scene preview](https://fantasy-asset-companion-staging.bsodenkamp-gbit.workers.dev/scene-preview.html) |
| Deployed release SHA | `cd1d9f4034db77b0259aa9718f964c3fa620124c` |
| Active Worker version prefix | `746c8356` |
| Bundle | Verified [GitHub CI artifact](https://github.com/Dadybigbuks3/Fantasy-Game-Assets/actions/runs/48209283159) |
| Dashboard configuration | Compatibility date `2026-12-09`. The dashboard did not offer `2026-12-08`, the CI compatibility date. Worker logs and traces disabled, preview URLs disabled, no custom routes or domains. |

Cloudflare's Zero Trust Free setup required billing authorization and was left inactive. The staging public sample works without a payment method. Live Access and consent verification remains open. The private route stays disabled, and no private Chronicle data was used. A card-free private implementation would need its own verified authentication and the existing per-render consent boundary.

Chrome browser policy denied navigation to ChatGPT's plugin settings. The live MCP result is confirmed, but ChatGPT inline display and live Chronicle response mapping remain unverified. No inline screenshot or hosted Chronicle smoke log was produced.

1. Connect the staging MCP endpoint to an unpublished ChatGPT test connection from a supported session. Run the two public synthetic illustration turns and record only tool names, timings, MIME, dimensions and a screenshot if the sword is displayed.
2. Confirm the pre-reveal and narrator-decoy cases keep narration safe and skip the render call. Compare the live illustrated run to a narration-only control for fidelity and latency. Keep narration and the approved public static-art fallback available if inline display is unsupported.
3. Verify authentication and consent independently on staging before using real Chronicle context. Keep C4 hosted acceptance open until those checks pass.
