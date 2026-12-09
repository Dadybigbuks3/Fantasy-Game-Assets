// Cloudflare registers every entry module export as a handler. Keep Node test exports in worker.mjs.
export { default } from './worker.mjs';
