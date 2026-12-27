# Plan · 实施计划

基线为 AykutSarac/jsoncrack.com 的 v5.0.0（e99288b4eff060dcd53428f2a3a5c2f28eecffa6）。前端使用仓库现有的 Next.js Pages Router 和 Mantine。对比模型与输入状态独立于 React，结果用有父子连线的树呈现。这样可以先测计算和状态转换，再在浏览器验输入、筛选与样式。

实现顺序由 [Tasks](TASKS.md) 跟踪。主要风险是整块增删被重复计数、特殊键冲突、删除节点超限、报错后结果被误读。以 AC-04、06、07、09 作为回归覆盖。 /diff 源码只增加到网站包，已有 /editor 仍走原入口。
