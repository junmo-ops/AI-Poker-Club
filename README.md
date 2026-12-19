# AI Poker Club

手机优先的中文德州扑克 Web / PWA，使用无现金价值的虚拟筹码。自由牌桌支持本地对手、联网模型和混合座位。

## 本机启动

使用 Node.js 24 和 pnpm，在仓库根目录执行。已有依赖和最新构建时只需最后一行。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

打开 [俱乐部](http://127.0.0.1:8788/game)。存档保存在浏览器本机，继续使用原协议、地址和端口。只调界面时可运行 `pnpm dev`，访问 [开发版](http://localhost:3000/game)，使用本地对手。

- 联网模型配置在根目录 `.dev.vars`，格式见 [.dev.vars.example](.dev.vars.example)。已有配置无需覆盖。公开站点配置见 [.env.example](.env.example)。修改服务端配置后重启本机服务。
- Mac 已配置本机模型代理时可双击 [启动牌桌.command](启动牌桌.command)。脚本使用 en0 和本机 7890 代理。局域网入口免访问码，同网设备可以使用模型额度，仅在可信网络开启。
- 手动局域网启动、代理与生产环境见 [部署手册](docs/deployment/README.md)。Cloudflare 构建根目录为仓库根，输出目录为 `out`。
- `pnpm test:all` 执行工程检查、AVA 测试和依赖审计。若 Turbopack 无法绑定本地端口，可执行 `pnpm exec next build --webpack && node scripts/stamp-sw.mjs`。

## 项目导航

|目录|内容|
|---|---|
|[src](src/)|页面、组件、角色配置、状态管理、扑克引擎和模型适配|
|[functions](functions/) · [migrations](migrations/)|Cloudflare Pages Functions、鉴权及模型额度表|
|[public](public/)|头像、音效、品牌资源和 Service Worker|
|[scripts](scripts/) · [tests](tests/)|构建、启动和日常回归|
|[tools](tools/) · [阶段记录](docs/stages/README.md)|独立验证脚本与历史实验资料|
|[工程说明](docs/README.md)|架构、设计、部署、调研与上游参考|

保留 [Pip MIT 许可](LICENSE)、[第三方声明](public/club-notices.txt)和[原始调研授权记录](docs/stages/t00/licenses/)。
