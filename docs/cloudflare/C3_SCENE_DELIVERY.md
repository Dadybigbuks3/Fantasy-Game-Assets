# C3 scene delivery and privacy

C3 adds a curated Field sword card with a fixed front camera, one item, two backdrops and 256 or 512 pixel square output. It uses the shared C1 composer and asset renderer. The design draft for appearance locks keeps race and male/female explicit and bounds the component IDs and marks. C5 owns appearance persistence, character rendering and lookup.

## Public request and output

`GET /api/scenes/schema` returns the closed JSON Schema. `GET /api/scenes/capabilities` returns the adapters and limits. `GET /api/scenes/appearance-lock-schema` returns the independent draft, which is available for development reference. `POST /api/scenes/validate` and the `validate_scene_brief` MCP tool take the following envelope.

```json
{
  "brief": {
    "schemaVersion": "scene-brief/1.0.0",
    "mode": "equipment",
    "source": { "type": "generic-sample" },
    "visibility": { "classification": "public-sample", "visibleOnly": true },
    "composition": {
      "item": "field-sword",
      "backdrop": "parchment",
      "camera": "item-card",
      "resolution": "small"
    }
  }
}
```

The other allowed values are `slate` for backdrop and `standard` for 512 pixels. The HTTP scene envelope limit is 4,608 bytes. The validated scene brief limit is 4,096 UTF-8 bytes. Submitted extra object keys and unknown values receive fixed error paths. Raw narration, card IDs, image URLs, fonts, arbitrary positions, SVG and asset code are outside the contract. Public MCP uses its existing shared HTTP envelope limit, then enforces the same closed contract and scene-brief limit.

`POST /api/scenes/render` and the `render_scene_brief` MCP tool accept an optional `adapter` alongside `brief`. The tool revision is 1.2.0 and preserves the previous asset tool names, request shapes and behavior.

| Adapter | Delivery | Scope |
| --- | --- | --- |
| `svg_source` | SVG source in JSON or MCP text | Default, all four combinations |
| `browser_png` | SVG source for same-origin browser rasterization | All combinations, with PNG preview and download at `/scene-preview.html` |
| `mcp_png` | Opt-in MCP `image` content block with base64 PNG bytes | The small parchment card |
| `approved_static_image` | Same-origin URL for the exact pinned PNG | The small parchment card at `/api/scenes/sample.png` |
| `unavailable` | Returned adapter with a reason and SVG source fallback | Unsupported output, format or combination |

`get_scene_capabilities` exposes the same capabilities as HTTP. An `unavailable` adapter can accompany `valid: true` because scene validation passed and the SVG fallback was produced. Invalid briefs return `valid: false` and no image. The PNG file route serves only the bundled synthetic sample. Both the source and rendered file are hashed and checked at build time. MCP image results declare `imageDisplayedInChat: false` and `visualReviewPerformed: false`. Those claims require separate host and visual evidence.

## Private entry point

`POST /api/private/scenes/render` is disabled until all four Access settings are supplied on a dedicated HTTPS origin served through a Cloudflare Access self-hosted application. Its policy should allow only the intended personal account users. Keep existing Worker and production configuration outside this setup. Use an authorized personal staging account and domain when available.

| Worker setting | Value |
| --- | --- |
| `SCENE_ACCESS_ORIGIN` | Exact HTTPS origin of the dedicated Access application with no path, port or trailing slash |
| `SCENE_ACCESS_TEAM` | Team slug for the expected Cloudflare Access JWT issuer |
| `SCENE_ACCESS_AUDIENCE` | The 64-character Access application audience tag |
| `SCENE_ACCESS_JWKS` | Compact JSON containing the current trusted Access public signing keys under `keys`. Obtain and periodically refresh these from the team domain's `/cdn-cgi/access/certs`. |

Keep configuration values out of the public repository. See [Cloudflare Access token validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/). Update the trusted key set after key rotation and verify the policy and Worker together on staging. Requests without a matching key fail closed.

The Worker validates the signed `Cf-Access-Jwt-Assertion` with the configured RSA key, issuer, audience and token timing and requires an authenticated subject and email. It requires `X-Scene-Consent: render-transient` for each request. The caller sends this header only after the user consents to render the filtered scene. Missing configuration or a mismatched serving origin returns 404. Invalid authentication returns 401 and missing consent after authentication returns 403. These checks precede reading the body.

The private envelope is `{ "brief": { ... } }` with the same fixed composition. It requires `source.type` of `chronicle`, `visibility.classification` of `player-visible` and `visibleOnly` of `true`. There is no Chronicle lookup. The caller is responsible for choosing facts already visible to the player. Accepted private scenes return transient SVG directly with `private, no-store`, restrictive CSP and no shared resource URL. The app has no scene writes or telemetry and no private MCP tool, chat PNG, appearance lookup or persistent storage. The pinned public PNG contains only the synthetic catalogue item.

## Local evidence

- Reproduce the static build with `npm ci && npm run build`. To deliberately refresh the pinned PNG after changing approved art, run `node scripts/generate-scene-sample.mjs` with Inkscape 1.4, visually review it, and rebuild.
- The pinned SVG is 2,716 bytes. The PNG is 5,421 bytes, 256×256 truecolor with only the image data and required PNG chunks. The foreground silhouette, gem and hilt were inspected at full size. The SHA-256 hashes and renderer version are in [the fixture manifest](../../tests/fixtures/c3/sample-render.json). The [pinned PNG](../../tests/fixtures/c3/sample.png) is reviewable directly.
- `node scripts/benchmark-scenes.mjs` samples 300 warm local Node requests per path. In one run the 512 browser handoff used 0.825 ms mean process CPU per request and returned 3,251 bytes. The pinned MCP PNG path used 0.774 ms and returned 7,904 bytes including JSON and base64. Observed process RSS reached 62.7 and 65.1 MiB respectively. Those samples include the whole process and neither measure per-request allocation nor predict edge CPU or memory. There is no on-demand Worker PNG rasterizer.
- Browser preview tries OffscreenCanvas and falls back to HTML Canvas when the capability is absent. A single 32-bit canvas buffer is 256 KiB at 256 pixels and 1 MiB at 512 pixels, before decoder and encoder allocations. Browser test artifacts include actual PNG downloads and viewport screenshots. The visible timing includes SVG decode, PNG encode and preview decode, and varies by browser and device.
- Regression tests cover deterministic SVG, exact PNG bytes through HTTP and MCP, unsupported adapter fallback, browser downloads, MIME/CSP, the cross-origin boundary, oversized/narrator-only submissions, and private gating with synthetic signed Access assertions.

## Hosted release gate

C3 is a development candidate. The personal staging Worker and Access application have not been configured in this phase. Local and CI runs exercise the real MCP payload, while ChatGPT inline display and the live Access policy still require verification. For public fallback, use the browser PNG preview or explicitly provide SVG source.

The next step is to deploy the reviewed commit to the separate personal staging Worker and verify the release SHA. Discover the tools through a test ChatGPT connection, ask for the small parchment sample with `mcp_png`, and record whether the client visibly displays the image or needs a supported equivalent. Independently verify the private route on the authorized staging origin with a visible-only synthetic request and without consent. Start the C4 Chronicle item integration after those gates pass.
