# T10.2 独立品牌设计与视觉资产

**AI 德州俱乐部 · AI Poker Club**

随时入座，和熟悉的牌友来一局。

## 资产与复用

下表路径相对仓库根目录。双牌的几何、黑桃与两个角标 A 由同一份路径生成。前牌向左倾斜，深蓝牌面留有上方受光，后牌右倾，暖金面在交叠处收暗。单色版仅保留线框和实色符号。

| 用途 | 文件 | 规格 |
| --- | --- | --- |
| 组合标 | [logo.svg](../../../public/brand/logo.svg) | 1040×256 透明，双语横排组合 |
| 图形标 | [mark.svg](../../../public/brand/mark.svg) | 288×256 透明 |
| 纹章 | [emblem.svg](../../../public/brand/emblem.svg) | 288×256 透明，单色，无阴影和渐变 |
| 浏览器 | pip/src/app/icon.svg、favicon.ico | 矢量和 16、32、48 px ICO |
| Apple Touch | pip/src/app/apple-icon.png | 180×180，系统裁切 |
| PWA | pip/public/icons/club-192.png、club-512.png | 192×192、512×512 |
| Maskable | pip/public/icons/club-maskable-512.png | 512×512，全幅深蓝 |
| 链接分享 | pip/src/app/opengraph-image.tsx、pip/src/lib/og.tsx | 1200×630，英文名及应用图标 |

在仓库根目录运行 `pnpm brand` 可从 [矢量母版](../../../scripts/brand.mjs) 重新生成 SVG、PNG 和 ICO。导出脚本复用当前 Next 安装的 sharp，仅开发导出时使用。产物保留在工程内，发布时执行 `pnpm build`。更改名称时同时更新母版中的组合标文字。

[BrandLogo](../../../src/components/BrandLogo.tsx) 的 variant 支持 full、mark、mono。size 为宽度，可传数字像素或 CSS 长度，按原始比例缩放。重复装饰使用 decorative。单色版在 globals.css 中通过 mask 显示，父组件用 color、opacity 控制。独立 SVG 直接内联时继承 currentColor。

## 视觉规范

[品牌配置](../../../src/config/brand.ts) 统一维护中英文名称、口号和颜色，根布局注入 CSS 变量。

| 变量 | 色值 | 用途 |
| --- | --- | --- |
| --brand-navy | #0B1B3B | 启动、主题色、默认牌背 |
| --brand-gold | #D4AF6B | 标识、纹章与重点信息 |
| --brand-leather | #6B3E2A | 皮革环境辅助色 |
| --brand-ivory | #F7F3E6 | 品牌文字 |

组合标中文使用系统宋体及衬线回退，英文为 Georgia 斜体及衬线回退。设备间字形可能略有差异。未额外分发字体，游戏信息延续原字体。

## 接入边界

- 俱乐部 Shell、Lobby 使用组合标、口号和单色印记。牌友、我的等页使用图形标或原返回按钮。短屏沿用紧凑布局，避免操作入口被固定导航遮挡。
- Splash 随欢迎跳转、页面初始化和牌桌加载自然出现，未添加等待。统一浏览器标题、关于、404、安装、更新、私测提示和分享信息。
- Table、club.css 保持桌面中心线与 64% 高度，按双牌实际轮廓适配尺寸，沿用聊天和结算时让位的规则。CardBack 仅改变默认 pip 款，保留旧 ID 及旧颜色匹配依据。未改座位、头像、发牌、AI、长期记忆、音效或存档代码。
- Manifest 的 id、start_url 均为 /game，scope 为 /。scripts/stamp-sw.mjs 将三份品牌 SVG、两份常规图标、独立 maskable 和框架输出的浏览器及 Apple 图标纳入内容指纹与缓存。

## 来源与许可

设计依据为用户在 T10.2 提供的已确认品牌参考图。工程内图形和纹章按参考图以 SVG 路径重绘，安装图标从路径导出。未裁切原图，未引入外部图库或字体文件。原 Pip、头像、音频等声明保留在 pip/public/club-notices.txt。此次未独立核验参考设计的权属或商标可注册性，商业发行前需由项目方留存相关权利依据。

## 验收记录

- pnpm brand、pnpm build、TypeScript、Biome、Knip、git diff --check 通过。11 个既有 AVA 测试文件共 42 项通过，含安装提示、默认牌背、自由桌、座次、明牌、上一手和音效。原安装测试误把注释作为商店横幅，现扫描页面和布局，检查无残留原生商店元数据。
- 隔离 Chrome 生产预览检查 320×568、375×667、390×844、430×932。四档首页主要按钮均在底栏上方，牌桌无横向溢出，纹章未与底池、座位、庄家、下注或手牌相交。检查默认牌背切换至常春藤再切回，明牌开启后十张背牌均消失。使用本地对手及模拟跟注，未调用付费模型。
- 实测 maskable 非透明图形最远点约为边长的 33%，在 40% 安全半径内。常规图标约 42.6%，另检查圆角、圆形及 48 px 预览。未在实体 iOS 或 Android 主屏幕安装。
- 两次本地生产构建间，Service Worker 更新后缓存由 pip-762ed41b4b5f4c67 切换到 pip-40c1884e896fa620，断网继续游戏恢复原手牌序号。缓存中核对九项品牌及图标资源，无 API 缓存。离线开桌，三项品牌 SVG 请求均返回 200。
- 本地截图按仓库约定忽略。logo.png、marks.png、icons.png 是独立工程资产的浏览器展示与裁切预览。splash.png 为禁用脚本时的预渲染启动页。home-W.png、table-W.png 为四档宽度实际页面，W 为 CSS 宽度。emblem.png、back.png 为牌桌局部，open.png 为明牌状态。
