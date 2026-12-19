# T12 · 仓库标准化

以 e64c627 为迁移前基线。原 pip/ 内容提升至根目录。原 27 个阶段的报告和数据进入 docs/stages，脚本进入 tools 对应子目录。T00 依赖与快照保留在一起。旧版项目首页见 [历史说明](../legacy.md)。

|旧路径|当前路径|
|---|---|
|pip/.dev.vars、pip/.env.local|.dev.vars、.env.local，继续由 Git 忽略|
|pip/out、pip/functions|out、functions|
|pip/docs|docs/upstream|
|t03/lan.cjs|scripts/lan.cjs|
|t05/quota.sql|migrations/quota.sql|
|t05/deploy.md|[部署手册](../../deployment/README.md)|

根目录执行 pnpm install --frozen-lockfile、pnpm build 和 pnpm test:all 均通过，575 项 AVA 通过。审计报告 1 项低危、14 项中危，高危门禁通过。未升级依赖。已核对原 551 个受版本控制文件的去向。游戏逻辑、角色、存档键和接口未变。

验证了 Next 开发版及临时 Pages 服务的 /game。临时端口需要同步指定对应 LLM_ORIGIN。Chrome 隔离验证覆盖 34 位角色列表、六份档案、两套开桌阵容、刷新和图片失败回退。未调用真实模型或部署到公网。

迁移时正在运行的旧进程仍可能引用旧路径。请在原启动窗口按 Control+C，再双击根目录的启动牌桌.command。保留原来的协议、主机和端口，无需清除浏览器数据。
