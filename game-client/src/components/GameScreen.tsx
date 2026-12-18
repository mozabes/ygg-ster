import { useEffect, useState } from 'react';
import { Button, Dialog, Heading, Text } from '@mozabes/ygg-ui';
import type { RoomSnapshot } from '../protocol';
import type { TurnResult, TurnState } from '../ws';
import { PlayerTabs } from './PlayerTabs';
import { RevealCard } from './RevealCard';
import { Timeline } from './Timeline';
import { Screen } from './Screen';

interface Props {
  room: RoomSnapshot;
  playerId: string;
  turn: TurnState;
  lastResult: TurnResult | null;
  onPlaceCard: (insertIndex: number) => void;
  onClearResult: () => void;
  onSkipUnplayable: () => void;
}

export function GameScreen({ room, playerId, turn, lastResult, onPlaceCard, onClearResult, onSkipUnplayable }: Props) {
  const [viewedPlayerId, setViewedPlayerId] = useState(playerId);
  const isMyTurn = room.currentPlayerId === playerId;

  // Snap back to your own timeline the moment it becomes your turn, even if
  // you were browsing someone else's.
  useEffect(() => {
    if (isMyTurn) setViewedPlayerId(playerId);
  }, [isMyTurn, playerId]);

  const activePlayer = room.players.find((p) => p.id === room.currentPlayerId);
  const viewedPlayer = room.players.find((p) => p.id === viewedPlayerId) ?? room.players[0];
  const resultForMe = lastResult && lastResult.playerId === playerId ? lastResult : null;
  const showMystery = isMyTurn && viewedPlayerId === playerId && turn?.kind === 'yours';

  return (
    <Screen>
      {!isMyTurn && (
        <PlayerTabs
          players={room.players}
          viewedPlayerId={viewedPlayer.id}
          activePlayerId={room.currentPlayerId}
          winTarget={room.winTarget}
          onSelect={setViewedPlayerId}
        />
      )}

      <div>
        <Heading level={1} size="xLarge" align="center">{isMyTurn ? 'Your turn!' : `${activePlayer?.name ?? '…'}'s turn`}</Heading>
        <Text tone="muted" align="center">
          {viewedPlayer.id === playerId ? 'Your timeline' : `${viewedPlayer.name}'s timeline`}
        </Text>
      </div>

      <Timeline
        cards={viewedPlayer.timeline}
        interactive={showMystery}
        mysterySongUrl={showMystery && turn?.kind === 'yours' ? turn.songUrl : undefined}
        onConfirm={onPlaceCard}
        onSkipUnplayable={onSkipUnplayable}
      />

      <Dialog
        open={resultForMe !== null}
        onClose={onClearResult}
        size="small"
        label={resultForMe?.correct ? 'Correct! 🎉' : 'Not quite 😬'}
        footer={<Button variant="primary" block onClick={onClearResult}>Continue</Button>}
      >
        {resultForMe && <RevealCard card={resultForMe.card} outcome={resultForMe.correct ? 'correct' : 'incorrect'} />}
      </Dialog>
    </Screen>
  );
}
