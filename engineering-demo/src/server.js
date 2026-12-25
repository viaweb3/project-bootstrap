import http from 'node:http';
import { pathToFileURL } from 'node:url';

const maxBodyBytes = 8192;

function reply(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function parseSummary(bytes) {
  let body;
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (!keys.length || keys.some(k => !['summary', 'title'].includes(k) || typeof body[k] !== 'string')) {
    return null;
  }
  const summary = body[keys[0]].trim();
  if (!summary || !summary.isWellFormed() || [...summary].length > 120) return null;
  return keys.every(k => body[k].trim() === summary) ? summary : null;
}

async function readBody(req, limit) {
  const chunks = [];
  let total = 0;
  // Keep the socket alive long enough to return an error on oversized uploads.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    total += chunk.length;
    if (total > limit) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

export function createServer() {
  const tickets = new Map();

  return http.createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const match = /^\/tickets\/([1-9]\d*)(\/close)?$/.exec(path);
    if (path !== '/tickets' && !match) return reply(res, 404, { error: 'not_found' });
    const method = match && !match[2] ? 'GET' : 'POST';
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return reply(res, 405, { error: 'method_not_allowed' });
    }

    try {
      if (!match) {
        const mediaType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
        if (mediaType !== 'application/json') return reply(res, 415, { error: 'expected_json' });
        const bytes = await readBody(req, maxBodyBytes);
        if (!bytes) return reply(res, 413, { error: 'too_large' });
        const summary = parseSummary(bytes);
        if (!summary) return reply(res, 400, { error: 'invalid_ticket' });
        const ticket = { id: tickets.size + 1, summary, status: 'open' };
        tickets.set(ticket.id, ticket);
        return reply(res, 201, ticket);
      }

      const ticket = tickets.get(Number(match[1]));
      if (!ticket) return reply(res, 404, { error: 'not_found' });
      if (match[2]) {
        if (!await readBody(req, 0)) return reply(res, 400, { error: 'expected_empty_body' });
        ticket.status = 'closed';
      }
      return reply(res, 200, ticket);
    } catch (error) {
      if (req.destroyed && !req.complete) return;
      console.error('Request failed', error.code);
      return reply(res, 500, { error: 'internal_error' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = process.env.PORT ?? '3000';
  if (!/^\d+$/.test(port) || Number(port) > 65535) throw new Error('PORT must be 0–65535');
  const server = createServer();
  server.listen(Number(port), '127.0.0.1', () => {
    console.log(`http://127.0.0.1:${server.address().port}`);
  });
}
