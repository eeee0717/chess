import { View } from "nsh";
import { defaultPalette } from "nsh-neobrutalism/theme";
import type { Game } from "../game/state";
import { ink, paper } from "../theme";

export function EvaluationBar(props: { game: Game; height: number; compact: boolean }) {
  const width = () => props.compact ? 12 : 18;
  const fill = () => Math.round((props.height - 4) * (props.game.evaluation()?.bottom ?? 0));
  return (
    <View testID="evaluation-bar" role="image" accessibilityLabel={`终局评估，${props.game.evaluation()?.label}`}
      class="absolute overflow-hidden justify-end" style={{
        left: -width() - (props.compact ? 4 : 8), top: 0, height: props.height, width: width(),
        borderRadius: 3, borderWidth: 2, borderColor: ink, backgroundColor: paper, pointerEvents: "none",
      }}>
      <View testID="evaluation-fill" style={{
        height: fill(), backgroundColor: defaultPalette.chart4, borderColor: ink,
        borderTopWidth: fill() > 0 && fill() < props.height - 4 ? 2 : 0,
      }} />
    </View>
  );
}
