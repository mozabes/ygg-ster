import { useEffect, useState } from 'react';
import { DndContext, useDroppable, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent, type DragOverEvent } from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, CheckIcon, Divider, DragHandle, EmptyState, Row, Stack, Text } from '@mozabes/ygg-ui';
import type { PlacedCard } from '../protocol';
import { HiddenYouTubeHost, PlayPauseButton, useYouTubePlayer } from './HiddenYouTubePlayer';
import { YearRing } from './YearRing';
import styles from './Timeline.module.css';

const MYSTERY_ID = '__mystery__';
type ContainerId = 'staging' | 'timeline';

interface Props {
  cards: PlacedCard[];
  interactive: boolean;
  mysterySongUrl?: string;
  onConfirm?: (insertIndex: number) => void;
  onSkipUnplayable?: () => void;
}

function TimelineCard({ card }: { card: PlacedCard }) {
  return (
    <Row card end={<YearRing year={card.year} />}>
      <Text weight="bold" tone="strong" lines={1}>{card.title}</Text>
      <Text size="small" tone="muted" lines={1}>{card.artist}</Text>
    </Row>
  );
}

// Existing cards are fixed history -- not draggable themselves, but still
// full sortable participants so they get the library's default slide-out-
// of-the-way animation as the mystery card passes over them.
function SortableCard({ card }: { card: PlacedCard }) {
  const { setNodeRef, transform, transition } = useSortable({ id: card.id, disabled: true });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div ref={setNodeRef} style={style}>
      <TimelineCard card={card} />
    </div>
  );
}

function MysteryRow({
  label,
  status,
  ready,
  playing,
  hasVideo,
  submittable,
  onToggle,
  onConfirm,
}: {
  label: string;
  status: string;
  ready: boolean;
  playing: boolean;
  hasVideo: boolean;
  submittable: boolean;
  onToggle: () => void;
  onConfirm: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: MYSTERY_ID });
  const style = { transform: CSS.Transform.toString(transform), transition };

  // A finger or mouse can grab it anywhere; from the keyboard it's the handle (space, then arrows).
  return (
    <Row
      card
      movable
      dragging={isDragging}
      ref={setNodeRef}
      style={style}
      {...listeners}
      className={styles.mystery}
      end={
        <Stack direction="row" gap="small" align="center">
          <PlayPauseButton ready={ready} playing={playing} hasVideo={hasVideo} onToggle={onToggle} />
          {submittable && (
            <Button circle variant="success" onClick={onConfirm} aria-label="Confirm placement">
              <CheckIcon />
            </Button>
          )}
          <DragHandle label="Move the mystery song" ref={setActivatorNodeRef} {...attributes} className={styles.grip} />
        </Stack>
      }
    >
      <Text weight="heavy" tone="inherit">{label}</Text>
      <Text size="small" tone="inherit">{status}</Text>
    </Row>
  );
}

// A droppable container that's also a sortable list -- lets an empty
// container (staging with nothing in it) still register as a valid drop
// target, per dnd-kit's standard "multiple containers" pattern.
function DropList({ id, items, children }: { id: ContainerId; items: string[]; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <SortableContext id={id} items={items} strategy={verticalListSortingStrategy}>
      <Stack ref={setNodeRef} gap="small">
        {children}
      </Stack>
    </SortableContext>
  );
}

// The list shows newest at the top, so the card above the mystery is newer and the one below older.
function rangeLabel(sorted: PlacedCard[], rowIndex: number): string {
  const older = sorted[rowIndex]?.year;
  const newer = sorted[rowIndex - 1]?.year;
  if (older != null && newer != null) return `${older} - ${newer} ?`;
  if (older != null) return `After ${older} ?`;
  if (newer != null) return `Before ${newer} ?`;
  return 'When was this song?';
}

