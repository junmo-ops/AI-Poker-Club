# T02 · Pip 简体中文本地化与验收

基于 T01 的 `2b749d7` 工作树，沿用 Pip v1.69.6。主要单机流程已经可以用简体中文完成。文案在本地直接翻译，未调用外部翻译服务。下面的 DeepSeek 调用来自实际牌局。

## 竖屏截图

| 大厅 | 牌桌 | 结算 | 设置 |
| --- | --- | --- | --- |
| ![游戏大厅](lobby.png) | ![翻牌圈](table.png) | ![摊牌与点评](settlement.png) | ![显示与声音设置](settings.png) |
| [320 宽大厅](lobby-320.png) | [320 宽牌桌](table-320.png) | [320 宽结算](settlement-320.png) | [320 宽设置](settings-320.png) |

另见[欢迎页](welcome.png)、[牌场](ladder.png)、[入桌](entry.png)、[下注金额](sizing.png)、[行动记录](history.png)、[战绩](stats.png)、[学习](learn.png)、[教程](tutorial.png)和[训练](drills.png)。

## 变更范围

- 欢迎、角色创建、引导、大厅、牌场、牌桌操作、历史回放、结算点评、设置、战绩、学习入口以及常见错误提示改为中文。原有动画、音效和操作方式保留。
- [公共术语](../pip/src/lib/pokerText.ts)统一使用翻牌前、翻牌圈、转牌圈、河牌圈、摊牌以及弃牌、过牌、跟注、下注、加注、全下。跟注显示补入额，加注显示加注后的总额。其余短句保留在各组件和配置中。
- [角色配置](../pip/src/config/cast.ts)翻译了 34 位角色的名字、介绍和预设台词，保留 ID、头像种子和策略参数。
- [展示层测试](../pip/tests/pokerText.test.ts)覆盖行动记录、旧英文结算、平分底池、牌型与未知值回退。渲染时转换受支持的摘要格式，保留原始存档、玩家名和分享数据。旧存档中已写入的英文名字及未识别的旧文本可能原样显示。
- [基础样式](../pip/src/app/globals.css)调整中文标点换行和字距，并针对窄屏按钮和提示条调整排版。未引入国际化框架。未改牌局引擎、决策策略、模型协议、密钥配置、存档结构或上游许可证。

## 验收结果

使用本机 Chrome 和 [Playwright 脚本](mobile.cjs)，按 390 × 844 和 320 × 720 CSS 像素、2 倍像素密度、触控模式运行。每组从空白浏览器上下文进入好友车库，通过跟注或过牌连续完成两手。两组均无页面异常或页面横向滚动。每日奖励按钮的装饰层会触发局部宽度提示，两档截图中文字均完整。检查了常规字号，未覆盖所有系统字体及字号组合。

| 记录 | 完成手数 | DeepSeek 成功 / 请求 | 平均耗时 | 传统策略行动 | 降级 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [390 宽](decisions-390.json) | 2 | 5 / 5 | 501.4 ms | 9 | 0 |
| [320 宽](decisions-320.json) | 2 | 8 / 8 | 521.1 ms | 7 | 0 |
| 合计 | 4 | 13 / 13 | 513.5 ms | 16 | 0 |

按两份记录的 `source`、`ms` 和 `degraded` 统计。配置 A 的 ai0 实测成功率 100%，中位数 412 ms，范围 232–1085 ms。样本量有限。其余座位按原策略行动，未计入模型请求。脚本检查发往本地决策接口的请求，确认没有顶层牌堆、玩家列表没有底牌或姓名字段，当前座位有两张底牌。记录仅包含决策元数据。

- 全量 `pnpm test:all` 通过，AVA 共 1,989 项。依赖审计按上游 high 阈值通过，仍报告 13 个中危和 1 个低危问题。未升级依赖。
- 最后调整训练、首页、同步错误和排版后，复跑相关的 203 项测试均通过，含 LLM 及牌局文案测试。TypeScript、Knip、生产构建与差异空白检查通过。Biome 无错误，保留 6 条警告和 1 条提示。最终构建另复查了 390 宽非对局页面。
- 以上为浏览器模拟竖屏，未做实体手机、在线多人、账号登录或付款流程验收。部分进阶训练解析、上游长篇教学与计算器、会员详情、外部服务返回内容及官网法律和宣传材料仍可能显示英文。Pip 品牌、牌面符号和 UTG 等位置缩写保留。

## 本地运行与复测

使用 Node.js 24、pnpm 11，沿用 [T01 配置](../t01/README.md)和[多模型说明](../t01/multi-model.md)。密钥只放在被忽略的服务端配置中。单独运行 `pnpm dev` 可预览前端，验证真实模型请使用 Pages。

从仓库根目录运行以下命令，已有依赖时可跳过安装。

```sh
cd pip
pnpm install --frozen-lockfile
pnpm build
pnpm exec wrangler pages dev out --ip 127.0.0.1 --port 8788 --compatibility-date 2026-09-01
```

打开[欢迎页](http://127.0.0.1:8788/welcome)或[大厅](http://127.0.0.1:8788/game)。若使用已安装的旧版 PWA，请先在新浏览器窗口中确认构建版本，避免清除本地存档。

另开终端，从仓库根目录运行。需本机已安装 Chrome，Node 能加载 Playwright。输出到临时目录以保留本次验收记录。前两次运行会产生真实模型费用，最后一条只检查非对局页面。

```sh
tools_dir=$(mktemp -d)
(cd "$tools_dir" && pnpm init && pnpm add playwright)
export NODE_PATH="$tools_dir/node_modules"
export PIP_OUTPUT=$(mktemp -d)
REQUIRE_LLM=1 node t02/mobile.cjs
WIDTH=320 REQUIRE_LLM=1 node t02/mobile.cjs
SKIP_GAME=1 node t02/mobile.cjs
(cd pip && pnpm test:all)
```
