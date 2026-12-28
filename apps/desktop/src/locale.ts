/** Typed shell copy for every shipped language owned by the Electron shell. */


export const zh = {
  cliCommandMenu: '管理 dsh 命令…',
  cliCommandTitle: '管理 dsh 命令',
  cliCommandAppImage: 'AppImage：{path}\n\n移动或重命名 AppImage 后，请从新位置启动一次应用。',
  cliCommandImageConflict: '无法安装 dsh 命令',
  cliCommandMoveImage: '当前 AppImage 占用了命令的安装位置 ~/.local/bin/dsh。请将 AppImage 移至其他位置或重命名，然后重新打开应用。',
  cliCommandRegistration: '应用启动入口不可用，无法安装或修复 dsh 命令。',
  cliCommandRestoreEntry: '请重新启动应用后重试。',
  cliCommandEntryOccupied: '启动入口被占用，请检查 {path}。',
  cliCommandPathHint: '如果找不到 dsh，请将 ~/.local/bin 加入 PATH。',
  cliCommandLocation: '安装位置：{path}',
  cliCommandSelected: '当前 dsh 命令：{path}',
  cliCommandTarget: '当前启动器目标：{path}',
  cliCommandShadowed: '另一个 dsh 的优先级更高。请调整 PATH 顺序，或使用上方安装位置的完整路径运行。',
  cliCommandSelectionUnknown: '无法确认 shell 中的命令。别名或另一个 dsh 安装可能具有更高优先级。',
  cliCommandInstalled: 'dsh 命令已安装。',
  cliCommandNotInstalled: '将 dsh 命令添加到终端。',
  cliCommandBroken: 'dsh 命令需要修复。',
  cliCommandInstall: '安装',
  cliCommandRepair: '修复',
  cliCommandRemove: '移除',
  cliCommandClose: '关闭',
  cliCommandSwitch: '切换到此应用提供的 dsh 命令？',
  cliCommandPreserve: '现有命令会被保留，不会修改其他安装或 shell 启动文件。',
  cliCommandContinue: '继续',
  cliCommandInstallApp: '请先将 Desktop 安装到“应用程序”文件夹，再管理 dsh 命令。',
  cliCommandUpdating: '正在安装更新。请在安装完成后管理命令。',
  cliCommandNewTerminal: '打开新终端并运行 dsh --version。',
  cliCommandRemoved: '已移除 dsh 命令注册。',
  cliCommandPreviousRestored: '已恢复之前的启动器。',
  cliCommandOtherKept: '其他命令安装保持不变。',
  cliCommandBackupKept: '之前的启动器保留在：{path}',
  cliCommandChanged: '对话框打开期间命令或 PATH 已改变。请重新打开“管理 dsh 命令”检查当前状态。',
  cliCommandOwnershipError: '命令注册或备份已改变，未移除无关命令。',
  cliCommandFailed: '无法更新命令。请检查应用是否已安装、目标位置是否可写，然后重试。',
  application: '应用',
  fileMenu: '文件',
  minimizeWindow: '最小化',
  toggleMaximize: '最大化或还原',
  closeWindow: '关闭',
  closePage: '关闭页面或窗口',
  aboutMenu: '关于 Guncat Work',
  settingsMenu: '设置…',
  aboutProduct: 'Guncat Work',
  aboutVersion: '版本 V{version}',
  hideApplication: '隐藏 Guncat Work',
  hideOtherApplications: '隐藏其他',
  showAllApplications: '显示全部',
  substitutionsMenu: '替换',
  speechMenu: '语音',
  quitApplication: '退出 Guncat Work',
  openApplication: '打开 Guncat Work',
  quit: '退出',
  cancel: '取消',
  quitTitle: '退出 Guncat Work？',
  quitActiveTasks: '当前正在运行的任务将会中断',
  quitScheduledTasks: '应用关闭期间，定时任务不会运行',
  quitActiveAndScheduledTasks: '当前正在运行的任务将会中断，且应用关闭期间，定时任务不会运行',
  backgroundNoticeBody: '正在运行的任务不会中断，可在系统托盘中重新打开窗口',
  backgroundNoticeConfirm: '确认',
  edit: '编辑',
  menuBar: '应用菜单',
  delete: '删除',
  undo: '撤销',
  redo: '重做',
  cut: '剪切',
  copy: '复制',
  paste: '粘贴',
  selectAll: '全选',
  startupFailed: 'Guncat Work 无法使用',
  fatalSummary: '应用无法启动或已意外停止。',
  startupAddressInUse: '有其他正在运行的 Guncat Work（如其他 dsh web、桌面端），无法同时启动，请退出其他正在运行的 Guncat Work 后重启。',
  diagnosticTruncated: '… 错误详情已截短。',
  reportWrittenTo: '诊断报告：{path}',
  getDiagnosticReport: '获取诊断报告',
  reportPending: '诊断报告仍在保存，可点击“获取诊断报告”再次检查。',
  reportUnavailable: '诊断报告未能保存，反馈问题时可提供此窗口的截图。',
  reportShareHint: '已打开报告位置，请将选中的文件附在支持工单中。',
  reportRevealFailed: '无法打开报告位置，请通过下方路径查找文件。',
  startupReinstallAdvice: '如果应用文件缺失或损坏，请关闭应用并重新安装。任务数据存储在独立位置。',
  exitApplication: '退出',
  restartApplication: '重启',
  recoveryOperationFailed: '恢复操作失败',
  disableThirdPartyPlugins: '禁用第三方插件、备份 profile patch 并重启',
  credentialsInvalidSummary: '已保存的凭据文件无效，应用无法启动。',
  credentialsFile: '文件：{path}',
  credentialsReason: '原因：{reason}',
  credentialsReasonSyntax: '第 {line} 行第 {column} 列附近有语法错误',
  credentialsReasonVersion: '文件版本不是当前应用支持的版本，可能由更新的版本写入',
  credentialsReasonEntry: '{section} 中的条目 {key} 不合规',
  credentialsReasonEntryAt: '{section} 中第 {line} 行的条目名称不合规',
  credentialsReasonContent: '内容不符合凭据文件的格式',
  credentialsRecoveryAdvice: '可以重置凭据后重新配置；也可以退出应用，修正该文件后再打开。任务数据不受影响。',
  showCredentialsFile: '显示凭据文件',
  credentialsRevealFailed: '无法打开文件位置，请通过下方路径查找文件。',
  resetCredentials: '重置并重启',
  resetCredentialsTitle: '重置凭据',
  resetCredentialsQuestion: '重置已保存的凭据并重启？',
  resetCredentialsDetail: '原文件会改名为以 {name}.bak- 开头的备份文件，保留在原文件夹，不会被删除。\n\n重启后需要重新登录账号，并重新填写各模型服务的 API Key。\n\n任务、会话和其他设置不受影响。',
  resetCredentialsConfirm: '确认',
  retryCredentialsReset: '重试',
  welcomeTitle: 'Guncat Work',
  welcomeBrand: 'Guncat Work',
  welcomeTaglineBefore: '欢迎使用 ',
  welcomeTaglineBrand: 'Guncat Work',
  welcomeTaglineAfter: '',
  welcomeDescription: '组装无限可能，共探智能上限',
  welcomeAuthStarting: '正在打开登录…',
  welcomeAuthWaiting: '没有自动打开浏览器？',
  welcomeAuthWaitingDescription: '复制登录链接，用浏览器手动打开完成登录',
  welcomeAuthExchanging: '正在完成登录…',
  welcomeAuthExpired: '登录已超时',
  welcomeAuthExpiredDescription: '请重新登录后继续操作',
  welcomeAuthFailed: '登录未完成，请重试。',
  welcomeAuthCopyLink: '复制登录链接',
  welcomeAuthCopied: '已复制',
  welcomeAuthCopyFailed: '复制失败，请重试',
  welcomeAuthCancel: '取消',
  welcomeAuthRetry: '重新登录',
  welcomeSignIn: '登录',
  welcomeApiKey: '添加 API Key',
  welcomeKeyTitle: '添加一个 API Key 开始使用',
  welcomeKeyDescription: '配置 DeepSeek 官方模型，即可开始使用',
  welcomeKeyPlaceholder: '输入 API 密钥',
  welcomeKeySave: '保存并继续',
  welcomeKeyLater: '稍后配置',
  welcomeKeyBack: '返回登录',
  welcomeSessionExpired: '登录信息已失效，请重新登录',
  welcomeCredentialsReset: '凭据已重置，请重新登录或添加 API Key',
  welcomeKeyBlank: '请输入 API 密钥。',
  welcomeKeyInvalid: '请仅输入 API 密钥，不要包含引号、空格或环境变量赋值。',
  welcomeKeyFailed: '无法保存 API 密钥，请重试。',
  welcomeContinueFailed: '无法打开工作区，请重试。',
  checkUpdatesMenu: '检查更新…',
  reloadPageMenu: '刷新页面',
  toggleDevToolsMenu: '开发者工具',
  restartAppHostMenu: '重启应用与 Host',
  updateConfigurationFailed: '更新配置无法应用。请修正配置文件并重启，或在设置中选择更新渠道。',
  updateConfigurationRead: '配置文件异常，更新已暂停',
  updateConfigurationFormat: '配置文件异常，更新已暂停',
  updateConfigurationChannel: '配置文件异常，更新已暂停',
  updateConfigurationCleanup: '更新已暂停：无法清理旧更新，请重启应用',
  updateReloadSettings: '重新读取配置',
  updateConfigurationDetails: '查看配置',
  updateShowSettingsFile: '显示配置文件',
  updateCheckFailedTitle: '更新检查失败',
  updateCheckFailed: '检查更新失败，请稍后重试。',
  updateDownloadFailed: '下载更新失败，请重试。',
  updateDownloadSpaceFailed: '磁盘空间不足，无法下载更新。请释放空间后重试。',
  updateDownloadPermissionFailed: '无法写入更新文件，请检查目录权限后重试。',
  updateDownloadBusyFailed: '更新文件正被占用，请关闭占用它的程序后重试。',
  updateInstallFailed: '安装更新失败，请稍后重试。',
  updateCheckNetworkFailed: '检查更新失败，请检查网络连接后重试。',
  updateDownloadNetworkFailed: '下载更新失败，请检查网络连接后重试。',
  updateInstallNetworkFailed: '安装更新失败，请检查网络连接后重试。',
  unknownError: '未知错误',
  updateCheckTitle: '检查更新',
  updateCurrentDetail: '当前版本：{version}',
  updateCurrent: '已是最新版本',
  updateChecking: '正在检查更新…',
  updateDownload: '下载更新',
  updateDownloadedTitle: '新版本 {version} 已准备就绪',
  updateDownloadedDetail: '更新期间应用将暂时关闭，完成后会自动打开。',
  updateDownloadedDetailWindows: '更新期间应用将暂时关闭，完成后会自动打开。\n\n更新可能需要一些时间，请耐心等待，期间请勿重复启动应用。',
  updateClose: '关闭',
  updateAcknowledge: '确定',
  updateLater: '稍后更新',
  updateDownloadInProgress: '正在下载更新',
  updateDownloadDetail: '更新正在后台下载，你可以继续使用应用。',
  updateDownloading: '正在下载 {percent}%…',
  updateVerifying: '正在校验更新文件…',
  updateInstalling: '正在准备重启…',
  updateRetry: '重试更新',
  updateActiveTasks: '存在进行中的会话',
  updateActiveTasksDetail: '更新将中断进行中的会话并重启应用，是否继续？',
  updateStopTasks: '中断会话并更新',
  updateBackgroundTasks: '有未停止的后台任务',
  updateBackgroundTasksDetail: '更新将停止后台任务并重启应用，是否继续？',
  updateContinue: '继续更新',
  updateTasksUnavailable: '无法确认任务状态，请在工作区就绪后重试更新。',
  updateFullscreenTimeout: '无法退出全屏，请退出全屏后重试更新',
  updateStopFailed: '未能安全停止任务，更新尚未安装，请稍后重试。',
  updateTechnicalDetails: '查看技术详情',
  updateTitle: 'Guncat Work 更新',
  updateAvailable: '发现新版本 {version}',
  updateDetail: '下载完成后，可安装并重启应用。',
  installAndRestart: '安装并重启',
  later: '稍后',
  updateFailedTitle: '更新失败',
  mandatoryTitle: '请更新后继续使用',
  mandatoryDetail: '当前版本已停止支持，请更新后继续使用。确认安装并重启前，进行中的任务会继续运行。',
  mandatoryUnavailable: '暂时无法检查更新要求，请稍后重试。',
  policyLoginTitle: '登录测试环境',
  policyLoginRequired: '此测试版需要先通过飞书登录，才能检查更新要求。登录不会下载或安装更新。',
  policyLogin: '通过飞书登录',
  policyLoginFailed: '飞书登录未完成，请重试。',
  policyLoginLoading: '正在加载登录页面…',
  mandatoryNoRelease: '暂未找到适用的更新，请重新检查或联系支持人员。',
  mandatoryRefresh: '重新检查',
  mandatoryPage: '前往官网下载',
  mandatoryCopy: '复制下载链接',
  mandatoryPageFailed: '无法打开官网下载页面，请复制链接后在浏览器中打开。',
  mandatoryViewDownload: '打开下载页面',
  mandatoryViewPageFailed: '无法打开下载页面，请重试',
  mandatoryActionFailed: '操作失败，请重试。完成更新后才能继续使用应用。',
  mandatoryReady: '更新已准备就绪',
  mandatoryVersion: '新版本：{version}',
  mandatoryReadyDetail: '更新期间应用将暂时关闭，完成后会自动打开。',
  mandatoryDeferred: '进行中的任务会继续运行。请完成更新后再操作应用。',
  mandatoryContinue: '继续更新',
  mandatoryInspecting: '正在检查任务状态…',
  mandatoryStopping: '正在停止任务…',
  mandatoryRestarting: '应用即将重启，请稍候。',
  mandatoryDownloadFailed: '更新文件下载或准备失败，请重试。',
  mandatoryInstallFailed: '更新尚未安装，请重新检查任务后重试。',
  mandatoryOpenHelp: '页面未打开？',
  mandatoryReopen: '重新前往官网下载',
  mandatoryCopied: '链接已复制',
  mandatoryCopyFailed: '复制失败，请手动选择并复制下方链接。',
  mandatoryAddress: '下载链接',
  mandatoryNotification: '返回应用确认安装并重启。',
} as const

