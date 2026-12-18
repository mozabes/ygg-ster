import { useState } from 'react';
import { Alert, Button, Heading, Input, Stack, Text } from '@mozabes/ygg-ui';
import { Screen } from './Screen';

interface Props {
  connected: boolean;
  error: string | null;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
}

export function JoinScreen({ connected, error, onCreate, onJoin }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');

  const canSubmit = connected && name.trim().length > 0 && (mode === 'create' || code.trim().length === 4);

  const submit = () => {
    if (!canSubmit) return;
    if (mode === 'create') onCreate(name.trim());
    else onJoin(code.trim(), name.trim());
  };

  return (
    <Screen centered>
      <Heading level={1} size="3xLarge" align="center">
        Ygg<Text as="span" tone="accent" size="inherit" weight="heavy">ster</Text>
      </Heading>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Stack gap="large">
          <Input
            size="large"
            label="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mike"
            maxLength={20}
            autoComplete="off"
          />
          {mode === 'join' && (
            <Input
              size="large"
              label="Room code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 4))}
              placeholder="ABCD"
              autoCapitalize="characters"
              autoComplete="off"
            />
          )}
          <Button type="submit" variant="primary" size="large" block disabled={!canSubmit}>
            {mode === 'create' ? 'Create game' : 'Join game'}
          </Button>
          <Button size="large" block onClick={() => setMode(mode === 'create' ? 'join' : 'create')}>
            {mode === 'create' ? 'I have a room code' : 'Start a new game instead'}
          </Button>
        </Stack>
      </form>

      {!connected && <Text tone="muted" align="center" role="status">Connecting to server…</Text>}
      {error && <Alert variant="danger">{error}</Alert>}
    </Screen>
  );
}
