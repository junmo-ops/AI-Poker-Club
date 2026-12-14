# AI Poker Club · Web / PWA

从 `/game` 进入俱乐部，`/game/free` 创建牌桌，`/play/free` 继续游戏。开发环境用 `pnpm dev`，本机模型服务见[仓库说明](../README.md)。保留 [Pip MIT 许可](LICENSE)和[第三方许可](public/club-notices.txt)。

## 本机运行

使用 Node 24，在本目录执行 `pnpm install --frozen-lockfile`，再执行 `pnpm build` 和 `pnpm start`。本机 Pages 服务监听 [127.0.0.1:8788](http://127.0.0.1:8788/game)，读取本地 .dev.vars。仅运行 Next 开发服务时，模型目录请求会返回 404，界面使用本地对手。更换协议、主机名或端口会切换浏览器存储空间。

## 工程检查

- `pnpm test:all` 运行格式、类型、Lint、AVA、Knip 与依赖审计。
- `pnpm build` 静态导出后用 scripts/stamp-sw.mjs 写入页面与资源指纹。根目录 CI 仅验证，不部署。
- [当前模块边界和回退说明](../t09.2/README.md)适用于独立版。docs 下保留的上游设计资料仅供历史查阅，旧版源码可从 c93bad4 读取。
