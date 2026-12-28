#!/usr/bin/env bash
# Guncat Work 最简打包（Windows x64 自用）：复用已有缓存，同步已编译产物，直接 electron-builder 出包。
# 不重封哈希清单、不校验哈希、不跑冒烟/测试。用法：bash scripts/guncat-fast-package.sh
set -euo pipefail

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
[ -d "$STAGED" ] || { echo "缺少已准备好的运行时缓存 $STAGED；先告知用户，不要静默从头全量构建。" >&2; exit 2; }
mkdir -p "$ROOT/apps/desktop/.desktop-build/tmp-fast-bin" "$ROOT/apps/desktop/.desktop-build/tmp-electron"

# electron-builder 通过 PowerShell 调 pnpm；PATH 没有 pnpm 会回退到极慢的手动遍历。
SHIM_DIR="$ROOT/apps/desktop/.desktop-build/tmp-fast-bin"
WINDIR="$(cygpath -w "$NODE" 2>/dev/null || echo 'C:\\Users\\a1519\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\runtime\\primary-runtime\\dependencies\\node\\bin\\node.exe')"
WPNPM="$(cygpath -w "$PNPM_CJS" 2>/dev/null || echo 'C:\\Users\\a1519\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\runtime\\primary-runtime\\dependencies\\pnpm\\bin\\pnpm.cjs')"
printf '@echo off\r\n"%s" "%s" %%*\r\n' "$WINDIR" "$WPNPM" > "$SHIM_DIR/pnpm.cmd"
export PATH="$SHIM_DIR:$PWSH_DIR:$DOTNET_DIR:/c/Program Files/Git/cmd:$NODE_BIN_DIR:$PATH"

echo "[1/3] 同步已编译产物到打包缓存..."
export GUNCAT_ROOT="$ROOT" GUNCAT_STAGED="$STAGED"
SYNC_PAIRS="$("$NODE" --input-type=module -e '
import { readdirSync, readFileSync, existsSync } from "node:fs";
const root = process.env.GUNCAT_ROOT, staged = process.env.GUNCAT_STAGED;
const pairs = [];
for (const category of readdirSync(root + "/packages")) {
  const categoryDir = root + "/packages/" + category;
  let names;
  try { names = readdirSync(categoryDir); } catch { continue; }
  for (const name of names) {
    const packageDir = categoryDir + "/" + name;
    const manifest = packageDir + "/package.json";
    const lib = packageDir + "/lib";
    if (!existsSync(manifest) || !existsSync(lib)) continue;
    let pkg;
    try { pkg = JSON.parse(readFileSync(manifest, "utf8")); } catch { continue; }
    if (typeof pkg.name !== "string" || !pkg.name.startsWith("@deepseek-ai/")) continue;
    const target = staged + "/node_modules/" + pkg.name + "/lib";
    const client = existsSync(lib + "/client.js");
    const host = pkg.name === "@deepseek-ai/dsh-app-boot" || pkg.name === "@deepseek-ai/dsh-plugin-manager";
    if (existsSync(target) && (client || host)) pairs.push(lib + "\t" + target);
  }
}
process.stdout.write(pairs.join("\n"));
')"
while IFS=$'\t' read -r src dst; do
  [ -n "$src" ] || continue
  cp -a "$src"/. "$dst"/
done <<< "$SYNC_PAIRS"
sync_dir() {
  local src="$1" dst="$2"
  [ -d "$src" ] || { echo "缺少已编译目录 $src；先编译对应部分。" >&2; exit 2; }
  [ -d "$dst" ] || { echo "缺少缓存目标 $dst。" >&2; exit 2; }
  cp -a "$src"/. "$dst"/
}
sync_dir "$ROOT/apps/web/dist" "$STAGED/node_modules/@deepseek-ai/dsh-web-frontend/dist"
cp -f "$ROOT/packages/bundle/web-app/cordis.patch.yml" "$STAGED/node_modules/@deepseek-ai/dsh-web-app/cordis.patch.yml"
cp -a "$ROOT/packages/bundle/web-app/presets"/. "$STAGED/node_modules/@deepseek-ai/dsh-web-app/presets/"
if [ -d "$STAGED/node_modules/@deepseek-ai/dsh-sdk-preset" ]; then
  cp -a "$ROOT/packages/bundle/sdk-preset/presets"/. "$STAGED/node_modules/@deepseek-ai/dsh-sdk-preset/presets/"
fi
# 只保留中文 locale 资源，清掉缓存里的其他语言。
find "$STAGED/node_modules/@deepseek-ai" -path '*/locale/*.json' ! -name 'zh.json' -delete 2>/dev/null || true

echo "[2/3] electron-builder 直接出安装包..."
export ELECTRON_BUILDER_COMPRESSION_LEVEL="${ELECTRON_BUILDER_COMPRESSION_LEVEL:-5}"
export ELECTRON_BUILDER_7Z_FILTER=BCJ
export CSC_IDENTITY_AUTO_DISCOVERY=false
export TEMP="$ROOT/apps/desktop/.desktop-build/tmp-electron" TMP="$TEMP"
EB="$(cd "$ROOT/apps/desktop" && "$NODE" -e "console.log(require.resolve('electron-builder/cli.js'))")"
( cd "$ROOT/apps/desktop" && "$NODE" "$EB" --config electron-builder.config.mjs --win --x64 --publish never )

echo "[3/3] 复制到 release 并设置 Medium 完整性..."
ART="$(ls -t "$ART_DIR"/Guncat-Work-*-setup.exe 2>/dev/null | head -1 || true)"
[ -f "$ART" ] || { echo "未找到安装包产物：$ART_DIR" >&2; exit 2; }
mkdir -p "$ROOT/release"
cp -f "$ART" "$RELEASE"
cd "$ROOT"
MSYS2_ARG_CONV_EXCL='*' icacls.exe release /setintegritylevel '(OI)(CI)M' >/dev/null
MSYS2_ARG_CONV_EXCL='*' icacls.exe 'release\\Guncat-Work-9.0.0-setup.exe' /setintegritylevel M >/dev/null
ls -lh "$RELEASE"
MSYS2_ARG_CONV_EXCL='*' icacls.exe 'release\\Guncat-Work-9.0.0-setup.exe' | grep -i 'Mandatory' || true
echo "完成。未做哈希校验/冒烟/测试——由用户退出当前 Guncat Work 后自行运行安装包验收。"
