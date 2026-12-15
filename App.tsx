import { Canvas, computed, effect, host, Image, mount, platform, safeArea, Scroll, signal, Text, token, View, windowSize } from "nsh";
import { applyTheme } from "nsh-neobrutalism/theme";
import { AppearanceToggle } from "./src/AppearanceToggle";
import { pieces } from "./src/art";
import { Board } from "./src/board/Board";
import { CapturedPieces } from "./src/board/CapturedPieces";
import { EvaluationBar } from "./src/board/EvaluationBar";
import { pawnInput, pawnOpponent } from "./src/engine/pawn";
import { createGame } from "./src/game/state";
import { GameActions } from "./src/sidebar/GameActions";
import { MoveHistory } from "./src/sidebar/MoveHistory";

applyTheme();

function Header(props: { compact: boolean }) {
  return (
    <View class="bg-secondary border-b-2 border-border items-center" style={{ paddingTop: safeArea().top }}>
      <View class="w-full max-w-[1240px] flex-row items-center gap-3" style={{ height: props.compact ? 64 : 80, paddingHorizontal: props.compact ? 16 : 44 }}>
        <View class="size-10 items-center justify-center rounded-(--radius) border-2 border-border bg-primary">
          <Image class="size-9" src={pieces.n} />
        </View>
        <Text class="flex-1 font-black text-foreground" style={{ fontSize: props.compact ? 26 : 32, letterSpacing: -1.4 }}>Chess</Text>
        <AppearanceToggle />
      </View>
    </View>
  );
}

function App() {
  const available = signal(false);
  const progress = signal<number | null>(null);
  const replies: Record<string, string> = {};
  const workerTimeouts = { timeout: 0 };
  const pawn = platform.os === "web" ? pawnOpponent(input => host.call<number[]>("pawn.score", input, workerTimeouts), replies) : undefined;
  if (pawn) {
    host.on<number | null>("pawn.progress", progress.set);
    host.call<Record<string, string> | null>("pawn.openings").then(book => {
      if (!book) return;
      Object.assign(replies, book);
      available.set(true);
    }).catch(() => available.set(false));
  }
  const game = createGame(undefined, pawn, async fen =>
    available() ? host.call<number | null>("pawn.value", pawnInput(fen), workerTimeouts) : null);
  effect(() => {
    if (game.player()) host.call("pawn.prepare", null, workerTimeouts).catch(error => console.warn("Pawn loading", String(error)));
  });
  const width = () => windowSize().width - safeArea().left - safeArea().right;
  const height = () => windowSize().height - safeArea().top - safeArea().bottom;
  const sideGap = 36;
  const sidebarWidth = 332;
  const minBoard = 424;
  const border = 6;
  const compactInset = 16 + 4;
  const maxBoard = () => width() - 2 * 28 - sideGap - sidebarWidth - border;
  const compact = () => width() < 860;
  const cell = computed(() => {
    const available = compact() ? Math.min(width() - 2 * compactInset - border, 560)
      : Math.min(maxBoard(), Math.max(minBoard, height() - 200), 704);
    return Math.max(27, Math.floor(available / 8));
  });
  const edge = () => cell() * 8 + border;
  const playerHeight = () => compact() ? (height() - edge() >= 450 ? 48 : 40) : 56;
  const sidebarHeight = () => {
    if (!compact()) return edge();
    if (game.player()) return 328;
    return Math.max(260, Math.min(328, height() - edge() - 66 - 2 * playerHeight() - 24));
  };
  return (
    <View class="flex-1 bg-background text-foreground" style={{
      paddingBottom: safeArea().bottom,
      paddingLeft: safeArea().left, paddingRight: safeArea().right,
    }}>
      <Canvas class="absolute inset-0 opacity-15" draw={(context, size) => {
        context.fillStyle = token("foreground");
        for (let top = 12; top < size.height; top += 22) {
          for (let left = 12; left < size.width; left += 22) context.fillRect(left, top, 1.6, 1.6);
        }
      }} />
      <Header compact={compact()} />
      <Scroll class="flex-1" contentClass={compact() ? "grow items-center pt-1 pb-4" : "grow items-center justify-center"}>
        <View class="items-center" style={{ flexDirection: compact() ? "column" : "row", gap: compact() ? 4 : sideGap }}>
          <View>
            <CapturedPieces game={game} bottom={false} width={edge()} height={playerHeight()} />
            <View>
              {game.evaluation() && <EvaluationBar game={game} height={edge()} compact={compact()} />}
              <Board size={cell()} game={game} />
            </View>
            <CapturedPieces game={game} bottom={true} width={edge()} height={playerHeight()} />
          </View>
          <View testID="sidebar" style={{ width: compact() ? edge() : sidebarWidth, height: sidebarHeight(), gap: compact() ? 16 : 24 }}>
            <MoveHistory game={game} progress={progress()} challenge={available() ? () => game.restart("pawn") : undefined} />
            <GameActions game={game} hasPawn={available()} />
          </View>
        </View>
      </Scroll>
    </View>
  );
}

mount(App);
