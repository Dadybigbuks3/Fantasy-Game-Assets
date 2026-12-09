# Cloudflare deployment and local development

The initial deployment is already hosted at:

https://fantasy-asset-companion.bsodenkamp-gbit.workers.dev/

Its server entrypoint is `src/worker.mjs`. The same core library powers server-side checking and client-side SVG rendering.

## Local preview

```bash
npm ci
npm run build
npm test
npm run dev
```

`npm run build` reads the workshop files under `web/`, `src/core.mjs` and its shared compiler modules, and `src/zip.mjs`, then writes `src/static-assets.mjs`. The static assets are embedded in the Worker so a single deployment hosts the UI, core modules and MCP/API endpoints.

## Verify a clean checkout

```bash
npm run lint
npm run build
npm run examples
git diff --exit-code -- src/static-assets.mjs art/source
npm test
npm run build:worker
npx playwright install --only-shell chromium
npm run test:browser
```

GitHub Actions runs these checks under Node 22. It installs the browser's OS dependencies, tests the endpoints and workshop against the local Workers emulator, and retains the staging bundle, screenshots and contact sheet. Running `npm run test:browser` on its own uses the Worker handler over local HTTP. `npm run dev` launches the Workers emulator with the staging config.

## Deploy the isolated staging Worker

Staging uses `wrangler.staging.json` and the Worker name `fantasy-asset-companion-staging`. Use a clean, tested feature-branch checkout. Verify the personal account in the Cloudflare dashboard and provide the verified account ID as `CLOUDFLARE_ACCOUNT_ID` and an account-scoped Workers credential as `CLOUDFLARE_API_TOKEN` through the secure shell environment. The deploy command checks the account's existing `bsodenkamp-gbit` subdomain before any write. The config adds no bindings, routes, version URLs, or production credentials.

```bash
npm run deploy:staging
```

Save the Wrangler deployment receipt. Verify the canonical staging URL and use the tested Git SHA for the remote smoke:

```bash
export SMOKE_BASE_URL=https://fantasy-asset-companion-staging.bsodenkamp-gbit.workers.dev
export EXPECTED_RELEASE_SHA="$(git rev-parse HEAD)"
npm run test:http
npm run test:browser
```

The authenticated dashboard is an alternative for the same personal staging Worker. A dashboard deployment must use the tested module bundle, preserve the compatibility date and record the release SHA and Worker version.

`wrangler.production.jsonc` records the historical live Worker configuration. C0's npm scripts and CI do not deploy production. Follow the [production approval and rollback runbook](cloudflare/SECURITY_AND_OPERATIONS.md) for any later promotion.

## API

- `GET /`: workshop.
- `GET /api/templates`: asset template listing.
- `GET /api/templates/{id}`: template with example.
- `GET /api/schema`: JSON Schema assistance.
- `POST /api/draft`: template-derived recipe.
- `POST /api/validate`: technical validation.
- `POST /api/render`: standalone SVG.
- `POST /api/package`: package and checksums.
- `POST /api/package.zip`: ZIP download.
- `POST /mcp`: stateless remote MCP, including `initialize`, `tools/list`, and `tools/call`.

Requests to the public tools should contain only non-sensitive asset data. The current Worker has no draft persistence. The C0 Worker returns 503 for the legacy direct publishing route. A connected GitHub agent can commit the downloaded files.

## Planned architecture and Chronicle image mode

For the full Cloudflare design, staged release and security requirements, see [Cloudflare documentation hub](cloudflare/README.md). Chronicle in-chat illustrations and authenticated private image handling are **planned only**; they are not features of this v0.1.0 deployed Worker. Preserve the existing live service while implementing and testing these capabilities in staging.
