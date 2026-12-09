import { listTemplates } from './core.mjs';
import { MAX_PATCH_OPERATIONS, SUPPORTED_ASSET_SCHEMAS } from './authoring.mjs';

import { publicSceneSchema, SCENE_BRIEF_VERSION, SCENE_OUTPUTS } from './scene-brief.mjs';

export const TOOL_CONTRACT_VERSION = '1.2.0';
const text = { type: 'string' };
const boolean = { type: 'boolean' };
const integer = { type: 'integer', minimum: 0 };
const jsonObject = { type: 'object' };
const array = items => ({ type: 'array', items });
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const asset = { type: 'object', description: 'A recipe from get_asset_template or create_asset_draft. To repair an invalid recipe, supply the original object.' };
const templateId = { enum: listTemplates().map(template => template.id) };
const schemaVersion = { enum: SUPPORTED_ASSET_SCHEMAS, default: '1.0.0' };
const view = { enum: ['front', 'side', 'back', 'left'] };
const format = { enum: ['files', 'manifest'], default: 'files' };
const sha256 = { type: 'string', pattern: '^[a-f0-9]{64}$' };
const issue = object({ code: text, path: text, message: text, pointer: text, repair: text }, ['code', 'path', 'message']);
const reportFields = {
  valid: boolean, errors: array(issue), warnings: array(issue), stats: jsonObject,
  sourceSchemaVersion: { type: ['string', 'null'] }, targetSchemaVersion: text
};
const report = object(reportFields);
const fileFields = { path: text, mimeType: text, sha256, bytes: integer };
const packageFields = {
  assetId: text, files: array(object({ ...fileFields, content: text }, Object.keys(fileFields))),
  manifest: jsonObject, validation: report, packageSha256: sha256,
  dependencies: object({ recipeSchema: text, generatorVersion: text, family: jsonObject, style: jsonObject, sizeProfile: text },
    ['recipeSchema', 'generatorVersion', 'family']),
  format, savedToGitHub: { const: false }, nextStep: text
};
const operation = {
  oneOf: [
    object({ op: { enum: ['add', 'replace'] }, path: { type: 'string', pattern: '^/', maxLength: 512 }, value: {} }),
    object({ op: { const: 'remove' }, path: { type: 'string', pattern: '^/', maxLength: 512 } })
  ]
};
const patch = {
  type: 'object',
  oneOf: [
    object({ applied: { const: true }, valid: boolean, asset, changedPaths: array(text), validation: report }),
    object({ applied: { const: false }, valid: { const: false }, error: object({ code: text, message: text, operationIndex: integer }, ['code', 'message']) })
  ]
};
const setup = object({
  version: text, releaseSha: text, schemaVersion: text, supportedAssetSchemas: array(text), toolContractVersion: text,
  mcpEndpoint: text, github: jsonObject, persistence: text, visualQA: text, limits: jsonObject, workflow: array(text)
}, ['version', 'schemaVersion', 'supportedAssetSchemas', 'toolContractVersion', 'mcpEndpoint', 'github', 'persistence', 'visualQA', 'limits', 'workflow']);

const sceneVersion = { const: SCENE_BRIEF_VERSION };
const sceneErrors = array(object({ code: text, path: text, message: text }));
const sceneAdapters = [...SCENE_OUTPUTS, 'unavailable'];
const scenePrivacy = { const: 'transient' };
const sceneRender = object({
  valid: boolean, errors: sceneErrors, sceneVersion, privacy: scenePrivacy,
  width: { enum: [256, 512] }, height: { enum: [256, 512] },
  requestedAdapter: { enum: SCENE_OUTPUTS }, adapter: { enum: sceneAdapters },
  contentType: { enum: ['image/svg+xml', 'image/png'] }, svg: text, imageUrl: text,
  imageDisplayedInChat: { const: false }, visualReviewPerformed: { const: false },
  fallback: object({ adapter: { const: 'svg_source' }, reason: text })
}, ['valid', 'errors']);
const sceneCapabilities = object({
  sceneVersion, privacy: scenePrivacy, publicScope: { const: 'generic-sample' },
  limits: object({ briefBytes: integer, items: integer, maxPixels: integer }),
  adapters: array({ enum: sceneAdapters }), mcpPngScope: { const: 'pinned-small-parchment-sample' },
  chatInlineImageVerified: { const: false }, serverRasterization: { const: false }
});
const { $schema, ...brief } = publicSceneSchema();

export const toolDefinitions = [
  { name: 'list_asset_templates', title: 'List asset templates', description: 'Find available weapon and fitted armor templates.',
    inputSchema: object({}), outputSchema: object({ templates: array(jsonObject), version: text }) },
  { name: 'get_asset_template', title: 'Read asset template', description: 'Read the template, recipe schema, and example for one supported asset version.',
    inputSchema: object({ templateId, schemaVersion }, ['templateId']), outputSchema: object({ template: jsonObject, assetSchema: jsonObject, example: asset, family: jsonObject }, ['template', 'assetSchema', 'example']) },
  { name: 'create_asset_draft', title: 'Draft asset recipe', description: 'Draft a v1 or v2 recipe. v2 overrides use identity, style, palette, parameters, and views.',
    inputSchema: object({ templateId, schemaVersion, overrides: jsonObject }, ['templateId']), outputSchema: object({ asset, ...reportFields }) },
  { name: 'check_asset', title: 'Validate asset recipe', description: 'Check an asset and return structural issues with paths and repair guidance.',
    inputSchema: object({ asset }), outputSchema: report },
  { name: 'preview_asset', title: 'Render SVG preview', description: 'Render one direction as SVG source for human review.',
    inputSchema: object({ asset, view, showAnchors: boolean }, ['asset']),
    outputSchema: object({ assetId: text, view, mimeType: { const: 'image/svg+xml' }, svg: text, visualReviewPerformed: { const: false }, guidance: text }) },
  { name: 'package_asset', title: 'Assemble asset files', description: 'Return complete package files or a compact manifest with file hashes for connector handoff.',
    inputSchema: object({ asset, format }, ['asset']), outputSchema: object(packageFields) },
  { name: 'get_project_setup', title: 'Read companion capabilities', description: 'Read the tool revision, supported recipes, endpoint, and GitHub connector workflow.',
    inputSchema: object({}), outputSchema: setup },
  { name: 'patch_asset', title: 'Repair asset recipe', description: 'Apply bounded JSON Pointer edits to a copy, then validate the candidate.',
    inputSchema: object({ asset, operations: { ...array(operation), minItems: 1, maxItems: MAX_PATCH_OPERATIONS } }), outputSchema: patch },
  { name: 'get_scene_capabilities', title: 'Read scene output capabilities', description: 'Read output adapters and limits for the public generic sample.',
    inputSchema: object({}), outputSchema: sceneCapabilities },
  { name: 'validate_scene_brief', title: 'Validate public scene brief', description: 'Validate the curated generic sample. Keep campaign or player details out of this public tool.',
    inputSchema: object({ brief }), outputSchema: object({ valid: boolean, errors: sceneErrors }) },
  { name: 'render_scene_brief', title: 'Render public scene sample', description: 'Render the curated generic sample. Use mcp_png to request a PNG content block for the small parchment sample.',
    inputSchema: object({ brief, adapter: { enum: SCENE_OUTPUTS, default: 'svg_source' } }, ['brief']), outputSchema: sceneRender }
].map(tool => ({
  ...tool, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
}));
