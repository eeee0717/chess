import type { Opponent } from "../game/state";

type Input = { pieces: number[]; aux: number[] };
type Score = (input: Input & { indices: number[] }) => Promise<number[]>;

export function pawnInput(fen: string): Input {
  const [placement, turn, rights, ep] = fen.split(" ");
  const black = turn === "b";
  const pieces = Array<number>(64).fill(0);
  let cursor = 0;
  for (const symbol of placement) {
    if (symbol === "/") continue;
    if (Number(symbol)) {
      cursor += Number(symbol);
      continue;
    }
    const own = (symbol === symbol.toLowerCase()) === black;
    pieces[cursor ^ (black ? 0 : 56)] = "pnbrqk".indexOf(symbol.toLowerCase()) + (own ? 1 : 7);
    cursor++;
  }
  const castle = [...(black ? "kqKQ" : "KQkq")].reduce((bits, key, index) =>
    rights.includes(key) ? bits | (1 << index) : bits, 0);
  return { pieces, aux: [castle, ep === "-" ? 0 : ep.charCodeAt(0) - 96] };
}

export function pawnOpponent(score: Score, replies?: Record<string, string>): Opponent {
  return async ({ fen, legalUci }) => {
    const reply = replies?.[fen];
    if (reply && legalUci.includes(reply)) return reply;
    const black = fen.split(" ")[1] === "b";
    const square = (uci: string, offset: number) =>
      (uci.charCodeAt(offset) - 97 + 8 * (Number(uci[offset + 1]) - 1)) ^ (black ? 56 : 0);
    const candidates = legalUci.filter(move => move.length === 4 || move[4] === "q").sort();
    if (!candidates.length) throw new Error("No Pawn candidates");
    const indices = candidates.map(move => square(move, 0) * 64 + square(move, 2));
    const scores = await score({ ...pawnInput(fen), indices });
    if (!Array.isArray(scores) || scores.length !== indices.length || !scores.every(Number.isFinite)) {
      throw new Error("Invalid Pawn scores");
    }
    return candidates[scores.indexOf(Math.max(...scores))];
  };
}
