import { SQUARES, type Square } from "chess.js";
import { signal, type CanvasRenderingContext2D, type Point } from "nsh";

const brushes = { green: "#078742", red: "#CF303A", blue: "#1555CE", yellow: "#E99500" };
export type MarkColor = keyof typeof brushes;
type Mark = { from: Square; to: Square; color: MarkColor };
export type DrawingEvent = { phase: "cancel" } | (Point & {
  phase: "start" | "move" | "end";
  color: Mark["color"];
});

export function squareAt(point: Point, flipped = false): Square | undefined {
  const column = Math.floor(point.x);
  const row = Math.floor(point.y);
  if (column < 0 || row < 0 || column >= 8 || row >= 8) return;
  const index = row * 8 + column;
  return SQUARES[flipped ? 63 - index : index];
}

const centers = new Map(SQUARES.map((square, index) =>
  [square, { x: index % 8 + 0.5, y: Math.floor(index / 8) + 0.5 }] as const));

function snap(from: Square, pointer: Point) {
  const origin = centers.get(from)!;
  let nearest = from;
  let distance = Infinity;
  for (const [square, point] of centers) {
    const dx = Math.abs(point.x - origin.x);
    const dy = Math.abs(point.y - origin.y);
    if (dx && dy && dx !== dy && dx * dy !== 2) continue;
    const delta = (point.x - pointer.x) ** 2 + (point.y - pointer.y) ** 2;
    if (delta < distance) {
      distance = delta;
      nearest = square;
    }
  }
  return nearest;
}

export function createMarks() {
  const marks = signal<Mark[]>([]);
  const preview = signal<Mark>();
  let origin: Square | undefined;
  let free = false;

  function clear() {
    origin = undefined;
    preview.set(undefined);
    if (marks().length) marks.set([]);
  }

  function draw(event: DrawingEvent) {
    if (event.phase === "cancel") {
      origin = undefined;
      preview.set(undefined);
      return;
    }
    const square = squareAt(event);
    if (event.phase === "start") {
      origin = square;
      free = false;
    }
    if (!origin) return preview.set(undefined);
    if (!square) free = true;
    const to = free ? square : snap(origin, event);
    const next = to && { from: origin, to, color: event.color };
    if (event.phase !== "end") {
      if (preview()?.to !== to || event.phase === "start") preview.set(next);
      return;
    }
    origin = undefined;
    preview.set(undefined);
    if (!next) return;
    const same = (mark: Mark) => mark.from === next.from && mark.to === next.to;
    const existing = marks().find(same);
    const remaining = marks().filter(mark => !same(mark));
    marks.set(existing?.color === next.color ? remaining : [...remaining, next]);
  }

  function paint(context: CanvasRenderingContext2D, size: number) {
    context.scale(size, size);
    for (const mark of [...marks(), preview()]) {
      if (!mark) continue;
      const start = centers.get(mark.from)!;
      const end = centers.get(mark.to)!;
      context.save();
      context.translate(start.x, start.y);
      context.globalAlpha = mark === preview() ? 0.58 : 0.83;
      context.fillStyle = context.strokeStyle = brushes[mark.color];
      context.beginPath();
      if (mark.from === mark.to) {
        context.lineWidth = 0.095;
        context.arc(0, 0, 0.44, 0, Math.PI * 2);
        context.stroke();
      } else {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        context.rotate(Math.atan2(dy, dx));
        context.moveTo(0, -0.075);
        context.lineTo(length - 0.39, -0.075);
        context.lineTo(length - 0.39, -0.21);
        context.lineTo(length, 0);
        context.lineTo(length - 0.39, 0.21);
        context.lineTo(length - 0.39, 0.075);
        context.lineTo(0, 0.075);
        context.arc(0, 0, 0.075, Math.PI / 2, 1.5 * Math.PI);
        context.fill();
      }
      context.restore();
    }
  }
  return { marks, preview, draw, paint, clear };
}
