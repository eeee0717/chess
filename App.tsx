import { Canvas, computed, Image, mount, Scroll, Text, View, windowSize } from "nsh";
import { applyTheme } from "nsh-neobrutalism/theme";
import { pieces } from "./src/art";
import { Board } from "./src/board/Board";
import { createGame } from "./src/game/state";
import { GameActions } from "./src/sidebar/GameActions";
import { MoveHistory } from "./src/sidebar/MoveHistory";
import { ink, lavender, yellow } from "./src/theme";

applyTheme({ bg: "#F7F5EB", main: lavender }, {
  foreground: ink, mainForeground: ink, border: ink, secondaryBackground: "#FFFFFF", radius: 9,
});

function Header(props: { mobile: boolean }) {
  return (
    <View class="bg-secondary border-b-2 border-border items-center">
      <View class="w-full max-w-[1240px] flex-row items-center gap-3" style={{ height: props.mobile ? 64 : 80, paddingHorizontal: props.mobile ? 16 : 44 }}>
        <View class="size-10 items-center justify-center rounded-(--radius) border-2 border-border" style={{ backgroundColor: yellow }}>
          <Image class="size-9" src={pieces.n} />
        </View>
        <Text class="font-black text-foreground" style={{ fontSize: props.mobile ? 26 : 32, letterSpacing: -1.4 }}>Chess</Text>
      </View>
    </View>
  );
}

function App() {
  const game = createGame();
  const mobile = () => windowSize().width < 860;
  const cell = computed(() => {
    const { width, height } = windowSize();
    const available = mobile() ? Math.min(width - 42, 560) : Math.min(width - 430, Math.max(424, height - 184), 704);
    return Math.max(28, Math.floor(available / 8));
  });
  const edge = () => cell() * 8 + 6;
  return (
    <View class="flex-1 bg-background text-foreground">
      <Canvas class="absolute inset-0" draw={(context, size) => {
        context.fillStyle = "#D5D1C4";
        for (let top = 12; top < size.height; top += 22) {
          for (let left = 12; left < size.width; left += 22) context.fillRect(left, top, 1.6, 1.6);
        }
      }} />
      <Header mobile={mobile()} />
      <Scroll class="flex-1" contentClass={mobile() ? "grow items-center py-4" : "grow items-center justify-center py-6"}>
        <View style={{ flexDirection: mobile() ? "column" : "row", gap: mobile() ? 16 : 36 }}>
          <Board size={cell()} game={game} />
          <View style={{ width: mobile() ? edge() : 332, height: mobile() ? 328 : edge(), gap: mobile() ? 16 : 24 }}>
            <MoveHistory game={game} />
            <GameActions game={game} />
          </View>
        </View>
      </Scroll>
    </View>
  );
}

mount(App);
