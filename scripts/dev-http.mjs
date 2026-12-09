// Run the same Worker handler over HTTP for browser and smoke tests without Cloudflare credentials.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { handle } from '../src/worker.mjs';

const port = Number(process.env.PORT || 8787);
const origin = `http://127.0.0.1:${port}`;
const server = createServer(async (incoming, outgoing) => {
  try {
    const { method, headers } = incoming;
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const request = new Request(origin + incoming.url, {
      method, headers, ...(hasBody ? { body: Readable.toWeb(incoming), duplex: 'half' } : {})
    });
    const response = await handle(request);
    if (hasBody && !request.bodyUsed) {
      // The handler can reject headers without reading the body.
      incoming.resume();
      outgoing.setHeader('Connection', 'close');
    }
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (!response.body || method === 'HEAD') outgoing.end();
    else Readable.fromWeb(response.body).pipe(outgoing);
  } catch {
    outgoing.writeHead(500).end();
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Workshop listening on ${origin}`));
