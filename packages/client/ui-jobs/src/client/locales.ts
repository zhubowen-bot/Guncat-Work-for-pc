/** `job` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'job'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'list.aria': '后台任务',
  'hover.title.bash': 'Bash 任务',
  'hover.title.pwsh': 'PowerShell 任务',
  'hover.title.other': '{kind} 任务',
  'status.running': '运行中',
  'status.stopping': '正在停止',
  'status.completed': '已完成',
  'status.killed': '已取消',
  'status.failed': '已失败',
  'output.gap': '……较早的输出已丢弃……',
  'output.error': '实时输出流中断：{error}',
  'terminal.signal': '信号 {signal}',
  'terminal.exitCode': '退出码 {code}',
  'terminal.noExitCode': '未正常退出',
  'terminal.commandLine': '命令第 {n} 行',
  'terminal.running': '运行中',
  'terminal.failed': '已失败',
  'terminal.done': '已完成',
  'terminal.copy': '复制',
  'terminal.copied': '已复制',
  'terminal.noOutput': '（无输出）',
  'terminal.collapse': '收起',
  'terminal.collapseAria': '收起输出',
  'terminal.expand': '展开其余 {n} 行',
  'terminal.expandAria': '展开被折叠的 {n} 行输出',
} as const

/** Key domain of the `job` namespace (zh is the source of truth). */
export type JobKey = keyof typeof zh

