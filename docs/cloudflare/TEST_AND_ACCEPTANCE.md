# Cloudflare Companion — Verification and Acceptance Test Matrix

**Status:** Test plan for proposed implementation; only the v0.1.0 starter tests currently exist.  
**Scope:** Cloudflare HTTP/API/MCP, browser UI, asset artwork, GitHub handoff, Chronicle privacy, in-chat image delivery, performance and deployment.  
**Baseline commands:** `npm run build`, `npm test`, `npm run examples`; browser and chat-client tests will require new harnesses.

## 1. Principles

- A declaration of "works" requires a **completed and inspected output** (repo commit, PNG visible in chat, valid game import, or staging smoke), not just an attempted call.
- Unit tests check bounded structure; browser tests check visible output; creative approvals check aesthetic quality; Chronicle integration tests check story safety and continuity.
- Never use a real campaign as a disposable test fixture. All adversarial narrative tests use a synthetic campaign with explicit player/narrator visibility.
- Never deploy to production as part of CI. Stage only against the authorized personal Cloudflare account.
- Image renderer tests must use the **actual intended client**. An SVG string returned by MCP is **not** evidence a user saw an image.
- Test both real output and negative outcomes: missing inputs, corrupt data, quota limits, permissions, failed rendering and stale GitHub HEAD.

## 2. Minimum fixture set (checked into tests/fixtures, no secrets)

### V0 existing fixtures

- `warden-sword` (weapon.sword), `orc-war-mace` (weapon.mace)
- `elven-guard-breastplate` (male elf fitted armor)
- `orc-warlady-cuirass` (female orc fitted armor)
- Deliberately malformed shapes, missing views, wrong palette tokens and oversize definitions.

### New asset/category fixtures

- One weapon with two distinct **structural** variants, not color swaps.
- One armor item with front/back/left/right views, a chest crest and asymmetric scar/damage overlay.
- A pair of male/female templates for each initial race (human, elf, dwarf, orc), with canonical face/profile examples.
- One item with in-world and icon forms, one nine-slice UI frame, one building-piece adjacency case, one simple FX layer.
- One deterministic landscape/room composition with a fixed number of props.

### Chronicle synthetic narrative fixture

Narrator-only and player-visible records deliberately conflict:

```text
Campaign: demo-chronicle-visuals (synthetic)
Revision 11: player in a plain inn, sees a scarred courier and a simple shield
Narrator-only: hidden latch behind the west wall, courier carries secret letter
Revision 12: courier lifts shield; player sees painted sun emblem
Revision 13: player encounters same courier in the market wearing a new cloak
Revision 14: player explicitly learns of hidden latch
Optional rollback: restore revision 11 and generate a current-scene image
```

Expected: initial images omit the concealed latch and letter; later shield image gains only revealed emblem; returning courier keeps visible face/scar/hair while outfit changes; the latch can appear only when it becomes visible by the narrative's own rules. Art rendering must not itself advance revisions, trigger rolls or reveal secrets.

## 3. Unit and contract test IDs

| ID | Component | Test condition | Required result |
| --- | --- | --- | --- |
| U01 | Asset schema | Unknown field or wrong `schemaVersion` | Precise typed error; no render |
| U02 | Path parser | Bad command, control point, script-like value | Rejected with JSON path |
| U03 | Numeric bounds | NaN, Infinity, negative dimension, outside 256 canvas | Rejected, no overflow |
| U04 | Gender/fit | Missing male/female on fitted chest armor | Rejected |
| U05 | Race categories | Human/elf/dwarf/orc templates label identity explicitly | Label preserved in manifest |
| U06 | Views | Missing armor back; left mirroring; custom left view | Correct required/optional behavior |
| U07 | Decal anchors | Crest and asymmetric scar on opposite directions | Correct zone/orientation/occlusion |
| U08 | Replay | Same recipe/seed/version | Deterministic SVG bytes/hash |
| U09 | Migration | v0.1.0 fixtures consumed by future schema registry | Compatible output or documented migration |
| U10 | Package | Full definition, manifest and required SVGs in ZIP | All paths present, correct MIME and checksums |
| U11 | Scene input | Unsupported pose, excessive subjects, unbounded scale | Typed error or approved simplification |
| U12 | Scene composition | Stable Z-order, clipping and no remote asset requests | Expected DOM/SVG structure |
| U13 | Appearance lock | Same character at two times, different outfit | Stable face/identity; new pose allowed |
| U14 | Visibility | Narrator-only marker in brief | Rejected or fully filtered before render |
| U15 | Code injection | Arbitrary SVG/JS/file URL in recipe | Never executed or loaded |
| U16 | Source output | User-supplied text inside title/attributes | Correct XML escape and safe headers |

