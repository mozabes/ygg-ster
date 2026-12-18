import { Stack, Text } from '@mozabes/ygg-ui';
import type { PlacedCard } from '../protocol';
import { YearRing } from './YearRing';

interface Props {
  card: PlacedCard;
  outcome?: 'correct' | 'incorrect';
}

export function RevealCard({ card, outcome }: Props) {
  return (
    <Stack gap="large" align="center">
      <YearRing year={card.year} size="large" outcome={outcome} />
      <Stack gap="2xSmall">
        <Text size="large" weight="bold" tone="strong" align="center">{card.title}</Text>
        <Text tone="muted" align="center">{card.artist}</Text>
      </Stack>
    </Stack>
  );
}
