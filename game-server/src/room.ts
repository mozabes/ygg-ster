import type { WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';
import type { PlacedCard, RoomSnapshot, ServerMessage, PackSummary } from './protocol.js';
import { listPacks, loadShuffledPack, type Song } from './packs.js';

const WIN_TARGET = 10;

interface Player {
  id: string;
  name: string;
  ws: WebSocket;
  timeline: PlacedCard[];
}

export interface PlaceCardResult {
  correct: boolean;
  card: PlacedCard;
  insertIndex: number;
  playerId: string;
}

function send(ws: WebSocket, message: ServerMessage): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

export class Room {
  readonly code: string;
  status: 'lobby' | 'playing' | 'finished' = 'lobby';
  players: Player[] = [];
  selectedPack: string | null = null;
  private deck: Song[] = [];
  private currentDrawnSong: Song | null = null;
  private turnIndex = 0;
  private packs: PackSummary[];

  constructor(code: string) {
    this.code = code;
    this.packs = listPacks();
  }

  addPlayer(ws: WebSocket, name: string): Player {
    const player: Player = { id: randomUUID(), name, ws, timeline: [] };
    this.players.push(player);
    return player;
  }

  removePlayer(playerId: string): void {
    this.players = this.players.filter((p) => p.id !== playerId);
  }

  selectPack(pack: string): void {
    if (!this.packs.some((p) => p.name === pack)) {
      throw new Error(`Unknown pack "${pack}"`);
    }
    this.selectedPack = pack;
  }

  get currentPlayer(): Player | null {
    if (this.status !== 'playing') return null;
    return this.players[this.turnIndex] ?? null;
  }

  startGame(): void {
    if (this.status !== 'lobby') throw new Error('Game already started');
    if (!this.selectedPack) throw new Error('Pick a pack before starting');
    if (this.players.length < 1) throw new Error('Need at least one player');

    this.deck = loadShuffledPack(this.selectedPack);

    // Deal each player a starting card, already revealed and placed.
    for (const player of this.players) {
      const song = this.deck.pop();
      if (!song) throw new Error('Pack does not have enough songs to start');
      player.timeline.push(toCard(song));
    }

    this.turnIndex = 0;
    this.status = 'playing';
    this.drawForCurrentTurn();
  }

  private drawForCurrentTurn(): void {
    const song = this.deck.pop();
    if (!song) {
      this.finishGame();
      return;
    }
    this.currentDrawnSong = song;
  }

  private finishGame(): void {
    this.status = 'finished';
    this.currentDrawnSong = null;
  }

  private winnerId(): string | null {
    if (this.players.length === 0) return null;
    const best = this.players.reduce((a, b) => (b.timeline.length > a.timeline.length ? b : a));
    const tied = this.players.filter((p) => p.timeline.length === best.timeline.length);
    return tied.length === 1 ? best.id : null;
  }

  placeCard(playerId: string, insertIndex: number): PlaceCardResult {
    const player = this.currentPlayer;
    if (!player || player.id !== playerId) throw new Error('Not your turn');
    if (!this.currentDrawnSong) throw new Error('No card is currently in play');
    if (insertIndex < 0 || insertIndex > player.timeline.length) {
      throw new Error('Invalid insert position');
    }

    const song = this.currentDrawnSong;
    const card = toCard(song);
    const left = player.timeline[insertIndex - 1];
    const right = player.timeline[insertIndex];
    const correct = (!left || left.year <= song.year) && (!right || song.year <= right.year);

    if (correct) {
      player.timeline.splice(insertIndex, 0, card);
    }

    this.currentDrawnSong = null;

    const wonByTarget = correct && player.timeline.length >= WIN_TARGET;
    this.turnIndex = (this.turnIndex + 1) % this.players.length;

    if (wonByTarget) {
      this.finishGame();
    } else {
      this.drawForCurrentTurn();
    }

    return { correct, card, insertIndex, playerId };
  }

  // YouTube can refuse to embed a given video for a given viewer (age-gated,
  // region-locked, sign-in required, etc.) in ways we can't predict or work
  // around. When a player's client reports that, discard the song and draw
  // a replacement for the same turn rather than leaving them stuck.
  skipUnplayable(playerId: string): void {
    const player = this.currentPlayer;
    if (!player || player.id !== playerId) throw new Error('Not your turn');
    if (!this.currentDrawnSong) throw new Error('No card is currently in play');
    this.currentDrawnSong = null;
    this.drawForCurrentTurn();
  }

  toSnapshot(): RoomSnapshot {
    return {
      code: this.code,
      status: this.status,
      packs: this.packs,
      selectedPack: this.selectedPack,
      players: this.players.map((p, i) => ({
        id: p.id,
        name: p.name,
        timeline: p.timeline,
        isHost: i === 0,
      })),
      currentPlayerId: this.currentPlayer?.id ?? null,
      winTarget: WIN_TARGET,
      cardsRemaining: this.deck.length,
    };
  }

  // Sends room_state to everyone, plus the current turn's song URL privately
  // to the active player only -- title/artist/year never go out before the
  // card is placed, for anyone.
  broadcastState(): void {
    const snapshot = this.toSnapshot();
    const active = this.currentPlayer;

    for (const player of this.players) {
      send(player.ws, { type: 'room_state', room: snapshot });

      if (this.status !== 'playing') continue;

      if (active && player.id === active.id && this.currentDrawnSong) {
        send(player.ws, { type: 'your_turn', songUrl: this.currentDrawnSong.url! });
      } else if (active) {
        send(player.ws, { type: 'waiting_turn', activePlayerName: active.name });
      }
    }
  }

  broadcastTurnResult(result: PlaceCardResult): void {
    for (const player of this.players) {
      send(player.ws, { type: 'turn_result', ...result });
    }
  }

  broadcastGameOver(): void {
    const snapshot = this.toSnapshot();
    const winnerId = this.winnerId();
    for (const player of this.players) {
      send(player.ws, { type: 'game_over', winnerId, room: snapshot });
    }
  }

  isEmpty(): boolean {
    return this.players.length === 0;
  }
}

function toCard(song: Song): PlacedCard {
  return { id: song.id, title: song.title, artist: song.artist, year: song.year };
}