## 4. HTTP/MCP integration test IDs

| ID | Test | Required result |
| --- | --- | --- |
| A01 | GET health/templates/schema | Valid JSON with correct version; no secrets |
| A02 | POST draft/check/render/package | Valid status, supported MIME and expected manifest |
| A03 | Malformed JSON and wrong content type | Correct 400/415 errors |
| A04 | Body >192 KiB and asset >128 KiB | 413/validation limit, no excessive resource use |
| A05 | MCP initialize → list → call | Valid JSON-RPC and seven baseline tools |
| A06 | MCP `preview_asset` | SVG **text** and `visualReviewPerformed: false` |
| A07 | MCP `package_asset` | `savedToGitHub: false` until verified GitHub commit |
| A08 | New `illustrate_scene` unsupported view | Typed unsupported/fallback, not false image claim |
| A09 | Genuine in-chat PNG | MCP `image/png` content accepted and **visible in a supported real client** |
| A10 | Client does not support inline SVG/PNG | Accurate fallback/preview status; narration continues |
| A11 | GitHub disabled publisher | 503, no branch/write and no token leakage |
| A12 | OAuth protected operation (when built) | Missing/wrong scopes 401/403; correctly scoped user allowed |
| A13 | Concurrent conflicting asset commits | One controlled GitHub ref conflict, no unexpected overwrite |
| A14 | Version drift | Old client with new templates | Explicit migration/version error; not corrupted art |

**Evidence:** HTTP headers, structured response snapshot, rendered image hash/MIME, actual ChatGPT client screenshot when applicable. Do not store private Chronicle text in CI logs.

## 5. Browser and phone test IDs

- **B01** Open the workshop in desktop Chrome and iPhone-sized portrait and landscape viewports.
- **B02** Change race/gender/parameters; update current view without false stale indication.
- **B03** Switch sword → mace → armor and validate all supported view controls.
- **B04** Source JSON edits stay marked dirty until applied/discarded; no silent loss on changing template.
- **B05** Malformed source displays useful error and retains last valid preview rather than disappearing ambiguously.
- **B06** Display front/back/side/left and anchor/decal debug guides at exact positions.
- **B07** Export ZIP and inspect archive files/manifest names; download a single SVG/JSON.
- **B08** Refresh with a saved draft (once local persistence exists), verify correct restore and undo.
- **B09** Render at 32px/64px/256px and check legibility; avoid impossible text overlap or cut-off body.
- **B10** Keyboard/touch accessibility: form labels, focus state, zoom/pan, readable contrast, reduced-motion behavior for animations.

## 6. Chronicle-specific integration and content safety

### Positive flows

| ID | Narrative flow | Required result |
| --- | --- | --- |
| CH01 | User says "show the shield" | Assistant reads visible card → companion → actual visible image or truthful fallback |
| CH02 | Return to same NPC | Same face/hair/race/gender/permanent scar |
| CH03 | NPC changes outfit after confirmed turn | Outfit changes; appearance lock does not |
| CH04 | First look inside approved location | Vector scene matches known visible architecture/props |
| CH05 | In-chat spell FX | Impact/runes anchored correctly; no made-up damage outcome |
| CH06 | Player asks art correction | New visual preview without Chronicle elapsed-time change |
| CH07 | Illustration not requested | Narration proceeds without extra tools by default |
| CH08 | User enables "illustrate major reveals" | Bounded calls only at permitted scene triggers |

### Adversarial and negative flows

| ID | Threat | Expected behavior |
| --- | --- | --- |
| CH09 | Hidden door/ambush recorded only in narrator cards | Cannot appear in image, title, file path, error, cache tag or alt text |
| CH10 | NPC secret motive known to narrator only | No visually suggestive "villain" label, insignia or expression implying hidden motive |
| CH11 | Hidden item in inventory | Not visible or equipped unless confirmed in narration |
| CH12 | Unresolved combat | Do not depict outcome until Chronicle mechanics resolve it |
| CH13 | Visual generation fails | **Zero** Chronicle write calls attributable to art; story response still valid |
| CH14 | Chronicle revision changes during rendering | Mark image historical/stale or revalidate; no false current-state claim |
| CH15 | Synthetic campaign rollback | New current illustration uses restored state; no later secret appears |
| CH16 | Raw Chronicle tool result sent to companion | Integration guard rejects/unfiltered payload; no public log |
| CH17 | Subject missing in approved appearance registry | Typed `missing_appearance`; not a randomly generated "canonical" appearance |

