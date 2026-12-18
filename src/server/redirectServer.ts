#!/usr/bin/env node
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';

const mapPath = process.argv[2] ?? 'decks/base/cards/redirect-map.json';
const port = Number(process.env.PORT) || 8787;

function loadMap(): Record<string, string> {
  if (!existsSync(mapPath)) {
    console.warn(`No redirect map at ${mapPath}; every card link will 404 until one is built.`);
    return {};
  }
  return JSON.parse(readFileSync(mapPath, 'utf-8'));
}

const map = loadMap();
console.log(`Loaded ${Object.keys(map).length} redirects from ${mapPath}`);

const server = createServer((req, res) => {
  const match = req.url?.match(/^\/r\/([^/?]+)/);
  if (!match) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(`yggster redirect server — ${Object.keys(map).length} cards loaded`);
    return;
  }

  const id = decodeURIComponent(match[1]);
  const target = map[id];
  if (!target) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end(`No redirect found for card "${id}"`);
    return;
  }

  res.writeHead(302, { Location: target });
  res.end();
});

// Production sets HOST=127.0.0.1 (nginx is the only way in).
server.listen(port, process.env.HOST, () => {
  console.log(`Redirect server listening on http://localhost:${port} (Ctrl+C to stop)`);
  console.log(`Reload the map by restarting this process after regenerating cards.`);
});
