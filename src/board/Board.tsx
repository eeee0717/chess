import { Canvas, computed, effect, host, Image, platform, signal, Text, untracked, View, type GestureResponderEvent, type TouchPoint } from "nsh";
import { SQUARES, type Square } from "chess.js";
import { pieceNames, pieces } from "../art";
import type { Game } from "../game/state";
import { desktopMarks } from "../platform/desktop";
import { ink, moveHighlights, panel, paper, squareColor, yellow } from "../theme";
import { createMarks, squareAt, type DrawingEvent } from "./marks";

const indices = Array.from({ length: 8 }, (_, index) => index);

function CaptureMarker() {
  return (
    <Canvas testID="capture" class="absolute inset-0" style={{ pointerEvents: "none" }}
      draw={(context, { width }) => {
        const offset = width * 0.055;
        const length = width * 0.24;
        context.translate(width / 2, width / 2);
        for (let corner = 0; corner < 4; corner++) {
          context.save();
          context.translate(-width / 2, -width / 2);
          context.beginPath();
          context.moveTo(offset, length);
          context.lineTo(offset, offset);
          context.lineTo(length, offset);
          context.lineWidth = width * 0.085;
          context.strokeStyle = paper;
          context.stroke();
          context.lineWidth = width * 0.057;
          context.strokeStyle = "#DA354A";
          context.stroke();
          context.restore();
          context.rotate(Math.PI / 2);
        }
      }} />
  );
}

interface CellProps {
  game: Game;
  row: number;
  column: number;
  size: number;
  dragging?: Square;
  hovered?: Square;
  start: (event: GestureResponderEvent, column: number, row: number) => void;
  pickUp: (square: Square, image: string) => void;
  clearMarks: () => void;
}

function Cell(props: CellProps) {
  const game = props.game;
  const cell = props.row * 8 + props.column;
  const index = () => game.player() === "b" ? 63 - cell : cell;
  const square = () => SQUARES[index()];
  const piece = () => game.position().board[index()];
  const target = computed(() => game.choices().find(move => move.to === square()));
  const draggable = () => game.canHumanMove() && piece()?.color === (game.position().white ? "w" : "b");
  const dark = (props.row + props.column) % 2 === 1;
  const background = computed(() => {
    const { last, check, white } = game.position();
    const occupant = piece();
    if (check && occupant?.type === "k" && (occupant.color === "w") === white) return "#FF8176";
    const palette = moveHighlights();
    if (game.selected() === square()) return yellow;
    if (props.hovered === square() && target()) return palette.hover;
    if (last && (last.from === square() || last.to === square())) return dark ? palette.lastDark : palette.lastLight;
    return squareColor(dark);
  });
  const labelSize = () => Math.max(8, Math.round(props.size * 0.16));
  const inset = () => props.size < 60 ? 2 : 4;
  const pieceSize = () => props.size * (props.size < 60 ? 0.86 : 0.94);
  const label = () => {
    const occupant = piece();
    return occupant ? `${square()} ${occupant.color === "w" ? "白" : "黑"}${pieceNames[occupant.type]}` : square();
  };
  const artwork = () => {
    const occupant = piece();
    return occupant ? pieces[occupant.color === "w" ? occupant.type.toUpperCase() : occupant.type] : undefined;
  };
  return (
    <View role="button" testID={square()} accessibilityLabel={label()}
      onPress={() => { props.clearMarks(); game.choose(square()); }}
      onTouchStart={event => props.start(event, props.column, props.row)}
      onPanStart={draggable() ? () => props.pickUp(square(), artwork()!) : undefined}
      class="items-center justify-center focus-visible:ring-2 focus-visible:ring-ring"
      style={{ width: props.size, height: props.size, backgroundColor: background(), cursor: props.dragging ? "grabbing" : draggable() ? "grab" : "pointer" }}>
      {props.column === 0 && <Text class="absolute top-0 font-bold text-primary-foreground" style={{ left: inset(), fontSize: labelSize(), pointerEvents: "none" }}>{square()[1]}</Text>}
      {props.row === 7 && <Text class="absolute bottom-0 font-bold text-primary-foreground" style={{ right: inset(), fontSize: labelSize(), pointerEvents: "none" }}>{square()[0]}</Text>}
      {piece() && <Image src={artwork()} fadeDuration={0} style={{ width: pieceSize(), height: pieceSize(), pointerEvents: "none", opacity: props.dragging === square() ? 0.25 : 1 }} />}
      {target() && (target()?.captured ? <CaptureMarker /> :
        <View class="absolute rounded-full" style={{ width: props.size * 0.25, height: props.size * 0.25, backgroundColor: ink, opacity: 0.5 }} />)}
    </View>
  );
}

export function Board(props: { game: Game; size: number }) {
  const game = props.game;
  const marks = createMarks();
  const drag = signal<{ from: Square; image: string }>();
  const pointer = signal({ x: 0, y: 0 });
  const hovered = computed(() => drag() && squareAt(pointer(), game.player() === "b"));
  let origin: { id: number; column: number; row: number } | undefined;

  function start(event: GestureResponderEvent, column: number, row: number) {
    if (event.touches.length !== 1) return cancel();
    origin = { id: event.identifier, column, row };
    track(event);
  }

  function track(event: TouchPoint) {
    if (origin?.id === event.identifier) {
      pointer.set({ x: origin.column + event.locationX / props.size, y: origin.row + event.locationY / props.size });
    }
  }

  function pickUp(from: Square, image: string) {
    if (!origin || drag() || !game.canHumanMove()) return;
    marks.clear();
    game.select(from);
    drag.set({ from, image });
  }

  function cancel() {
    origin = undefined;
    if (drag()) game.select();
    drag.set(undefined);
  }

  function release(event: TouchPoint) {
    if (origin?.id !== event.identifier) return;
    track(event);
    origin = undefined;
    if (!drag()) return;
    const to = hovered();
    drag.set(undefined);
    if (to && game.choices().some(move => move.to === to)) game.choose(to);
    else game.select();
  }

  effect(() => {
    game.position();
    untracked(marks.clear);
  });
  effect(() => {
    props.size;
    untracked(cancel);
  });
  function draw(event: DrawingEvent) {
    if (drag() || game.promotion().length) return;
    if (event.phase === "start") game.select();
    marks.draw(event);
  }

  if (platform.os === "web") host.on<DrawingEvent>("board.mark", draw);
  const mouse = platform.desktop && platform.os !== "web" ? desktopMarks(() => props.size, draw) : undefined;

  return (
    <View class={`${panel} shrink-0`} style={{ borderWidth: 3 }}>
      <View testID="chessboard" class="overflow-hidden" style={{ borderRadius: 2 }}
        onContextMenu={mouse?.start} onMouseMove={mouse?.move} onMouseUp={mouse?.end} onMouseLeave={mouse?.cancel}
        onTouchMove={track} onTouchEnd={release} onTouchCancel={cancel}>
        {indices.map(row => (
          <View class="flex-row">
            {indices.map(column => <Cell row={row} column={column} size={props.size} game={game}
              dragging={drag()?.from} hovered={hovered()} start={start} pickUp={pickUp} clearMarks={marks.clear} />)}
          </View>
        ))}
        <Canvas class="absolute inset-0" style={{ pointerEvents: "none" }}
          draw={context => marks.paint(context, props.size)} />
        {drag() && <Image testID="dragged" src={drag()?.image} fadeDuration={0} class="absolute"
          style={{ pointerEvents: "none", width: props.size, height: props.size,
            left: (pointer().x - 0.5) * props.size, top: (pointer().y - 0.5) * props.size }} />}
      </View>
    </View>
  );
}
