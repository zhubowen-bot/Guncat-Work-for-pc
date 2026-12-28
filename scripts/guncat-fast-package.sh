#!/usr/bin/env bash
# Guncat Work 最简打包（Windows x64 自用）：复用已有缓存，只同步已编译产物、重封运行时清单、直接 electron-builder。
# 不跑 package-target.ts / 构建门禁 / 无头 / 冒烟 / 测试。用法：bash scripts/guncat-fast-package.sh [--prepare-only]
set -euo pipefail

MODE="${1:-package}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGED="$ROOT/apps/desktop/.desktop-build/targets/win-x64/dsh"
ART_DIR="$ROOT/apps/desktop/.desktop-build/targets/win-x64/unsigned-artifacts"
RELEASE="$ROOT/release/Guncat-Work-9.0.0-setup.exe"

NODE_BIN_DIR="${GUNCAT_NODE_BIN_DIR:-/c/Users/a1519/AppData/Local/Programs/DeepSeek Harness/resources/runtime/primary-runtime/dependencies/node/bin}"
PNPM_CJS="${GUNCAT_PNPM_CJS:-/c/Users/a1519/AppData/Local/Programs/DeepSeek Harness/resources/runtime/primary-runtime/dependencies/pnpm/bin/pnpm.cjs}"
PWSH_DIR="${GUNCAT_PWSH_DIR:-/c/Users/a1519/Documents/GitHub/.guncat-9-assets/pwsh}"
DOTNET_DIR="${GUNCAT_DOTNET_DIR:-/c/Users/a1519/.dotnet}"
NODE="$NODE_BIN_DIR/node.exe"
[ -x "$NODE" ] || { echo "找不到 node: $NODE（用 GUNCAT_NODE_BIN_DIR 覆盖）" >&2; exit 2; }
[ -f "$PNPM_CJS" ] || { echo "找不到 pnpm.cjs: $PNPM_CJS（用 GUNCAT_PNPM_CJS 覆盖）" >&2; exit 2; }
[ -d "$STAGED" ] || { echo "缺少已准备好的运行时缓存 $STAGED；不要静默从头全量构建，先告知用户。" >&2; exit 2; }
[ -f "$ROOT/apps/desktop/lib/types/runtime-tree.js" ] || { echo "缺少 apps/desktop/lib/types/runtime-tree.js；先编译 desktop 壳。" >&2; exit 2; }
mkdir -p "$ROOT/apps/desktop/.desktop-build/tmp-fast-bin" "$ROOT/apps/desktop/.desktop-build/tmp-electron"

# electron-builder 通过 PowerShell 调 pnpm；PATH 没有 pnpm 会回退到极慢的手动遍历。生成包装放 PATH 最前。
SHIM_DIR="$ROOT/apps/desktop/.desktop-build/tmp-fast-bin"
WINDIR="$(cygpath -w "$NODE" 2>/dev/null || echo 'C:\Users\a1519\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\node\bin\node.exe')"
WPNPM="$(cygpath -w "$PNPM_CJS" 2>/dev/null || echo 'C:\Users\a1519\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.cjs')"
printf '@echo off\r\n"%s" "%s" %%*\r\n' "$WINDIR" "$WPNPM" > "$SHIM_DIR/pnpm.cmd"
export PATH="$SHIM_DIR:$PWSH_DIR:$DOTNET_DIR:/c/Program Files/Git/cmd:$NODE_BIN_DIR:$PATH"

sync_dir() {
  local src="$1" dst="$2"
  [ -d "$src" ] || { echo "缺少已编译目录 $src；先按 AGENTS.md 只编译受影响部分。" >&2; exit 2; }
  [ -d "$dst" ] || { echo "缺少缓存目标 $dst；不要静默从头全量构建，先告知用户。" >&2; exit 2; }
  cp -a "$src"/. "$dst"/
}

echo "[1/4] 同步已编译产物到打包缓存..."
for pkg in ui-interactive ui-guncat-brand ui-agent-preset ui-settings-models locale; do
  sync_dir "$ROOT/packages/client/$pkg/lib" "$STAGED/node_modules/@deepseek-ai/dsh-client-$pkg/lib"
