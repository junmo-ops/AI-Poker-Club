# 历史实验与验证工具

从仓库根目录运行。按阶段编号查找脚本，配套数据保留在 [docs/stages](../docs/stages/README.md)。日常回归使用根目录的 `pnpm test:all`。历史工具可能需要当时的游戏版本、Playwright 或其他独立依赖。

- `node tools/t03/stats.cjs` 和 `node tools/t04/stats.cjs` 离线汇总已有记录。
- `node tools/t05.3/report.cjs` 根据保存的实验数据重新生成报告。指定 PIP_OUTPUT 时会从该目录读取数据并写入报告。
- `PIP_OUTPUT="$(mktemp -d)" node tools/t10.3/verify.cjs` 需要 Chrome、可解析的 Playwright 和 out 构建，截图写入临时目录。
- [本机存档](t11.1/regression.py)与[断线等待](t11.2/regression.py)使用 Python Playwright 进行隔离回归。参考 [运行参数](../docs/stages/t11.2/README.md)。
- 联网实验会消耗模型额度，请先阅读对应阶段说明。局域网入口已移至 [scripts/lan.cjs](../scripts/lan.cjs)。
