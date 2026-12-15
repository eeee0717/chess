# Pawn 跨端本地推理库选型

2026-12-13 · 本机对照实验与上游资料 · 配合[跨端人机对战设计](./pawn.md)阅读

**建议首版只发一个 FP32 ONNX 模型。Web 首选 `onnxruntime-web/wasm` 加专用 Worker。桌面与手机优先验证 Rust `ort` 加显式 CPU 后端。** 这套组合在本机同组测试中延迟最低。若移动端集成 ORT 的成本太高，优先用同一份模型换 `tract-onnx`，无需改动棋局代码。首版每个平台只打包一种推理实现。

**直接证据限于一台 Apple M5 Mac。** 实验用本地 `pawn-combo-180m` 代表现有模型，最终开源权重待定。模型已在 macOS 原生进程、Chrome Worker 和独立 NSH Web 示例中运行。下文的平台交付建议还需用正式安装包和真机验证。Chess 的应用代码和依赖没有接入推理库。

## 实测结果

### 走法和延迟

每种配置复用会话，单次输入一个局面。三轮各预热 10 次，随后依次推理 128 个不同局面。P50、P95 分别取三轮对应分位数的中位数，单位为毫秒。最大误差比较全部 3,930 个合法候选的原始策略分数与 PyTorch FP32 输出。计时只含同步推理或异步等待结果可读，排除输入编码、建会话、走法筛选、界面与跨线程通信。

| 本机执行路径 | P50 | P95 | 最大绝对误差 | 与 PyTorch 首选一致 |
| --- | ---: | ---: | ---: | ---: |
| Rust `ort` 指定 CPU | 1.39 | 1.45 | 1.67 × 10⁻⁵ | 128/128 |
| Rust `tract-onnx` 原生 | 2.57 | 2.61 | 3.00 × 10⁻⁵ | 128/128 |
| Rust `ort` 默认选择设备 | 6.02 | 6.23 | 3.52 × 10⁻³ | 128/128 |
| Chrome ORT Web 单线程 WASM | 4.10 | 4.30 | 1.81 × 10⁻⁵ | 128/128 |
| Chrome tract WASM SIMD | 5.60 | 5.90 | 2.34 × 10⁻⁵ | 128/128 |
| Chrome ORT Web 请求 WebGPU | 7.30 | 11.36 | 1.86 × 10⁻⁵ | 128/128 |

