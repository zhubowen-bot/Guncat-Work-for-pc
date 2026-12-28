/**
 * Copy of the sidebar header action "Add a folder on another machine" and its flow, of the host's mark in the New
 * Session workspace control, and of the Session panel's execution-host row.
 */

/** Dictionary namespace owned by this plugin. */
export const NS = 'execHost'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Copy of the header action and its flow, the workspace control's mark, and the Session panel row. */
    execHost: ExecHostLocaleKey
  }
}

/** Simplified Chinese dictionary and key source of truth. */
export const zh = {
  label: '本机',
  tipLocal: '工具调用在本机运行',
  tipHost: '工具调用在 {host} 的 {cwd} 运行。此窗口的文件树、终端和差异显示本机上的一个空文件夹',
  tipStale: '工具调用在 {handle} 的 {cwd} 运行。该机器已不可用',
  markLabel: '在 {host} 上运行',
  unreachable: '无法连接 {host}。请确认它正在运行且可访问',
  connectTitle: '正在连接 {host}',
  connectFailedTitle: '无法连接到 {host}',
  connectWaiting: '正在建立连接',
  connectHint: '首次连接会在该机器上准备运行环境，可能需要一段时间',
  connectRetry: '重试',
  cancel: '取消',
  connectLogTitle: '连接日志',
  logWrap: '自动换行',
  logUnwrap: '取消自动换行',
  logCopy: '复制',
  logCopied: '复制成功',
  connectFailedBody: '请检查该机器是否可用，然后重试',
  'stage.connect': '连接该机器',
  'stage.platform': '检测远程环境',
  'stage.node': '准备 Node.js',
  'stage.daemon': '安装执行服务',
  'stage.ripgrep': '配置搜索工具',
  'stage.start': '启动执行服务',
  missingDirectory: '{path} 不存在或不是文件夹。请输入其他路径',
  nodeNotFound: '在 {host} 上未找到 Node.js。请安装受支持的 Node.js 版本，或将该机器的 node 选项指向可执行文件',
  nodeUnsupported: '{host} 上的 Node.js 版本不受支持。请安装受支持的版本，或将该机器的 node 选项指向其他可执行文件',
  nodeBootstrapFailed: '在 {host} 上安装 Node.js 失败。请检查 bootstrap.node.version 和 bootstrap.node.sources，设置 bootstrap.node.file 提供本地可执行文件，或将该机器的 node 选项指向其上已安装的 Node.js',
  sshDependencyMissing: '缺少 SSH 或 Node.js 依赖项。请检查本机的 OpenSSH 客户端和 {host} 上的 Node.js 安装',
  sshHostKeyUntrusted: '{host} 的 SSH 主机密钥不受信任。请验证该密钥，再将其添加到 known_hosts 或配置 hostKeys',
  daemonIncompatible: '{host} 上的守护进程不兼容。请升级 Harness 或该守护进程，使两端使用兼容版本，或改用其他守护进程路径',
  bootstrapFailed: '守护进程未能在 {host} 上安装或启动。请检查 SSH 连接和守护进程路径的访问权限，并确认其所在文件夹可写',
  directoryReadFailed: '无法读取 {host} 上的 {path}。请检查该机器是否可达以及该文件夹是否可读',
  hostReadFailed: '无法读取 {host} 上的主文件夹。请检查该机器是否可达以及该文件夹是否可读',
  flowTitle: '添加其他机器上的文件夹',
  flowDescription: '选择文件夹所在的机器',
  flowRetry: '选择机器以重试',
  browserTitle: '选择 {host} 上的文件夹',
  close: '关闭',
  hostUnavailable: '无法使用 {host}。该机器已不可用',
  workspaceFailed: '无法将 {host} 上的 {path} 添加为工作区。请确认该机器仍可用，然后重试',
  workspaceLocalFailed: '无法在本机为 {host} 上的 {path} 创建工作区文件夹。请确认应用可以写入其数据文件夹，然后重试',
  browserMissing: '此页面没有文件夹浏览器，无法在这里选择文件夹',
}

/** Every key this plugin translates. */
export type ExecHostLocaleKey = keyof typeof zh

