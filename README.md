# Chess

用 NSH 和 `nsh-neobrutalism` 构建的同屏双人国际象棋。`chess.js` 在浏览器中处理走棋和终局判断，无需 Pawn 或后端。刷新页面会重置对局。

## 项目结构

```text
chess_web/
├── App.tsx        NSH 入口、页头和响应式布局
├── src/
│   ├── board/     棋盘渲染、拖动、标记和浏览器鼠标事件
│   ├── game/      对局状态、规则判断和开局索引
│   ├── sidebar/   走棋记录、对局操作和弹窗
│   ├── art.ts     棋子图形、名称和插图
│   └── theme.ts   共用颜色和面板样式
├── assets/        应用图标
├── scripts/       开局索引生成脚本
└── tests/         页面交互、对局和标记测试
```

`nsh.json` 指定应用图标和浏览器事件脚本。`.nsh/` 是 NSH 自动生成的工作目录，包含类型声明和构建产物。

## 棋盘操作

- 用鼠标或手指拖动己方棋子，也可以依次点击棋子和目标格。拖到棋盘外或非法位置会回到原位。
- 红色四角标记表示吃子落点，灰点表示普通落点。
- 点击「和棋」由对方决定是否接受。点击「投降」并确认后，当前走棋方认输。对局结束后保留棋盘和记录，点击「新对局」可重新开始。
- 右键单击画圈，右键拖动画箭头。按住 Shift 使用左键也可以标记。重复标记可取消，普通左键点击棋盘清空标记。
- 右键默认画绿色。按住 Shift 或 Ctrl 画红色，Alt 或 Command 画蓝色，两组各按一个画黄色。
- 箭头会吸附到直线、斜线或马步方向。按住鼠标移出棋盘再移回，可以指向任意格。

## 开局识别

走棋记录顶部从「初始局面」切换为英文开局名。每次落子后用 `chess.js` 的局面哈希查本地索引，同一局面可以通过不同走子顺序识别。只显示开局大类，离开已知局面后保留最后匹配的名称。

索引来自 [Lichess chess-openings](https://github.com/lichess-org/chess-openings/tree/48a8c0e733facfdc9a3723fe882e51ec28014074)（CC0）。`src/game/openings.generated.ts` 随项目提供，构建和对弈时无需下载棋谱。更新数据或升级 `chess.js` 后，用包含 `a.tsv` 至 `e.tsv` 的上游目录重新生成索引，再运行测试。

```sh
node scripts/build-openings.mjs /path/to/chess-openings
nsh test
```

## 本地预览

在 `chess_web` 目录运行以下命令。已经构建过的版本可以直接运行 `npm run preview`。

```sh
npm ci
npm run build
npm run preview
```

浏览器打开 `http://127.0.0.1:8765/`。静态站点产物位于 `.nsh/out/Chess`。

## 开发环境

项目使用本机的 `../../08_Rust/nsh-neobrutalism`，依赖路径在 `nsh.json` 和 `package.json` 中。构建需要 NSH 0.9、Rust 的 `wasm32-unknown-unknown` 目标和 Node.js。macOS 还需要 Homebrew LLVM。预览脚本使用 Python 3 的静态文件服务。

运行 `nsh check`、`nsh test` 和 `npm run lint` 检查类型、走棋逻辑和组件样式。
