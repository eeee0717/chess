# Pawn 跨端人机对战设计

**当前进度（2026-12-15）**　Web 本机版使用 `pawn-412k-180m` 的 FP32 策略和局面评估，共 412,178 个推理参数。普通构建与原生应用保持同屏对战。桌面和手机原生推理仍在设计阶段。模型在浏览器本地运行，Python 仅用于开发时提供静态文件。

### 当前实现与换模

- `bun run dev:pawn` 调用 [构建脚本](../scripts/build-pawn.mjs)，依次查找 `PAWN_MODEL`、`.models/pawn.onnx` 和 `models/pawn-412k-180m.onnx`。GitHub Pages 固定使用最后一份 412K 权重。模型、Worker 和 ORT 运行文件一起计算摘要，生成独立的资源目录。普通 Web 包没有人机入口，也不包含这些文件。
- [对局模块](../src/game/state.ts) 只接收一个异步对手。[Pawn 编码器](../src/engine/pawn.ts) 决定如何把 FEN 和合法走法转成输入，并从分数选出走法。[Web 宿主](../src/platform/web/board-host.js) 负责请求和超时，[Worker](../src/platform/web/pawn-worker.mjs) 在第一次需要走棋时创建并复用单线程 WASM 会话。每步一次策略推理，没有搜索或价值重排。
- 同协议的新模型只需替换文件并重新构建。即使张量形状相同，也要核对黑方视角、易位位序、过路兵和升变映射。若模型需要额外的攻击特征，优先尝试在导出图内计算，或为新输入单独实现编码器和运行适配，保留对局接口。
- `pawn-412k-180m` 使用 `CompressedPawn`，关闭训练专用的应手头，4 个共享块循环 3 轮。导出 FP32 双输出 ONNX 后去除调试元数据，合并相同的常量，文件为 1,790,873 字节（1.71 MiB）。在本机 Chrome 中，128 个样本的最终首选均与该模型的 PyTorch 输出一致，`value` 的最大绝对误差约为 `6.05 × 10⁻⁶`。
- 原 `pawn-combo-180m` 双输出文件约 4.62 MiB。若已将其保存为 `.models/pawn-combo-180m.onnx`，运行 `PAWN_MODEL=.models/pawn-combo-180m.onnx bun run dev:pawn` 即可临时切回。原策略单输出版本和对照样本见[推理调研](pawn-inference-research.md)。

## 一次落子如何完成

```mermaid
flowchart TD
    UI["NSH 棋盘、棋谱、对局操作"] --> Game["对局模块 · chess.js"]
    Game -->|"轮到 Pawn 时，提交 FEN 和合法走法"| Pawn["共享 TypeScript · 编码与选着"]
    Pawn -->|"棋盘、辅助特征、候选索引"| Web["Web · Worker + ONNX Runtime Web"]
    Pawn -.->|"计划共用相同输入"| Native["桌面与手机 · Rust nshm + ONNX Runtime"]
    Web -->|"候选分数"| Pawn
    Native -->|"候选分数"| Pawn
    Pawn -->|"建议走法，如 e7e5"| Game
    Game -->|"复核后更新局面"| UI
```

`src/game/state.ts` 继续持有唯一的 `Chess` 实例和完整历史。玩家与 Pawn 的合法落子走同一条提交路径，统一更新开局、棋谱、将军和终局。重复局面由对局模块判定，不能从单个 FEN 恢复。

### 共享接口

`App.tsx` 向对局注入异步选着接口。UCI 用起点、终点和可选的升变字母表示走法，例如 `e2e4`、`a7a8q`。

```ts
type Opponent = (position: {
  fen: string
  legalUci: readonly string[]
}) => Promise<string>
```

- **对局模块**只在轮到电脑、没有待选升变且棋局未结束时调用。用 `chess.fen()` 和同一时刻的全部合法着生成快照。返回后从当前合法着中精确匹配 UCI，再提交对应的 `Move`。
- **Pawn 模块**放在 `src/engine/pawn.ts`。它编码局面、过滤电脑的升变候选、映射走法索引，按最高分选着。同分按 UCI 字典序选第一项。Python 对照程序也要采用相同规则。
- **平台适配器**只接收数字数组 `pieces`、`aux` 和 `indices`，按 `indices` 顺序返回候选分数。模型在后台算出全部 4096 个分数，适配器只回传用到的部分。空候选、长度不符或非有限分数都按失败处理。

