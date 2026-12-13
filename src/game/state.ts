import { Chess, SQUARES, type Move, type Square } from "chess.js";
import { computed, signal } from "nsh";
import { openings } from "./openings";

export type Ending = "draw" | "resign";

const neighbors = SQUARES.map((_, index) =>
  [-8, 8, -1, 1, -9, -7, 7, 9].map(offset => index + offset)
    .filter(target => target >= 0 && target < 64 && Math.abs(target % 8 - index % 8) <= 1));

export function createGame(fen?: string) {
  const chess = new Chess(fen);
  let opening = fen ? openings.get(chess.hash()) ?? "自定义局面" : "初始局面";
  const selected = signal<Square | undefined>();
  const promotion = signal<Move[]>([]);

  function snapshot(moves: Move[], ending?: Ending) {
    const board = chess.board().flat();
    const turn = chess.turn();
    const white = turn === "w";
    const check = chess.isCheck();
    const side = white ? "白方" : "黑方";
    const opponent = white ? "黑方" : "白方";
    const kingCanStep = () => {
      const king = board.findIndex(piece => piece?.color === turn && piece.type === "k");
      return neighbors[king].some(target => !board[target] && !chess.isAttacked(SQUARES[target], white ? "b" : "w"));
    };
    const noReply = !ending && (check ? chess.isCheckmate() : !kingCanStep() && chess.isStalemate());
    const win = ending === "resign" || (check && noReply);
    const over = !!ending || noReply || chess.isDrawByFiftyMoves() ||
      chess.isThreefoldRepetition() || chess.isInsufficientMaterial();
    const status = win ? `${opponent}获胜` : over ? "和棋" : `${side}${check ? "应将" : "走棋"}`;
    const reason = ending === "resign" ? `${side}投降` : ending === "draw" ? "双方同意和棋" :
      win ? "将死" : "和棋";
    return {
      board, white, side, opponent, status, check, over, moves, opening,
      result: over ? { reason, score: win ? (white ? "0–1" : "1–0") : "½–½" } : undefined,
      last: moves.at(-1),
    };
  }

  const position = signal(snapshot([]));
  const choices = computed(() => {
    const square = selected();
    return square ? chess.moves({ square, verbose: true }) : [];
  });

  function update(moves: Move[], ending?: Ending) {
    selected.set(undefined);
    promotion.set([]);
    position.set(snapshot(moves, ending));
  }

  function play(move: Move) {
    const pending = promotion();
    if (position().over || (pending.length && !pending.some(option =>
      option.from === move.from && option.to === move.to && option.promotion === move.promotion))) return;
    const played = chess.move(move);
    opening = openings.get(chess.hash()) ?? opening;
    update([...position().moves, played]);
  }

  function choose(square: Square) {
    if (position().over || promotion().length) return;
    const options = choices().filter(move => move.to === square);
    if (options.length > 1) promotion.set(options);
    else if (options.length) play(options[0]);
    else selected.set(square !== selected() && chess.get(square)?.color === chess.turn() ? square : undefined);
  }

  function restart() {
    chess.reset();
    opening = "初始局面";
    update([]);
  }

  function finish(ending: Ending) {
    if (!position().over && !promotion().length) update(position().moves, ending);
  }

  return { position, choose, selected, choices, promotion, play, restart, finish };
}

export type Game = ReturnType<typeof createGame>;
