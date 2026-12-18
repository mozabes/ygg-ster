import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage } from './protocol.js';
import { Room } from './room.js';
import { generateRoomCode } from './roomCode.js';
import { listPacks } from './packs.js';

// 8788, not 8787: the QR redirect server (src/server/redirectServer.ts) owns
// 8787, and the two used to collide when both were running.
const PORT = Number(process.env.PORT) || 8788;

const rooms = new Map<string, Room>();
const connections = new Map<WebSocket, { roomCode: string; playerId: string }>();

function sendError(ws: WebSocket, message: string): void {
  ws.send(JSON.stringify({ type: 'error', message }));
}

function requireHost(room: Room, playerId: string): void {
  if (room.players[0]?.id !== playerId) throw new Error('Only the host can do that');
}

function handleMessage(ws: WebSocket, raw: string): void {
  const msg = JSON.parse(raw) as ClientMessage;

  if (msg.type === 'create_room') {
    const code = generateRoomCode((c) => rooms.has(c));
    const room = new Room(code);
    rooms.set(code, room);
    const player = room.addPlayer(ws, msg.playerName);
    connections.set(ws, { roomCode: code, playerId: player.id });
    ws.send(JSON.stringify({ type: 'joined', playerId: player.id, room: room.toSnapshot() }));
    return;
  }

  if (msg.type === 'join_room') {
    const room = rooms.get(msg.code.toUpperCase());
    if (!room) throw new Error(`No room with code "${msg.code}"`);
    if (room.status !== 'lobby') throw new Error('That game has already started');
    const player = room.addPlayer(ws, msg.playerName);
    connections.set(ws, { roomCode: room.code, playerId: player.id });
    ws.send(JSON.stringify({ type: 'joined', playerId: player.id, room: room.toSnapshot() }));
    room.broadcastState();
    return;
  }

  const conn = connections.get(ws);
  if (!conn) throw new Error('Not in a room yet');
  const room = rooms.get(conn.roomCode);
  if (!room) throw new Error('Room no longer exists');

  switch (msg.type) {
    case 'select_pack':
      requireHost(room, conn.playerId);
      room.selectPack(msg.pack);
      room.broadcastState();
      break;
    case 'start_game':
      requireHost(room, conn.playerId);
      room.startGame();
      room.broadcastState();
      break;
    case 'place_card': {
      const result = room.placeCard(conn.playerId, msg.insertIndex);
      room.broadcastTurnResult(result);
      if (room.status === 'finished') {
        room.broadcastGameOver();
      } else {
        room.broadcastState();
      }
      break;
    }
    case 'skip_unplayable':
      room.skipUnplayable(conn.playerId);
      if (room.status === 'finished') {
        room.broadcastGameOver();
      } else {
        room.broadcastState();
      }
      break;
  }
}

const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end(`yggster game server — ${rooms.size} room(s) active, packs: ${listPacks().map((p) => p.name).join(', ')}`);
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.on('message', (data) => {
    try {
      handleMessage(ws, data.toString());
    } catch (err) {
      sendError(ws, (err as Error).message);
    }
  });

  ws.on('close', () => {
    const conn = connections.get(ws);
    connections.delete(ws);
    if (!conn) return;
    const room = rooms.get(conn.roomCode);
    if (!room) return;
    room.removePlayer(conn.playerId);
    if (room.isEmpty()) {
      rooms.delete(conn.roomCode);
    } else {
      room.broadcastState();
    }
  });
});

// Production sets HOST=127.0.0.1 (nginx is the only way in); dev listens everywhere so
// phones on the LAN can join.
const HOST = process.env.HOST;
server.listen(PORT, HOST, () => {
  const packs = listPacks();
  console.log(`Yggster game server listening on :${PORT}`);
  console.log(
    packs.length > 0
      ? `Found ${packs.length} pack(s): ${packs.map((p) => `${p.name} (${p.songCount})`).join(', ')}`
      : `No packs found -- run the CLI's enrich step in ../decks/*/ first.`,
  );
});
