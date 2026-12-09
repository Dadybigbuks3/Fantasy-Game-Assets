# Cloudflare Companion — Security, Deployment and Operations

**Status:** Specification for future changes; current v0.1.0 public stateless app remains deployed.  
**Scope:** Threat model, authentication, storage, GitHub publishing, operational limits, staging, rollback and recovery.  
**Owner boundary:** Deploy only into the user's verified **personal** Cloudflare account/Worker, never an unrelated organization account.

## 1. Security posture at baseline

The current companion handles anonymous public SVG creation and validation. It has no standard user login, no durable draft sessions, and no active direct GitHub publishing when `GITHUB_TOKEN`, `GITHUB_REPOSITORY` and `PUBLISH_TOKEN` are absent. The GitHub repository `Dadybigbuks3/Fantasy-Game-Assets` is public by the owner's preference.

The server accepts declared JSON, checks a request maximum of **192 KiB** and accepts structured SVG primitives through a bounded source compiler. Existing XML escaping and response headers are useful defense-in-depth, **not a substitute for a formal attack test**. Every new renderer, cache, user session or external integration must be evaluated as an additional attack surface.

**Never use or store credentials pasted in chat** to automate Cloudflare/GitHub operations. Use verified user-authorized connectors or official sign-in/OAuth flows. No passwords, tokens or private campaign data may enter the public repo.

## 2. Threat model

| Threat / asset at risk | Typical failure | Required control |
| --- | --- | --- |
| Untrusted GPT-authored shapes | Script/external reference smuggled into SVG | Parse allowlisted geometry, numeric bounds, no arbitrary XML/CSS/HTML, escape text and attributes |
| Hostile public requests | CPU/memory exhaustion, massive scenes or repeated raster jobs | Size/shape/depth/pixel quotas, request rate limits, timeouts and graceful refusal |
| Public asset URL | Guessable spoilers, session images or sensitive metadata | No private Chronicle images at public guessable URLs; short-lived authorized resources only after auth |
| Chronicle hidden cards | Secret plot revelation through image, URL, manifest or logs | Narrator-side visible-only filtering, no direct Chronicle token, synthetic spoiler fixtures |
| GitHub credentials | Token theft or malicious code push | Server-side OAuth/GitHub App only, narrow per-repo scopes, no frontend token, branch/PR review |
| Cross-account Cloudflare write | Changes to unrelated company Worker | Verify exact account/Worker/route before every deployment; staging first |
| User-loaded SVG/image | Malicious image, remote request, CSS or accessibility injection | Isolate SVG processing, strict CSP, forbid external fetch/references/scripts/fonts |
| Untrusted repository content | README/asset recipe prompt injection | Treat file content as data, follow only user/system-authorized actions, never execute README commands blindly |
| Rendering dependency | Supply-chain vulnerabilities or nondeterministic output | Pin renderer/tool versions; scan; reproducible fixtures; no runtime remote script import |
| Accidental public publishing | Campaign-specific private content committed | Classify assets before commit; deny narrator/campaign data by default; explicit publish approval |
| Long-lived cache | Inference of character identity/story details | Opaque scoped identifiers, short TTL, no public campaign ID, clear-on-demand retention controls |
| Multi-tenant draft editing | One client reads another user's draft | No server persistence in MVP; if added, secure per-user isolation and object auth checks |

### Content validation rules

- JSON plain objects only, max nesting and shape count, explicit numeric finite bounds; no `NaN`, Infinity, negative dimensions or unbounded loops.
- SVG shapes are emitted from a fixed compiler; forbid untrusted `<script>`, `foreignObject`, links, CSS imports, data/javascript URLs, external images, event attributes and user-supplied filter markup.
- Ensure path parsing is actually complete and cannot confuse control points with commands; test polyline/rect/circle edges and XML escaping.
- Inspect every dynamic string used for a filename, JSON pointer, SVG title, element ID, error response, content-disposition and gallery label.
- Check the renderer's CPU, memory and output size independently of JSON input size; a tiny recursive scene request can be expensive.
- Validate per-view and per-instance anchors; asymmetrical decals should not accidentally mirror across cheeks or arms.
- Treat imported GitHub definitions as untrusted until they pass schema/version/compatibility checks.

## 3. Authorization model and releases

### Initial phases (C0–C2)

Read-only, anonymous template listing can remain public if it contains no private information. Public validation/drafting may remain available with strict rate limits and no storage. **Do not** add GitHub write, private appearance registry lookup or campaign-scene caching to anonymous endpoints.

Preferred GitHub workflow: the GPT or Codex session has its own user-approved GitHub connector. Companion `package_asset` returns all files and hashes; the connector creates a feature branch and (where appropriate) PR. Verify the **actual** commit before reporting success.