/** Every Desktop locale supplies the complete Chinese key set. */
export type DesktopMessages = { readonly [Key in keyof typeof zh]: string }







const dictionaries = { zh }

/** Locale payload exposed to the Desktop-owned renderer. */
export interface DesktopLocale {
  readonly id: 'zh-CN'
  readonly messages: DesktopMessages
}

/** Resolve Electron's locale to one shipped Desktop dictionary. */
export function resolveDesktopLocale(_locale: string): DesktopLocale {
  return { id: 'zh-CN', messages: zh }
}

/**
 * Choose a built-in dictionary from the shared preference, then ordered OS languages.
 * @param preference - explicit locale.preference, or null when no language was selected.
 * @param languages - operating-system languages in preference order.
 * @returns the supported dictionary, falling back to English.
 */
export function resolveDesktopStartupLocale(preference: string | null, languages: readonly string[]): DesktopLocale {
  const selected = preference?.toLowerCase()
  if (selected !== undefined && Object.hasOwn(dictionaries, selected)) return resolveDesktopLocale(selected)
  for (const language of languages) {
    const primary = language.toLowerCase().split('-')[0]
    if (primary !== undefined && Object.hasOwn(dictionaries, primary)) return resolveDesktopLocale(primary)
  }
  return resolveDesktopLocale('zh')
}

