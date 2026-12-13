import type { ContextMenuEvent, MouseEvent, Point } from "nsh";
import type { DrawingEvent, MarkColor } from "../board/marks";

export function desktopMarks(size: () => number, draw: (event: DrawingEvent) => void) {
  let color: MarkColor | undefined;

  function point(position: Point) {
    return { x: position.x / size(), y: position.y / size() };
  }

  function start({ position, modifiers }: ContextMenuEvent) {
    const red = modifiers.shift || modifiers.control;
    const blue = modifiers.alt || modifiers.platform || modifiers.altGraph;
    color = blue ? (red ? "yellow" : "blue") : (red ? "red" : "green");
    draw({ phase: "start", ...point(position), color });
  }

  function cancel() {
    if (!color) return;
    color = undefined;
    draw({ phase: "cancel" });
  }

  function move(event: MouseEvent) {
    if (!color) return;
    if (!event.pressedButton) return cancel();
    draw({ phase: "move", ...point(event.position), color });
  }

  function end(event: MouseEvent) {
    if (!color) return;
    draw({ phase: "end", ...point(event.position), color });
    color = undefined;
  }

  return { start, move, end, cancel };
}
