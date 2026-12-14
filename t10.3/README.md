# T10.3 · 同一间俱乐部的六位常客

[自由桌一](screens/table-1.png) · [自由桌二](screens/table-2.png) · [牌友列表](screens/players.png)

牌桌、列表和档案分别用 32、44、78 px 圆形头像。每桌只有五个 AI 座位，所以分两桌展示，第二桌用本尼换下弗兰克。

## 人设与画面

依据 [cast.ts](../pip/src/config/cast.ts) 的简介、休闲水平、动机、策略偏移及台词。这六人没有单独的 habit 配置，习惯取自原台词。年龄感、外貌和服装是本次美术诠释，不写回人设。头像由原有六张 AI 肖像裁切，项目中只保留小图。

|角色及文件|原设定|画面处理|
|---|---|---|
|弗兰克 · [头像](../pip/public/portraits/frank.webp) / [档案](screens/frank.png)|新手，找乐子。诈唬 +0.12，主动性 +0.10。自称从没诈唬过，嫌底池小。|深色卷发和短须勾勒轮廓。挑眉侧望，嘴角只抬一边，像在等人拆穿他。|
|玛吉 · [头像](../pip/public/portraits/marge.webp) / [档案](screens/marge.png)|休闲，好奇。紧度 +0.20，主动性 −0.10。等一对 A，先看人再看牌。|平视侧方，嘴唇轻合。齐整的黑短发、银色挑发和松绿外套衬出耐心。|
|多丽丝 · [头像](../pip/public/portraits/doris.webp) / [档案](screens/doris.png)|新手，喜欢有人作伴。紧度 −0.20，主动性 −0.10。带饼干来，笑着给新牌友让座。|银卷发和珊瑚色衣领有生活气。朝邻座笑开的眼角留在圆裁范围内。|
|泰德 · [头像](../pip/public/portraits/ted.webp) / [档案](screens/ted.png)|休闲，重社交。主动性 −0.15。吧台有专座，落座先看看大家的牌风。|放松肩膀，微笑听旁人说话。光头与花白短须形成清楚的上下轮廓。|
|阿斯特丽德 · [头像](../pip/public/portraits/astrid.webp) / [档案](screens/astrid.png)|休闲，找乐子。主动性 +0.12，诈唬 +0.03。喝到第四杯咖啡，问今晚谁先加注。|铜红卷发和专注的侧望突出主动感。|
|本尼 · [头像](../pip/public/portraits/benny.webp) / [档案](screens/benny.png)|新手，好奇。主动性 +0.20，诈唬 +0.04。看过很多教程，刚坐下就谈范围。|圆眼镜、微蹙眉头和略收紧的嘴角表现认真与青涩。黄色帽衫给深发轮廓留出亮边。|

## 接入与验证

- 每人仅一张 256×256 WebP。[六张头像](../pip/public/portraits/)合计 87,476 字节。
- [PlayerAvatar](../pip/src/components/PlayerAvatar.tsx) 通过现有 pip-cast- 前缀和[六人清单](../pip/src/config/portraits.json)匹配。无定制图或加载失败时使用原生成头像。保留灰显和头像框。[牌友档案](../pip/src/app/game/players/page.tsx)复用同一头像。PWA 构建将资源纳入缓存版本。未改角色 ID、存档、长期记忆、战绩、规则及模型调用。
- 生产构建通过。avatar、cast、castForm、castTalk、freeTable、longMemory 六组共 40 项测试通过。
- [浏览器检查](verify.cjs)通过。Chrome 模拟 393×852、3 倍像素密度，使用本地生产构建、隔离存档和传统 AI。验证六人档案、其余牌友旧图、两套阵容及刷新后的对应关系，并拦截弗兰克头像请求验证回退。截图为实际页面，未做 iPhone 真机或离线 PWA 验收。

从仓库根目录复现，需已安装 pip 项目依赖，截图脚本另需本机 Chrome 与 Node 可解析的 Playwright。

```sh
(cd pip && pnpm build)
node t10.3/verify.cjs
```

## 评审建议

暖侧光和琥珀色轮廓与桌沿相接，深色虚化背景把脸部留给牌桌的小圆框。32 px 下优先看发型、明暗和眼镜。列表中新旧画风并存，便于直接比较。建议先在真机上观察连续几手能否不看名字认出人，尤其比较深发的玛吉与弗兰克。待确认后再分批扩展，每批先检查圆形小图与灰显效果。
