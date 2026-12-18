import { Heading, Row, RowList, Stack, Text } from '@mozabes/ygg-ui';
import type { RoomSnapshot } from '../protocol';
import { Screen } from './Screen';

interface Props {
  room: RoomSnapshot;
  winnerId: string | null;
}

export function GameOverScreen({ room, winnerId }: Props) {
  const winner = room.players.find((p) => p.id === winnerId);
  const standings = [...room.players].sort((a, b) => b.timeline.length - a.timeline.length);

  return (
    <Screen centered>
      <Stack gap="small" align="center">
        <Text size="4xLarge" aria-hidden="true">🏆</Text>
        <Heading level={1} size="2xLarge" align="center">{winner ? `${winner.name} wins!` : "It's a tie!"}</Heading>
      </Stack>

      <RowList cards>
        {standings.map((p) => (
          <Row key={p.id} end={<Text as="span" tone="muted" numeric>{p.timeline.length} cards</Text>}>
            <Text weight="semibold" lines={1}>{p.name}</Text>
          </Row>
        ))}
      </RowList>
    </Screen>
  );
}
