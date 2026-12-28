# Guncat Work 9.0.0 (based on DeepSeek Harness)

English | [中文](guncat-work-9.0.0.zh.md)

This branch, `guncat/9.0.0-interactive`, starts from `upstream/master` (DeepSeek Harness `0.4.0-rc.1` source, commit `a27af8b272`). The old PC main branch and `backup/pre-9.0.0-rollback` remain untouched. For daily development, validation, and commit rules, see [AGENTS.md](../AGENTS.md).

## Changes relative to upstream

| Area | Change | Main locations |
|---|---|---|
| Interactive mode | Adds the built-in `interactive` preset, keeping the standard mode's full tool list. Its prompt asks for fast, lightweight answers in most cases (answer directly or search the Web / read pages first), calls tools autonomously as needed, and outputs a complete OpenUI program in an `openui-lang` fence. | `packages/bundle/web-app/presets/interactive.patch.yml`, `packages/bundle/sdk-preset/presets/interactive.patch.yml`, `packages/client/ui-agent-preset` |
| OpenUI Lang rendering | Adds a client plugin that renders `openui-lang` / `openui` fences through the official `@openuidev/react-lang` + `@openuidev/react-ui` component libraries. Supports official components such as charts, tables, forms, buttons, tabs, images, and source lists, with streaming output. `@ToAssistant` actions return to the current session; `@OpenUrl` opens external links. Form state stays in browser localStorage, isolated by session and program fingerprint. | `packages/client/ui-interactive` |
| Branding | Sidebar, rail, and empty home use the Guncat Work icon and name. Web title, favicon, PWA icons, Desktop app/installer/tray/welcome icons, installer copy, and About/menu copy use Guncat Work. Empty-home tone becomes a general question prompt and drops the developer-preview wording. | `packages/client/ui-guncat-brand`, `apps/web/public`, `apps/desktop/resources`, `apps/desktop/src/locale.ts`, `apps/desktop/scripts/electron-builder-config.mjs` |
| Hidden or disabled | Hides assistant like feedback, the `/feedback` command, the account menu's feedback item, product telemetry, and DeepSeek chat import. Disables desktop online updates, the mandatory-update policy, the Check for Updates menu item, and the update group/badge/channel in Settings. Disables desktop first-run onboarding; account sign-in and sign-out remain. | `packages/bundle/web-app/cordis.patch.yml`, `packages/client/ui-settings-account`, `packages/client/ui-settings-general`, `apps/desktop/src/main.ts` |
| Version and packaging | Workspace package versions are unified at `9.0.0`. Unsigned Windows packaging uses a local unsigned environment, no longer requires or embeds an update policy, and defaults the application ID to `com.guncat.work`. Adds the VS 18 app-cast compatibility macro and Windows same-architecture packaging Node selection. | `package.json` files, `apps/desktop/scripts/*`, `packages/computer-use/app-cast/native/build.mjs` |
| Docs and workflow | Root README/SAFETY/CONTRIBUTING and AGENTS.md move to the Guncat Work maintenance workflow. Product display names in user guides change to Guncat Work where facts allow. | `AGENTS.md`, `README*.md`, `docs/user/` |

<a id="quick-build"></a>

## Quick build (Windows x64, local self-use)

This branch maintains only the unsigned local Windows x64 installation flow for personal/small-circle use: **change only necessary files → compile only what is needed (if any) → build the installer with the fast script → the user installs and verifies locally → commit**. Do not run full gates, headless checks, smoke tests, or test suites.

### Daily fast path (default and only recommended path)

1. YAML, preset, or config-only changes: no compilation needed.
2. After changing client TS/TSX: follow the minimal-steps table in [AGENTS.md](../AGENTS.md) and compile only the affected part (usually `pnpm run build:lib:client`; add `pnpm run build:web` only when `packages/client/web` or `apps/web` changed).
3. From the repository root, run the fast packaging script:

```sh
bash scripts/guncat-fast-package.sh
```

