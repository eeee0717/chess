import { signal, Text, View } from "nsh";
import { Icon } from "nsh-icon";
import { ArrowLeftRight, Flag, Handshake, Plus } from "nsh-icon-lucide";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "nsh-neobrutalism";
import { pieceNames } from "../art";
import type { Ending, Game } from "../game/state";

export function GameActions(props: { game: Game; hasPawn: boolean }) {
  const game = props.game;
  const newGame = signal<"restart" | "switch">();
  const state = game.position;
  const switchLabel = () => game.player() ? "切换到同屏双人" : "切换到人机对战";
  const pending = signal<Ending>();
  const draw = () => pending() === "draw";
  const resigning = () => game.player() ? (game.player() === "w" ? "白方" : "黑方") : state().side;
  const winning = () => resigning() === "白方" ? "黑方" : "白方";
  function start(action: "restart" | "switch") {
    newGame.set(undefined);
    if (action === "switch") game.restart(game.player() ? "local" : "pawn");
    else game.restart();
  }
  function request(action: "restart" | "switch") {
    if (state().moves.length && !state().over) newGame.set(action);
    else start(action);
  }
  function accept() {
    const ending = pending();
    if (ending) game.finish(ending);
    pending.set(undefined);
  }
  return (
    <View class="gap-4 shrink-0">
      <View class="flex-row gap-4">
        {game.failed() ? (
          <Button variant="neutral" class="flex-1 h-12" onPress={game.retry} label="重试" />
        ) : !game.player() && (
          <Button variant="neutral" class="flex-1 h-12" disabled={state().over} onPress={() => pending.set("draw")}>
            <Icon icon={Handshake} size={18} /><Text class="font-bold text-base">和棋</Text>
          </Button>
        )}
        <Button variant="neutral" class="flex-1 h-12" disabled={state().over} onPress={() => pending.set("resign")}>
          <Icon icon={Flag} size={18} /><Text class="font-bold text-base">投降</Text>
        </Button>
      </View>
      <View class="flex-row gap-4">
        <Button class="flex-1 h-12" onPress={() => request("restart")}>
          <Icon icon={Plus} size={20} /><Text class="font-bold text-base">新对局</Text>
        </Button>
        {props.hasPawn && (
          <Button variant="neutral" class="size-12" size="icon" accessibilityLabel={switchLabel()} onPress={() => request("switch")}>
            <Icon icon={ArrowLeftRight} size={20} />
          </Button>
        )}
      </View>
      <Dialog open={!!pending()} onOpenChange={open => { if (!open) pending.set(undefined); }}>
        <DialogContent class="w-[300px]" closeButtonAccessibilityLabel="关闭">
          <DialogTitle>{draw() ? `${state().side}提议和棋` : `${resigning()}确认投降？`}</DialogTitle>
          <DialogDescription>{draw()
            ? `${state().opponent}是否同意和棋？`
            : `投降后对局结束，${winning()}获胜。`}</DialogDescription>
          <View class="flex-row gap-3">
            <Button variant="neutral" class="flex-1" label={draw() ? "拒绝" : "取消"} onPress={() => pending.set(undefined)} />
            <Button class="flex-1" label={draw() ? "同意和棋" : "确认投降"} onPress={accept} />
          </View>
        </DialogContent>
      </Dialog>
      <Dialog open={!!newGame()} onOpenChange={open => { if (!open) newGame.set(undefined); }}>
        <DialogContent class="w-[300px]" closeButtonAccessibilityLabel="关闭">
          <DialogTitle>{newGame() === "switch" ? `结束当前对局并${switchLabel()}？` : "结束当前对局并重新开始？"}</DialogTitle>
          <View class="flex-row gap-3">
            <Button variant="neutral" label="继续对局" onPress={() => newGame.set(undefined)} />
            <Button label={newGame() === "switch" ? "确认切换" : "重新开始"} onPress={() => start(newGame()!)} />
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
