# C2 asset authoring and GitHub handoff

The C2 candidate builds on C1. It can be exercised against the local Worker and reviewed through GitHub before the personal Cloudflare staging session.

## Author and repair a recipe

MCP exposes tool contract `1.1.0`. Existing v1 draft calls still work. Pass `schemaVersion: "2.0.0"` to `get_asset_template` and `create_asset_draft` for versioned family, style and layer data. The workshop can import either recipe version. Its **Upgrade to v2** control converts a valid v1 recipe.

1. Get the template and draft.
2. Submit the recipe to `check_asset`. Each structural issue includes its code, path, and suggested repair. The server includes a JSON Pointer when it can resolve the path unambiguously. Reports show the submitted and target recipe schema versions.
3. Pass the original asset and up to 16 JSON Pointer operations to `patch_asset` or `POST /api/patch`. Supported operations are add, replace and remove. An unapplicable operation rejects the entire group and identifies its index. An applied group returns the candidate and its validation report, even when a further repair is needed.
4. Call `preview_asset` for SVG source or open the recipe in the workshop. Compare directions and inspect the 32 px and 64 px samples. The preview indicates that visual review is pending.
5. Request `package_asset` with `format: "files"` to save the asset. Use `format: "manifest"` for the same dependency metadata, file paths, sizes, and SHA-256 hashes without SVG or JSON file contents. The browser and `/api/package.zip` export the complete archive.

The workshop keeps one local draft, including unapplied JSON, and restores it on reload. **Undo last change** restores one checkpoint in the current session. **Clear saved draft** removes the local backup. Subsequent edits create a new backup. The Worker handles requests in memory.

## Save through a connected GitHub account

Follow the [repository handoff](../github-workflow.md). The connector should commit every listed package file, read the files at the resulting commit, and compare each SHA-256 digest. It can open an asset-only draft PR when the user requests review. The package response always reports `savedToGitHub: false`.

## Reproduce the Oathlight example

With the local Worker running, execute `node scripts/authoring-demo.mjs`. For an export, pass a destination directory as the first argument. The script negotiates MCP, discovers the eight tools, requests a versioned sword template, and drafts Oathlight. It repairs a palette error at `/views/front/layers/0/shapes/0/fill`, renders the guard decal, and compares complete and compact package digests.

The complete export contains `definition.json`, `manifest.json`, and `front.svg`. Package SHA-256 is `36c36ab0cc48253e532efbf28580cac4d2ca3998c74b6ebef4f913f29f550f7a`. The synthetic artwork was inspected at 64 px and 256 px. A fresh ChatGPT host test remains part of hosted staging.
