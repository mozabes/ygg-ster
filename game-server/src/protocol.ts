// WS message protocol. Mirrored (manually) in game-client/src/protocol.ts --
// small enough that duplicating it across the two independent packages beats
// standing up a shared package.

export interface PackSummary {
  name: string;
  title: string;
  songCount: number;
}

export interface PlacedCard {
  id: string;
  title: string;
  artist: string;
  year: number;
}

export interface PlayerSummary {
  id: string;
  name: string;
  timeline: PlacedCard[];
  isHost: boolean;
}

export interface RoomSnapshot {
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  packs: PackSummary[];
  selectedPack: string | null;
  players: PlayerSummary[];
  currentPlayerId: string | null;
  winTarget: number;
  cardsRemaining: number;
}

// --- client -> server ---

export type ClientMessage =
  | { type: 'create_room'; playerName: string }
  | { type: 'join_room'; code: string; playerName: string }
  | { type: 'select_pack'; pack: string }
  | { type: 'start_game' }
  | { type: 'place_card'; insertIndex: number }
  | { type: 'skip_unplayable' };

// --- server -> client ---

export type ServerMessage =
  | { type: 'joined'; playerId: string; room: RoomSnapshot }
  | { type: 'room_state'; room: RoomSnapshot }
  | { type: 'your_turn'; songUrl: string }
  | { type: 'waiting_turn'; activePlayerName: string }
  | {
      type: 'turn_result';
      playerId: string;
      correct: boolean;
      card: PlacedCard;
      insertIndex: number;
    }
  | { type: 'game_over'; winnerId: string | null; room: RoomSnapshot }
  | { type: 'error'; message: string };
