# Guncat Work 电脑版

[English](README.md) | 中文

> **关于这个仓库**：这里是 Guncat Work 的**电脑版**（Windows）。本分支 `guncat/9.0.0-interactive` 是对原有 Guncat Work 电脑版的**破坏性继承**：保留 Guncat Work 品牌、电脑版定位与交互模式方向，但从 9.0 起底层改用 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 上游源码重构，不再沿用旧电脑版（8.x 自研引擎与旧 9.0 Codex 引擎版）的引擎、代码、界面实现与工具面；旧版用户配置和数据也不会自动迁移（旧版数据位于 `%APPDATA%\guncat-work`，新版使用 `%APPDATA%\@deepseek-ai\dsh-desktop`），不要把它当作旧版的直接兼容升级。旧版代码保留在 `main`（8.x）与 `backup/pre-9.0.0-rollback`（Codex 9.0）分支供回退参考。
>
> 鸿蒙版见 [Guncat Work（鸿蒙版）](https://github.com/zhubowen-bot/Guncat-Work-for-hmos)（ArkTS / ArkUI）。
>
> 安卓版见 [Guncat Work（安卓版）](https://github.com/zhubowen-bot/Guncat-Work-for-android)（Java Shell + WebView（SPA））。

Guncat Work 9.0.0 电脑版（Windows x64）是 Guncat Work 的电脑版，基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 上游源码（基线 `0.4.0-rc.1`，提交 `a27af8b272`）改造。它保留插件化的 Cordis 架构、会话、工具、权限与模型供应商，并加入交互模式、OpenUI Lang 界面渲染与 Guncat Work 品牌。上游的 `dsh web` 入口保留在仓库中用于开发调试；本分支的交付目标是 Windows 电脑版应用。

当前分支为 `guncat/9.0.0-interactive`。相对上游的改动、安装流程与已知边界见 [Guncat Work 9.0.0](docs/guncat-work-9.0.0.zh.md)。

运行本项目前，请阅读[安全说明](SAFETY.zh.md)。

## 主要能力

- **交互模式**：内置 `interactive` 预设，优先快速、轻量地回答，只在需要时调用工具。模型输出 `openui-lang` 围栏时，会话会渲染图表、表格、表单、按钮、Tab、来源列表等 OpenUI 组件，支持流式输出，并把表单动作发回当前会话。
- **电脑版**：本仓库构建 Guncat Work 的 Windows 桌面应用，提供本机安装包、欢迎与登录窗口、系统托盘和账号登录；上游的 `dsh web` 入口保留用于开发调试。
- **完整工作能力**：上游的会话、工作区、工具调用、权限与沙箱、插件管理、Skills、Office、自动电脑操作等能力继续保留。
- **账号与模型**：保留 DeepSeek 账号登录与模型供应商；登录使用 DeepSeek 账号，也可以配置其他模型供应商与自定义端点。
- **本地优先的 fork 设置**：助手点赞反馈、`/feedback` 命令、意见反馈菜单、产品埋点与 DeepSeek 聊天导入已隐藏。桌面端在线更新与强制更新已停用，新版本通过手动安装新包升级。

<a id="run"></a>

## 运行

### 使用 Windows 安装包

本分支的本机交付方式是无签名 Windows 安装包：

1. 在仓库根目录执行 `pnpm run package:desktop:win:x64:unsigned` 生成安装包（输出在 `apps/desktop/.desktop-build/targets/win-x64/unsigned-artifacts/`）。
2. 运行安装包并按向导安装；无签名构建出现系统 SmartScreen 提示时选择“更多信息 → 仍要运行”。
3. 启动 **Guncat Work**，使用 DeepSeek 账号登录或配置模型后开始使用。

完整打包、安装与最小启动检查步骤见 [Guncat Work 9.0.0](docs/guncat-work-9.0.0.zh.md#quick-build)。安装包为无签名测试/自用产物，不要直接用于公开分发。

<a id="run-from-source"></a>

### 从源码运行

在仓库检出目录执行：

```sh
pnpm install
pnpm run build
pnpm dsh web
```

`pnpm run build` 准备仓库构建产物，`pnpm dsh web` 直接使用这些产物启动 Web UI（默认 `http://127.0.0.1:3080` 并用默认浏览器打开；传入 `--no-open` 仅运行服务器）。桌面端开发使用 `pnpm run dev:desktop`。

## 开发与维护

本 fork 采用最小改动的实战流程：只做与改动相关的针对性验证、打包、本机实际安装与最小启动检查；不默认运行完整单元测试、冒烟、覆盖率或上游 PR/CI 流程。命令、验证选择与提交规范见 [AGENTS.md](AGENTS.md)。

上游技术文档仍保留在仓库中，修改对应子系统时按需查阅：[开发指南](docs/development.zh.md)、[架构文档](docs/architecture.zh.md)。

## 上游来源与引用

Guncat Work 基于 DeepSeek Harness 上游源码修改，内部包名（`@deepseek-ai/dsh-*`）、`dsh` 命令、`dsh://` 协议、`.dsh` 数据目录与 `DSH_*` 环境变量继续保留，以兼容运行时、插件与旧用户数据。上游项目引用如下：

```bibtex
@misc{deepseek-harness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## 许可证

[MIT](LICENSE)

第三方依赖及其许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