done
sync_dir "$ROOT/apps/web/dist" "$STAGED/node_modules/@deepseek-ai/dsh-web-frontend/dist"
cp -f "$ROOT/packages/bundle/web-app/cordis.patch.yml" "$STAGED/node_modules/@deepseek-ai/dsh-web-app/cordis.patch.yml"
cp -a "$ROOT/packages/bundle/web-app/presets"/. "$STAGED/node_modules/@deepseek-ai/dsh-web-app/presets/"
if [ -d "$STAGED/node_modules/@deepseek-ai/dsh-sdk-preset" ]; then
  cp -a "$ROOT/packages/bundle/sdk-preset/presets"/. "$STAGED/node_modules/@deepseek-ai/dsh-sdk-preset/presets/"
fi

echo "[2/4] 重封运行时哈希清单（afterPack 会校验全部文件）..."
GUNCAT_ROOT="$ROOT" "$NODE" --input-type=module -e '
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const root = process.env.GUNCAT_ROOT;
const tree = await import(pathToFileURL(root + "/apps/desktop/lib/types/runtime-tree.js").href);
const staged = root + "/apps/desktop/.desktop-build/targets/win-x64/dsh";
const old = JSON.parse(readFileSync(staged + "/desktop-runtime.json", "utf8"));
const v = await tree.writeDesktopRuntimeAsync(staged, old.release, old.sharedPackages.map(e => e.name), { platform: "win32", arch: "x64" });
console.log("resealed files=" + v.files.length);
'

if [ "$MODE" = "--prepare-only" ]; then
  echo "prepare-only 完成：已同步并重封哈希，未生成安装包。"
  exit 0
fi

echo "[3/4] electron-builder 直接出安装包（不跑 package-target 全量门禁）..."
export DSH_DESKTOP_APP_ID="${DSH_DESKTOP_APP_ID:-com.guncat.work}"
export DSH_DESKTOP_TARGET_PLATFORM=win32
export DSH_DESKTOP_TARGET_ARCH=x64
export DSH_DESKTOP_UNSIGNED=1
export DSH_DESKTOP_WINDOWS_COMPRESSION_LEVEL="${DSH_DESKTOP_WINDOWS_COMPRESSION_LEVEL:-0}"
export ELECTRON_BUILDER_COMPRESSION_LEVEL="${ELECTRON_BUILDER_COMPRESSION_LEVEL:-0}"
export DSH_DESKTOP_WINDOWS_PACK_CONCURRENCY="${DSH_DESKTOP_WINDOWS_PACK_CONCURRENCY:-8}"
export ELECTRON_BUILDER_7Z_FILTER=BCJ
export CSC_IDENTITY_AUTO_DISCOVERY=false
export TEMP="$ROOT/apps/desktop/.desktop-build/tmp-electron" TMP="$TEMP"
EB="$(cd "$ROOT/apps/desktop" && "$NODE" -e "console.log(require.resolve('electron-builder/cli.js'))")"
( cd "$ROOT/apps/desktop" && "$NODE" "$EB" --config electron-builder.config.mjs --win --x64 --publish never )

echo "[4/4] 复制到 release、设置 Medium 完整性、计算 SHA-256..."
ART="$(ls -t "$ART_DIR"/deepseek-harness-*-win-x64-unsigned.exe 2>/dev/null | head -1 || true)"
[ -f "$ART" ] || { echo "未找到安装包产物：$ART_DIR" >&2; exit 2; }
mkdir -p "$ROOT/release"
cp -f "$ART" "$RELEASE"
cd "$ROOT"
MSYS2_ARG_CONV_EXCL='*' icacls.exe release /setintegritylevel '(OI)(CI)M' >/dev/null
MSYS2_ARG_CONV_EXCL='*' icacls.exe 'release\Guncat-Work-9.0.0-setup.exe' /setintegritylevel M >/dev/null
ls -lh "$RELEASE"
sha256sum "$RELEASE"
MSYS2_ARG_CONV_EXCL='*' icacls.exe 'release\Guncat-Work-9.0.0-setup.exe' | grep -i 'Mandatory' || true
echo "完成。未做无头/冒烟/测试/真机安装——由用户退出当前 Guncat Work 后自行运行安装包验收。"