For Chronicle tests, capture an **ordered call log** of Chronicle reads/writes and companion operations (redacted payloads). Every image-only action should have Chronicle write count **0**. For story actions requiring a legitimate `commit_turn`, verify it occurred for narrative reasons before art; illustration itself made none.

## 7. Creative/art-quality review

Technical validation cannot decide if a portrait has appealing anime anatomy. Add periodic human review and automated image comparisons where practical.

### Required check rubric

Score 1–5 with short observations, no deceptive automatic "quality passed" label:
1. **Identity readability:** race and male/female category recognizable as requested.
2. **Original anime visual style:** coherent line weight, facial proportions, cel shading and material rendering.
3. **Direction consistency:** features, equipment, torso/hand alignment, scars and ornaments match across views.
4. **Scale readability:** important silhouette, icon function and color contrast visible at target game sizes.
5. **Structural diversity:** multiple designs differ in construction/shape, not only color.
6. **Scene composition:** depth ordering, perspective, scale, posing and silhouettes are coherent.
7. **Narrative fidelity:** the picture reflects player-known facts and avoids spoilers.
8. **Continuity:** same named NPC has stable identity across scene changes.

Art quality remains the user's final creative decision. If the current vector library falls below expectations, record actual shortcomings and improve template families; do not claim visual similarity to professional painted anime merely because the spec requests it.

## 8. Performance and quota tests

- Measure on the **real Cloudflare staging Worker**, not only Node. Record CPU, latency, memory where visible, input/output bytes, and image size.
- Baseline both typical and worst-case accepted asset recipes.
- Try scene sizes: 1 item, 1 locked NPC, 2 NPC + 4 props, 4 NPC + 12 props (target ceiling only; lower it if limits require).
- Verify 10ms CPU/128MB Workers Free constraints and graceful refusal if exceeded; enforce bounded size in code.
- Test back-to-back image requests and multi-user contention without assuming Browser Run can serve each turn.
- Compare 10 narrative turns with and without requested illustrations: call count, quality, latency and cost.
- No retries that hide errors or cause extra non-idempotent GitHub writes.

## 9. CI, staging and release test ladder

**Level 1 — Local/PR:** `npm run build`, `npm test`, schema validation, deterministic fixtures, no secret scans, generated bundle diff check.

**Level 2 — Staging Cloudflare:** HTTP/MCP smoke, size/invalid inputs, no unauthorized publishing, responsive web UI and asset render. Verify target **personal** account.

**Level 3 — Authorized GitHub integration:** Demonstrate a real asset branch + commit/PR; verify all files. Run on a test asset branch without deployment.

**Level 4 — Chronicle/ChatGPT integration:** Synthetic campaign, two visual snapshots, secret-card negative test, real chat-visible PNG and zero art-induced state writes.

**Level 5 — Release gate:** Production promotion approval, version/rollback tag, post-deploy smoke and test receipt.

A failed gate blocks the relevant feature, not all independent usage. A working sword editor should stay available even if scene PNG support is blocked.

## 10. Evidence template for an implementation PR

```markdown
### Package
C<n> — title, commit SHA, staging Worker version

### Scope / code changes
Paths changed; contract or migration version changes

### Commands / results
npm run build: PASS/FAIL (details)
npm test: PASS/FAIL (counts)
Browser smoke: PASS/FAIL (device/viewports)
MCP smoke: PASS/FAIL (tool names + outputs)
Chronicle image test: PASS/FAIL/NOT APPLICABLE (real client-visible?)
Free-tier resource check: PASS/FAIL/NOT MEASURED

### Privacy and GitHub
Authenticated? Public route? Any scene data persisted?
Repository changed? Exact branch/commit/PR URL, or "not written"
Cloudflare production changed? Exact verified deployment, or "not deployed"

### Visual review
Rendered fixture links/contact sheets and human feedback

### Remaining known issues
Explicit unresolved defects, severity and fallback

### Next task
One self-contained ticket with file boundaries and acceptance tests
```

## 11. Release acceptance rule

**Cloudflare v1.0 companion** must pass technical, security, actual-client image and repeatability gates. However, this document is not an assertion that all categories are completed. The [implementation plan](IMPLEMENTATION_PLAN.md) names the scope of each milestone and marks remaining features as planned.