The script reuses the existing cache under `apps/desktop/.desktop-build/targets/win-x64`: sync built changes → rewrite the `desktop-runtime.json` hash manifest → invoke electron-builder directly (about 2–3 minutes; no `package-target.ts` full build gates/checks) → copy to `release/Guncat-Work-9.0.0-setup.exe` → set Medium integrity → print size and SHA-256. See the detailed steps, environment variables, and known pitfalls in [AGENTS.md](../AGENTS.md).

### Artifact and delivery

- Artifact directory: `apps/desktop/.desktop-build/targets/win-x64/unsigned-artifacts/`.
- Local delivery copy: `release/Guncat-Work-9.0.0-setup.exe` (`release/` is in `.gitignore` and must not be committed).
- **File integrity label:** run the installer from a normal Medium-integrity location. If the repository or build directory was created under a low-integrity agent sandbox, `release/` and the installer inherit `Low Mandatory Level`; Windows then runs the installer at Low integrity, so it cannot write the default `%LOCALAPPDATA%\\Programs\\Guncat Work` folder or HKCU. Before delivery run `icacls release /setintegritylevel "(OI)(CI)M"` and `icacls release\\Guncat-Work-9.0.0-setup.exe /setintegritylevel M`, and confirm `icacls` no longer reports `Low Mandatory Level`.
- The script supplies the unsigned environment: application ID `com.guncat.work`; it does not read `.env.windows`, requires no signing credentials, update origin, or mandatory-update policy, and writes no release completion record.
- **Do not run** `pnpm run package:desktop:win:x64:unsigned` or `package-target.ts` in the default flow: they rebuild all host/client libraries and run build gates plus isolated runtime checks, which is wasteful for self-use distribution. Only do a full preparation when the cache is missing or dependencies changed, and only after the user agrees.
- When packaging fails, read the script error and the logs under `apps/desktop/.desktop-build/targets/win-x64/`, fix the cause, and repackage. Do not mask the failure with repeated full builds. Never report an unrun check as passed.

### Focused commands for troubleshooting (not daily workflow; do not run by default)

- `pnpm --dir apps/desktop run test:installer`: installer-specific tests; requires matching build artifacts and a Windows environment.
- `pnpm run dev:web` / `pnpm run dev:desktop`: troubleshooting only; does not produce an installer.
- `pnpm dsh web`: troubleshooting only, starts the Web UI from existing built artifacts.

## Installer flow (Windows local)

1. Quit any running Guncat Work, older DeepSeek Harness desktop app, and processes holding the install directory or the `dsh` port.
2. If the machine has a failed or broken old test build (including an earlier DeepSeek Harness desktop app), uninstall the old version first through Windows Settings → Apps. Keep `~/.dsh` user data unless a clean environment is required.
3. Run `release/Guncat-Work-9.0.0-setup.exe` and follow the wizard to install into the default `%LOCALAPPDATA%\Programs\Guncat Work` folder (no administrator rights needed). If the unsigned build triggers a SmartScreen warning, choose More info → Run anyway. If the file carries a network-origin mark, run `Unblock-File release\Guncat-Work-9.0.0-setup.exe` first.
4. After installation, launch Guncat Work and perform the minimal launch check below.
5. Verified on this machine (2026-12-28): both GUI installation from `release/` and silent `/S` installation completed with exit code 0, created `Guncat Work.exe` 9.0.0 under the default folder, and wrote Start Menu/Desktop shortcuts plus the HKCU uninstall entry.

The installer no longer relies on false-negative `TempFileName`/disk-space probes. Because NSIS `CreateDirectory` sets the error flag even when it succeeds, staging now verifies the folder with `FileExists`. After uninstall, `Uninstall Guncat Work.exe` may remain briefly before removing itself; if a reinstall reports a non-empty folder, wait a moment or delete that folder manually.

### User-side local acceptance (the assistant must not replace it with headless/automated validation)

