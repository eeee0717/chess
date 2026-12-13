import { colorScheme, token } from "nsh";
import { defaultPalette } from "nsh-neobrutalism/theme";

export const ink = "#000000";
export const paper = "#FFFFFF";
export const yellow = defaultPalette.chart3;
export const panel = "border-2 border-border bg-secondary rounded-(--radius) shadow-[4px_4px_0_0_var(--border)]";

const highlights = {
  light: { lastLight: "#FFED9B", lastDark: "#EAC362", hover: "#F9E98D" },
  dark: { lastLight: "#E4CB82", lastDark: "#C9A454", hover: "#ECDC91" },
};

export const moveHighlights = () => highlights[colorScheme()];
export const squareColor = (dark: boolean) =>
  dark ? token("primary") : colorScheme() === "dark" ? token("foreground") : token("secondary");
