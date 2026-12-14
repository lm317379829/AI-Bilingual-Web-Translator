# 墨译 · AI 网页双语翻译

在 Chrome 中阅读外语网页时，点击悬浮按钮即可对照原文和译文，再点一次就能移除译文。脚本优先翻译当前屏幕内的段落，默认译为简体中文。

[获取脚本源码](https://raw.githubusercontent.com/lm317379829/AI-Bilingual-Web-Translator/main/Translate.js) · [查看源码](./Translate.js) · [反馈问题](https://github.com/lm317379829/AI-Bilingual-Web-Translator/issues)

## 安装并翻译第一个网页

1. 在 Chrome 中安装并启用 [Tampermonkey（油猴）](https://www.tampermonkey.net/)。如果扩展提示需要用户脚本权限，按提示开启。
2. 打开上方的「获取脚本源码」，复制全部内容。在油猴中选择「添加新脚本」，替换编辑器里的模板，按 `Ctrl + S` 保存。
3. 打开或刷新一篇外语文章，长按页面上的悬浮按钮，也可以从油猴菜单打开「墨译 · 设置」。
4. 在「服务商」中选择 **谷歌翻译**，点击「保存并使用」。这一步无需 API Key。
5. 关闭设置，点击悬浮按钮，或从油猴菜单选择「墨译 · 翻译当前页」。

## 使用 AI 翻译

### OpenCode Go

在 [OpenCode 控制台](https://opencode.ai/console) 获取可使用 Go 的 API Key。打开「服务商」，选择 **OpenCode Go**，填入密钥，点击「测试连接」。测试成功后点击「保存并使用」。

脚本已预填以下配置，首次使用只需填写密钥。

| 配置项 | 默认值 |
| --- | --- |
| Base URL | `https://opencode.ai/zen/go/v1` |
| 模型 | `qwen3.8-flash` |
| 会话请求头 | `x-opencode-session`，由脚本自动生成和复用 |

如果账号无法使用默认模型，点击「获取模型」，选择支持 Chat Completions 的模型。可用模型、用量限制和费用以 [OpenCode Go 官方说明](https://opencode.ai/docs/console/go/) 为准。

### 自定义服务商

在「服务商」中添加自定义服务商，填写与 OpenAI Chat Completions 兼容的接口地址、API Key 和模型名称。假设服务商提供的完整地址为 `https://api.example.com/v1/chat/completions`，Base URL 填 `https://api.example.com/v1` 即可。公网接口请使用 HTTPS。

## 阅读设置

| 想做什么 | 操作 |
| --- | --- |
| 更换目标语言或自定义 AI 翻译提示词 | 打开「翻译」 |
| 调整译文字号、颜色、行距或只显示译文 | 打开「样式」 |
| 用键盘翻译或移除译文 | 在「快捷键」中分别设置按键 |
| 临时查看原文 | 再次点击悬浮按钮，或选择「墨译 · 移除译文」 |

## 常见问题

**页面上没有悬浮按钮怎么办？**

确认油猴和脚本都已启用，检查扩展是否有权访问当前网站，然后刷新页面。脚本匹配 HTTP 和 HTTPS 网页，无法在 `chrome://` 设置页运行。

**OpenCode Go 提示 `400 MissingSessionID` 怎么办？**

更新到本仓库的 0.1.7 或更高版本，刷新网页后选择内置 OpenCode Go 再测试。自定义配置使用上表中的官方地址时也会自动添加会话头。使用第三方中转地址时，脚本不会向它发送这个请求头。

**如何更新脚本？**

本版本的更新地址指向本仓库的 `main` 分支。也可以重新复制最新源码，覆盖油猴中已有脚本的内容并保存，避免同时运行两份脚本。

## 隐私与授权

翻译时，脚本会把待译文本发送给所选服务商。使用 AI 翻译时，请求还可能包含页面上下文。翻译含有个人信息或内部资料的页面前，请先确认可以向该服务商发送这些内容。反馈问题时请遮盖 API Key 和敏感文本。

本项目基于墨译的[原版油猴脚本](https://greasyfork.org/scripts/592835)修改，保留谷歌翻译和自定义接口，并内置 OpenCode Go。脚本采用 [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html) 许可证。