1. The welcome/sign-in window appears with the Guncat Work title and brand.
2. Sign in with a DeepSeek account, or configure a model API key on the welcome page, and enter the main UI.
3. The sidebar, empty home, and About Guncat Work menu show the Guncat Work name and icon, with no DeepSeek Harness display branding.
4. Create a session with the `interactive` preset: send a short ordinary question and confirm a normal text reply; send a question asking for an interface or form and confirm that OpenUI renders and responds normally when the model emits an `openui-lang` fence.
5. Quit and relaunch once; confirm the session remains and onboarding does not repeat.

The user installs and verifies these items after quitting the currently running Guncat Work. The assistant only fixes, packages, and reports honestly; do not start headless browsers, diagnostic web servers, smoke scripts, or test suites on the user's behalf. If installation or launch fails, record the actual error and the matching log paths, then decide whether the cause is the installer, packaging, or runtime.

Installer and packaging locations: `apps/desktop/installer/` (NSIS scripts, icons, localized copy), `apps/desktop/scripts/electron-builder-config.mjs`, `apps/desktop/scripts/package-target.ts`, `apps/desktop/scripts/prepare-dsh.ts`, `apps/desktop/scripts/desktop-package-environment.mjs`, `apps/desktop/scripts/smoke-runtime.ts`, `apps/desktop/scripts/desktop-build-paths.mjs`, and `apps/desktop/src/locale.ts`.

## Intentionally retained

- DeepSeek account sign-in and sign-out, model providers, and DeepSeek model names remain (sign-in requires a DeepSeek account).
- Internal `@deepseek-ai/dsh-*` package names, the `dsh` CLI command, the `dsh://` protocol, the `.dsh` data directory, and `DSH_*` environment variables remain to keep the runtime, plugin ecosystem, and existing user data working.
- Upstream capabilities such as sessions, tools, permissions, sandboxing, plugins, Skills, and Office remain.

## Known limits

- The Windows local installer is an unsigned test/self-use artifact and triggers SmartScreen. Public distribution requires a branded release certificate and your own update source (online updates are currently disabled).
- Online updates, the mandatory-update policy, the Check for Updates menu, and the update group/badge/channel in Settings are disabled. New versions require manual installation of a new package; do not add these settings back to the unsigned flow.
- Guncat Work and the older DeepSeek Harness desktop app keep the same Electron `userData` directory (`%APPDATA%\@deepseek-ai\dsh-desktop`) and single-instance lock to preserve sign-in state and sessions. Close the old DeepSeek Harness desktop app before launching Guncat Work; otherwise the new launch forwards to the running old instance and exits immediately. Do not run both desktop apps at once.
- Assistant like feedback, the `/feedback` command, the account menu feedback item, product telemetry, and DeepSeek chat import are hidden. The upstream guide at `docs/user/guide/deepseek-chat-import.md` remains for reference with a note at the top that the entry is hidden.
- Interactive rendering depends on the assistant emitting an `openui-lang` fence. Whether a full interface appears is up to the model following the prompt; ordinary short questions may still be text. OpenUI form state stays only in the current browser's localStorage and does not enter the session log; clearing site data resets form values.
- Brand cleanup covers app-facing display, root README/AGENTS, SAFETY/CONTRIBUTING, and display in the main user docs. Internal `@deepseek-ai/dsh-*` package names, the `dsh` CLI, the `dsh://` protocol, the `.dsh` data directory, `DSH_*` environment variables, the `deepseek-harness` executable name, the DeepSeek Platform page opened after sign-in, model provider names, and upstream technical docs (`docs/architecture*`, `docs/development*`, `docs/testing*`, `docs/AGENTS.md`, and others) may still show DeepSeek / DeepSeek Harness. These are retained for compatibility and upstream attribution and are not leftover brand-cleanup targets.
- `docs/user/guide/desktop-uninstall-cleanup.md` and its cleanup scripts still record uninstall paths for the upstream application ID (`com.deepseek.dsh`). This branch uses application ID `com.guncat.work`; for actual uninstall behavior, follow Windows Settings → Apps and the installer. The script paths need a separate task to verify and update.
- The menu copy in `docs/user/guide/computer-use-mcp.md` now says Guncat Work, but its screenshots still show the old upstream UI.
- macOS/Linux packaging and signing flows still use upstream scripts and are not verified on this machine for this branch. The old PC main branch and `backup/pre-9.0.0-rollback` remain untouched.
- Older desktop apps and test builds keep upstream local data directories (`~/.dsh`, and so on). If an upgrade misbehaves, uninstall the old version, back up `~/.dsh`, and retry.

