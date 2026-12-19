# T00 · Pip 中文 AI 德州扑克可行性验证

**建议进入单座位试点。** 单机桌只需在调度层加异步分支。规则引擎、传统策略、牌桌动画、音效、角色和存档继续使用 Pip。优先保留静态导出，单独提供服务端模型接口。完整线上闭环仍待验证。

[三个仓库的逐模块复用清单、许可证与复杂度](复用清单.md) · [验证记录](verification.log) · [座位适配](bridge.ts) · [模型请求](provider.ts) · [测试入口](probe.ts)

## 1. 证据与验证范围

在 Node 24.14.1 下，从 [Pip b95a25a](https://github.com/playpip/pip-web/tree/b95a25a2952c1cb31cb6700c88710e5708e5e893) 提取原版 src/lib/poker 到 upstream/lib/poker，并带入所需配置和 shoveRange 等依赖。目录比对无差异。未改动上游项目。验证用固定种子 71、三座、盲注 5/10、每人 1000 虚拟筹码，按钮位 0 为模型座，座位 1 为真人。只执行一次动作。

|验证|实测结果|边界|
|---|---|---|
|会话模型交互|模型看到 J♠ T♦、空公共牌、底池 15、跟注 10 和六个选项，返回 raiseTo23。原版 applyAction 产生一条 raise 记录，筹码 1000 → 977，底池 15 → 38，下一座位 1|当前会话模型通过 stdin 提交，输入等待窗口 120 秒，实测 5953 ms 包含工具往返。未经过模型 API，不能证明 5 秒线上预算达标|
|独立模型请求|live 模式缺少配置，未发出 HTTP 请求，调用真实 tableAi + decideAction 后弃牌，退出码 1|没有可用密钥或已配置本地模型，系统模型返回 deviceNotEligible。降级不计为在线成功|
|模拟 Provider|校验动态枚举及发送视图，正常响应跟注；HTTP 429、200 错误信封、无效 JSON、响应体超时均降级|替换 fetch，未测外部服务兼容性|
|引擎及取消|六个候选分别通过引擎；非法 check、错用 bet、越界金额、额外字段、空值、断网、超时均回退。切换手牌或取消返回 null。7 筹码只可弃或跟，另验大盲过牌及翻牌下注|隔离脚本断言。未启动 Next.js、Zustand 或手机 UI，未执行上游完整测试、构建与存档恢复|

## 2. 单机调用链

1. [src/store/game.ts:701–770](https://github.com/playpip/pip-web/blob/b95a25a2952c1cb31cb6700c88710e5708e5e893/src/store/game.ts#L701-L770) 发牌后保存并调用 progress()。先判断结束与真人行动，再按 heroLive、速玩模式确定延迟，设置 aiThinkingId 并启动 turnTimer。真人 active 和 allin 都属 heroLive。定时回调重新读取 get().hand，取座位 ai 或 venue.ai，选择 dailyAiRng 或 Math.random。抽换牌单走 decideDiscard。
2. [policy.ts:348](https://github.com/playpip/pip-web/blob/b95a25a2952c1cb31cb6700c88710e5708e5e893/src/lib/poker/ai/policy.ts#L348) 接收 cur、tableAi 选定的参数、rng、tableReads，先获取 legalActions 和当前玩家，再结合牌力、对手及历史选择同步 Action。tableAi.ts 对 Daily 保留固定行为。不要全局把 decideAction 改为 Promise，另有 src/lib/multiplayer/room.ts:1208 和 scripts/sim.ts 等同步调用者。
3. [engine.ts:33–135](upstream/lib/poker/engine.ts) 中 HandState 同时拥有所有人的 hole、剩余 deck、community、按钮、盲注、currentBet、lastRaiseSize、toActIndex、动作、底池与结果。玩家有 stack、status 和本街/本手投入。整局只留客户端。bridge.view 发送当前座位两张牌、公共牌、匿名座位筹码与本街投入、位置、底池、跟注成本、最近 16 个公开动作和合法菜单。禁发其他底牌、牌堆、随机种子、真实姓名、账户或完整存档。
4. [engine.ts:337–464](https://github.com/playpip/pip-web/blob/b95a25a2952c1cb31cb6700c88710e5708e5e893/src/lib/poker/engine.ts#L337-L464) 从当前下注减本街投入得到待跟额，callAmount 以剩余筹码为限。下注或加注 amount 为**本街投入总额**。全下由跟注耗尽或下注至上限表示，没有单独 allin 动作。applyAction 克隆状态、重新计算合法动作、扣筹码、记录并 advance。bet/raise 共用分支，只检查金额界限，不能依靠它拒绝错误类型或任意外部 JSON。适配层按 canBet/canRaise 和 presetRaiseTo 生成最小、半池、满池、上限档并去重，回包只接受一个菜单 ID。
5. game.ts:763–768 顺序为 playActionSound → applyAction → recordStep → set → saveLiveHand → progress。recordStep:537 更新 observeAction 和回放事件，finishHand:772 起更新 observeHandEnd。保留单一提交点，避免重复播放和重复存档。

## 3. 最小集成方案

**第一步，保留默认传统模式。** 在开桌参数中加入可选 llmSeatId，默认空，仅普通单机 Hold’em 的指定 AI 座位启用。排除 Daily、多人、观战、特殊玩法与 Mystery。真人明确 folded 时沿用已有短延迟并跳过模型，allin 时保持决策。draw 和其余座位不发请求。不要提前计算兜底动作，以免消耗 RNG。

**第二步，仅改 game.ts 的定时回调和 clearTimers。** 新增浏览器适配器，把 bridge.ts 的导入指向现有引擎。当前局手牌引用、桌次令牌、行动序号、actorId 标识一次请求。调度前确认 cur 与原 hand 相同、座位仍匹配。相同请求只保留一份。离桌、重开、恢复或切模式时使令牌失效并 abort；仍在牌桌则重新 progress。旧响应直接丢弃，不能替新回合执行兜底。只对仍有效的失败请求调用传统策略一次。提交前再次核对令牌和当前手牌，随后同步执行原有提交链。恢复存档时从快照重新调度，不持久化 Promise、控制器、密钥或临时记忆。原有思考延时与请求若串行会相加，移动端试点可让两者并行，最早在原延时结束后落子。

**第三步，服务端只做推理。** 浏览器 POST /api/decision，发送 view 和有限角色枚举。服务端逐字段校验并重建输入，限制大小、历史长度和菜单格式，拒绝额外字段。固定服务地址、模型、系统提示与密钥，按会话限流和限额，禁缓存，不记录原始牌面。服务端建议 4.5 秒、客户端总等待 5 秒，首版不自动重试。将 provider.ts 的环境读取改成部署平台绑定，返回单字段 choice。客户端再次从当前引擎菜单取动作。该接口仅供本地虚拟筹码游戏，不提供多人权威裁决。

|部署路线|结论|
|---|---|
|保留静态 Pip，新增 functions/api/decision.ts|优先。仓库已有 functions 目录；新增 onRequestPost，部署时验证路由、绑定、限流和同源访问。若静态宿主没有函数运行时，另设受控服务。|
|同项目 src/app/api/decision/route.ts|有条件可行。next.config.ts 设置 output 为 export，[Next.js 静态导出文档](https://nextjs.org/docs/app/guides/static-exports#route-handlers)明确只支持静态 GET。需要取消静态导出并部署动态运行时，检查 package.json 中依赖 out 的构建后步骤、服务工作线程及托管流程。|
|独立 Next.js 服务的 POST Route Handler|可保留 Pip 静态产物，代价是第二套部署、代理和访问控制。已有 Next.js 后端时适用。|

**后续验收。** 先让真实服务成功返回一次合法动作并记录模型名、耗时、来源和前后状态，再在手机浏览器验证来回切后台、刷新、离桌重进、重复触发、断网及音画同步。确认传统模式零网络调用，Daily 同种子结果一致，最后再引入角色中文短句和公开摘要记忆。无需新增 Supabase、Python 或第二套游戏引擎。

## 4. 复现

在 t00 目录运行以下命令。测试仅依赖 Node、esbuild 和 pokersolver。保留的上游源码用于独立复核，实际接入直接导入 Pip 自有模块。

```sh
npm ci
npm test
node probe.cjs stdin
# 在本机私有环境文件中设置 LLM_API_ENDPOINT、LLM_API_KEY、LLM_MODEL 后运行
node --env-file=.env.local probe.cjs live
```

stdin 要求输入单行 JSON，例如 {"choice":"raiseTo23"}。live 使用完整 HTTPS Chat Completions 地址，要求模型支持 strict json_schema，默认 5 秒。只有 mode=live、source=model 且退出码 0 才算独立模型验证通过。脚本未部署公共接口。密钥不得写入前端或提交到版本库。
