# 内置 Codex CLI（app-server）

电脑版 9.0 起把内部 Agent 引擎换成 Codex CLI（`codex app-server`，stdio JSON-RPC）。
安装包内置的二进制来自官方 npm 包：

```powershell
npm run fetch:codex
```

等价于：

```powershell
npm pack @openai/codex@0.180.0-win32-x64
# 解压出 package/vendor/x86_64-pc-windows-msvc/{bin,codex-resources,codex-path,codex-package.json}
# 放到 resources/codex/ 下（bin/codex.exe、codex-resources/、codex-path/rg.exe）
```

- 版本号见 `codex-package.json`（当前 0.180.0）；许可证为 Apache-2.0（`LICENSE`）。
- 二进制体积约 490MB，已在 `.gitignore` 中排除，不入库；打包脚本会把 `resources/` 整棵复制进安装包。
- 应用运行时使用**独立 CODEX_HOME**（`<应用数据目录>/codex`），不读取用户 `~/.codex`、不做 Codex 账号登录；
  供应商方案由「设置 → 供应商与模型」的预置/自定义 API 生成 `config.toml` + `auth.json` + 模型目录 JSON。
- 开发提示（Windows）：如果仓库目录曾被 Codex 桌面版的 Windows 沙箱写入过低完整性标签，
  内置 `codex.exe` 继承 Low Mandatory Level 会导致 SQLite 无法初始化（报 `failed to open state DB` / code 14）。
  执行一次 `icacls resources\codex /setintegritylevel "(OI)(CI)medium" /T` 即可恢复（`fetch:codex` 会自动尝试）。
