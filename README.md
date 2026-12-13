# Chess

用 NSH 和 `nsh-neobrutalism` 构建的跨端同屏双人国际象棋应用。桌面端、手机端和 Web 共用一个入口，`chess.js` 在本地处理走棋和终局判断。对局仅保存在内存中，无需 Pawn 或后端。项目不提供 TUI 版本。

## 运行与打包

在 `chess` 目录执行 `npm ci`，然后选择目标平台。桌面端在对应操作系统上开发和打包，`npm run dev` 自动选择本机的桌面窗口。

| 平台 | 开发运行 | 打包 |
| --- | --- | --- |
| macOS | `npm run dev` | `npm run build:macos` |
| Windows | `npm run dev` | `npm run build:windows` |
| Linux | `npm run dev` | `npm run build:linux` |
| iOS | `npm run dev:ios` | 模拟器用 `npm run build:ios-simulator`，真机用 `npm run build:ios` |
| Android | `npm run dev:android` | `npm run build:android` |
| Web | `npm run dev:web` | `npm run build:web` |

原生应用产物放在 `.nsh/out/<平台>/`。iOS 真机安装需要配置签名和描述文件。Web 保留 `npm run build` 作为构建别名。构建后用 `npm run preview` 在 `http://127.0.0.1:8765/` 预览 `.nsh/out/Chess/`。

## 项目结构

```text
chess/
├── App.tsx        NSH 入口、页头和响应式布局
├── src/
│   ├── board/     棋盘渲染、拖动和标记
│   ├── game/      对局状态、规则判断和开局索引
│   ├── platform/  原生桌面鼠标事件和 Web 宿主脚本
│   ├── sidebar/   走棋记录、对局操作和弹窗
│   ├── AppearanceToggle.tsx   外观切换和本地偏好
│   ├── art.ts     棋子图形、名称和插图
│   └── theme.ts   共用颜色和面板样式
├── assets/        应用图标
├── scripts/       开局索引生成脚本
└── tests/         页面交互、对局和标记测试
```

`nsh.json` 指定应用图标和浏览器事件脚本。`.nsh/` 是 NSH 自动生成的工作目录，包含类型声明和构建产物。

## 外观

应用使用 `nsh-neobrutalism` 1.3 的默认蓝色主题。点击右上角图标，按「跟随系统（电脑）→ 浅色（太阳）→ 深色（月亮）→ 跟随系统」循环切换。选择保存在本机，切换时保留当前对局、选中棋子和棋盘标记。

## 棋盘操作

- 用鼠标或手指拖动己方棋子，也可以依次点击棋子和目标格。拖到棋盘外或非法位置会回到原位。
- 红色四角标记表示吃子落点，灰点表示普通落点。
- 点击「和棋」由对方决定是否接受。点击「投降」并确认后，当前走棋方认输。对局结束后保留棋盘和记录，点击「新对局」可重新开始。
- 桌面端和 Web 可用右键单击画圈，右键拖动画箭头。重复标记可取消，普通左键点击棋盘清空标记。
- 右键默认画绿色。按住 Shift 或 Ctrl 画红色，Alt 或 Command 画蓝色，两组各按一个画黄色。
- 箭头会吸附到直线、斜线或马步方向。Web 也可按住 Shift 使用左键标记，拖出棋盘再移回可指向任意格。

## 开局识别

走棋记录顶部从「初始局面」切换为英文开局名。每次落子后用 `chess.js` 的局面哈希查本地索引，同一局面可以通过不同走子顺序识别。只显示开局大类，离开已知局面后保留最后匹配的名称。

索引来自 [Lichess chess-openings](https://github.com/lichess-org/chess-openings/tree/48a8c0e733facfdc9a3723fe882e51ec28014074)（CC0）。`src/game/openings.generated.ts` 随项目提供，构建和对弈时无需下载棋谱。更新数据或升级 `chess.js` 后，用包含 `a.tsv` 至 `e.tsv` 的上游目录重新生成索引，再运行测试。

```sh
node scripts/build-openings.mjs /path/to/chess-openings
nsh test
```

## 开发环境

项目依赖 NSH 0.9、Node.js、Rust 和本地的 `../../08_Rust/nsh-neobrutalism`，依赖路径在 `nsh.json` 和 `package.json` 中。

- iOS 需要 macOS、Xcode 和对应的 Rust 目标。打包时用系统工具 `sips` 在 `.nsh/` 生成 1024 像素图标。
- Android 需要 JDK、Android SDK 和 NDK，设置 `ANDROID_HOME` 并准备设备或模拟器。
- Web 需要 `wasm32-unknown-unknown` 目标，macOS 上使用 Homebrew LLVM。Web 开发和打包脚本使用 POSIX shell，静态预览使用 Python 3。

运行 `nsh check`、`npm test` 和 `npm run lint` 检查类型、各端布局、对局逻辑和组件样式。`tests/layout.test.tsx` 使用无头环境模拟不同屏幕和安全区域。在实际平台上可执行 `nsh test tests/App.test.tsx --target macos`，按需将 `macos` 替换为对应的目标平台。