export function Timeline({ cards, interactive, mysterySongUrl, onConfirm, onSkipUnplayable }: Props) {
  // Newest at the top, oldest at the bottom.
  const sorted = [...cards].sort((a, b) => b.year - a.year);
  const cardIds = sorted.map((c) => c.id);

  // Mystery card starts in its own "staging" slot, entirely outside the
  // real timeline array -- so it never defaults to "earliest" and an
  // accidental tap on confirm can't submit a guess nobody made.
  const [staging, setStaging] = useState<string[]>([MYSTERY_ID]);
  const [timeline, setTimeline] = useState<string[]>(cardIds);

  useEffect(() => {
    setStaging([MYSTERY_ID]);
    setTimeline(cardIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mysterySongUrl, interactive, cards.length]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const player = useYouTubePlayer(mysterySongUrl, (reason) => {
    console.warn('Playback unavailable:', reason);
    onSkipUnplayable?.();
  });

  if (!interactive) {
    if (sorted.length === 0) return <EmptyState title="No cards yet" />;
    return (
      <Stack gap="small">
        {sorted.map((card) => (
          <TimelineCard key={card.id} card={card} />
        ))}
      </Stack>
    );
  }

  const findContainer = (id: string): ContainerId | undefined => {
    if (id === 'staging' || staging.includes(id)) return 'staging';
    if (id === 'timeline' || timeline.includes(id)) return 'timeline';
    return undefined;
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || active.id !== MYSTERY_ID) return;
    const from = findContainer(String(active.id));
    const to = findContainer(String(over.id));
    if (!from || !to || from === to) return;

    if (to === 'timeline') {
      setStaging([]);
      setTimeline((t) => {
        const withoutMystery = t.filter((id) => id !== MYSTERY_ID);
        const overIndex = withoutMystery.indexOf(String(over.id));
        const insertAt = overIndex === -1 ? withoutMystery.length : overIndex;
        return [...withoutMystery.slice(0, insertAt), MYSTERY_ID, ...withoutMystery.slice(insertAt)];
      });
    } else {
      setTimeline((t) => t.filter((id) => id !== MYSTERY_ID));
      setStaging([MYSTERY_ID]);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const container = findContainer(String(active.id));
    const overContainer = findContainer(String(over.id));
    if (container !== 'timeline' || overContainer !== 'timeline') return;
    const oldIndex = timeline.indexOf(String(active.id));
    const newIndex = timeline.indexOf(String(over.id));
    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      setTimeline(arrayMove(timeline, oldIndex, newIndex));
    }
  };

  const placed = timeline.includes(MYSTERY_ID);
  const rowIndex = timeline.indexOf(MYSTERY_ID);
  // The server counts positions oldest-first: the insert index is how many cards are older,
  // i.e. how many sit below the mystery card in this newest-first list.
  const insertIndex = cards.length - rowIndex;
  const status = !player.hasVideo
    ? 'Unavailable'
    : !player.ready
      ? 'Loading…'
      : player.playing
        ? 'Playing…'
        : player.stalled
          ? 'Stopped, tap play'
          : 'Paused';

  const mysteryRow = (
    <MysteryRow
      key={MYSTERY_ID}
      label={rangeLabel(sorted, rowIndex)}
      status={status}
      ready={player.ready}
      playing={player.playing}
      hasVideo={player.hasVideo}
      submittable={placed}
      onToggle={player.toggle}
      onConfirm={() => placed && onConfirm?.(insertIndex)}
    />
  );

  return (
    <DndContext sensors={sensors} modifiers={[restrictToVerticalAxis]} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
      <Stack gap="medium">
        <DropList id="staging" items={staging}>
          {!placed && mysteryRow}
        </DropList>
        <Divider spacing="none">{placed ? 'Tap the tick to lock it in' : 'Drag it into your timeline'}</Divider>
        <DropList id="timeline" items={timeline}>
          {timeline.map((id) => (id === MYSTERY_ID ? mysteryRow : <SortableCard key={id} card={sorted.find((c) => c.id === id)!} />))}
        </DropList>
      </Stack>
      <HiddenYouTubeHost hostRef={player.hostRef} />
    </DndContext>
  );
}