<a id="upstream-sync-impact"></a>

## Upstream sync impact (read before merging upstream)

- **Brand and copy**: `packages/client/ui-guncat-brand` (new plugin), `packages/client/ui-interactive` (new plugin), `apps/desktop/installer/assets/brand*.png`, `apps/web/public`, `apps/desktop/resources`, `apps/desktop/src/locale.ts`, `packages/client/locale/src/locales/*.ts`, and `packages/client/ui-agent-preset/src/client/{locales,guide-locales}.ts` now show Guncat Work; the `DSH` display copy in Settings is replaced by Guncat Work (internal names such as `$DSH_HOME` remain).
- **Hidden entries and disabled plugins**: `packages/bundle/web-app/cordis.patch.yml` disables `desktop-product-telemetry`, `product-analytics`, `message-feedback`, `ui-message-feedback`, `deepseek-chat-import`, `session-log-deepseek`, `session-telemetry-otel`, `ui-settings-session-log`, `action-cards`, `client-ui-action-cards`, `creation-recommendations`, `client-ui-creation-recommendations`, `plugin-recommendations`, and `client-ui-plugin-recommendations`; keep these disabled rows when merging upstream instead of restoring upstream defaults.
- **Mode names and order**: `packages/bundle/web-app/presets/*.patch.yml` and `packages/bundle/sdk-preset/presets/*.patch.yml` hide `preset-chat` (`disabled: true`); `preset-interactive` uses `order: 0`, and official modes are ordered `standard:1`, `minimal:2`, `ptc:3`, `cordis:4`. Display names live in `packages/client/ui-agent-preset/src/client/locales.ts` (Work mode - Standard / Minimal / PTC / Creator, Interactive mode); preset ids are unchanged. The custom `OPS (PTC)` mode in the user profile is outside this repository and untouched.
- **OpenUI runtime dependencies**: `packages/client/web/src/platform.ts` and `seed.ts` add `zod/v4` and `zod/v4/core` to the browser module table so `ui-interactive` can use OpenUI without inlining zod (inlining pulls in `node:process`/`node:path`/`node:url` and breaks plugin import). Keep these subpaths if the platform module list is reordered upstream.
- **Installer and packaging**: `apps/desktop/installer/path.nsh` drops the false-negative `TempFileName`/disk-space probes; `apps/desktop/scripts/installer-directories.nsh` verifies the staging folder with `FileExists` (NSIS `CreateDirectory` may set the error flag even on success); Windows build-compatibility changes in `apps/desktop/scripts/electron-builder-config.mjs`, `package-target.ts`, `prepare-dsh.ts`, and `app-cast`; `apps/desktop/installer/assets/brand*.png` are fixed at 600×196 / 1200×392.
- **Workflow and docs**: display cleanup and installation notes in `AGENTS.md`, `README*.md`, `SAFETY*.md`, `CONTRIBUTING*.md`, `docs/guncat-work-9.0.0*.md`, and `docs/user/`; upstream technical docs (`docs/architecture*`, `docs/testing*`, and others) are untouched.
- **Merge procedure**: merge upstream first, then replay the Guncat Work fork changes listed above; never overwrite these diverged files with upstream versions wholesale; after each upstream upgrade, repackage and perform one real local install following `docs/guncat-work-9.0.0*.md`.