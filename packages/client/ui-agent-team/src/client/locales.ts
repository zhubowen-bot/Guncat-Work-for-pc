/** Agent teamwork Web dictionaries. */

/** Locale namespace owned by the Agent teamwork Web UI. */
export const NS = 'agent-team'

/** Simplified Chinese dictionary and key source. */
export const zh = {
  'command.title': '智能体团队协作',
  'command.running': '执行中',
  'command.done': '已完成',
  'command.failed': '执行失败',
  'command.failedReason': '执行失败：{reason}',
  'mode.label': '开启智能体团队协作',
  'mode.on': '开启',
  'mode.off': '关闭',
  'mode.description': '通过共享任务板协调多个智能体的分工与进度，复杂任务表现更佳，token 开销也相应更高。',
  'mode.failed': '无法确认智能体团队协作设置已保存，请重试：{message}',
  'mode.defaultFailed': '本次会话已切换，无法确认新会话的默认值是否已保存',
  'disable.title': '确认关闭智能体团队协作？',
  'disable.description': '对话过程中关闭智能体团队协作，将停止共享任务工具和团队协调指令。',
  'disable.warning': '关闭后可能影响缓存复用、增加后续 token 用量与开销，并影响当前任务的协作效果。',
  'disable.cancel': '取消',
  'disable.confirm': '确认关闭',
  'disable.close': '关闭',
  failure: '任务记录无效：{message}',
  tasks: '共享任务',
  owner: '负责人',
  unowned: '未分配',
  'hover.owner': '负责人：{name}',
  blocked: '被依赖阻塞',
  'status.pending': '待处理',
  'status.in_progress': '进行中',
  'status.completed': '已完成',
} satisfies Record<string, string>

/** Agent teamwork locale key union. */
export type TeamKey = keyof typeof zh

