import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: token } = process.env;
const configPath = 'wrangler.staging.json';
const workerName = 'fantasy-asset-companion-staging';
const personalSubdomain = 'bsodenkamp-gbit';

if (process.argv.length !== 2) throw new Error('Staging deployment accepts no target overrides.');
if (!/^[a-f0-9]{32}$/i.test(accountId ?? '') || !token) {
  throw new Error('Set CLOUDFLARE_ACCOUNT_ID and a personal-account CLOUDFLARE_API_TOKEN in your secure environment.');
}

const config = JSON.parse(readFileSync(configPath, 'utf8'));
const allowed = ['$schema', 'name', 'main', 'compatibility_date', 'workers_dev', 'preview_urls', 'observability'];
if (config.name !== workerName || config.main !== 'src/cloudflare-entry.mjs' || config.workers_dev !== true ||
    config.preview_urls !== false || Object.keys(config).some(key => !allowed.includes(key))) {
  throw new Error('Refusing to deploy outside the isolated staging configuration.');
}

const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/subdomain`, {
  headers: { Authorization: `Bearer ${token}` },
  signal: AbortSignal.timeout(15000)
});
const identity = await response.json();
if (!response.ok || !identity.success || identity.result?.subdomain !== personalSubdomain) {
  throw new Error(`Personal Cloudflare account verification failed (HTTP ${response.status}). No deployment attempted.`);
}

function run(command, args) {
  execFileSync(command, args, { stdio: 'inherit' });
}
run('git', ['diff', '--exit-code', 'HEAD', '--']);
run('npm', ['run', 'build']);
run('git', ['diff', '--exit-code', 'HEAD', '--', 'src/static-assets.mjs']);
run('npm', ['test']);

const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
run('node', ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--config', configPath,
  '--name', workerName, '--var', `RELEASE_SHA:${sha}`]);
