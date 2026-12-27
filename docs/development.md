# 开发与交付

使用 Node.js 和 `npm ci` 安装开发依赖。按[工程架构](architecture.md)定位维护源。修改 `.mjs` 后运行 `npm run build`，将生成的 `src/index.user.js` 与源码一同入库。构建保留注释，因此只改源码注释也需要重新构建。

## 定位问题

- 从对应模块的行为测试开始，如 `node --test test/page/dropdown.test.mjs`。跨模块问题从 `test/integration/` 的页面初始化场景复现，自动启动和安装产物问题看 `test/delivery/`。
- 复现站点解析问题时，用 `test/fixtures/` 中的 HTML 对照响应。调试会话时可在页面装配处注入返回领域结果的 HTTP 替身，隔离网络与页面结构变化。
- 页面故障提示指出失败阶段，控制台保留原始异常和调用栈。用真实浏览器验证持久化时使用隔离上下文，保护已有缓存。

## 验证与版本

`npm run check` 只读校验最终状态。维护源格式用 `npm run format` 修正，生成产物差异用 `npm run build` 修正。版本由人工决定，操作见[脚本元数据治理](agents/metadata.md)。
