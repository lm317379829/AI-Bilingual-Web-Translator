# BFCache 恢复后保留悬浮按钮

## 意图

用户通过浏览器后退/前进从 BFCache 恢复页面时，保留 AI 网页双语翻译的悬浮按钮和快捷键，让页面恢复后仍可继续操作。

## 当前问题

`Translate.js` 在每次 `pagehide` 都执行 `dispose`，卸载悬浮按钮、断开观察器并移除快捷键监听；页面进入 BFCache 后收到 `pageshow` 时没有恢复逻辑。Edge 复现显示 hide/show 后悬浮按钮仍未挂载。

## 方案

考虑了两种做法：

1. 仅当 `pagehide` 事件的 `persisted` 为 `false` 时执行清理。BFCache 页面保留现有 DOM 和监听器，由浏览器冻结并恢复；普通卸载仍清理资源。**用户选择此方案**，因为改动较小且直接修复根因。
2. 保留所有 `pagehide` 清理，再抽取可重复初始化的生命周期函数，并在 `pageshow` 时重建 UI 与监听器。覆盖面更主动，但实现更大，还需处理重复初始化。

## 目标与边界

- `persisted: true` 的 `pagehide` 不卸载悬浮按钮、不移除快捷键与观察器，并保留 `pagehide` 处理器以便恢复后的普通离开仍能清理。
- `persisted: false` 的 `pagehide` 执行现有清理并移除自身处理器。
- 不重复注册监听器，不改变翻译、缓存、服务商或设置行为。
- 本轮只修改单文件 userscript 与必要的回归测试；不推送 GitHub。

## 验收

- 回归测试先证明 BFCache 恢复后悬浮按钮会消失，再验证修复后按钮仍连接在文档中。
- 普通 `pagehide` 仍卸载悬浮按钮并执行现有清理。
- `node --test translation.test.cjs` 和 `node --check Translate.js` 通过。
- Edge 页面生命周期复现覆盖 `persisted: true` 的 hide/show，并检查无页面错误。
