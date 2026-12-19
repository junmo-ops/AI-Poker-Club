# 多模型同桌

在 [T01](README.md) 的普通单机德州扑克桌上，每个 AI 座位可以选择一个服务端模型配置。未指定的座位使用 Pip 传统策略。模型选择通过开发配置完成，牌桌界面保持原样。

## 三人桌快速配置

在仓库的 pip 目录下操作。第一次使用时运行 `pnpm install --frozen-lockfile`。

1. 将 [.dev.vars.example](../../../.dev.vars.example) 复制到同目录的 `.dev.vars`。如果文件已存在，只追加需要的字段。分别填写 A、B 的 API_ENDPOINT、MODEL 和 API_KEY。服务商需兼容 HTTPS Chat Completions、Bearer 认证以及所选 JSON 输出模式。请填写完整接口路径，不要把密钥放进 NEXT_PUBLIC_ 变量。
2. 使用两个座位构建并启动本地 Pages 服务。修改座位映射后需要重新构建。只更换模型或密钥时重启 Wrangler 即可。

```sh
NEXT_PUBLIC_LLM_SEATS='ai0=A,ai1=B' pnpm build
pnpm exec wrangler pages dev out --ip 127.0.0.1 --port 8788 --compatibility-date 2026-09-01
```

3. 在[欢迎页](http://127.0.0.1:8788/welcome)创建玩家，打开 [Friends’ Garage](http://127.0.0.1:8788/play/garage)。在浏览器控制台筛选 `[pip-ai]`。每条记录含 seat、profile、source、ms、reason 和 degraded。只有 source 为 llm 时才表示采纳了模型动作。

## 如何分配模型

| NEXT_PUBLIC_LLM_SEATS 的值 | 分配方式 |
|---|---|
| `ai0=A,ai1=B` | 两个 AI 使用独立模型，可以来自不同服务商 |
| `ai0=A,ai1=A` | 两个 AI 共用配置 A，每次只发送行动者自己的底牌 |
| `ai0=A,ai2=B` | 较大桌的 ai0 和 ai2 使用模型，ai1 和其余座位沿用传统策略 |
| `ai0=DEFAULT,ai1=B` | 复用原单模型配置并加入 B |
| 留空 | 沿用旧变量 NEXT_PUBLIC_LLM_SEAT。两个变量都留空时全桌使用传统策略 |

座位 ID 从 ai0 开始，绑定在开桌时确定，玩家出局后不按数组下标重新分配。重复指定同一座位会让该座位使用传统策略。非空的新映射优先于旧变量。模型别名以大写字母开头，可含大写字母、数字和下划线，最长 32 个字符。DEFAULT 保留给 T01 的 LLM_API_ENDPOINT、LLM_MODEL、LLM_API_KEY、LLM_FORMAT 和可选 LLM_TIMEOUT_MS。

例如要增加第三个模型，在服务端添加以下字段并把对应座位绑定到 C。

```dotenv
LLM_PROFILE_C_API_ENDPOINT=https://example.invalid/v1/chat/completions
LLM_PROFILE_C_MODEL=replace-with-model-id
LLM_PROFILE_C_API_KEY=
LLM_PROFILE_C_FORMAT=json_object
LLM_PROFILE_C_TIMEOUT_MS=4000
```

FORMAT 支持 json_schema（默认）和 json_object。TIMEOUT_MS 为 100 到 5000 的整数，默认 5000，客户端总超时为 6000 毫秒。缺少配置、超时、无效动作或断网时，只有当前动作降级到原策略，不跨服务商重试。切桌或过期则直接取消。客户端只发送公开别名和经过筛选的座位视图。别名不会发给上游模型。开发接口只适合可信环境，公开部署前需另加鉴权和调用限额。

## 验证

双座位配置的生产构建通过。pnpm test:all 全部通过，AVA 共 1,987 项。上游依赖审计仍报告 13 个中危、1 个低危问题。

- [自动化用例](../../../tests/llmProfiles.test.ts) 使用合成响应验证两套凭据、模型名、输出格式和底牌隔离，覆盖缺失配置、共享、超时和旧配置兼容。
- [手机浏览器测试记录](multi-results.json) 来自 390 × 844 Chrome 竖屏模拟。连续完成 3 手，ai0 请求 A 共 9 次，ai1 请求 B 共 6 次，页面异常 0 次。未配置真实模型，15 次请求均在本地返回 unconfigured 并降级，外部模型成功率和耗时尚无样本。
- 按 [T01 复测说明](README.md#复测) 准备 Chrome 和 Playwright 后，可从 pip 目录执行下方命令。REQUIRE_LLM=1 要求每个指定座位至少采纳一次真实响应。脚本不拦截接口，可能产生 API 费用。

```sh
NODE_PATH="$tools_dir/node_modules" PIP_SEATS='ai0=A,ai1=B' \
  PIP_OUTPUT="$(mktemp -d)" REQUIRE_LLM=1 node tools/t01/mobile.cjs
```
