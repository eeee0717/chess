import { colorScheme, computed, Image, Text, View } from "nsh";
import { outlinedBlackPieces, pieceNames, pieces } from "../art";
import type { Game } from "../game/state";
import { ink, paper } from "../theme";

export function CapturedPieces(props: { game: Game; bottom: boolean; width: number; height: number }) {
  const game = props.game;
  const white = () => props.bottom !== (game.player() === "b");
  const color = () => white() ? "w" : "b";
  const name = () => game.player() ? (props.bottom ? "你" : "Pawn") : (white() ? "白方" : "黑方");
  const taken = computed(() => game.position().captures[color()]);
  const advantage = () => game.position().balance * (white() ? 1 : -1);
  const repeated = (index: number) => index > 0 && taken()[index - 1] === taken()[index];
  const size = computed(() => {
    const units = taken().reduce((total, _, index) => total + (repeated(index) ? 0.4 : 1), 0);
    return Math.min(24, props.height / 2, Math.floor((props.width - 104) / Math.max(1, units)));
  });
  const icons = () => white() && colorScheme() === "dark" ? outlinedBlackPieces : pieces;
  return (
    <View testID={props.bottom ? "captures-bottom" : "captures-top"}
      class="flex-row items-center justify-between shrink-0" style={{ width: props.width, height: props.height, paddingTop: props.bottom ? 4 : 0 }}>
      <View class="flex-row items-center gap-2">
        <View class="size-3 rounded-full border-2 border-foreground" style={{ backgroundColor: white() ? paper : ink }} />
        <Text class="text-sm font-bold leading-4">{name()}</Text>
      </View>
      {(taken().length > 0 || advantage() > 0) && (
        <View class="flex-row items-center">
          {taken().map((kind, index) => (
            <Image testID={`captured-${color()}-${index}`} fadeDuration={0}
              accessibilityLabel={`${name()}吃掉${white() ? "黑" : "白"}${pieceNames[kind]}`}
              src={icons()[white() ? kind : kind.toUpperCase()]}
              style={{ width: size(), height: size(), marginLeft: repeated(index) ? -Math.ceil(size() * 0.6) : 0 }} />
          ))}
          {advantage() > 0 && <Text testID={`advantage-${color()}`} class="ml-1 font-bold text-sm">{`+${advantage()}`}</Text>}
        </View>
      )}
    </View>
  );
}
