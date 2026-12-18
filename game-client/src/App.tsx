import { useGameSocket } from './ws';
import { JoinScreen } from './components/JoinScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { GameScreen } from './components/GameScreen';
import { GameOverScreen } from './components/GameOverScreen';

export default function App() {
  const {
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
  } = useGameSocket();

  if (!room || !playerId) {
    return (
      <JoinScreen
        connected={connected}
        error={error}
        onCreate={(name) => {
          clearError();
          createRoom(name);
        }}
        onJoin={(code, name) => {
          clearError();
          joinRoom(code, name);
        }}
      />
    );
  }

  if (gameOver) {
    return <GameOverScreen room={gameOver.room} winnerId={gameOver.winnerId} />;
  }

  if (room.status === 'lobby') {
    return <LobbyScreen room={room} playerId={playerId} onSelectPack={selectPack} onStart={startGame} />;
  }

  return (
    <GameScreen
      room={room}
      playerId={playerId}
      turn={turn}
      lastResult={lastResult}
      onPlaceCard={placeCard}
      onClearResult={clearLastResult}
      onSkipUnplayable={skipUnplayable}
    />
  );
}
