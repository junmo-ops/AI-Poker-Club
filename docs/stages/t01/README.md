# T01 · 单座位模型接入与验收

后续版本已支持[按座位分配多个模型](multi-model.md)。本页保留原单座位配置及验收记录。

完整应用在 [pip/](../../../)。上游 [playpip/pip-web 1.69.6](https://github.com/playpip/pip-web/tree/b95a25a2952c1cb31cb6700c88710e5708e5e893) 的 1,089 个文件在本地基线提交 `6059b77` 中单独保存。其 pip 子树与上游根树同为 `1b7b71efd8b9df8e5157cdfae65eba9b3d7101ba`。保留 [MIT 许可](../../../LICENSE) 和 [T00 依据](../t00/README.md)。原版自带可选的同步和多人组件，以下步骤无需账号、Supabase 服务、Python 或另一套引擎。

## 启动

使用 Node.js 24 和 pnpm 11。从仓库根目录进入 pip，以下命令都在 pip 中执行。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

默认全桌传统 AI。浏览器访问 [欢迎页](http://localhost:3000/welcome)。单独的 Next 开发服务器不运行 Pages Functions。验证模型模式时使用下列完整流程。构建会按原版逻辑联网下载字体并更新贡献者数据。

### 启用一个模型座位

1. 在仓库根目录复制 [配置模板](../../../.dev.vars.example) 为 `.dev.vars`，只在本机填写。如已有该文件，请沿用其中配置。留空可验证无密钥降级。
2. 选择一个座位构建并启动同源静态站点和函数。更换座位或切回传统模式需重新构建，调整服务端配置只需重启 Wrangler。

```sh
NEXT_PUBLIC_LLM_SEAT=ai0 pnpm build
pnpm exec wrangler pages dev out --ip 127.0.0.1 --port 8788 --compatibility-date 2026-09-01
```

3. 打开 [本地欢迎页](http://127.0.0.1:8788/welcome)，点 Next 创建本地玩家后，进入 [Friends’ Garage 三人桌](http://127.0.0.1:8788/play/garage)。如果浏览器已有旧的离线缓存，关闭旧标签后重新打开。开发者工具筛选 `[pip-ai]` 查看记录。
4. 真机验证时，在可信局域网将 `--ip` 换为电脑的局域网 IPv4 地址，并将 `LLM_ORIGIN` 设为手机实际访问的源，例如 `http://192.168.1.20:8788`。用手机访问该地址的 /welcome 和 /play/garage。请勿把本地开发接口直接暴露到公网。源校验和单实例并发上限无法替代公网鉴权和配额控制。

| 变量 | 配置位置 | 含义 |
|---|---|---|
| NEXT_PUBLIC_LLM_SEAT | 构建环境或 .env.local | 单个座位 ID，三人桌可用 ai0 或 ai1。留空关闭。 |
| LLM_API_ENDPOINT | .dev.vars | HTTPS Chat Completions 完整地址，包含 /chat/completions 路径 |
| LLM_API_KEY | 同上 | 服务商 Bearer 密钥，禁止使用 NEXT_PUBLIC_ 前缀 |
| LLM_MODEL | 同上 | 服务商模型 ID |
| LLM_FORMAT | 同上 | 默认 json_schema，兼容模式 json_object。两种都要求返回单个 choice |
| LLM_ORIGIN | 同上 | 浏览器源，不含路径或末尾斜杠。默认 http://127.0.0.1:8788 |

## 接入边界

- [game.ts](../../../src/store/game.ts) 仅在单机普通 Hold’em 的目标座位且真人仍在手中时等待模型。真人全下仍保留模型，弃牌、观战、Daily、计分速玩、Mystery、其他牌种和其他 AI 座位沿用原策略。桌面和手机共享原界面、角色、动画、音效与存档流程。
- [bridge.ts](../../../src/lib/llm/bridge.ts) 复用 T00 菜单逻辑。只发送行动者底牌、公共牌、匿名座位、筹码、位置、底池、跟注成本、最近 16 个公开动作和菜单。模型只选 ID，下注或加注使用本街目标总额。回包按当前引擎菜单再次检查。
- [decision.ts](../../../functions/api/decision.ts) 复用 T00 Provider 的请求协议。服务端校验请求结构、来源和输出，固定模型与服务地址，拒绝额外字段和 HTTP 重定向。网络等待上限服务端 5 秒、客户端 6 秒，均覆盖读取响应。无自动重试。响应不缓存，日志不记录牌面和密钥。
- [PlayClient.tsx](../../../src/app/play/%5Bvenue%5D/PlayClient.tsx) 处理页面离开与恢复。调度持有唯一控制器、原手牌引用和行动座位。切桌、离开和恢复快照清除旧请求。失效回包直接丢弃。只有当前回合有效时才可执行一次降级。提交继续走原版 applyAction、recordStep、saveLiveHand 和 progress。刷新可能重新请求同一未提交回合，未提供跨设备或跨标签防重复计费保证。

## 验收证据

- 原版开发服务 /welcome 实测 HTTP 200。原版和 ai0 配置均完成 pnpm build 静态导出。检查 out 产物未发现服务端密钥配置字段。
- 原版 AVA 通过 1,978 项。集成版 pnpm test:all 退出码为 0，AVA 通过 1,984 项，含 6 项新增测试。格式、类型、lint 和 Knip 均通过。依赖审计使用上游 high 阈值，报告 13 个中危和 1 个低危问题，保留原锁文件。见[检查摘要](checks.log)。
- [浏览器断网与刷新测试](../../../tools/t01/offline.cjs) 单独使用 Chrome 离线模式验证。ai0 报 network 并交给传统 AI 弃牌，恢复联网后刷新，动作记录仍为同一条，没有再次出手。见[断网结果](offline-result.json)。此场景不计入下方两轮统计。

[翻牌前截图](portrait.png) · [翻牌后截图](postflop.png) · [第一轮数据](mobile-first.json) · [第二轮数据](mobile-results.json) · [浏览器测试](../../../tools/t01/mobile.cjs)

两次均使用独立 Chrome 浏览器上下文、390 × 844 CSS 像素、2 倍像素密度和触控模拟。没有拦截或替换模型请求。截图为本机浏览器实际运行画面，尚未在物理手机上验证。

| 运行 | 连续完成 | 普通策略 | 指定座位接口请求 | 降级 | LLM 采纳 | 页面异常 |
|---|---:|---:|---:|---:|---:|---:|
| 第一轮 | 3 手 | 7 | 7 | 7 | 0 | 0 |
| 第二轮 | 3 手 | 9 | 11 | 11 | 0 | 0 |

18 次浏览器请求均在本地接口返回 unconfigured，降级率 100%。请求至本地接口的耗时为 6–15 ms，平均 9.1 ms。实际发往外部模型的请求为 0 次，模型调用耗时及成功率均缺少样本。没有将响应模拟、stdin 或本地请求算成真实模型成功。

每次 AI 行动记录 seat、hand、street、action、source、ms、reason、degraded。classic 表示未请求模型，ms 固定为 0。fallback 表示有效回合发生失败并转原策略。cancelled 表示请求失效且未落子。llm 表示合法模型结果已交给引擎执行。ms 为客户端请求往返时间，不含原版思考动画等待。seatLlmRate 为目标请求中实际采用 LLM 的比例，meanSuccessMs 仅统计被采纳的响应。

### 复测

```sh
pnpm test:all
pnpm exec ava tests/llm.test.ts tests/llmStore.test.ts
```

[接口与适配器测试](../../../tests/llm.test.ts) 使用合成响应验证两种输出模式、非法动作、隐私、超时、断网、取消及短筹码。[游戏状态测试](../../../tests/llmStore.test.ts) 覆盖暂停后重复恢复、刷新存档后旧响应到达、切桌后旧响应到达，断言只写入一次动作。测试中的 llm 来自注入的合成响应，不属于上表。

浏览器复测需要本机 Chrome 和可被 Node 解析的 playwright 包。可将工具安装到独立临时目录，保持游戏锁文件不变。启动 ai0 版 Pages 后，在仓库根目录的另一终端执行以下命令。

```sh
tools_dir=$(mktemp -d)
(cd "$tools_dir" && pnpm init && pnpm add playwright)
NODE_PATH="$tools_dir/node_modules" REQUIRE_LLM=1 node tools/t01/mobile.cjs
NODE_PATH="$tools_dir/node_modules" node tools/t01/offline.cjs
```

程序会在新浏览器中创建本地玩家，自动跟注、过牌或弃牌，尝试连续完成 3 手，并更新截图和第二轮 JSON。真实模型配置可能产生费用。设置 REQUIRE_LLM=1 时，若没有合法模型动作则失败。仅测试无密钥降级时去掉该变量。随机牌局可能提前结束，此时重新运行即可。
