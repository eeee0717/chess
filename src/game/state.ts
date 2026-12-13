import { Chess, type Move, type Square } from "chess.js";
import { computed, signal } from "nsh";
import { openings } from "./openings.generated";

export type Ending = "draw" | "resign";

export function createGame(fen?: string) {
  const chess = new Chess(fen);
  let opening = fen ? openings[chess.hash()] ?? "自定义局面" : "初始局面";
  const selected = signal<Square | undefined>();
  const promotion = signal<Move[]>([]);

  function snapshot(ending?: Ending) {
    const moves = chess.history({ verbose: true });
    const white = chess.turn() === "w";
    const check = chess.isCheck();
    const side = white ? "白方" : "黑方";
    const opponent = white ? "黑方" : "白方";
    const over = !!ending || chess.isGameOver();
    const win = ending === "resign" || chess.isCheckmate();
    const status = win ? `${opponent}获胜` : over ? "和棋" : `${side}${check ? "应将" : "走棋"}`;
    const reason = ending === "resign" ? `${side}投降` : ending === "draw" ? "双方同意和棋" :
      win ? "将死" : "和棋";
    return {
      board: chess.board().flat(), white, side, opponent, status, check, over, moves, opening,
      result: over ? { reason, score: win ? (white ? "0–1" : "1–0") : "½–½" } : undefined,
      last: moves.at(-1),
    };
  }

  const position = signal(snapshot());
  const choices = computed(() => {
    const square = selected();
    return square ? chess.moves({ square, verbose: true }) : [];
  });

  function update(ending?: Ending) {
    selected.set(undefined);
    promotion.set([]);
    position.set(snapshot(ending));
  }

  function play(move: Move) {
    if (position().over) return;
    chess.move(move);
    opening = openings[chess.hash()] ?? opening;
    update();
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
    update();
  }

  function finish(ending: Ending) {
    if (!position().over && !promotion().length) update(ending);
  }

  return { position, choose, selected, choices, promotion, play, restart, finish };
}

export type Game = ReturnType<typeof createGame>;
