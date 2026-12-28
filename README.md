# Guncat Work Desktop

English | [中文](README.zh.md)

> **About this repository:** This is the **desktop edition** of Guncat Work for Windows. Branch `guncat/9.0.0-interactive` is a **breaking inheritance** of the original Guncat Work desktop edition: it keeps the Guncat Work brand, desktop positioning, and interactive-mode direction, but starting with 9.0 it is rebuilt on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) upstream source and does not carry forward the old desktop engine, codebase, UI implementation, or tool surface (both the 8.x self-developed engine and the old 9.0 Codex-engine line). User configuration and data are not migrated automatically either (old data lived under `%APPDATA%\guncat-work`; the new edition uses `%APPDATA%\@deepseek-ai\dsh-desktop`), so do not treat it as a drop-in compatible upgrade of the old desktop release. The old code remains on `main` (8.x) and `backup/pre-9.0.0-rollback` (Codex 9.0) for rollback reference.
>
> HarmonyOS edition: [Guncat Work (HarmonyOS)](https://github.com/zhubowen-bot/Guncat-Work-for-hmos) (ArkTS / ArkUI).
>
> Android edition: [Guncat Work (Android)](https://github.com/zhubowen-bot/Guncat-Work-for-android) (Java Shell + WebView (SPA)).

Guncat Work 9.0.0 Desktop (Windows x64) is the desktop edition of Guncat Work, built from [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) upstream source (baseline `0.4.0-rc.1`, commit `a27af8b272`). It keeps the plugin-based Cordis architecture, sessions, tools, permissions, and model providers, and adds an interactive mode, OpenUI Lang interface rendering, and the Guncat Work brand. Upstream's `dsh web` entry remains in the repository for development and debugging; the deliverable of this branch is the Windows desktop app.

This branch is `guncat/9.0.0-interactive`. For changes relative to upstream, installation steps, and known limits, see [Guncat Work 9.0.0](docs/guncat-work-9.0.0.md).

Read the [safety notice](SAFETY.md) before running the project.

## Highlights

- **Interactive mode.** The built-in `interactive` preset favors fast, lightweight answers and calls tools only as needed. When the model emits an `openui-lang` fence, the conversation renders OpenUI components such as charts, tables, forms, buttons, tabs, and source lists, with streaming output and form actions sent back to the session.
- **Desktop edition.** This repository builds the Guncat Work desktop app for Windows, with a local installer, welcome and sign-in window, system tray, and account sign-in. Upstream's `dsh web` entry remains available for development and debugging.
- **Full work capabilities.** Upstream sessions, workspaces, tool calls, permissions and sandboxing, plugin management, Skills, Office, and computer use remain available.
- **Accounts and models.** DeepSeek account sign-in and model providers remain available; sign-in uses a DeepSeek account, and other providers and custom endpoints can be configured.
- **Local-first fork settings.** Assistant like feedback, the `/feedback` command, the feedback menu item, product telemetry, and DeepSeek chat import are hidden. Desktop online updates and mandatory updates are disabled; install a newer package manually to upgrade.

<a id="run"></a>

## Run

### Use the Windows installer

The local delivery path for this branch is an unsigned Windows installer:

1. From the repository root, run `pnpm run package:desktop:win:x64:unsigned` to build the installer (output under `apps/desktop/.desktop-build/targets/win-x64/unsigned-artifacts/`).
2. Run the installer and follow the wizard. If SmartScreen warns about the unsigned build, choose **More info → Run anyway**.
3. Launch **Guncat Work**, sign in with a DeepSeek account or configure a model, and start working.

For the full build, installation, and minimal launch-check steps, see [Guncat Work 9.0.0](docs/guncat-work-9.0.0.md#quick-build). This installer is an unsigned test/self-use artifact; do not distribute it publicly as is.

<a id="run-from-source"></a>

### Run from source

From a repository checkout, run:

```sh
pnpm install
pnpm run build
pnpm dsh web
```

`pnpm run build` prepares the repository artifacts. `pnpm dsh web` starts the Web UI from those artifacts at `http://127.0.0.1:3080` by default and opens the default browser; pass `--no-open` to run the server only. For desktop development, use `pnpm run dev:desktop`.

## Development and maintenance

This fork follows a minimal, practical workflow: run only focused checks for the change, build the installer, install it locally, and perform a minimal launch check. Full unit tests, smoke tests, coverage, and upstream PR/CI workflows are not run by default. Commands, check selection, and commit rules live in [AGENTS.md](AGENTS.md).

Upstream technical documentation remains in the repository for work on the corresponding subsystems: [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

## Upstream and citation

Guncat Work modifies DeepSeek Harness upstream source. Internal package names (`@deepseek-ai/dsh-*`), the `dsh` command, the `dsh://` protocol, the `.dsh` data directory, and `DSH_*` environment variables remain for runtime, plugin, and existing-user compatibility. The upstream project is cited as follows:

```bibtex
@misc{deepseek-harness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
