# 产品功能地图

**版本 1eadbde** · 只列实际构建路由及本次可追踪入口。路径相对 pip。路由以 [本次导出](evidence/build.log) 为准，磁盘上残留的空目录不等于用户功能。

## 用户从哪里进入

| 入口 | 用户能做什么 | 去向与边界 |
|---|---|---|
| /、/welcome | 短暂启动画面，进入俱乐部 | 不需注册、欢迎赛或购买 |
| /game | 新用户快速开始、选择本地对手、另行建桌；老用户看风格、盲注、筹码、牌友和续玩入口 | Lobby.tsx 从单槽读取，已有 snapshot 或 pending 优先继续。无效数据只给保护性提示 |
| /game/free | 选人数、风格、换一批、看动机，展开高级设置 | 2/3/4/6 人，朋友聚会、休闲俱乐部、竞技牌桌、高手对决，保留旧策略兼容。小盲/大盲 5/10、10/20、25/50，买入深度 50/100/200 BB。联网、本地、逐座设置 |
| /play/free | 独立牌桌，暂停、保存离桌或结束；点人看资料，点帮助看牌型；跟注、过牌、加注、弃牌，观战或快进，上一手回看 | 无底栏。当前手结束可下一手，玩家出局可看最后一手、重开或回首页 |
| /game/players | 最近同桌、34 人目录、档案、经历、对你的印象、按人清理 | 26 位可参与对局，8 位 archiveOnly 仍可查档案。列表未提供直接选人开桌，当前范围不要求 |
| /game/me | 昵称、8 款头像、简要战绩、设置、观察、数据管理、关于和授权 | 昵称点击保存，头像点选即存。下载的备份只含牌桌，界面明确无自动导入，不等于全资料恢复 |
| /stats、/settings | 手数、净筹码、盈利手占比、按盲注与最近 14 个游戏日；字号、声音、振动、节奏、观察、闲聊及记忆 | 从“我的”返回，桌内也可调设置及外观。主导航只有俱乐部、牌友、我的 |

## 对象如何创建、变化、退出

| 对象 | 创建和使用 | 结束、恢复、例外 | 核心实现 |
|---|---|---|---|
| 本机身份 | 首访初始化昵称、头像，保存到 club.profile.v1，版本 36 | 新键缺失才读取 pip.profile，保留旧键。损坏阻断 F04，拒写 F09 | src/store/profile.ts，components/onboarding/firstSeat.ts，app/game/me/page.tsx |
| 自由桌 | beginFree 校验并写入 pip.free.v1 的 spec 和 pending，进入游戏后变为 snapshot | 单槽替换有确认。暂停离桌保留进度，结束或输光正常仅保留配置；数据管理清除整个槽 | src/lib/freeSave.ts，app/play/[venue]/PlayClient.tsx，store/game.ts |
| 单手 | 洗牌、盲注、轮到玩家或 AI；live 保存手牌、牌堆、公共牌、行动和观察 | 结算后保存桌间状态，不持久化上一手回看 F06。续玩有效 live 恢复原局 | src/lib/poker/engine.ts，store/game.ts 443–523、677–777、867–975 |
| AI 牌友 | CAST 的身份、来意、水平、牌风、台词与本桌状态分离；按桌风格抽阵容 | 角色 ID 跨桌稳定；换桌不直接重置人物经历。肖像按种子解析，失败回退本地 SVG | src/config/cast.ts、freeTable.ts、portraits.json，components/PlayerAvatar.tsx |
| 长期记忆 | pip.freeMemory.v1.* 按观察者保存与不同对象的公开事实、统计、印象和有限去重记录 | 关闭保留但停读写；清一人涉及双向关系，全清与战绩独立。损坏 F08 | src/lib/llm/longMemory.ts，app/game/players/page.tsx |
| 虚拟筹码 | 每席初始大盲×深度，下注进入本街投入和底池，摊牌或其他人弃牌后分配 | AI 输光自动补回初始筹码，真人输光结束该桌。没有余额账号。多手合计须计入 AI 补码 | src/lib/poker/engine.ts，store/game.ts 715–765 |
| 本地存档 | loadFree 读取并保留原始值作冲突比对，保存时再核对 | 无效存档保留原字节，可导出、取消或清除。拒写与失效标签页见 F01、F02 | src/lib/freeSave.ts 10–145 |
| 历史战绩 | club.results.v1. 加手牌标识，每手记录本地日期、大盲、真人净变化 | 不依赖记忆开关。重复手 ID 不追加。全清需确认，单条坏记录 F07 | src/lib/freeStats.ts，components/club/Results.tsx |
| 模型 | GET /api/models 返回公开别名；服务可用时默认首个配置；配置随 spec.profiles 保存 | POST /api/decision 处理决策、对话与印象。服务端校验、访问控制和预算；失败按原因尝试备用或本地接替。F03、F05 | functions/_middleware.ts，functions/api/{models,decision}.ts，src/lib/llm/bridge.ts |
| 个人偏好 | 资料中保存牌背、音效包、显示胜率、触觉等；pip.textScale、pip.tableAudio、pip.pace、pip.afterFold、pip.showAiCards 等各自保存 | 刷新读取。桌面字体有 150% 上限，其他页最高 200%。可关闭观察、预设闲聊、动态对话及长期记忆 | src/lib/textScale.ts、sound.ts、llm/talkPreference.ts，components/settings/sections.tsx |

## 关键边界

- 数据流为 Shell 初始化 → Lobby 或 Builder → beginFree → PlayClient → sitDown 或 resumeTable → progress / act → saveLiveHand → finishHand → 战绩、记忆、桌间快照。**三份结果分开写**，存档冲突保护没有自动覆盖另外两份写入。
- PWA 标识和启动页均为 /game，scope 为 /。scripts/stamp-sw.mjs 按构建内容生成缓存指纹。public/sw.js 文档优先网络，静态资源优先缓存，API 不缓存。离线使用本地对手。页面刷新主要靠 src/lib/useServiceWorker.ts 协调。
- 核心路径未见会员、任务、真实筹码交易、联机或专业训练入口。普通用户最容易遇到的技术词在设置和高级建桌页，并非模型密钥。历史内部键和必要许可不视为上游入口。
