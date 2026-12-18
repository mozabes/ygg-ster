import { Badge, Button, Card, Heading, Row, RowList, Stack, Text } from '@mozabes/ygg-ui';
import type { RoomSnapshot } from '../protocol';
import { Screen } from './Screen';
import styles from './LobbyScreen.module.css';

interface Props {
  room: RoomSnapshot;
  playerId: string;
  onSelectPack: (pack: string) => void;
  onStart: () => void;
}

export function LobbyScreen({ room, playerId, onSelectPack, onStart }: Props) {
  const isHost = room.players.find((p) => p.id === playerId)?.isHost ?? false;
  const canStart = isHost && !!room.selectedPack && room.players.length >= 1;

  return (
    <Screen>
      <Stack gap="2xSmall" align="center">
        <Text tone="muted">Room code</Text>
        <Text size="3xLarge" weight="heavy" tone="accent" className={styles.code}>{room.code}</Text>
      </Stack>

      <Stack gap="small">
        <Heading level={2} size="medium">Players ({room.players.length})</Heading>
        <RowList cards>
          {room.players.map((p) => (
            <Row key={p.id} end={p.isHost && <Badge variant="primary">Host</Badge>}>
              <Text weight="semibold" lines={1}>{p.name}</Text>
            </Row>
          ))}
        </RowList>
      </Stack>

      <Stack gap="small">
        <Heading level={2} size="medium">Pack</Heading>
        {isHost ? (
          room.packs.map((pack) => (
            <Card
              key={pack.name}
              interactive
              selected={pack.name === room.selectedPack}
              aria-pressed={pack.name === room.selectedPack}
              onClick={() => onSelectPack(pack.name)}
            >
              <Text weight="bold" tone="strong">{pack.title}</Text>
              <Text size="small" tone="muted">{pack.songCount} songs</Text>
            </Card>
          ))
        ) : (
          <Text tone="muted">
            {room.selectedPack ? room.packs.find((p) => p.name === room.selectedPack)?.title : 'Waiting for host to pick a pack…'}
          </Text>
        )}
      </Stack>

      {isHost ? (
        <Button variant="primary" size="large" block disabled={!canStart} onClick={onStart}>
          Start game
        </Button>
      ) : (
        <Text tone="muted" align="center">Waiting for the host to start…</Text>
      )}
    </Screen>
  );
}
