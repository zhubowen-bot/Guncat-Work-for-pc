# Guncat Work 9.0.0（基于 DeepSeek Harness）

本分支 `guncat/9.0.0-interactive` 从 `upstream/master`（DeepSeek Harness `0.4.0-rc.1` 源码，提交 `a27af8b272`）重新起步，旧电脑版主分支与 `backup/pre-9.0.0-rollback` 保留不动。

## 相对上游的变化

| 范围 | 改动 | 主要位置 |
|---|---|---|
| 交互模式 | 新增内置 preset `interactive`，沿用标准模式的完整工具列表；提示词要求在大多数场景快速、轻量地回答（优先直接回答或联网搜索/读网页），按需自主调用工具，并用 `openui-lang` 围栏输出完整 OpenUI 程序 | `packages/bundle/web-app/presets/interactive.patch.yml`、`packages/bundle/sdk-preset/presets/interactive.patch.yml`、`packages/client/ui-agent-preset` |
| OpenUI Lang 渲染 | 新增客户端插件，把 `openui-lang` / `openui` 围栏交给官方 `@openuidev/react-lang` + `@openuidev/react-ui` 组件库渲染；支持图表、表格、表单、按钮、Tab、图片、来源列表等官方组件，支持流式渲染；`@ToAssistant` 动作发回当前会话，`@OpenUrl` 打开外部链接；表单状态保存在浏览器 localStorage，并按会话/程序指纹隔离 | `packages/client/ui-interactive` |
| 品牌 | 侧栏、折叠栏、空白首页改为 Guncat Work 图标与名称；Web 标题、favicon、PWA 图标、Desktop 应用/安装器/tray/欢迎页图标、安装器文案、About/菜单文案改为 Guncat Work；空白首页语气改为通用提问，并去掉“预览版”字样 | `packages/client/ui-guncat-brand`、`apps/web/public`、`apps/desktop/resources`、`apps/desktop/src/locale.ts`、`apps/desktop/scripts/electron-builder-config.mjs` |
| 隐藏/停用 | 隐藏 DeepSeek Harness 的助手点赞反馈、/feedback 命令、账号菜单“意见反馈”、产品埋点与 DeepSeek 聊天导入；关闭桌面端在线更新、强制更新策略、菜单“检查更新”、设置里的更新分组/徽标/更新通道；关闭 DSH Desktop 首次引导，账号登录与退出登录保留 | `packages/bundle/web-app/cordis.patch.yml`、`packages/client/ui-settings-account`、`packages/client/ui-settings-general`、`apps/desktop/src/main.ts` |
| 版本与打包 | 工作区包版本统一为 `9.0.0`；unsigned Windows 打包不再要求或嵌入更新策略，默认应用身份 `com.guncat.work`；补充 VS 18 下 app-cast 的兼容宏 | 各 `package.json`、`apps/desktop/scripts/*`、`packages/computer-use/app-cast/native/build.mjs` |

## 有意保留

- DeepSeek 账号登录、退出登录、模型供应商与 DeepSeek 模型名保留（登录必须使用 DeepSeek 账号）。
- `@deepseek-ai/dsh-*` 内部包名、`dsh` CLI 命令、`dsh://` 协议、`.dsh` 数据目录、`DSH_*` 环境变量保留，避免破坏运行时、插件生态与旧用户数据。
- 会话、工具、权限、沙箱、插件、Skills、Office、多端同步等上游能力保留。

## 已知边界

- 交互模式渲染依赖助手输出 `openui-lang` 围栏；是否输出完整界面由模型按提示词决定，普通短问仍可能是文本。
- OpenUI 表单本地状态只保存在当前浏览器，不进入会话日志；清除站点数据会重置表单值。
- 品牌清理以应用自身展示面为范围；登录后打开的 DeepSeek Platform 网页、模型提供方名称、上游包名仍可能显示 DeepSeek 字样。
- Windows 本地安装包为无签名测试/自用产物；如需对外分发应配置品牌发布证书与自己的更新源（当前在线更新已停用）。