### Scoped authenticated operations (C3+)

Adopt an official Cloudflare-hosted OAuth flow or equivalent authorization layer for private resources. Cloudflare documents an authorization Worker and an MCP resource Worker using Workers OAuth Provider, plus scopes and token validation.

Suggested scope classes (proposed):
- `art:read`: read public templates or your permitted private appearance settings.
- `art:render`: submit non-public transient illustration briefs.
- `art:store`: save user-scoped draft or private preview (only if storage exists).
- `github:prepare`: create a commit plan without changing GitHub.
- `github:publish`: create a branch/PR after explicit permission in the tool interaction.

Scopes cannot substitute for per-resource permissions. Verify caller identity, project/repo allowlist, exact branch, required review and expected Git SHA. Do not implement a token-in-query-string shortcut. If using a GitHub App, choose least-privilege repository-content/PR permissions and store installation credentials as private secret bindings, never browser state.

### Direct publisher: security work required

The v0.1.0 `/api/github/publish` used a server-side GitHub token, a shared bearer credential and a base SHA to create a branch. The C0 candidate removes the write implementation and retains a 503 response at the original route. The legacy browser also lacked the credential and base SHA the path required. Continue to use connector handoff. Any future direct publisher requires:
1. Authorization tied to an identifiable user and one explicitly selected repository, not shared unscoped bearer knowledge.
2. Anti-CSRF/Origin rules appropriate to the final authentication mode; verify OAuth redirect/client metadata and session binding.
3. One-time/idempotent publishing IDs; record expected branch/ref SHA; reject collisions rather than overwriting.
4. Per-asset content checks and classification; no public commit of Chronicle session state.
5. PR creation and returned PR URL where requested; review gate before production use.
6. Strict error mapping and private audit log without token/material leakage.
7. Prompt-injection and malicious-recipe tests; load testing and rate limiting.
8. UI only advertises "Publish to GitHub" when fully authenticated and the operation can actually complete.

## 4. Privacy and Chronicle data lifecycle

Chronicle may contain narrator-only character knowledge and undisclosed plot events. **The companion is an illustration utility, not a campaign records database.**

- Assistant sends a **minimal sanitized** visible-scene brief; never raw `prepare_turn` or `get_cards` JSON.
- Do not include real campaign IDs, card payloads or user identifiers in cache keys, asset IDs, URL paths, social previews, filenames, telemetry tags or HTTP error text.
- A scene image is **transient** by default; an authenticated private cache must declare TTL, access scope, deletion and export policy.
- If user's chat product cannot present inline PNG, do not make the scene publicly accessible merely to force a link into chat.
- Appearance locks may be kept in conversation-local context initially. A later private cloud registry requires explicit user opt-in and the ability to revise/delete visual records. The source of truth for story canon stays in Chronicle.
- Future private storage must not leak through referrers, CDN cache headers, log bodies, thumbnails, search indexing or error traces.
- User-approved **generic reusable assets** (e.g. a standard potion) can be committed to the public repository; unapproved specific campaign scenes should not be.
- Support no-retention/ephemeral handling when images or scenes involve private conversation context.

## 5. Cloudflare Free limits and cost controls

Official documentation reviewed 2026-12-08:

| Resource | Workers Free allowance | Design consequence |
| --- | --- | --- |
| Worker requests | 100,000 per day | Avoid unnecessary extra validation/render calls |
| CPU time per request | 10ms | Keep API logic small; benchmark on real Worker |
| Worker memory | 128 MB | Bound scene graph/output memory and image dimensions |
| Subrequests per request | 50 | Avoid scatter-gather to many remote assets |
| Static assets (native) | Free unlimited requests | Prefer migration after verifying endpoint/CSP equivalence |
| Browser Run | 10 browser minutes/day | Not a reliable renderer for every Chronicle narrative turn |

These figures come from official Workers/Static Assets/Browser Run docs and can change. The **existing app embeds static assets into the Worker**, so those requests currently execute Worker code. Native static-asset free behavior should not be assumed until migrated.

### Budget gates

Before enabling any renderer:
1. Measure CPU, peak memory, output size, latency and failure rate on minimum, typical, and worst-case fixtures.
2. Add per-request limits for scene subjects, shape count, depth, image pixels, frame count and output bytes.
3. Establish a request budget with graceful downgrade to smaller SVG or existing approved art.
4. Test anonymous abuse patterns and parallel calls.
5. Refuse when limits are reached; do not silently enable a paid Cloudflare plan or subscription.
6. Keep all recurring/bulk graphics on the user's local/agent execution environment.

## 6. Environment separation

Use separate services or deployment names:

| Environment | Purpose | Credential policy |
| --- | --- | --- |
| Local | Run Node build/tests and browser dev | No production secrets; local `.dev.vars` ignored by Git |
| Staging | Verify API/schema/MCP/client-render compatibility and UI | Never publish into production game repositories; temporary test assets only |
| Production | Existing personal Fantasy Asset Companion Worker | Limited secrets, versioned releases, explicit promotion only |

**Cloudflare account identity must be verified before every mutating deployment.** The user's personal account is distinct from the Well Built company account. Do not hardcode the account ID into public source. CI credentials, if introduced, are scoped to the personal account + specific Worker.

No production deployment is authorized merely by editing documents, and the presence of a new GitHub commit does not mean Cloudflare was deployed.

## 7. Build, release and rollback runbook

### Preflight

1. Verify repository owner/name and intended branch; record the base commit SHA.
2. Read the current `AGENTS.md`, development roadmap, this document, and changed feature contracts.
3. Verify that no credentials or private Chronicle content are in tracked files or draft test fixtures.
4. Verify the Cloudflare **personal account** and target staging Worker name.
5. Run `npm ci`, `npm run build`, `npm test` and `npm run build:worker`.
6. Confirm generated `src/static-assets.mjs` matches source without uncommitted drift.
7. Render representative starter SVGs and scan ZIP paths, manifest anchors/decals and MIME behavior.

### Staging deploy

1. Deploy only staging Worker using an explicit config/target.
2. Probe `/health`, `/api/templates`, `/api/draft`, `/api/validate`, `/api/render` and `/api/package.zip` with happy/failure inputs.
3. Test MCP `initialize`, `tools/list` and a known `tools/call` against staging.
4. Test on phone-width portrait and landscape, desktop, and actual chat plugin client where involved.
5. If Chronicle is changed: run synthetic spoiler fixture, continuity fixture, and a true client-visible image proof.
6. Record Worker version, staging URL, test commands, failures and measured quota use.

### Promotion

Only after code review and approval:
1. Pin the tested commit / artifact; verify actual target personal Cloudflare account.
2. Deploy/promote that exact artifact to production.
3. Run minimal production smoke checks (no test GitHub write against a real game repo).
4. Update plugin definition/release separately if MCP tool signatures changed.
5. Record the deployed Worker version and PR/commit; link evidence in roadmap progress ledger.

### Rollback

If any production regression appears: disable new public/publishing endpoints if applicable, restore prior known-good Worker version, re-run smoke tests, and roll back incompatible plugin definition/schema where needed. Existing approved asset definitions should remain readable through versioned migration. Avoid undoing unrelated user repository changes.

## 8. Monitoring, incidents and rate limiting

### Record (privacy-safe)

- endpoint/tool name, status class, non-sensitive version ID;
- request and response **byte count**, not body;
- validation success/error class and counts (no confidential prose);
- Worker CPU/latency estimate, exceeded quotas, render fallback category;
- renderer/version, acceptance result for client image display;
- GitHub publication **receipt identifier** when explicitly enabled, never access tokens.

### Never log

- chat conversations, Chronicle card contents, hidden scene facts, raw appearance briefs from a private campaign,
- passwords, OAuth codes, tokens, API keys, cookies,
- an entire private SVG or unapproved image used to illustrate a confidential scene.

### Incident response

1. Determine affected route/version and whether a data leak or unsafe GitHub write occurred.
2. Disable the affected capability; keep safe read-only functions available if possible.
3. Rotate/revoke exposed credentials through provider controls; do not paste replacements into chat.
4. Audit only permitted metadata, verify unauthorized writes, and remove/restrict published assets when authorized.
5. Patch with targeted regression test and promote through staging.
6. Record impact, recovery and prevention without copying secrets into issues or README files.

## 9. Definition of operational readiness

- No credential in repository or frontend, no raw Chronicle context transmitted or logged.
- Anonymous endpoints cannot write GitHub, store private scenes or access user-scoped locks.
- Correct auth/scope/branch/PR checks for any future write action.
- Staging and production isolated; deployment target confirmed at mutation time.
- Worst-case resource testing shows accepted requests fit current plan; failures are explicit and bounded.
- Real chat client checks prove intended image delivery (not text-only SVG).
- Known-good rollback and end-to-end asset package verification documented.
- Test vectors and runbook are repeatable from a clean checkout.

## 10. References

- Cloudflare Workers platform limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare native static-asset billing: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Cloudflare Browser Run pricing: https://developers.cloudflare.com/browser-run/pricing/
- Cloudflare Workers OAuth/MCP authorization: https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/
- OpenAI plugin authentication and tool definitions: https://developers.openai.com/plugins/build/mcp-server
