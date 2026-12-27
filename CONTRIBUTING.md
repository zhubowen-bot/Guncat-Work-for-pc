# Contributing

English | [中文](CONTRIBUTING.zh.md)

Guncat Work is a fork of [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) maintained on the `guncat/9.0.0-interactive` branch. This repository does not use the upstream GitHub Discussions, Discord, or pull-request workflow.

For local maintenance, follow [AGENTS.md](AGENTS.md): make the smallest change, run only the focused checks that cover it, build the installer when needed, install it locally, and perform the minimal launch check. Report only the commands actually run.

- Keep changes scoped; do not include unrelated local edits, release artifacts, or credentials in a commit.
- Preserve upstream attribution, license files, and DeepSeek account and model-provider behavior.
- Do not restore disabled feedback, telemetry, chat-import, or online-update entries.
- Update the affected documentation with the change; see [Guncat Work 9.0.0](docs/guncat-work-9.0.0.md) for fork behavior and [AGENTS.md](AGENTS.md) for workflow.

Guncat Work is built on DeepSeek Harness, which is licensed under MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