/** Replace named placeholders in one locale-owned message. */
export function formatDesktopMessage(
  message: string,
  values: Readonly<Record<string, string>>,
): string {
  return message.replaceAll(/\{([^{}]+)\}/gu, (placeholder, key: string) => values[key] ?? placeholder)
}

/**
 * Select localized copy for an ordinary downloaded-update confirmation.
 * @param messages - Selected Desktop dictionary.
 * @param version - Prepared update version, including any prerelease suffix.
 * @param platform - Operating system presenting the confirmation.
 * @returns The versioned title and installation guidance.
 */
export function desktopUpdateReadyConfirmation(
  messages: DesktopMessages,
  version: string,
  platform: string,
): { message: string; detail: string } {
  return {
    message: formatDesktopMessage(messages.updateDownloadedTitle, { version }),
    detail: platform === 'win32' ? messages.updateDownloadedDetailWindows : messages.updateDownloadedDetail,
  }
}

/**
 * @param messages - Shell translations shared by both update prompts.
 * @param work - Host inspection result, with sessions taking precedence.
 * @returns The interruption warning, or undefined for the normal restart prompt.
 */
export function desktopUpdateWarning(messages: DesktopMessages, work: 'session' | 'background' | null) {
  if (work === null) return undefined
  if (work === 'background') {
    return { message: messages.updateBackgroundTasks, detail: messages.updateBackgroundTasksDetail, primary: messages.updateContinue }
  }
  return { message: messages.updateActiveTasks, detail: messages.updateActiveTasksDetail, primary: messages.updateStopTasks }
}
