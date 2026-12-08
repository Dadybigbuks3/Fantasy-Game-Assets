# Cloudflare deployment and local development

The initial deployment is already hosted at:

https://fantasy-asset-companion.bsodenkamp-gbit.workers.dev/

Its server entrypoint is `src/worker.mjs`. The same core library powers server-side checking and client-side SVG rendering.

## Local preview

```bash
npm install
npm run build
npm test
npm run dev
```

`npm run build` reads `web/index.html`, `web/app.mjs`, `web/styles.css`, `src/core.mjs`, and `src/zip.mjs`, then writes `src/static-assets.mjs`. The static assets are embedded in the Worker so a single deployment hosts the UI, core modules and MCP/API endpoints.

## Deployment

Configure Wrangler for the correct **personal** Cloudflare account:

```bash
npx wrangler whoami
npm run deploy
```

The `wrangler.jsonc` script name is `fantasy-asset-companion`. Do not deploy into an unrelated company account. Keep any future private credentials in Cloudflare secrets rather than in the repository.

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

Requests to the public tools should contain only non-sensitive asset data. The current Worker has no draft persistence. Private GitHub publishing is disabled until securely configured; a connected GitHub agent can handle commits independently.

## Planned architecture and Chronicle image mode

For the full Cloudflare design, staged release and security requirements, see [Cloudflare documentation hub](cloudflare/README.md). Chronicle in-chat illustrations and authenticated private image handling are **planned only**; they are not features of this v0.1.0 deployed Worker. Preserve the existing live service while implementing and testing these capabilities in staging.
