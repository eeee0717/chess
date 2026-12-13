import { SQUARES } from "chess.js";
import { expect, test } from "nsh/test";
import { createMarks, squareAt } from "../src/board/marks";

test("every cell includes its top and left edges and excludes its bottom and right", () => {
  for (const square of SQUARES) {
    const left = "abcdefgh".indexOf(square[0]);
    const top = 8 - Number(square[1]);
    for (const column of [0, 0.5, 0.999999]) {
      for (const row of [0, 0.5, 0.999999]) {
        expect(squareAt({ x: left + column, y: top + row })).toBe(square);
      }
    }
    for (const outside of [-0.1, 8]) {
      expect(squareAt({ x: outside, y: top })).toBeUndefined();
      expect(squareAt({ x: left, y: outside })).toBeUndefined();
    }
  }
});

test("all 4096 center pairs snap to a queen or knight target and toggle cleanly", () => {
  const marks = createMarks();
  const points = SQUARES.map((_, index) => ({ x: index % 8 + 0.5, y: Math.floor(index / 8) + 0.5 }));
  for (const [index, start] of points.entries()) {
    const allowed = points.filter(point => {
      const dx = Math.abs(start.x - point.x);
      const dy = Math.abs(start.y - point.y);
      return dx === 0 || dy === 0 || dx === dy || dx ** 2 + dy ** 2 === 5;
    });
    for (const end of points) {
      const distance = (point: typeof start) => Math.hypot(end.x - point.x, end.y - point.y);
      const closest = allowed.reduce((best, point) => distance(point) < distance(best) ? point : best);
      for (const [color, remove] of [["red", false], ["blue", false], ["blue", true]] as const) {
        marks.draw({ ...start, phase: "start", color });
        marks.draw({ ...end, phase: "end", color });
        expect(marks.marks()).toEqual(remove ? [] : [{ from: SQUARES[index], to: SQUARES[points.indexOf(closest)], color }]);
      }
    }
  }
});

test("arrows snap until the pointer leaves the board, and cancel cleanly", () => {
  const marks = createMarks();
  const start = { phase: "start", x: 0.5, y: 0.5, color: "green" } as const;
  const end = { phase: "end", x: 4.5, y: 1.5, color: "green" } as const;
  marks.draw(start);
  marks.draw(end);
  expect(marks.marks()[0].to).toBe("e8");
  marks.draw(start);
  marks.draw({ ...start, phase: "move", x: -1 });
  marks.draw(end);
  expect(marks.marks()[1].to).toBe("e7");
  marks.draw(start);
  marks.draw({ phase: "cancel" });
  expect(marks.preview()).toBeUndefined();
  expect(marks.marks().length).toBe(2);
  marks.clear();
  expect(marks.marks()).toEqual([]);
});

test("an out-of-board start cannot leave a previous preview visible", () => {
  const marks = createMarks();
  const start = { phase: "start", x: 1, y: 1, color: "green" } as const;
  for (const outside of [{ x: -1 }, { x: 8 }, { y: -1 }, { y: 8 }]) {
    marks.draw(start);
    marks.draw({ ...start, ...outside });
    marks.draw({ ...start, phase: "end" });
    expect(marks.preview()).toBeUndefined();
    expect(marks.marks()).toEqual([]);
  }
});
