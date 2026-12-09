// Warm local measurements. These are process samples, independent of Cloudflare edge limits.
import { handle } from '../src/worker.mjs';
import { sampleSceneBrief } from '../src/scene-brief.mjs';

const brief = sampleSceneBrief();
const standard = { ...brief, composition: { ...brief.composition, resolution: 'standard', backdrop: 'slate' } };
const iterations = 300;
for (const [label, path, body] of [
  ['Browser handoff (512)', '/api/scenes/render', { brief: standard, adapter: 'browser_png' }],
  ['MCP PNG (256)', '/mcp', {
    jsonrpc: '2.0', id: 1, method: 'tools/call',
    params: { name: 'render_scene_brief', arguments: { brief, adapter: 'mcp_png' } }
  }]
]) {
  const payload = JSON.stringify(body);
  async function invoke() {
    const response = await handle(new Request(`https://benchmark.example.test${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload
    }));
    if (!response.ok) throw new Error(`Benchmark request failed: ${response.status}`);
    return (await response.arrayBuffer()).byteLength;
  }
  for (let index = 0; index < 30; index++) await invoke();
  const startingRss = process.memoryUsage.rss();
  let observedRss = startingRss;
  const startingCpu = process.cpuUsage();
  const start = performance.now();
  let responseBytes;
  for (let index = 0; index < iterations; index++) {
    responseBytes = await invoke();
    observedRss = Math.max(observedRss, process.memoryUsage.rss());
  }
  const { user, system } = process.cpuUsage(startingCpu);
  console.log(JSON.stringify({
    profile: label, iterations, responseBytes, cpuMsPerRequest: ((user + system) / iterations / 1000).toFixed(3),
    wallMsPerRequest: ((performance.now() - start) / iterations).toFixed(3),
    startingRssBytes: startingRss, observedRssBytes: observedRss
  }));
}
