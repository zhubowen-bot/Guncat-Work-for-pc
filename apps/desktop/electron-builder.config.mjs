import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { join, relative, sep } from 'node:path'
import { readInstallerLocales, renderInstallerStrings } from './scripts/installer-locales.mjs'
import { officePackageDirectories } from '../../scripts/libreoffice-packages.mjs'
import { installWindowsDirectoryInstaller } from './scripts/windows-directory-installer.mjs'

const appRoot = fileURLToPath(new URL('.', import.meta.url))
const targetRoot = join(appRoot, '.desktop-build', 'targets', 'win-x64')
const dshRoot = join(targetRoot, 'dsh')
const runtimeRoot = join(targetRoot, 'runtime')
const electronDist = join(targetRoot, 'electron')
const installerUi = join(targetRoot, 'installer-ui')
const outputDir = join(targetRoot, 'unsigned-artifacts')
const version = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')).version
const appId = 'com.guncat.work'
const addons = ['shared-texture-hop', 'shared-texture-ingress', 'frame-forwarding']

// Adapt the pinned NSIS template so the installer stages complete directories.
installWindowsDirectoryInstaller()

/** Minimal Windows x64 unsigned NSIS packaging configuration. */
export default {
  appId,
  protocols: [{ name: 'Guncat Work', schemes: ['dsh'] }],
  extraMetadata: { dshDesktopAppId: appId, dshDesktopUpdateChannel: 'stable' },
  productName: 'Guncat Work',
  copyright: 'Copyright © Guncat Work',
  artifactName: 'Guncat-Work-${version}-setup.${ext}',
  directories: { output: outputDir },
  asar: true,
  npmRebuild: false,
  electronDist,
  electronFuses: { runAsNode: true },
  beforeBuild: async () => {
    await promisify(execFile)('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
      fileURLToPath(new URL('./scripts/prepare-windows-installer.ps1', import.meta.url)),
      '-OutputDirectory', installerUi], { windowsHide: true })
    await import('node:fs/promises').then(fs => fs.writeFile(join(installerUi, 'strings.nsh'), renderInstallerStrings(readInstallerLocales()), 'utf8'))
    // Main and preload bundles inline their runtime dependencies; skip node_modules collection.
    return false
  },
  files: [
    'lib/main.js',
    'lib/operation-report-worker.js',
    'lib/welcome/**/*',
    'lib/preload-app.cjs',
    'lib/preload-mandatory.cjs',
    'lib/preload-platform-account.cjs',
    'lib/preload-update-dialog.cjs',
    'lib/preload-welcome.cjs',
    ...addons.map(name => `lib/native/win32-x64/${name}.node`),
    'lib/native/win32-x64/frame-forwarding.json',
    'lib/native/win32-x64/frame-forwarding.LICENSE',
    'native/shared-texture/win-delay-load.LICENSE',
    'renderer/**/*',
    'package.json',
    '!node_modules/**/*.{js,cjs,mjs,ts,cts,mts,css}.map',
    '!node_modules/**/*.tsbuildinfo',
    { from: dshRoot, to: 'dsh', filter: ['**/*'] },
    { from: join(dshRoot, 'node_modules'), to: 'dsh/node_modules', filter: ['**/*'] },
  ],
  asarUnpack: [
    'lib/native/win32-x64/frame-forwarding.json',
    '**/*.{node,dylib,dll,so,exe,pyd}',
    '**/spawn-helper',
    '**/@vscode/ripgrep-*/bin/rg',
    '**/node_modules/@deepseek-ai/libreoffice-kit-win32-x64/**/*',
    '**/node_modules/@deepseek-ai/dsh-cua-windows/native/bin/**/*',
    '**/node_modules/@deepseek-ai/dsh-cua-animations/native/bin/**/*',
  ],
  extraResources: [
    { from: runtimeRoot, to: 'runtime' },
    { from: join(appRoot, 'resources', 'icon-windows.png'), to: 'icon.png' },
    { from: join(appRoot, 'resources', 'tray-windows.ico'), to: 'tray.ico' },
  ],
  beforePack: async context => {
    const office = await officePackageDirectories(dshRoot, { platform: 'win32', arch: 'x64' })
    const patterns = office.map(directory => `**/${relative(dshRoot, directory).split(sep).join('/')}/**/*`)
    const existing = context.packager.config.asarUnpack ?? []
    context.packager.config.asarUnpack = [...(typeof existing === 'string' ? [existing] : existing), ...patterns]
  },
  win: {
    icon: join(appRoot, 'resources', 'icon-windows.png'),
    forceCodeSigning: false,
    target: ['nsis'],
  },
  nsis: {
    uninstallDisplayName: '${productName}',
    installerSidebar: join(installerUi, 'uninstaller-sidebar.bmp'),
    uninstallerSidebar: join(installerUi, 'uninstaller-sidebar.bmp'),
    include: fileURLToPath(new URL('./scripts/installer.nsh', import.meta.url)),
    oneClick: false,
    perMachine: false,
    allowElevation: false,
    allowToChangeInstallationDirectory: false,
    installerLanguages: readInstallerLocales().map(locale => locale.id),
    differentialPackage: false,
  },
  detectUpdateChannel: false,
  publish: null,
}
