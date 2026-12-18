import { Tabs, Text } from '@mozabes/ygg-ui';
import type { PlayerSummary } from '../protocol';

interface Props {
  players: PlayerSummary[];
  viewedPlayerId: string;
  activePlayerId: string | null;
  winTarget: number;
  onSelect: (playerId: string) => void;
}

export function PlayerTabs({ players, viewedPlayerId, activePlayerId, winTarget, onSelect }: Props) {
  return (
    <Tabs
      variant="pill"
      label="Whose timeline"
      value={viewedPlayerId}
      onChange={onSelect}
      tabs={players.map((p) => ({
        value: p.id,
        label: (
          <span>
            {p.id === activePlayerId && '🎵 '}
            {p.name}{' '}
            <Text as="span" size="small" tone="muted" numeric>
              {p.timeline.length}/{winTarget}
            </Text>
          </span>
        ),
      }))}
    />
  );
}