### 对局期间的约束

| 情况 | 行为 |
| --- | --- |
| 开局与轮次 | 同屏对局进行中不加载模型。每次挑战 Pawn 独立随机分配颜色，黑白各有一半概率。玩家执黑时棋盘翻转，Pawn 先走。每局最多一个有效请求，思考时禁用代走，仍可查看棋谱和画标记。 |
| 点击、拖动与升变 | 棋盘统一读取 `canHumanMove`，对局模块也复核操作来源。收回 `Board.tsx` 直接写 `selected` 的入口。人类保留四种升变，完成选择后才交给 Pawn。 |
| 新对局和结束 | 用局面快照对象的身份校验返回结果，复核行棋方和终局状态。即使重开后 FEN 完全相同，旧结果也不能落子。 |
| 投降与和棋 | 人机投降按玩家颜色判负，包括电脑思考期间。首版建议保留规则自动和棋，暂不提供向电脑协议求和。同屏模式保留原交互。 |
| 加载失败、超时或非法返回 | 保留当前局面和棋谱，允许重试，或通过「新对局」重新开始。新 Worker 首次请求允许 120 秒下载并初始化，后续请求限时 25 秒。失败或超时后销毁 Worker。 |

## 同一份模型，两个运行环境

| 目标 | 推理与打包 |
| --- | --- |
| Web，含手机浏览器 | 复用 `src/platform/web/board-host.js`，通过 `host.call` 把推理请求发给专用 Worker。只授权所需的宿主调用，保留已有的 `board.mark` 事件。Worker 内先用单线程 WASM，首次进入人机模式才加载并复用会话。 |
| macOS、Windows、Linux | 在 `ext/` 中提供 Rust nshm，后台线程通过 ONNX Runtime C 接口执行 CPU 推理。按系统和架构随包交付运行库及模型。 |
| iOS、Android | 复用 Rust 适配器和模型协议，分别处理 iOS 设备与模拟器链接、Android ABI 和资源读取。后台时停止派发，内存紧张时可释放会话。 |

原生运行库只参与原生目标的构建。Web 与 NSH 无头测试需要能在没有原生 ONNX 库的环境下运行。先验证 NSH 宿主权限、异步消息往返和各端链接打包，再确定原生依赖版本。WebGPU 留作性能实测后的可选优化。

## 模型开源后的发布计划

保留 `pawn` 和 `chess` 两个独立仓库。模型作者发布一次，Chess 按版本采用，各端无需访问旁边的源码目录。

1. **Pawn 发布**。在模型仓库保留训练与导出脚本，发布带版本的 `pawn.onnx`、`manifest.json`、对照样例、模型说明和权重许可。清单记录模型版本、协议版本、ONNX opset、输入输出、字节数和 SHA-256。先用 FP32 确认结果，再评估量化版本。
2. **Chess 选版**。仓库只记录指定发布包地址和预期摘要。人机构建通过 Bun 脚本下载并校验，按摘要缓存。模型未发布时，普通克隆仍可直接运行同屏版。正式人机包缺少依赖时构建失败，避免发布无法使用的入口。
3. **各端分发**。Web 人机构建将模型、Worker 和同版本的 ONNX Runtime Web 脚本及 WASM 放入 `.nsh/pawn-web/Chess/`，由 GitHub Pages 同源提供。首次推理并行下载模型和 gzip 压缩的 WASM，浏览器不支持解压时使用原始 WASM。原生安装包内置已校验模型，首次启动可离线对战。
4. **升级与回退**。更新固定版本和摘要，跑完对照测试后再发布。每局使用同一版本。Web 用版本化资源地址隔离缓存，完整离线启动另需缓存页面和运行库。回退时重新发布上一套已验证的应用和模型。

### 首版模型协议

