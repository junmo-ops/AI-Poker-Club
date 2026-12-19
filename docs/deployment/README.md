# AI 扑克俱乐部部署手册

## 本机与局域网

继续使用 [T03 启动说明](../stages/t03/README.md) 中的本机 Pages 进程和同网段转发。保持本地 `LLM_ORIGIN=http://127.0.0.1:8788`，不设置 Access 变量。手机访问电脑在局域网的 HTTP 地址加 `/game`。不需要访问码，同网段能访问该地址的设备也能消耗模型余额。只在可信 Wi-Fi 启动，禁止路由器端口转发、公网隧道或将本机服务反代到公网。本机启动命令如下，第二个终端同样从仓库根目录执行。

```sh
pnpm build
pnpm exec wrangler pages dev out --ip 127.0.0.1 --port 8788 --compatibility-date 2026-09-01
# 另开终端
node scripts/lan.cjs en0
```

普通手机局域网 HTTP 地址不能验证 Service Worker，主屏幕验收使用下述固定 HTTPS 地址。

## 生产准备

沿用 Next.js 静态导出、Cloudflare Pages 和 Pages Functions。选择 [Wrangler Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)，避免触发上游面向 playpip.io 的 Git 自动构建和 Supabase 检查。独立创建项目并使用自己的域名。不要发布到上游项目。以下命令从仓库根目录执行，示例项目名、域名和数据库名需换成自己的值。

```sh
# Node 24，pnpm 11.0.9
pnpm install --frozen-lockfile
pnpm test:all
pnpm build
worker_dir=$(mktemp -d)
pnpm exec wrangler pages functions build --outdir "$worker_dir"
node tools/t05/access.mjs "$worker_dir/index.js"
pnpm exec wrangler login
pnpm exec wrangler whoami
pnpm exec wrangler pages project create ai-poker-club --production-branch main
pnpm exec wrangler d1 create poker-budget
pnpm exec wrangler d1 execute poker-budget --remote --file migrations/quota.sql
```

先检查导出文件 `out/game.html`、`out/play/free.html`、`out/sw.js` 和 `out/manifest.webmanifest`。构建可能刷新上游贡献者名单，发布静态目录即可。不要上传仓库根目录、环境文件或本地日志。构建不需要模型密钥。仓库内的 T01 座位映射只允许放公开别名。

