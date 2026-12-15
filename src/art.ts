import { defaultPalette } from "nsh-neobrutalism/theme";
import { ink, paper, yellow } from "./theme";

export const pieceNames = { p: "兵", n: "马", b: "象", r: "车", k: "王", q: "后" };

function svg(width: number, height: number, drawing: string) {
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(markup)}`;
}

function chessman(piece: string, outline = ink) {
  const white = piece === piece.toUpperCase();
  const fill = white ? paper : ink;
  const line = white ? ink : paper;
  const kind = piece.toLowerCase();
  const shapes: Record<string, string> = {
    p: `<path d="M19 48 C19 43 26 40 26 32 Q22 32 22 29 Q22 27 25 26 A10 10 0 1 1 39 26 Q42 27 42 29 Q42 32 38 32 C38 40 45 43 45 48Z"/>
        <path d="M26 31 H38" stroke="${line}" stroke-width="2.2"/>`,
    r: `<path d="M13 10 H21 V17 H28 V10 H36 V17 H43 V10 H51 V23 L44 29 L46 47 H18 L20 29 L13 23Z"/>
        <path d="M16 23 H48 M22 29 H42 M21 43 H43" stroke="${line}" stroke-width="2.2"/>`,
    n: `<path d="M15 48 Q15 39 27 32 L30 26 L16 33 Q11 34 9 27 L22 13 L21 6 Q27 6 32 11 C46 11 53 27 49 48Z"/>
        <path d="M33 15 C45 19 46 31 45 40 M30 26 L33 22 M13 28 L15 27" fill="none" stroke="${line}" stroke-width="2.4"/>
        <circle cx="25" cy="19" r="2.3" stroke="none" fill="${line}"/>`,
    b: `<path d="M18 48 Q26 42 25 36 C12 29 21 18 29 12 A4 4 0 1 1 35 12 C43 18 52 29 39 36 Q38 42 46 48Z"/>
        <path d="M37 17 L30 26 M24 34 H40 M25 39 H39" stroke="${line}" stroke-width="2.5"/>`,
    q: `<path d="M18 47 L9 18 L23 30 L21 12 L32 29 L43 12 L41 30 L55 18 L46 47Z"/>
        ${[[9,17],[21,11],[43,11],[55,17],[32,9]].map(([cx,cy]) => `<circle cx="${cx}" cy="${cy}" r="3.3"/>`).join("")}
        <path d="M28 23 L32 12 L36 23 L32 29Z"/>
        <path d="M18 37 Q32 33 46 37 M20 42 Q32 39 44 42" stroke="${line}" fill="none" stroke-width="2.4"/>`,
    k: `<path d="M32 4 V15 M26 9 H38" stroke-width="4"/>
        <path d="M18 47 L17 38 C3 21 17 14 26 22 Q24 15 32 15 Q40 15 38 22 C47 14 61 21 47 38 L46 47Z"/>
        <path d="M25 22 Q31 27 32 33 Q33 27 39 22 M19 37 Q32 33 45 37 M20 42 Q32 39 44 42" stroke="${line}" fill="none" stroke-width="2.4"/>`,
  };
  const base = kind === "p"
    ? "M21 47 H43 Q48 47 48 55 H16 Q16 47 21 47Z"
    : "M17 47 H47 Q51 47 52 55 H12 Q13 47 17 47Z";
  return svg(64, 64, `<g fill="${fill}" stroke="${outline}" stroke-width="3.2">${shapes[kind]}
    <path d="${base}"/><path d="M20 47 H44" stroke="${line}" stroke-width="2.1"/></g>`);
}

export const pieces = Object.fromEntries(
  Array.from("pnbrqkPNBRQK", piece => [piece, chessman(piece)]),
);

export const outlinedBlackPieces = Object.fromEntries(
  Array.from("pnbrq", piece => [piece, chessman(piece, paper)]),
);

export const trail = (line: string) => svg(96, 56, `
  <g fill="none" stroke="${line}" stroke-width="2.6">
    <path d="M14 37 Q29 5 46 30 T81 13" stroke-dasharray="4 6"/>
    <circle cx="13" cy="41" r="7" fill="${yellow}"/>
    <path d="M73 9 L83 8 L86 18"/>
    <path d="M34 6 L42 14 M42 6 L34 14 M78 38 L86 46 M86 38 L78 46" stroke="${defaultPalette.chart1}" stroke-width="4"/>
  </g>`);
