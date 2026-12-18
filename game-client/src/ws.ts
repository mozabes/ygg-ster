import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientMessage, PlacedCard, RoomSnapshot, ServerMessage } from './protocol';

export type TurnState =
  | { kind: 'yours'; songUrl: string }
  | { kind: 'waiting'; activePlayerName: string }
  | null;

export interface TurnResult {
  playerId: string;
  correct: boolean;
  card: PlacedCard;
  insertIndex: number;
}

export interface GameOver {
  winnerId: string | null;
  room: RoomSnapshot;
}

// Connects to the same host the page was loaded from so it works whether
// opened via localhost or a LAN IP (phones need the latter to reach the host).
function wsUrl(): string {
  // Must be wss:// on an https page - browsers block mixed-content sockets.
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  // Behind nginx the socket rides the page's own origin at /ws (nginx proxies it to the
  // game-server). In dev VITE_WS_PORT points at the standalone game-server.
  const port = import.meta.env.VITE_WS_PORT ?? (import.meta.env.DEV ? '8788' : '');
  return port ? `${scheme}://${location.hostname}:${port}` : `${scheme}://${location.host}/ws`;
}

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [turn, setTurn] = useState<TurnState>(null);
  const [lastResult, setLastResult] = useState<TurnResult | null>(null);
  const [gameOver, setGameOver] = useState<GameOver | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ws = new WebSocket(wsUrl());
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data) as ServerMessage;
      switch (msg.type) {
        case 'joined':
          setPlayerId(msg.playerId);
          setRoom(msg.room);
          break;
        case 'room_state':
          setRoom(msg.room);
          if (msg.room.status !== 'playing') setTurn(null);
          break;
        case 'your_turn':
          setTurn({ kind: 'yours', songUrl: msg.songUrl });
          break;
        case 'waiting_turn':
          setTurn({ kind: 'waiting', activePlayerName: msg.activePlayerName });
          break;
        case 'turn_result':
          setLastResult({ playerId: msg.playerId, correct: msg.correct, card: msg.card, insertIndex: msg.insertIndex });
          break;
        case 'game_over':
          setGameOver({ winnerId: msg.winnerId, room: msg.room });
          setTurn(null);
          break;
        case 'error':
          setError(msg.message);
          break;
      }
    };

    return () => ws.close();
  }, []);

  const send = useCallback((msg: ClientMessage) => {
    wsRef.current?.send(JSON.stringify(msg));
  }, []);

  const createRoom = useCallback((playerName: string) => send({ type: 'create_room', playerName }), [send]);
  const joinRoom = useCallback(
    (code: string, playerName: string) => send({ type: 'join_room', code, playerName }),
    [send],
  );
  const selectPack = useCallback((pack: string) => send({ type: 'select_pack', pack }), [send]);
  const startGame = useCallback(() => send({ type: 'start_game' }), [send]);
  const placeCard = useCallback((insertIndex: number) => send({ type: 'place_card', insertIndex }), [send]);
  const skipUnplayable = useCallback(() => send({ type: 'skip_unplayable' }), [send]);
  const clearLastResult = useCallback(() => setLastResult(null), []);
  const clearError = useCallback(() => setError(null), []);

  return {
    connected,
    playerId,
    room,
    turn,
    lastResult,
    gameOver,
    error,
    createRoom,
    joinRoom,
    selectPack,
    startGame,
    placeCard,
    skipUnplayable,
    clearLastResult,
    clearError,
  };
}
