# Chess

用 NSH 和 `nsh-neobrutalism` 构建的跨端同屏双人国际象棋应用。桌面端、手机端和 Web 共用一个入口，`chess.js` 在本地处理走棋和终局判断。对局仅保存在内存中，无需 Pawn 或后端。项目不提供 TUI 版本。

[在线挑战 Pawn 412K](https://eeee0717.github.io/chess/) · [人机对战设计](docs/pawn.md)

网页版在浏览器本地推理。普通构建只包含同屏对战，不需要模型文件。

## 快速开始

先安装 Git、[Bun](https://bun.sh/) 1.4、[NSH CLI](https://github.com/longbridge/nsh) 0.9 和 Rust 工具链。运行以下命令启动当前系统的桌面版。

```sh
git clone https://github.com/eeee0717/chess.git
cd chess
bun install --frozen-lockfile
bun run dev
```

首次运行需要联网。NSH 会根据 `nsh.lock` 自动下载 [nsh-neobrutalism v1.3.0](https://github.com/eeee0717/nsh-neobrutalism/releases/tag/v1.3.0) 和图标模块，无需单独克隆组件库或执行 `nsh add`。首次编译 Rust 模块可能需要几分钟。

运行 Web 版还需要 `rustup target add wasm32-unknown-unknown`，macOS 另需 `brew install llvm`。准备好后运行 `bun run dev:web`。

## 本机挑战 Pawn

运行 `bun run dev:pawn`，打开 `http://127.0.0.1:8766/`。默认使用仓库中的 `models/pawn-412k-180m.onnx`。在本地测试其他[兼容模型](docs/pawn.md#首版模型协议)时，可以将文件放入 `.models/pawn.onnx`，或用优先级最高的环境变量 `PAWN_MODEL` 指定文件。

点击「挑战 Pawn」直接开局，每局随机分配黑白，玩家的棋子始终在下方。「新对局」沿用当前模式，旁边的双向箭头可切换人机对战和同屏双人。直接在初始棋盘上落子仍是同屏双人。首次需要 Pawn 走棋或评估投降局面时浏览器才加载推理库和权重。人机对局支持投降和规则自动和棋，协议和棋仅用于同屏双人。

`bun run build:pawn` 生成 `.nsh/pawn-web/Chess/`，其中包含可下载的完整权重。仅在允许公开模型时发布此目录。日常 `bun run build` 和 `bun run dev:web` 不会读取本地模型。

线上版本通过 GitHub Actions 的 [Deploy Chess to GitHub Pages](https://github.com/eeee0717/chess/actions/workflows/pages.yml) 手动发布。工作流固定使用仓库中的 412K 模型，校验 SHA-256 后构建，只上传站点目录。

## 运行与打包

桌面端在对应操作系统上开发和打包，`bun run dev` 自动选择本机的桌面窗口。

| 平台 | 开发运行 | 打包 |
| --- | --- | --- |
| macOS | `bun run dev` | `bun run build:macos` |
| Windows | `bun run dev` | `bun run build:windows` |
| Linux | `bun run dev` | `bun run build:linux` |
| iOS | `bun run dev:ios` | 模拟器用 `bun run build:ios-simulator`，真机用 `bun run build:ios` |
| Android | `bun run dev:android` | `bun run build:android` |
| Web | `bun run dev:web` | `bun run build:web` |

原生应用产物放在 `.nsh/out/<平台>/`。iOS 真机安装需要配置签名和描述文件。Web 保留 `bun run build` 作为构建别名。构建后用 `bun run preview` 在 `http://127.0.0.1:8765/` 预览 `.nsh/out/Chess/`。

## 项目结构

```text
chess/
├── App.tsx        NSH 入口、页头和响应式布局
├── src/
│   ├── board/     棋盘渲染、拖动和标记
│   ├── engine/    Pawn 局面编码、候选映射和选着
│   ├── game/      对局状态、规则判断和开局索引
│   ├── platform/  原生桌面鼠标事件和 Web 宿主脚本
│   ├── sidebar/   走棋记录、对局操作和弹窗
│   ├── AppearanceToggle.tsx   外观切换和本地偏好
│   ├── art.ts     棋子图形、名称和插图
│   └── theme.ts   共用颜色和面板样式
├── assets/        应用图标
├── scripts/       组件库工具、开局索引生成、基准和模型验证
└── tests/         页面交互、对局和标记测试
```

`nsh.json` 指定应用图标和浏览器事件脚本。`.nsh/` 是 NSH 自动生成的工作目录，包含类型声明和构建产物。

## 外观

应用使用 `nsh-neobrutalism` 1.3 的默认蓝色主题。点击右上角图标，按「跟随系统（电脑）→ 浅色（太阳）→ 深色（月亮）→ 跟随系统」循环切换。选择保存在本机，切换时保留当前对局、选中棋子和棋盘标记。

## 棋盘操作

- 用鼠标或手指拖动己方棋子，也可以依次点击棋子和目标格。拖到棋盘外或非法位置会回到原位。
- 棋盘上下两行左侧显示玩家名称，右侧显示各自吃到的棋子和子力差。同类棋子叠放，换子后双方的记录都会保留。`+N` 表示当前盘面上领先的子力，兵计 1、马和象计 3、车计 5、后计 9。新对局会清空记录。
- 红色四角标记表示吃子落点，灰点表示普通落点。
- 点击「和棋」由对方决定是否接受。点击「投降」并确认后，当前走棋方认输。对局结束后保留棋盘和记录，点击「新对局」可重新开始。
- 投降或将死后，棋盘左侧显示评估条。绿色代表棋盘下方，白色代表上方。将死时胜方占满整条。投降时「局面」显示 Pawn 对终局的估分，正数偏白、负数偏黑，单位为兵。没有模型评分时显示「子力」，仅按双方剩余棋子计算。和棋及对局进行中隐藏评估条。
- 桌面端和 Web 可用右键单击画圈，右键拖动画箭头。重复标记可取消，普通左键点击棋盘清空标记。
- 右键默认画绿色。按住 Shift 或 Ctrl 画红色，Alt 或 Command 画蓝色，两组各按一个画黄色。
- 箭头会吸附到直线、斜线或马步方向。Web 也可按住 Shift 使用左键标记，拖出棋盘再移回可指向任意格。

## 开局识别

走棋记录顶部从「初始局面」切换为英文开局名。每次落子后用 `chess.js` 的局面哈希查本地索引，同一局面可以通过不同走子顺序识别。只显示开局大类，离开已知局面后保留最后匹配的名称。

索引来自 [Lichess chess-openings](https://github.com/lichess-org/chess-openings/tree/48a8c0e733facfdc9a3723fe882e51ec28014074)（CC0）。`src/game/openings.generated.ts` 随项目提供，构建和对弈时无需下载棋谱。更新数据或升级 `chess.js` 后，用包含 `a.tsv` 至 `e.tsv` 的上游目录重新生成索引，再运行测试。

生成器按 140 个英文名称分组，把 3,865 个局面的完整 64 位哈希按大端序写入各组，再编码成 Base64。`src/game/openings.ts` 在启动时还原查找表，保留 `chess.hash()` 省略前导零的格式。若更新上游数据引起条目数变化，请核对新增和移除的局面，再更新测试中的数量。

```sh
bun scripts/build-openings.mjs /path/to/chess-openings
bun run test
```

## 开发环境

`bun install --frozen-lockfile` 按 `bun.lock` 安装 `chess.js`。NSH 通过 `nsh.json` 和 `nsh.lock` 锁定组件库的 GitHub 标签和提交。Web 和样式检查脚本使用同一份组件库中的工具，支持自定义 `NSH_HOME`。如果首次运行的是这些脚本，它们会先通过 `nsh check` 安装缺失的组件库。

- iOS 需要 macOS、Xcode 和对应的 Rust 目标。打包时用系统工具 `sips` 在 `.nsh/` 生成 1024 像素图标。
- Android 需要 JDK、Android SDK 和 NDK，设置 `ANDROID_HOME` 并准备设备或模拟器。
- Web 静态预览使用 Python 3。

运行 `nsh check`、`bun run test` 和 `bun run lint` 检查类型、各端布局、对局逻辑和组件样式。请保留 `run`，让项目脚本调用 NSH 测试运行器。`tests/layout.test.tsx` 使用无头环境模拟不同屏幕和安全区域。在实际平台上可执行 `nsh test tests/App.test.tsx --target macos`，按需将 `macos` 替换为对应的目标平台。

## 性能与正确性

`bun run bench` 用固定种子 1 生成 400 次合法单方走棋，只累计 NSH 无头环境中 `game.play()` 的耗时。计时后核对全部 SAN 和最终 FEN。比较旧版时，可在 `488acb1` 的独立副本中放入同一份 `scripts/bench.test.ts`，两边各运行三次 `nsh test scripts/bench.test.ts` 并取中位数。

| 落子范围 | `488acb1` | 增量记录 |
| --- | ---: | ---: |
| 前 40 步 | 311.230 ms | 31.587 ms |
| 后 40 步 | 4,005.852 ms | 11.614 ms |
| 全部 400 步 | 23,855.778 ms | 216.030 ms |

每步保存 `chess.move()` 返回的走法，复制记录数组以保留旧快照。复制仍随记录长度线性增长，省去了整盘撤回和重放。耗时不含脚本生成走法、选择棋子、界面绘制、启动和加载开局索引。短局与不同设备的收益会有差异。

`bun run test` 穷举初始局面的 4,096 组起止格、4,096 组标记中心点，以及双方的四种升变。八个固定种子的对局逐步与独立的 `chess.js` 实例比对棋盘、走法、行棋方和终局。失败时用 `nsh test tests/game.test.ts --filter 'seed 42'` 这样的命令复现对应种子。双方共用规则库，测试无法发现该库自身的所有错误。

本轮复现并修复了三个反例。等待升变时直接提交另一着可以绕过选择，标记期间在盘外重新按下会保留旧预览，宽 604 像素时右侧阴影只留 15 像素空隙。对应回归测试位于 `tests/game.test.ts`、`tests/marks.test.ts` 和 `tests/layout.test.tsx`。

## 模型验证

安装 Z3 并将 `z3` 加入 `PATH` 后运行 `bun run prove`。`scripts/invariants.smt2` 逐项寻找反例，四个结果都必须为 `unsat`。下列模型手工对应实现，修改布局常量或终局逻辑时需要同步检查。

1. 可用宽度至少 266、可用高度为正的整数像素窗口中，棋盘与棋谱作为一个整体水平居中，中心偏差最多半像素，计入阴影后两侧至少留出 16 像素。可用宽度小于 860 像素时棋谱移到棋盘下方。高度不足时页面可以滚动。
2. 取整后行列均在 0 到 7 的格子映射到 0 到 63，两个不同格子不会共用索引。
3. 王未被将军时，走到相邻、空且未受攻击的格子不会暴露新的直线或斜线攻击。模型沿任意一条敌方射线计算距离，8 表示不在射线上或没有其他阻挡。若移走原位的王才能暴露攻击，王原本就在将军线上。兵、马和王的攻击范围不依赖中间阻挡。正在被将军或找不到安全空格时，程序交给规则库完整判断。
4. 假定规则库正确、双方仅在进行中的对局协议和棋或投降，提前排除逼和与完整终局判断得到相同的结束和胜负标志。

证明只覆盖上述数学模型。触控事件、图形渲染、存储、外部规则库和所有可达对局未经过端到端形式化证明。
