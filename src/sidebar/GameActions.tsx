import { signal, Text, View } from "nsh";
import { Icon } from "nsh-icon";
import { Flag, Handshake, Plus } from "nsh-icon-lucide";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "nsh-neobrutalism";
import { pieceNames } from "../art";
import type { Ending, Game } from "../game/state";

export function GameActions(props: { game: Game }) {
  const confirm = signal(false);
  const game = props.game;
  const state = game.position;
  const started = () => state().moves.length > 0;
  const pending = signal<Ending>();
  const draw = () => pending() === "draw";
  function accept() {
    const ending = pending();
    if (ending) game.finish(ending);
    pending.set(undefined);
  }
  return (
    <View class="gap-4 shrink-0">
      <View class="flex-row gap-4">
        <Button variant="neutral" class="flex-1 h-12" disabled={state().over} onPress={() => pending.set("draw")}>
          <Icon icon={Handshake} size={18} /><Text class="font-bold text-base">和棋</Text>
        </Button>
        <Button variant="neutral" class="flex-1 h-12" disabled={state().over} onPress={() => pending.set("resign")}>
          <Icon icon={Flag} size={18} /><Text class="font-bold text-base">投降</Text>
        </Button>
      </View>
      <Button class="w-full h-12" onPress={() => started() && !state().over ? confirm.set(true) : game.restart()}>
        <Icon icon={Plus} size={20} /><Text class="font-bold text-base">新对局</Text>
      </Button>
      <Dialog open={!!pending()} onOpenChange={open => { if (!open) pending.set(undefined); }}>
        <DialogContent class="w-[300px]" closeButtonAccessibilityLabel="关闭">
          <DialogTitle>{draw() ? `${state().side}提议和棋` : `${state().side}确认投降？`}</DialogTitle>
          <DialogDescription>{draw()
            ? `${state().opponent}是否同意和棋？`
            : `投降后对局结束，${state().opponent}获胜。`}</DialogDescription>
          <View class="flex-row gap-3">
            <Button variant="neutral" class="flex-1" label={draw() ? "拒绝" : "取消"} onPress={() => pending.set(undefined)} />
            <Button class="flex-1" label={draw() ? "同意和棋" : "确认投降"} onPress={accept} />
          </View>
        </DialogContent>
      </Dialog>
      <Dialog open={confirm()} onOpenChange={confirm.set}>
        <DialogContent class="w-[300px]" closeButtonAccessibilityLabel="关闭">
          <DialogTitle>结束当前对局并重新开始？</DialogTitle>
          <View class="flex-row gap-3">
            <Button variant="neutral" label="继续对局" onPress={() => confirm.set(false)} />
            <Button label="重新开始" onPress={() => { game.restart(); confirm.set(false); }} />
          </View>
        </DialogContent>
      </Dialog>
      <Dialog open={game.promotion().length > 0} onOpenChange={open => { if (!open) game.promotion.set([]); }}>
        <DialogContent class="w-[300px]" closeButtonAccessibilityLabel="关闭">
          <DialogTitle>选择升变棋子</DialogTitle>
          <View class="flex-row justify-between">
            {game.promotion().map(move => (
              <Button label={pieceNames[move.promotion!]} variant="neutral" onPress={() => game.play(move)} />
            ))}
          </View>
        </DialogContent>
      </Dialog>
    </View>
  );
}
