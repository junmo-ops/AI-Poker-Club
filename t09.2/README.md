# T09.2 独立产品裁剪记录

## 基线 c93bad4

在 pip/ 内按 Git 可见文件计数，out 单独递归统计，字节未压缩。路由模板统计 page.tsx 和 route.ts，HTML 包含错误页及动态枚举。

|阶段|工程文件/字节|src|public|tests|functions|媒体文件|模板/HTML|直接/开发依赖|out 文件/字节|
|---|---|---|---|---|---|---|---|---|---|
|T09.1|1147 / 71641544|612 / 4409490|95 / 21331047|218 / 1441306|18 / 23881|130|94 / 192|20 / 15|1265 / 43924833|

全量 pnpm test:all 通过，217 个测试文件，2038 项 AVA，包含规则、AI、长记忆、模型、存档、音效、界面约束和上游业务。审计 13 中危、1 低危。pnpm build 成功。原始图扫描 TypeScript 静态、动态、类型和 require 引用，23 个保留入口直接或间接触达 246 个文件，另检查脚本、文件读取、资源字符串和 SW。

原调用链为 /game → /game/free → freeVenue → /play/free → PlayClient → useGame → poker 引擎 / AI 与模型代理 → 自由桌快照、记忆及统计。freeVenue 展开第一张现金桌，PlayClient 枚举全部场馆，store 和 Table 同时引用职业、经济和报告逻辑。
