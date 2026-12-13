import { setColorScheme, signal, Storage } from "nsh";
import { Icon } from "nsh-icon";
import { Monitor, Moon, Sun } from "nsh-icon-lucide";
import { Button } from "nsh-neobrutalism";

const modes = {
  system: { icon: Monitor, label: "跟随系统", next: "light" },
  light: { icon: Sun, label: "浅色", next: "dark" },
  dark: { icon: Moon, label: "深色", next: "system" },
} as const;

export function AppearanceToggle() {
  const preference = signal<keyof typeof modes>();
  const current = () => modes[preference() ?? "system"];

  function apply(mode: keyof typeof modes) {
    preference.set(mode);
    setColorScheme(mode);
  }

  Storage.getItem("appearance").catch(() => null).then(saved => {
    if (!preference() && (saved === "light" || saved === "dark")) apply(saved);
  });

  function cycle() {
    const next = current().next;
    apply(next);
    Storage.setItem("appearance", next).catch(() => console.warn("无法保存外观设置"));
  }

  return (
    <Button variant="neutral" size="icon" testID="appearance" onPress={cycle}
      accessibilityLabel={`${current().label}，点击切换到${modes[current().next].label}`}>
      <Icon icon={current().icon} size={20} />
    </Button>
  );
}
