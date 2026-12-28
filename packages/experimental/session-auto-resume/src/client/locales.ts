/** `sessionAutoResume` namespace dictionaries for the Session recovery card. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'sessionAutoResume'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'panel.label': '会话恢复',
  'ask.heading.one': '{count} 个会话因重启中断',
  'ask.heading.other': '{count} 个会话因重启中断',
  'ask.hint.settled': '继续时会告知模型发生过重启',
  'ask.hint.unsettled': '上次启动后很快就退出了，因此没有自动继续会话。请选择要继续的会话',
  'ask.resume': '继续所选（{count}）',
  'ask.selectAll': '全选',
  'ask.bulkHint': '会话较多，只能全部继续或全部不继续',
  'ask.resumeAll': '全部继续',
  'ask.dismiss': '全部不继续',
  'progress.running': '正在继续会话 {done}/{total}',
  'progress.done.one': '已继续 {count} 个会话',
  'progress.done.other': '已继续 {count} 个会话',
  'progress.partial': '已继续 {resumed}/{total} 个会话，{failed} 个失败',
  'progress.close': '关闭',
  'earlier.title': '{time} 重启后的恢复',
  'status.queued': '等待中',
  'status.resuming': '正在继续',
  'status.resumed': '已继续',
  'status.failed': '继续失败',
  'failure.session/agent-busy': '会话正忙，请稍后再继续',
  'failure.session/writer-held': '另一个应用实例正在使用此会话',
  'failure.SESSION_AUTO_RESUME_UNFLUSHED': '继续消息可能未保存',
  'failure.other': '无法继续：{message}',
  'session.untitled': '未命名会话',
  'session.open': '打开会话：{title}',
} satisfies Record<string, string>

/** The namespace key union. */
export type SessionAutoResumeKey = keyof typeof zh

