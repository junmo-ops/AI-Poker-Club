# T08.2 · 手机竖屏自由牌桌

从 `/game/free` 开六人桌。点右上角设置切换「显示 AI 底牌」和「观察 AI 决策」，点头像看角色和本手行动，结算后从「上一手」查看决策记录。

## 同尺寸对比

| 改造前 · 390 × 844 | 改造后 · 明牌 | 改造后 · 普通 |
| --- | --- | --- |
| ![旧版](before.png) | ![新版](390.png) | ![普通模式](normal.png) |

前后截图都是翻牌前、底池 100、轮到玩家行动，发牌和阵容不同。新版两张取自同一手，切换明牌时头像、下注和中央牌区保持原位。

## 布局和数据

旧版分别计算普通与明牌座位，玩家手牌和信息占用桌外的一整行。新版将玩家放入同一牌桌容器，按桌面可用高度调整座位、牌面和筹码。顶部操作和底部按钮仍占独立空间。

- [Table](../pip/src/components/table/Table.tsx) 在手机竖屏自由桌组合座位、街道、公共牌、底池、对话和玩家。街道根据已发公共牌数量高亮，结算时保留最后发到的街道。其他场馆沿用原桌面。
- [clubLayout](../pip/src/components/table/clubLayout.ts) 把顺时针座位和该座下注点成对定义。六人桌按左侧、上方三席、右侧排列，玩家居下。支持自由桌的 2、3、4、6 人选项。[FeltStage](../pip/src/components/table/stage.tsx) 复用相同位置做出筹、收池和派彩动画。
- [FeltSeat](../pip/src/components/table/seat.tsx) 在座位内部用网格依次排列头像与牌、姓名与余额、动作。使用原有观察和摊牌条件，弃牌后在明牌模式下保留灰显底牌。头像点击继续打开[详情](details.png)。
- [HeroCards 和 HeroPanel](../pip/src/components/table/parts.tsx) 上下组合，保留胜率翻页、牌型帮助和[上一手回看](review.png)。当前下注在桌上单独显示。[ActionRow](../pip/src/components/table/ActionRow.tsx) 保留安全区和大按钮。
- [club.css](../pip/src/components/table/club.css) 用容器查询适配高度。[生成的空桌材质](../pip/public/club-rail.webp) 只包含房间、皮革桌沿和绒布。卡牌、筹码、人物和所有文字均由游戏实时渲染。选用其他桌布时叠加对应色调。
- 动态发言按现有对话中的角色名前缀匹配座位，点亮头像。上方座位在无人下注时使用上方空位，其他情况放在底池下方并向发言侧靠齐。若名字无法匹配则居中显示。结算时随结果横幅展示。

## 浏览器验收

使用本机 Chrome、Playwright 触摸模拟和 2 倍像素密度。基于 T08.1 已有流程，在浏览器拦截模型列表、行动与对话请求，返回固定模型数据。发牌、下注、结算、存档和显示走项目原逻辑。截图为不同轮次的浏览器实拍。

| CSS 视口 | 检查范围 |
| --- | --- |
| [320 × 568](320.png) | 六人明牌、[翻牌时上方气泡](320-flop.png)、[转牌](320-turn.png)、[河牌侧方发言](320-river.png) |
| [375 × 667](375.png) | 短屏六席、下注、公共牌槽和操作区，页面尺寸与视口一致 |
| [390 × 844](390.png) | [普通模式](normal.png)、[翻牌时右侧发言](390-flop.png)、[转牌](390-turn.png)、[河牌](390-river.png) |
| [430 × 932](430.png) | 高屏六席、玩家底座和操作区，页面尺寸与视口一致 |

320 和 390 均检查五个明牌座位与存档底牌一致、弃牌灰显、关闭再打开明牌、刷新恢复、查看角色摘要、弃牌观战至结算及上一手回看。两次各记录 17 次模型行动，回看条数一致，未捕获页面异常。截图中未见座位、牌面、底池和操作按钮相互遮盖。

在 pip 下运行 pnpm typecheck、pnpm build 均通过。7 个改动的源码和样式文件通过 Biome 检查。以下 12 个已有 AVA 文件共 62 项通过。

```sh
pnpm exec ava tests/{leisure,cast,persona,freeTable,llm,llmStore,llmProfiles,chatEvents,longMemory,mobilePlay,clubAudio,observation}.test.ts
```

本轮浏览器验收集中在六人竖屏桌。没有连接真实模型，未做 iPhone Safari 真机、横屏、其他人数、跨多手记忆或音效听感验收，也未部署。