**为什么显式选择 CPU。** [`ort` rc.15 的会话构造器](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/src/session/builder/mod.rs#L121-L123)默认请求 `MaxEfficiency`。另开一轮启用 ORT profiling，默认路径的执行事件中有 26,910 条 CPU 和 13,800 条 Core ML，按 `device.ep() == "CPUExecutionProvider"` 过滤后用 [`with_devices`](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/src/session/builder/impl_options.rs#L383-L412) 建会话，记录到的 129,858 条执行事件全部在 CPU。两种图分区不同，事件数不能当作原始算子数。默认路径的首次初始化耗时 2,149 ms，另两轮约 564 和 597 ms。固定 CPU 的三轮为 52、48、53 ms。计时包含加载动态库和模型。仅设置线程数无法指定设备。

**为何暂缓 GPU。** Chrome 报告 Apple `metal-3` 适配器，ORT 提示部分节点未分给首选后端。表中测的是请求 WebGPU 后实际执行的整条路径，未验证每个节点的归属。WASM 在这台设备的小批量测试里更快。tract WASM 第二轮 P95 达 10.96 ms，表中中位数无法反映每次抖动。其他 GPU、浏览器和批量分析需单独测量。

**一致性范围。** 样本中首选与次选最小分差约 0.0124，未覆盖极接近平分的情况。相同首选不保证整盘棋一致，也不能说明棋力。模型升级时应增加近似平分、罕见升变、黑方吃过路兵、长将与终局样本。对每个后端同时报告分差、首选变化和非法输出。

### 首次加载要下载多少

本机在 `/chess/` 下用未压缩的本地 HTTP 文件、独立模块 Worker、`crossOriginIsolated=false` 测试。下表是实际请求的推理库、加载脚本和同一模型的字节数合计，按 1 MiB = 1,048,576 字节换算。gzip 列用 Node `gzipSync` 级别 9 逐文件估算。排除测试 Worker、样例和既有 Chess 资源。初始化取三轮中位数，起点是导入库或启动 WASM 下载，终点是会话就绪，未含首次 `run`。

| 浏览器实现 | 原始 MiB | gzip 估算 MiB | 本地初始化 ms |
| --- | ---: | ---: | ---: |
| ORT WASM | 18.82 | 5.32 | 192 |
| tract WASM | 25.49 | 5.69 | 264 |
| ORT WebGPU，实载 Asyncify | 32.12 | 8.49 | 383 |

实际 ONNX 文件 4,808,291 字节，gzip 估算 1,724,536 字节。仅 ORT 的 `ort-wasm-simd-threaded.wasm` 已有 14,848,852 字节。因此首要优化是**同屏模式不加载模型和运行库**，其次是版本化缓存。不能把本地压缩结果当作 Pages 实际传输量。上线后用浏览器网络面板核实 `.onnx`、`.wasm` 的 `Content-Encoding`、缓存与下载时间。

### 如何复核

本节数字来自 2026-12-13 独立临时工程的本机实验。以下记录输入来源、配置与结果，便于开源模型时复跑。尚未发布的权重和评测集没有放入 Chess 仓库。

1. **环境。** macOS 27.0.1 arm64、Apple M5、Chrome 158.0.8127.108 无头模式、Rust 1.100.1、Python 3.12.13、PyTorch 2.15.0、ONNX 1.23.2、ONNX Script 0.7.2。原生 ORT 1.32.0 动态库来自本机 Python wheel，由单独的 Rust 进程加载，推理不调用 Python。另用 Python `CPUExecutionProvider` 复核，128 个首选也全部一致。
2. **导出。** 本地 Pawn `ablate_torch.py` 的 `AblationPawn`，配置 `dim=96`、4 头、8 个权重块，中间 4 块重复，实际执行 12 层，64 格加 4 个寄存器。将 `pawn-combo-180m.safetensors` 转为 FP32，对模型调用 `eval()`，仅返回 `model(pieces, aux)[0]`。按 [PyTorch ONNX 导出接口](https://docs.pytorch.org/docs/2.15/onnx.html) 固定 `dynamo=True`、`opset_version=18`、`external_data=False`。用 `onnx.checker.check_model(..., full_check=True)` 通过检查。输入 `pieces:int64[1,64]`、`aux:int64[1,2]`，输出 `policy:float32[1,4096]`。
3. **导出图。** 本次文件为 ONNX IR 10，只有标准域 opset 18，共 969 个节点、21 种算子。其中 `MatMul` 87 个、`LayerNormalization` 24 个、`Erf` 24 个、`Pad` 和 `Softmax` 各 12 个，无专用 `Attention` 节点。兼容性结论只针对这个具体的图。换导出器、开启融合或改用带攻击特征的模型时须重新核对。
4. **样本。** 先取[设计文档](./pawn.md)的初始、易位、升变、`1.e4` 后和过路兵五局，再按本地 `results/compact_holdout_2k.csv` 原顺序，从每行 FEN 执行 `Moves` 首着，跳过终局，取 123 局。按 [Pawn 编码器](https://github.com/d3xvn/pawn/blob/35d3900d23d745c5b422c77b14170c0604181c57/pawn/board.py) 生成输入，在 `python-chess` 合法着中只保留升后，按 UCI 字典序排序，对候选索引取最高分。各后端读取同一组预编码输入。此次未测完整 TypeScript 编码器。
5. **原生。** `ort = 2.0.0-rc.15` 关闭默认特性，启用 `std`、`api-31`、`load-dynamic`，使用 `ort::init_from(...).with_telemetry(false).build()` 和 `Session::builder(&environment)`，算子内外线程数均设为 1。`tract-onnx = 0.23.11` 使用默认特性，`opt-level=2`、`codegen-units=64`。两者都在 release 构建中测试。
6. **浏览器。** ORT Web 1.31.1 直接导入 `ort.wasm.min.mjs` 或 `ort.webgpu.min.mjs`，设 `numThreads=1`。tract 使用 `wasm32-unknown-unknown`、`+simd128`、`cdylib`，以 WebAssembly 线性内存传入模型和输入，Worker 读取输出。默认编译因 `tract-onnx-opl` 传递依赖 `getrandom 0.4.4` 失败。本次确定性评分示例只为单独的 WASM 目标选择 [`getrandom_backend="unsupported"`](https://github.com/rust-random/getrandom/blob/c825e843b9fc1dd4b9b678241faeb4114efc0bf3/README.md#unsupported-backend)，调用取随机数会报错。正式浏览器构建优先启用 [`tract-onnx/getrandom-js`](https://github.com/sonos/tract/blob/v0.23.11/onnx/Cargo.toml)。这条路径已单独通过 `cargo check --target wasm32-unknown-unknown --lib --features tract-onnx/getrandom-js`，依赖树确认它启用了 `wasm_js`，对应的 JS 绑定和最终包未实测。

| 本机实验输入与产物 | SHA-256 |
| --- | --- |
| `ablate_torch.py` | `4b40d17f9b30928df7759c039cf6600d4586ecbaade496ae5f7d1cddaa9793d2` |
| `pawn-combo-180m.safetensors` | `b31c6144ebd6c3a2a9d523dc7e355b152a4a45d115ab977f761db5eab6da3bed` |
| `compact_holdout_2k.csv` | `b8f5d5b8e11cc7dd2b4d0a4d2bd0b746d97727e6fd7685a0b9e170476a8377bd` |
| 本次 `pawn.onnx` | `d2f613fd4be6639d8503c9f5812718baaa8660f61275842a9065c3996b802a78` |

**量化要单独验收。** 本地 `eval_searchless_baseline.py` 的 `unpack_sd_int8` 与 `step1_ptq.py` 的 `unpack_int8_row` 将逐行打包的 INT8 权重还原为浮点数。已有压缩权重的体积无法直接预测 ONNX 大小或整数计算速度。先发布 FP32 参考结果，再对 [ONNX 量化](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html)的实际算子、体积、棋力和速度重新验证。本次没有对量化模型下结论。

## NSH 的实际接入点

**Web 路径已做最小验证。** NSH 0.9.0 独立示例用 `nsh package --target web` 生成页面。在本机 `/chess/` 下，TSX 通过 `host.call("pawn.score", ...)` 发起请求，宿主启动 Worker 和 ORT WASM，返回初始局面 20 个合法走法的分数，最高索引 731 对应 `d2d4`，与 PyTorch 一致。测试只验证一次往返，不包含真实站点部署和完整对局。

- [NSH 权限定义](https://github.com/longbridge/nsh/blob/82eb033376f57ece6285371e779718a2fc0be2a5/crates/nsh-core/src/access.rs#L742-L745)要求声明可调用的名字。示例使用 `"capabilities": {"host": ["pawn.score"]}`。Chess 现有 [nsh.json](../nsh.json) 和 [Web 宿主](../src/platform/web/board-host.js) 待接入，保留已有右键事件。启用权限清单后还要回归应用的存储与其他能力。
- [NSH Web 宿主实现](https://github.com/longbridge/nsh/blob/82eb033376f57ece6285371e779718a2fc0be2a5/crates/nsh-platform-web/web/nsh.js#L10064-L10081)会等待异步结果并进行 JSON 序列化。只传普通数字数组，Worker 内持有张量。把推理会话放在棋局外复用，超时、新对局和切后台后丢弃旧返回值。
- 原生用独立 Rust nshm 接收相同小数组，模型和会话留在后台。原生 ORT 与 tract 的计时均来自独立进程，**尚未测 NSH 原生扩展或最终安装包**。避免让 Web 的 Cargo 构建引入原生动态库。

## 如何取舍

按[拟定协议](./pawn.md)，每步只处理一个局面。`pieces` 和 `aux` 共 66 个 `int64`，原始数据 528 字节。`policy` 有 4096 个 `float32`，共 16 KiB。`indices` 供适配器筛选输出，不是第三个模型输入。各路线都应复用会话，只回传合法候选分数，保持 TypeScript 的走法映射与同分规则一致。

| 路线 | 上游可核实的能力 | Pawn 的额外成本 | 建议 |
| --- | --- | --- | --- |
| ORT Web WASM | [浏览器入口与运行文件](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/package.json)，可限制为单线程 | Worker、资源定位、首次下载、浏览器 SIMD | Pages 和手机浏览器首选 |
| ORT Web WebGPU | [独立执行后端及算子表](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/docs/webgpu-operators.md) | 设备可用性、算子分配、编译和读回、失败恢复 | 有端到端收益再开 |
| ORT C API | [官方发行与移动端安装](https://onnxruntime.ai/docs/install/)，支持内存建会话 | 按架构带库，Rust 自管跨语言对象与错误 | 原生兼容基准 |
| Rust `ort` → ORT | [社区绑定](https://github.com/pykeio/ort/tree/v2.0.0-rc.15)，提供 Rust 会话和张量接口 | 仍需 ORT，另有预发布版和构建脚本约束 | 首试的 Rust 接入方式 |
| tract 原生 CPU | [Rust ONNX 导入和 CPU 内核](https://github.com/sonos/tract/tree/v0.23.11) | 自行交叉编译，验证导入、优化及数值 | 省去 ORT 库时优先比较 |
| tract → WASM | [上游 WASM 示例](https://github.com/sonos/tract/tree/v0.23.11/examples/wasm-model-bench) | 需维护浏览器接口、字节加载与 Worker | 希望各端共用 Rust 时的备选 |
| RTen | [CPU 与 WebAssembly](https://github.com/robertknight/rten/tree/v0.28.0) | `int64` 语义收窄，需单独对照 | 次选实验 |

## Web 与 GitHub Pages

### 单线程 WASM 基线

1. **按需加载。** 建议只在选择人机时启动专用 Worker，在其内部导入 `onnxruntime-web/wasm`，创建会话前设置 `ort.env.wasm.numThreads = 1`、`ort.env.wasm.proxy = false`，指定 `executionProviders: ['wasm']`。单线程仍能让计算离开 UI 线程。ORT 多线程要求浏览器支持 WASM 线程且 `crossOriginIsolated` 为真。Pages 上先读实际值，不能从 HTTPS 或同源推出已隔离。[环境配置与代理限制](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
2. **固定整组产物。** [npm 1.31.1 元数据](https://registry.npmjs.org/onnxruntime-web/1.31.1)给出 `/wasm`、`/webgpu` 和多种 `.mjs`、`.wasm` 导出。普通 WASM 路径对应 `ort-wasm-simd-threaded.wasm`，文件名含 `threaded` 仍可单线程运行。随构建方式提供外置加载模块或使用内嵌加载器。JS、加载器和 WASM 必须来自同一次构建，混用可能因压缩符号不同而初始化失败。[加载器选择源码](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/lib/wasm/wasm-utils-import.ts) · [同构建要求](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
3. **按站点子路径部署。** 将 Worker、实际依赖的 ORT 文件和模型放入版本目录。用模块 URL 解析相对地址，必要时显式设置 `wasmPaths`。在真实 `/chess/` 下检查资源状态、响应类型与缓存回退，防止请求误落到域名根目录。Pages 发布站点上限为 1 GB，月带宽软限制为 100 GB。预算按冷启动实际传输量计算，完整离线重开还要缓存页面和运行文件。[Pages 限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [ORT Web 部署](https://onnxruntime.ai/docs/tutorials/web/deploy.html)
4. **在 Worker 内恢复类型。** 桥上传普通小整数，在边界检查形状、整数和范围，再用 `BigInt64Array.from(values, BigInt)` 构建 `int64` 张量。不要将 `BigInt` 直接放进 JSON。验收时覆盖移动 Safari 和 Android 浏览器的 SIMD 与 64 位整型数组。当前加载器默认检查 SIMD，跳过检查不会生成无 SIMD 的二进制。[张量实现](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/common/lib/tensor-impl.ts) · [WASM 初始化源码](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/lib/wasm/wasm-factory.ts) · [JSON 序列化规范](https://tc39.es/ecma262/multipage/structured-data.html#sec-serializejsonproperty)

### WebGPU 的启用条件

**官方证据。** WebGPU 要求安全上下文，ORT 的代理 Worker 不能用于 WebGPU。可以在自建 Worker 中直接加载 `/webgpu`。官方部署页列出 JSEP 产物，锁定版本的加载器还区分 JSPI 和 Asyncify，不能把所有入口硬配到同一个 `.wasm`。[部署](https://onnxruntime.ai/docs/tutorials/web/deploy.html) · [Worker 限制](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html) · [版本源码](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/lib/wasm/wasm-utils-import.ts)

**兼容陷阱。** [1.31.1 WebGPU 表](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/docs/webgpu-operators.md)列有 `Gather`、`LayerNormalization`，但 `Attention` 一行指向 `com.microsoft` 域，并注明掩码等限制。不能据此推定标准域同名节点或任意导出图可全程上 GPU。[该版 JSEP 着色器生成代码](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/lib/wasm/jsep/webgpu/ops/common.ts)对 `int64` 区分双字存储和 `i32` 计算表示，需核对具体内核的索引语义。

**项目判断。** 在 Worker 内实际申请适配器、建立会话并试跑。记录节点落点，分开统计首轮编译和热运行。默认 CPU 输入输出会引入设备复制，候选筛选也需要读回分数。小批量下 GPU 未必更快。若设备丢失或建会话失败，销毁该 Worker，用独立 WASM 路径重建，只重试仍有效的局面。不能把部分算子回退当作初始化失败处理。[WebGPU 输入输出和图捕获条件](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html) · [执行后端分图机制](https://onnxruntime.ai/docs/execution-providers/)

## 原生 ORT 的版本与交付

### C API 和社区 `ort` 如何搭配

| 核对项 | 一手证据 | 对构建的影响 |
| --- | --- | --- |
| 官方 ORT | [v1.32.0 发布附件](https://github.com/microsoft/onnxruntime/releases/tag/v1.32.0)及[头文件](https://github.com/microsoft/onnxruntime/blob/v1.32.0/include/onnxruntime/core/session/onnxruntime_c_api.h)定义 `ORT_API_VERSION = 32` | 直接绑定时以目标版本头文件生成接口。经 `OrtGetApiBase` 请求对应 API，检查空指针并记录 `GetVersionString` |
| 社区绑定 | [`ort` 2.0.0-rc.15 清单](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/Cargo.toml)要求 Rust 1.92，精确依赖同版 `ort-sys`，默认 `api-31`、下载二进制及复制动态库 | 建议精确锁定 `=2.0.0-rc.15` 和锁文件。`api-31` 指 ORT C API 级别，与 ONNX opset、Android API 级别无关 |
| 社区预编译库 | [`dist.tsv`](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/ort-sys/build/download/dist.tsv)列出按目标和特性区分的 1.31.0 下载地址及 SHA-256 | 与官方 1.32.0 附件、npm 1.31.1 分开记录。清单有某平台也要核对目标三元组、特性组合和来源 |
| Android | [Maven Central 元数据](https://repo.maven.apache.org/maven2/com/microsoft/onnxruntime/onnxruntime-android/maven-metadata.xml)列有 1.31.0、1.31.1 和 1.32.0 | 固定具体 AAR，检查包内 ABI，不能直接使用浮动 `latest.release` |

**建议以实测组合起步。** Web 固定 1.31.1。原生先试 `ort` rc.15、API 31 和项目指定的 ORT 1.32.0，逐平台确认产物。若改用社区默认下载的 1.31.0，必须重新验证。各平台共同通过同一模型和协议的对照测试。升级时分别保存运行库、构建选项、架构与摘要。[ORT 版本策略](https://github.com/microsoft/onnxruntime/blob/v1.32.0/docs/Versioning.md)

**两种接法的边界。** 直接用 C 时可从模型字节调用 `CreateSessionFromArray`，用 `CreateTensorWithDataAsOrtValue` 包装自有缓冲区。Rust 端需保证缓冲区活到使用结束，逐次检查 `OrtStatus`，统一释放会话、张量和错误对象。`ort` 可以减少这些封装工作。项目自带库时建议关闭默认特性，显式选择 `std`、`api-31` 等必要项，按目标配置 `ORT_LIB_PATH` 和链接方式。`load-dynamic` 把找库时机移到运行期，仍要随包提供库。Web 构建应排除原生依赖。[C API 契约](https://github.com/microsoft/onnxruntime/blob/v1.32.0/include/onnxruntime/core/session/onnxruntime_c_api.h) · [`ort-sys` 构建流程](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/ort-sys/build/main.rs) · [环境变量](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/ort-sys/build/vars.rs)

### 平台交付矩阵

桌面列按[官方 1.32.0 实际发布文件](https://github.com/microsoft/onnxruntime/releases/tag/v1.32.0)核对，社区包按[rc.15 分发清单](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/ort-sys/build/download/dist.tsv)核对。缺少某个附件只说明该分发渠道未覆盖该目标。

| 平台 | 上游产物或接入路径 | 项目打包与验收建议 |
| --- | --- | --- |
| macOS | 官方附件有 arm64，社区清单也列 Apple Silicon。两者均未列 Intel macOS | 首验 arm64，检查 `.dylib` 路径和签名。若承诺 Intel 或通用包，另找已验证的 x86_64 构建或自编译 |
| Windows | 官方 x64、arm64、arm64x，社区有 x64、arm64 MSVC | 按进程架构带 DLL 和所需依赖，在未装开发工具的系统测试 |
| Linux | 官方 x64、aarch64，社区对应 GNU 目标 | 检查 `.so` 搜索路径、最低 glibc 和目标发行版，musl 单独验证 |
| iOS | [官方 C Pod `onnxruntime-c`](https://onnxruntime.ai/docs/install/#install-on-ios)或[自行构建](https://onnxruntime.ai/docs/build/ios.html)。社区有 arm64 真机和 arm64 模拟器 | 使用 XCFramework 时设置 `ORT_IOS_XCFWK_PATH`。区分 `ios-arm64` 与模拟器切片，检查最终 Xcode 链接、签名和离线资源。[绑定的切片查找逻辑](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/ort-sys/build/static_link/apple.rs) |
| Android | [官方 C/C++ 安装路径](https://onnxruntime.ai/docs/install/#install-on-android)从 `com.microsoft.onnxruntime:onnxruntime-android` AAR 取 `headers/` 和 `jni/<abi>/libonnxruntime.so`。社区清单列 arm64 和 x86_64 | 分别对齐 `arm64-v8a` 真机和 `x86_64` 模拟器的 Rust 库与 ORT。避免 Gradle 与手动复制重复带库，检查最终 APK 拆分包。模型从资源读字节，断网冷启动 |

**NNAPI 容易被误读。** [Android 官方](https://developer.android.com/ndk/guides/neuralnetworks)说明 NNAPI 从 Android 8.1（API 27）提供，Android 15 起弃用。[ORT 1.32 构建脚本](https://github.com/microsoft/onnxruntime/blob/v1.32.0/tools/ci_build/build.py)仍保留 `use_nnapi`，[社区二进制清单](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/ort-sys/build/download/dist.tsv)的 Android 条目也标有 `nnapi`。这三件事可以同时成立。库编入某后端、会话启用它、算子真的跑在硬件上是三步。首版建议 CPU，按机型另测 [XNNPACK](https://onnxruntime.ai/docs/execution-providers/Xnnpack-ExecutionProvider.html) 和 Apple [Core ML](https://onnxruntime.ai/docs/execution-providers/CoreML-ExecutionProvider.html)，不依赖 NNAPI。

**体积优化后置。** 先用完整运行库隔离模型错误。若包体超预算，再按模型集合裁剪算子和类型。基础 minimal build 要求 ORT 格式，采用它会增加派生产物和重新验证成本。若仍要求各端直接读同一 `.onnx`，应先评估保留 ONNX 加载能力的裁剪方案。[官方自定义构建说明](https://onnxruntime.ai/docs/build/custom.html)

## 纯 Rust 路线

### tract 原生和 WASM

**为何值得试。** [tract 0.23.11](https://github.com/sonos/tract/tree/v0.23.11)可直接导入 ONNX，提供 x86、ARM CPU 内核和 WASM 路径。[Cargo 索引](https://index.crates.io/tr/ac/tract-onnx)中该版最低 Rust 为 1.91。[张量解析代码](https://github.com/sonos/tract/blob/v0.23.11/onnx/src/tensor.rs)将 ONNX `Int64` 映射到 `I64`。建议固定两个输入的形状和类型，加载后只做一次类型推导、优化和 `into_runnable()`，复用执行计划。分别记录导入失败、优化失败和运行结果偏差。[上游调用示例](https://github.com/sonos/tract/blob/v0.23.11/examples/wasm-model-bench/src/bench_onnx.rs)

**算子登记有条件。** [该版本特性表](https://github.com/sonos/tract/blob/v0.23.11/onnx/Cargo.toml)默认启用 `transformers`，关闭后会失去 `Attention`、`MultiHeadAttention` 和 `GroupQueryAttention`。即使启用，[Attention 实现](https://github.com/sonos/tract/blob/v0.23.11/onnx/src/ops/nn/attention.rs)仍有针对 `softcap`、`qk_matmul_output_mode` 和 `nonpad_kv_seqlen` 的拒绝分支。[注册表](https://github.com/sonos/tract/blob/v0.23.11/onnx/src/ops/nn/mod.rs)里的 `Gelu`、`LayerNormalization` 等名字只能用于初筛。最终以具体域、版本、属性、形状和数值为准。

| 目标 | 能减少的工作 | 仍要自己完成的工作 |
| --- | --- | --- |
| 原生 | CPU 方案可随 Rust 扩展编译，省去独立 ORT 动态库与 C API 版本管理 | [线性代数构建脚本](https://github.com/sonos/tract/blob/v0.23.11/linalg/build.rs)调用 `cc` 并处理目标汇编。要准备 NDK、Apple SDK、Windows 工具链，分别验证真机、模拟器、桌面架构及最终链接 |
| 浏览器 | 可与原生共享 Rust 模型加载和评分逻辑 | [WASM 基准程序](https://github.com/sonos/tract/blob/v0.23.11/examples/wasm-model-bench/src/bench_onnx.rs)从文件路径读模型。Pages 需实现浏览器字节输入、JS 与 WASM 接口、Worker 生命周期和内存回收。WASI 示例不能直接证明浏览器包可部署 |

**iOS 编译证据。** 同一份含有模型加载、优化与推理函数的 Rust `cdylib` 通过 `cargo build --lib --target aarch64-apple-ios-sim --release`，`file` 确认产物是 arm64 Mach-O 动态库。未加载进模拟器进程，未验证签名、实体设备、App Store 构建或实际推理。该结果只证明这一目标可以编译和链接。

**选择条件。** 这台 Mac 上 tract 原生每步比 ORT CPU 多约 1.18 ms。若逐平台分发 ORT 导致安装包漏库、架构不齐或构建难以复现，这一差距值得用真机结果重新权衡。浏览器上 tract 暂无下载量或热步优势。若希望共用 Rust，仍需实测最终构建体积和内存。

### RTen 作为第二个 Rust 候选

[RTen 0.28.0](https://github.com/robertknight/rten/tree/v0.28.0)直接加载 ONNX，支持 CPU SIMD 和浏览器 WASM。[包清单](https://github.com/robertknight/rten/blob/v0.28.0/Cargo.toml)与[类型说明](https://github.com/robertknight/rten/blob/v0.28.0/src/lib.rs)给出关键差异，`i64` 和布尔张量转为 `i32`，调用者也要提供 `i32` 输入。Pawn 的棋子和辅助值范围小，边界转换可行，但图内常量、形状运算和索引也需检查是否超出范围。若希望保持原生 `int64` 语义，先试 tract。

## 开源发布与验收

- **许可随产物核对。** [ORT](https://github.com/microsoft/onnxruntime/blob/v1.32.0/LICENSE) 和 [ORT Web](https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/package.json) 为 MIT。分发时保留版权和许可文本，并核对对应版本的[第三方声明](https://github.com/microsoft/onnxruntime/blob/v1.32.0/ThirdPartyNotices.txt)。[`ort`](https://github.com/pykeio/ort/blob/v2.0.0-rc.15/Cargo.toml)、[tract 原创代码](https://github.com/sonos/tract/blob/v0.23.11/README.md)和 [RTen](https://github.com/robertknight/rten/blob/v0.28.0/Cargo.toml)提供 MIT 或 Apache-2.0 选择。绑定许可不覆盖其下载的引擎和传递依赖。Web 与安装包分别生成声明，Pawn 权重许可单列。
- **模型兼容先于性能。** 按[既有样例](./pawn.md)对照编码、候选顺序、最大分差、前两名分差和最终 UCI。记录模型 SHA-256、ONNX IR、各域 opset、运行库版本、后端和线程数。对近似平分单列复核，避免只看最终落子掩盖偏差。
- **在发布包中做决定。** 同一设备分别测冷启动下载或读盘、建会话、首步、热步中位数与 P95、峰值内存和安装增量。另测 Pages 子路径、同屏零模型请求、原生断网首局、后台恢复和重开。只有对照通过且实测改善主要瓶颈，才替换基线或增加加速后端。
