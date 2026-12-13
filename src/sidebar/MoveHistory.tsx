import { Image, Scroll, type ScrollRef, Text, token, View } from "nsh";
import { Icon } from "nsh-icon";
import { BookOpen } from "nsh-icon-lucide";
import { trail } from "../art";
import type { Game } from "../game/state";
import { ink, panel, paper } from "../theme";

export function MoveHistory(props: { game: Game }) {
  const state = props.game.position;
  const moves = () => state().moves;
  let history: ScrollRef | undefined;
  const showLatest = () => history?.scrollToEnd({ animated: false });
  return (
    <View class={`${panel} flex-1 min-h-0`}>
      <View class="flex-row items-center gap-2 border-b-2 border-border px-3 h-14 shrink-0">
        <Icon icon={BookOpen} size={20} strokeWidth={2.3} />
        <Text class="flex-1 font-bold text-base line-clamp-2" adjustsFontSizeToFit>{state().opening}</Text>
        {!state().over && <View class="size-3 border-2 border-foreground rounded-full" style={{ backgroundColor: state().white ? paper : ink }} />}
        <Text class="text-sm font-bold">{state().status}</Text>
      </View>
      {state().result && moves().length > 0 && (
        <View class="flex-row items-center justify-between px-5 h-12 bg-primary text-primary-foreground border-b-2 border-border">
          <Text class="font-bold">{state().result?.reason}</Text>
          <Text class="font-bold text-lg">{state().result?.score}</Text>
        </View>
      )}
      {moves().length === 0 && state().result ? (
        <View class="flex-1 items-center justify-center gap-3">
          <Text class="text-3xl font-black">{state().result?.score}</Text>
          <Text class="text-base font-bold">{state().result?.reason}</Text>
        </View>
      ) : moves().length === 0 ? (
        <View class="flex-1 items-center justify-center gap-3">
          <Image class="w-24 h-14" src={trail(token("foreground"))} />
          <Text class="font-semibold text-base">等待第一步</Text>
        </View>
      ) : (
        <Scroll testID="move-history" class="flex-1" ref={node => { history = node; }} onLayout={showLatest}>
          <View class="p-3 gap-1" onLayout={showLatest}>
            {moves().filter((_, index) => index % 2 === 0).map((move, index) => (
              <View class={`flex-row px-3 h-10 items-center rounded-(--radius) ${index * 2 + 2 >= moves().length ? "bg-background" : "bg-secondary"}`}>
                <Text class="w-12 text-sm opacity-70">{`${index + 1}.`}</Text>
                <Text class="flex-1 font-bold">{move.san}</Text>
                <Text class="flex-1 font-bold">{moves()[index * 2 + 1]?.san ?? "…"}</Text>
              </View>
            ))}
          </View>
        </Scroll>
      )}
    </View>
  );
}
