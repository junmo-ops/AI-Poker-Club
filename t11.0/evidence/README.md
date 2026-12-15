# T11.0 验证记录索引

2026-12-15，基线 1eadbde。截图均来自本次本地运行，不使用历史报告。PNG 按根目录忽略规则仅留工作区，日志和本索引可随文档保留。日志只记录必要的临时身份、界面摘要、断言与状态，不提供完整牌序、真实存档或服务凭据。

## 实验条件

1. 导出该提交的 pip 到临时目录，复制本地依赖，未复制 .env.local、.dev.vars 或用户浏览器资料。构建使用 pnpm build。首次 pnpm test:all 因临时副本未含仓库根 t05/quota.sql 缺少夹具，补取同一提交的该文件后从头重跑。[构建及回归节选](build.log)保留首轮失败原因及最终结果。导出目录没有 .git，构建取 Git 元数据时产生提示，仍生成完整静态包。
2. 在临时端口仅绑定 127.0.0.1 提供 out。Chrome 触控模式，默认 390×844，另用 320×568、375×667、430×932。每个独立情景新建浏览器上下文；双标签试验只在同一个临时上下文内共享存储。普通流程阻止 SW，缓存实验单独启用，避免缓存掩盖异常。
3. 模型清单返回空或单个本地别名 A。模拟决策从合法菜单优先选 check、call，其他请求回空对话；异常组分别保持首个请求不返回、返回 503 或中断。没有转发到供应商。大部分重复操作使用快速节奏，首局保留默认节奏。模拟目的在控制流程，不作为水平、成本或人设评判。
4. PWA 在临时持久浏览器资料下检查可安装性和更新。仅在本地 HTTP 响应中替换 SW 缓存版本为 pip-review2，其他产物相同。等待新版、保存离桌、等提示后点击重新加载，核对缓存及真人回合手牌。不是生产发布、系统安装或跨版本结构迁移。

## 按主题取证

| 主题 | 本次原始摘要 | 代表画面 |
|---|---|---|
| 首访、续桌、战绩 | [journey](journey.log) | [首页](home.png) · [首手](first.png) · [结算](settled.png) · [继续](continue.png) · [档案](friend.png) |
| 人数、换桌、偏好 | [sizes](sizes.log) | [2](size2.png) · [3](size3.png) · [4](size4.png) · [6](size6.png) · [设置](prefs.png) |
| 弃牌与出局 | [watch](watch.log) · [bust](bust.log) | [快进](watch.png) · [回看](history.png) · [出局](bust.png) |
| 断网与降级 | [timeout](timeout.log) · [network](network.log) · [options](options.log) | [等候](waiting.png) · [接替](timeout.png) · [混合](mixed.png) · [明牌](open.png) |
| 数据故障 | [failure](failure.log) · [retry](retry.log) · [errors](errors.log) | [拒写](quota.png) · [重进](rollback.png) · [坏桌档](broken.png) · [坏身份](identity.png) |
| 多页 | [stale](stale.log) · [ghost](ghost.log) · [duel](duel.log) | [旧桌](ghost.png) · [战绩](ghost-stats.png) · [分叉](fork.png) |
| 记忆与迁移 | [privacy](privacy.log) · [memory](memory.log) | [关闭记忆](memory-off.png) · [列表](players.png) |
| 前后台 | [合成事件](lifecycle.log) · [第一次冻结](bg.log) · [第二次冻结](bg2.log) | [观察详情](observe.png) |
| 安装、离线、换版 | [模拟入口](install.log) · [隐身](pwa.log) · [持久资料](upgrade.log) | [安装条](install.png) · [离线](offline-play.png) · [升级](upgrade.png) |

bg.log 中的 22 秒超时小于模型请求上限，bg2.log 中事件数组为空。两者都不能单独证明真实挂起异常。lifecycle.log 是合成事件结果。pwa.log 的 same 只说明等待阶段手牌未变，最终激活以 upgrade.log 中 active 和 same 为准。