以下是拟定的 ONNX 导出约定，以 Pawn 的 `pawn/board.py` 和单次策略推理为基准。模型版本与协议版本独立。新增必需输入（如静态攻击特征）时升级协议，旧客户端拒绝加载未知协议。

| 名称 | 导出类型与形状 | 含义 |
| --- | --- | --- |
| `pieces` | `int64[1,64]` | `a1=0` 至 `h8=63`。空格为 0，己方兵马象车后王为 1–6，对方为 7–12。黑方走时交换阵营并将格号异或 56。 |
| `aux` | `int64[1,2]` | `[castle, ep]`。易位权由低到高为己方短、己方长、对方短、对方长。过路兵取可合法吃过路兵的目标列 `a`–`h` 对应 1–8，无则为 0。 |
| `policy` | `float32[1,4096]` | 起终点都转成行棋方视角，再计算 `from * 64 + to`。只对合法候选取分。四种升变共用一个索引，首版 Pawn 仅保留升后。 |
| `value`（可选） | `float32[1]` | 行棋方视角的原始 logit，供投降后评估使用。导出时保留 `model(pieces, aux)` 的两个输出，依次命名为 `policy` 和 `value`。 |

投降后，`pawn.value` 请求使用终局 FEN 编码，不传候选索引。按训练时的 `cp_to_wp` 逆变换，白方走时用 `value / 0.368208` 得到以兵为单位的白方估分，黑方走时取反。评估条按棋盘方向将绿色放在下方，绿色高度取下方视角 logit 的 sigmoid。将死直接按胜方填满。推理不可用或模型仅有策略输出时，改用兵 1、马象 3、车 5、后 9 的子力差，并明确标注来源。开新局后忽略旧局迟到的评估。

`chess.js` 的棋盘数组从 `a8` 开始。编码器从 FEN 生成模型输入，屏幕朝向和棋盘数组下标都不参与模型坐标换算。

## 落地顺序与验收

1. **验证共享对局**。用可控的假对手覆盖电脑先走、升变、投降、重开同一局面、超时重试和旧响应晚到。现有同屏测试继续通过。
2. **验证模型导出**。用相同 FEN 比较 Python、ONNX CPU 和 Web WASM 的输入、合法候选分数与最终 UCI。记录最大分差，逐项检查不同着法和近似平分局面。
3. **跑通 Web 和一个原生端**。先在 Pages 子路径与 macOS 验证完整对局。分别记录首次加载、稳定后每步耗时、峰值内存和包大小。同屏首屏应无 Pawn 网络请求。
4. **扩展平台**。在 Windows、Linux、iOS 和 Android 上复用样例，检查原生库加载、断网首局、切后台恢复和连续开局。手机浏览器单独验证触控和 Worker。

以下五组样例已经用 `chess.js` 与 `python-chess` 核对过 FEN 和完整合法着集合。索引来自 Pawn 编码器，示例走法仅用于检查坐标。

| 局面 | 示例 UCI | `aux` | 策略索引 | 合法着数（含所有升变） |
| --- | --- | --- | ---: | ---: |
| 初始局面 | `e2e4` | `[15,0]` | 796 | 20 |
| `1. e4` 后 | `e7e5` | `[15,0]` | 796 | 20 |
| `1. e4 a6 2. e5 d5` 后 | `e5d6` | `[15,4]` | 2347 | 31 |
| `r3k2r/8/8/8/8/8/8/4K2R b Kkq - 0 1` | `e8g8` | `[7,0]` | 262 | 26 |
| `4k3/P7/8/8/8/8/8/4K3 w - - 0 1` | `a7a8q` | `[0,0]` | 3128 | 9 |

### 参考资料

[NSH 的 Rust 扩展与 Web 打包](https://github.com/longbridge/nsh) · [ONNX Runtime Web 部署](https://onnxruntime.ai/docs/tutorials/web/deploy.html) · [原生 C 接口](https://onnxruntime.ai/docs/get-started/with-c.html) · [移动端运行库](https://onnxruntime.ai/docs/get-started/with-mobile.html) · [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
