import { Canvas, computed, Image, mount, safeArea, Scroll, Text, token, View, windowSize } from "nsh";
import { applyTheme } from "nsh-neobrutalism/theme";
import { AppearanceToggle } from "./src/AppearanceToggle";
import { pieces } from "./src/art";
import { Board } from "./src/board/Board";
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
  const game = createGame();
  const width = () => windowSize().width - safeArea().left - safeArea().right;
  const height = () => windowSize().height - safeArea().top - safeArea().bottom;
  const sideGap = 24;
  const margin = 24;
  const minSidebar = 248;
  const minBoard = 424;
  const border = 6;
  const maxBoard = () => width() - 2 * (margin + sideGap + minSidebar) - border;
  const compact = () => maxBoard() < minBoard;
  const cell = computed(() => {
    const available = compact() ? Math.min(width() - 42, 560) : Math.min(maxBoard(), Math.max(minBoard, height() - 184), 704);
    return Math.max(28, Math.floor(available / 8));
  });
  const edge = () => cell() * 8 + border;
  const sidebarWidth = () => compact() ? edge() : Math.min(332, Math.floor((width() - edge()) / 2) - margin - sideGap);
  const sidebarHeight = () => compact() ? Math.max(276, Math.min(328, height() - edge() - 66 - 3 * 16)) : edge();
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
      <Scroll class="flex-1" contentClass={compact() ? "grow items-center py-4" : "grow items-center justify-center py-6"}>
        <View style={{
          flexDirection: compact() ? "column" : "row", gap: compact() ? 16 : sideGap,
          paddingLeft: compact() ? 0 : sidebarWidth() + sideGap,
        }}>
          <Board size={cell()} game={game} />
          <View style={{ width: sidebarWidth(), height: sidebarHeight(), gap: compact() ? 16 : 24 }}>
            <MoveHistory game={game} />
            <GameActions game={game} />
          </View>
        </View>
      </Scroll>
    </View>
  );
}

mount(App);
