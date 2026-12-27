# 工程架构

脚本以一次页面访问为一个会话。会话决定**按什么排、何时重排**，排序模块计算**顺序和值**，排序栏决定**如何在原站页面上呈现**。这样，外部筛选、网络进度和排序选择可以独立变化。

## 从页面到会话

[浏览器入口](../src/main.mjs) 调用 [页面装配](../src/page/initialize.mjs)，从原站列表建立好友记录，接入缓存、HTTP、排序栏和会话。页面层保留原节点，领域记录通过网页默认位置与节点对应。源码边界见 [ADR 0006](adr/0006-split-source-by-responsibility.md)。

1. [排序栏](../src/page/sort-bar.mjs) 把交互转成选择目标、切换方向两种意图，交给 [会话](../src/workflow/session.mjs)。
2. 会话持有当前选择和上次排序结果。[sorting/](../src/sorting/) 定义选项、远程选择决策和排序计算。一次重排同时产生顺序和排序值快照，进度更新复用这份快照，避免新值与旧顺序混用。
3. 排序栏根据会话状态更新原站列表。外部筛选和整个视图的显隐只影响呈现，排序栏可以重放最近的状态，无需再次发起排序或请求。见 [ADR 0002](adr/0002-rank-visible-friends-via-dom-observation.md) 和 [ADR 0007](adr/0007-two-layer-visibility-and-ancestor-observation.md)。

## 远程数据如何回到列表

会话先用缓存排序，再按数据来源组织刷新。[调度器](../src/workflow/scheduler.mjs) 在页面任务间分配并发请求；[Bangumi 适配层](../src/bangumi/) 负责身份识别、同源请求和站点 HTML 解析。任务消费解析结果，按数据能够独立成立的最小单位发布：

- 上次活跃和[主页字段](../src/workflow/profile-tasks.mjs)按好友更新。一次主页响应可供多个指标共享，各字段独立判断是否可靠。
- [贴贴统计](../src/workflow/tietie-tasks.mjs)从接收方的分类时间胶囊汇总。部分页面无法代表完整统计，因此整批成功后才替换结果。

[好友缓存](../src/cache/friend-cache.mjs)负责数据归属、有效性和内存读写，[存储层](../src/cache/storage.mjs)负责 IndexedDB 事务与导入。会话只在完成的任务仍与当前选择相关时重排，后台结果可以更新缓存而不打断浏览。

## 交付边界

维护源按职责拆分，安装与审核使用同一份可读单文件。原因见 [ADR 0005](adr/0005-build-readable-userscript-at-existing-url.md)，操作见[开发与交付](development.md)。