1. 在 Cloudflare Zero Trust 创建 [Access 自托管应用](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)，保护整个 `poker.example.com`，不限定路径。先开启邮箱验证码或现有身份提供方，Allow 仅列出自己的邮箱，不能设置 Bypass。记下应用 AUD 和团队签发者地址。确保正式域名经过 Cloudflare 代理。
2. 在 Pages 项目 Settings → Bindings 将 [D1 绑定](https://developers.cloudflare.com/pages/functions/bindings/) 命名为 `MODEL_BUDGET`，指向刚建的数据库。在 Production 的 Variables and Secrets 设置下表。预览环境不复制任何凭据。若控制台要求先有部署，可先发布本版本且不配置任何密钥，未配置时公网中间件拒绝请求。随后配置并重新部署。
3. 在 Pages 的 Custom domains 添加 `poker.example.com`，按控制台要求完成 DNS 和 HTTPS。首次绑定若需先部署，仍先确保 Access 规则已建。检查 Pages Functions 配额耗尽行为，选择 Fail closed，避免超额时跳过中间件。整个站点的静态资源也会触发 Functions，请留意调用配额。

| 生产绑定 | 值或用途 |
|---|---|
| LLM_ORIGIN | `https://poker.example.com`，不带尾斜线 |
| ACCESS_ISSUER | `https://你的团队名.cloudflareaccess.com`，不带尾斜线 |
| ACCESS_AUD | 上述自托管应用的 Audience 标签 |
| MODEL_PER_MINUTE / MODEL_PER_DAY | 正整数，默认 60 / 1500，所有用户和模型共用 |
| LLM_PROFILE_A_API_ENDPOINT | `https://api.deepseek.com/chat/completions`，使用已验证的完整 HTTPS 地址 |
| LLM_PROFILE_A_MODEL | 复制本机可用的模型 ID 到服务端变量，保持与本机一致 |
| LLM_PROFILE_A_API_KEY | 仅在控制台以 Secret 保存，建议新建生产专用密钥，轮换曾在聊天中发送的旧密钥 |
| LLM_PROFILE_A_LABEL | DeepSeek |
| LLM_PROFILE_A_FORMAT | `json_object`，也支持供应商兼容的 `json_schema` |
| LLM_PROFILE_A_TIMEOUT_MS | 30000，可取 100 至 30000，每个模型单独计时 |

继续增加模型时用 B、C 等替换 A。客户端只能获得公开别名和展示名。不要将密钥写到 NEXT_PUBLIC_*、源码、命令行参数或浏览器。生产密钥需要与本地开发隔离。

## 发布和检查

在仓库根目录执行，确保同级 `functions/` 随静态目录编译。不要使用只上传静态文件的拖放方式。

```sh
pnpm exec wrangler pages deploy out --project-name ai-poker-club --branch main
curl -sI https://poker.example.com/game
curl -sI https://ai-poker-club.pages.dev/api/models
pnpm exec wrangler d1 execute poker-budget --remote --command "SELECT * FROM model_budget"
```

- 匿名访问正式站点应进入 Access 登录或被拒绝。默认域名和预览地址应拒绝访问。若任一未授权请求能获得模型列表或游戏页面，停止上线并核对中间件、路由和 Access。已登录访问 `/game` 和 `/api/models` 应成功。中间件另行[验签](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)，核对域名、签发者、受众、有效期和主体。
- 完成一手并查看 D1 计数和控制台 `[pip-ai]`。用测试项目将分钟限额设为 1 后重新部署，连续发起两次合法请求，第二次同分钟应返回 429 和 quota，牌桌标注传统 AI 代打。恢复正常限额并重新部署。绑定失效时应返回 503，不请求模型。
- [D1 预编译语句](https://developers.cloudflare.com/d1/worker-api/prepared-statements/) 在一次条件写入内预占名额。按 UTC 自然分钟及自然日计数，北京时间每天 08 时重置日窗口。超时、取消和服务商报错不退回名额。窗口边界可以连续突发。次数无法精确控制费用，还应在供应商侧设置余额预警或消费上限。
- 登录有效期结束后联网刷新并重新认证。模型调用失败会降级。Access 限制网络访问，已缓存的静态界面和设备本地存档仍能在该设备上读取，避免共用设备。

## 后续更新与回退

沿用同一域名、访问协议和主屏幕入口。保留 D1 数据库和全部绑定。更新前用测试设备记录手数、筹码和当前行动方，执行测试、构建和同一 deploy 命令。当前牌局先保存离桌，返回大厅后应用更新，再按[真机清单](../stages/t05/iphone.md)复核。异常时通过 Pages Deployments 回滚到最近通过验证且含鉴权中间件的版本。没有安全旧版本时先在 Access 阻断访问。不要通过清站点数据更新，回滚代码无法恢复已删除的本机存档。

## 可选的本机 OpenAI 转接



在自由 AI 牌桌的自定义座位中选择 OpenAI GPT-6.3 Astra。默认模型仍为 DeepSeek。服务端在 `.dev.vars` 配置 B 档，使用 `gpt-6.3-astra`、`https://api.openai.com/v1/chat/completions` 和 `json_schema`。密钥仅填入本地的 `LLM_PROFILE_B_API_KEY`。

当前 Mac 依赖本机 HTTPS 代理。重启时先确保 7890 端口的代理正在运行，再从项目根目录分别在三个终端运行以下命令，已运行的服务无需重复启动。第一条需要支持 `--use-env-proxy` 的 Node 24。

```sh
HTTPS_PROXY=http://127.0.0.1:7890 node --env-file=.dev.vars --use-env-proxy --import tsx scripts/openai-local.cjs
node_modules/.bin/wrangler pages dev out --ip 127.0.0.1 --port 8788
node scripts/lan.cjs
```

仅本地代理模式设置 `LLM_PROFILE_B_LOCAL_PROXY=1`。直连环境和生产环境省略该项及第一条命令。修改本地密钥后重启转接和 Pages 进程。局域网免访问码，仅在可信网络开启，模型请求会消耗账户额度。
