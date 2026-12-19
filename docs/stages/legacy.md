# AI Poker Club · 历史项目首页

当前操作请参考[根目录说明](../../README.md)。旧截图链接对应当时的本机记录。

基于 Pip 的中文 AI 德州扑克项目，使用虚拟筹码，优先适配手机端。当前独立 Web / PWA 仅提供自由牌桌，可按座位分配联网或本地 AI。外部模型验证需要本机服务端配置。

## 本地启动

使用 Node 24 和 pnpm，在仓库根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

浏览器打开 [俱乐部](http://127.0.0.1:8788/game)。已有依赖和最新构建时只需在仓库根目录运行 `pnpm start`。只开发界面可用 `pnpm dev`，打开 [开发版](http://localhost:3000/game)，使用本地对手。两个地址的本机存档相互独立。

[独立入口](t09.1/README.md) · [裁剪记录与验证](t09.2/README.md) · [素材授权审计](t09.0/06-授权审计.md)。以下各阶段记录对应当时版本。

## T06 · 自由桌长期记忆与角色档案

[阶段总结和真实印象对照](t06/README.md) · [头像档案](t06/profile.png) · [记忆设置](t06/settings.png)。长期记忆默认开启，模型座位满十手后会低频总结，计入调用额度。

## T05.2 · 牌局事件驱动的对话

[阶段总结](t05.2/README.md) · [五手真实对话与话题结束原因](t05.2/review.md) · [竖屏截图](t05.2/table.png)

## T05.1 · 真人感与观战

[阶段小结和对话实录](t05.1/README.md) · [观战截图](t05.1/final/watch.png)。自由牌桌默认正常观战，弃牌后可以临时快进。动态对话会额外消耗模型额度。

## T05 · 手机部署与日常游玩

- [阶段报告与截图](t05/README.md) · [Cloudflare 部署](../deployment/README.md) · [iPhone 真机清单](t05/iphone.md)
- 打开 `/game` 即可创建或继续自由 AI 牌桌。节奏、弃牌后观战方式和动态对话频率在「牌桌设置」中调整。

## T04 · AI 人格与动态牌桌对话

- [阶段报告与真实验收](t04/README.md) · [人格提示词](t04/prompt.md) · [同牌局对照数据](t04/comparison.json) · [竖屏对话](t04/final/dialogue1-320.png)

## T03 · 自由 AI 牌桌

- [开桌与验收](t03/README.md) · [开桌截图](t03/create.png) · [六人桌](t03/table.png) · [逐座位配置](t03/models.png)
- 在大厅选择「自由牌桌」，支持独立虚拟筹码和运行时模型选择。传统 AI 可离线决策。

## T02 · 中文本地化

- [简体中文本地化与竖屏验收](t02/README.md)

## T01 · 完整游戏

- [多模型配置与双座位验证](t01/multi-model.md) 支持不同模型同桌、多个座位共用模型，以及混合传统 AI。

- [启动说明、模型配置与阶段总结](t01/README.md)
- [游戏源码](../../src/) · [手机竖屏截图](t01/postflop.png) · [浏览器测试数据](t01/mobile-results.json)

## T00 · 源码调研

- [调研报告与最小集成方案](t00/README.md) 追踪单机回合，说明异步决策接入点和部署选择。
- [模块复用清单](t00/复用清单.md) 按仓库列出可复用代码、改造范围和复杂度。
- [验证日志](t00/verification.log) 区分自动化测试、会话模型输入与独立 API 调用。独立 API 成功路径仍待验证。

## 复现 T00 隔离验证

已在 Node.js 24 下验证。进入仓库根目录后执行以下命令。安装依赖后，自动化测试无需模型密钥或外部服务。

```sh
cd docs/stages/t00
npm ci
npm test
```

[probe.ts](t00/probe.ts) 运行固定牌局，[bridge.ts](t00/bridge.ts) 生成座位视图和合法动作菜单，[provider.ts](t00/provider.ts) 负责服务端模型调用。可选的在线验证需将 [.env.example](t00/.env.example) 复制为同目录的 .env.local 并填写配置，再按照[复现说明](t00/README.md#4-复现)运行。请勿提交密钥。

## 来源与版本

| 上游项目 | 调研版本 | 仓库内保留内容 |
|---|---|---|
| Pip | [b95a25a](https://github.com/playpip/pip-web/tree/b95a25a2952c1cb31cb6700c88710e5708e5e893) | [引擎及依赖快照](t00/upstream/)，路径相对原仓库 src/；[MIT 许可](t00/licenses/pip-web.txt) |
| AI Hold'em | [327eb86](https://github.com/jonime/ai-holdem/tree/327eb86436910d1a63d9d99b42aef0b7b5ab3156) | Provider 和输出校验调研、[MIT 许可](t00/licenses/ai-holdem.txt) |
| Texas Hold'em Agents | [1c7a4cd](https://github.com/Pangolin112/Texas_Holdem_Agents/tree/1c7a4cd3e8cce845bd28affebf3df451a58aaa88) | 人格、记忆和降级机制调研、[MIT 许可](t00/licenses/Texas_Holdem_Agents.txt) |

三个版本均固定到调研时的提交。运行验证无需克隆上游仓库。后续更新 Pip 快照时，请同步更新版本链接并重新运行测试。

## 本机使用 OpenAI GPT-6.3 Astra

在自由 AI 牌桌的自定义座位中选择 OpenAI GPT-6.3 Astra。默认模型仍为 DeepSeek。服务端在 `.dev.vars` 配置 B 档，使用 `gpt-6.3-astra`、`https://api.openai.com/v1/chat/completions` 和 `json_schema`。密钥仅填入本地的 `LLM_PROFILE_B_API_KEY`。

当前 Mac 依赖本机 HTTPS 代理。重启时先确保 7890 端口的代理正在运行，再从项目根目录分别在三个终端运行以下命令，已运行的服务无需重复启动。第一条需要支持 `--use-env-proxy` 的 Node 24。

```sh
HTTPS_PROXY=http://127.0.0.1:7890 node --env-file=.dev.vars --use-env-proxy --import tsx scripts/openai-local.cjs
node_modules/.bin/wrangler pages dev out --ip 127.0.0.1 --port 8788
node scripts/lan.cjs
```

仅本地代理模式设置 `LLM_PROFILE_B_LOCAL_PROXY=1`。直连环境和生产环境省略该项及第一条命令。修改本地密钥后重启转接和 Pages 进程。局域网免访问码，仅在可信网络开启，模型请求会消耗账户额度。
