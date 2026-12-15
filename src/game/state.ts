import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { computed, signal } from "nsh";
import { openings } from "./openings";

export type Ending = "draw" | "resign";
export type Opponent = (input: { fen: string; legalUci: readonly string[] }) => Promise<string>;

const neighbors = SQUARES.map((_, index) =>
  [-8, 8, -1, 1, -9, -7, 7, 9].map(offset => index + offset)
    .filter(target => target >= 0 && target < 64 && Math.abs(target % 8 - index % 8) <= 1));

const material = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const captureOrder = "pnbrq";
const logitPerPawn = 0.368208;

export function createGame(fen?: string, computer?: Opponent, evaluate?: (fen: string) => Promise<number | null>) {
  const chess = new Chess(fen);
  const player = signal<Color>();
  const failed = signal(false);
  const value = signal<number>();
  let captures: Record<Color, PieceSymbol[]> = { w: [], b: [] };
  let opening = fen ? openings.get(chess.hash()) ?? "自定义局面" : "初始局面";
  const selected = signal<Square | undefined>();
  const promotion = signal<Move[]>([]);

  function snapshot(moves: Move[], ending?: Ending) {
    const board = chess.board().flat();
    const balance = board.reduce((sum, piece) => piece ? sum + (piece.color === "w" ? 1 : -1) * material[piece.type] : sum, 0);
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
    const loserWhite = ending === "resign" && player() ? player() === "w" : white;
    const status = win ? (loserWhite ? "黑方获胜" : "白方获胜") : over ? "和棋" : `${side}${check ? "应将" : "走棋"}`;
    const reason = ending === "resign" ? (loserWhite ? "白方投降" : "黑方投降") : ending === "draw" ? "双方同意和棋" :
      win ? "将死" : "和棋";
    return {
      board, white, side, opponent, status, check, over, moves, opening, ending, mate: check && noReply, captures, balance,
      result: over ? { reason, score: win ? (loserWhite ? "0–1" : "1–0") : "½–½" } : undefined,
      last: moves.at(-1),
    };
  }

  const position = signal(snapshot([]));
  const evaluation = computed(() => {
    const current = position();
    const flipped = player() === "b";
    if (current.mate) return { bottom: current.white === flipped ? 1 : 0, label: "将死" };
    if (current.ending !== "resign") return;
    const logit = value();
    const score = logit === undefined
      ? current.balance
      : (current.white ? logit : -logit) / logitPerPawn;
    const rounded = Math.round(score * 10) / 10;
    const label = `${logit === undefined ? "子力" : "局面"} ${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}`;
    return { bottom: 1 / (1 + Math.exp((flipped ? 1 : -1) * score * logitPerPawn)), label };
  });
  const computerTurn = () => !position().over && !!player() && player() !== (position().white ? "w" : "b");
  const canHumanMove = () => !position().over && !computerTurn() && !promotion().length;
  const choices = computed(() => {
    const square = selected();
    return square ? chess.moves({ square, verbose: true }) : [];
  });

  function update(moves: Move[], ending?: Ending) {
    selected.set(undefined);
    promotion.set([]);
    failed.set(false);
    value.set(undefined);
    position.set(snapshot(moves, ending));
    if (computerTurn()) void reply();
  }

  async function reply() {
    if (!computer || !computerTurn()) return;
    const current = position();
    try {
      const legal = chess.moves({ verbose: true });
      const uci = await computer({ fen: chess.fen(), legalUci: legal.map(move => move.lan) });
      if (position() !== current || !computerTurn()) return;
      const move = legal.find(option => option.lan === uci);
      if (!move) throw new Error("Illegal computer move");
      commit(move);
    } catch (error) {
      if (position() !== current) return;
      console.warn("Pawn", String(error));
      failed.set(true);
    }
  }

  function retry() {
    if (!failed()) return;
    failed.set(false);
    void reply();
  }

  function commit(move: Move) {
    const played = chess.move(move);
    if (played.captured) {
      const taken = [...captures[played.color], played.captured];
      taken.sort((first, second) => captureOrder.indexOf(first) - captureOrder.indexOf(second));
      captures = { ...captures, [played.color]: taken };
    }
    opening = openings.get(chess.hash()) ?? opening;
    update([...position().moves, played]);
  }

  function play(move: Move) {
    const pending = promotion();
    if (position().over || computerTurn() || (pending.length && !pending.some(option =>
      option.from === move.from && option.to === move.to && option.promotion === move.promotion))) return;
    commit(move);
  }

  function choose(square: Square) {
    if (!canHumanMove()) return;
    const options = choices().filter(move => move.to === square);
    if (options.length > 1) promotion.set(options);
    else if (options.length) play(options[0]);
    else selected.set(square !== selected() && chess.get(square)?.color === chess.turn() ? square : undefined);
  }

  function start(color?: Color) {
    player.set(computer ? color : undefined);
    chess.reset();
    captures = { w: [], b: [] };
    opening = "初始局面";
    update([]);
  }

  function restart(mode: "pawn" | "local" = player() ? "pawn" : "local") {
    start(mode === "pawn" ? (Math.random() < 0.5 ? "w" : "b") : undefined);
  }

  function finish(ending: Ending) {
    if ((player() && ending === "draw") || position().over || promotion().length) return;
    update(position().moves, ending);
    if (ending === "resign" && evaluate) {
      const final = position();
      evaluate(chess.fen()).then(result => {
        if (position() === final && result !== null && Number.isFinite(result)) value.set(result);
      }).catch(error => console.warn("Pawn evaluation", String(error)));
    }
  }

  function select(square?: Square) {
    if (!square || (canHumanMove() && chess.get(square)?.color === chess.turn())) selected.set(square);
  }

  return { position, evaluation, choose, selected: () => selected(), select, choices, promotion, play, start, restart, finish,
    player: () => player(), canHumanMove, computerTurn, failed: () => failed(), retry };
}

export type Game = ReturnType<typeof createGame>;
