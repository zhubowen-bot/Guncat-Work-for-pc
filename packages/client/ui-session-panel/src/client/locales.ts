/** `sessionPanel` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'sessionPanel'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'panel.name': '会话面板',
  'toggle.show': '显示会话面板',
  'toggle.hide': '隐藏会话面板',
  'toggle.unavailable': '切换到「对话」视图后可显示会话面板',
  'section.environment': '环境',
  'project.label': '主目录',
  'project.actions': '主目录操作',
  'project.more': '主目录 {name}，另有 {count} 个目录',
  'project.moreUnavailable': '主目录 {name}，另有 {count} 个目录，其中 {unavailable} 个不可用',
  'folder.label': '目录',
  'folder.actions': '{name} 操作',
  'project.unavailable': '主目录不可用',
  'folder.unavailable': '目录不可用',
  'folder.unavailableTag': '不可用',
  'environment.label': '工作区环境',
  'project.edit': '编辑工作区',
  'island.separator': '，',
  'island.part': '{title} {count}',
  'activity.badge.total': '共 {count} 项',
  'activity.status.running': '运行中',
  'activity.status.attention': '需要处理',
  'activity.status.waiting': '等待中',
  'activity.status.done': '已完成',
  'activity.status.failed': '失败',
  'activity.status.canceled': '已取消',
  'activity.status.inactive': '未运行',
  'activity.fold.more': '展开',
  'activity.fold.less': '收起',
  'activity.fold.name': '{label}（{section}）',
  'activity.stop': '停止',
  'activity.stop.aria': '停止 {label}',
  'activity.stop.confirm': '再次点击停止',
  'activity.stop.stopping': '正在停止',
  'activity.stop.failed': '无法停止',
  'activity.duration.seconds': '{seconds}秒',
  'activity.duration.minutes': '{minutes}分{seconds}秒',
  'activity.duration.hours': '{hours}小时{minutes}分',
  'activity.duration.days': '{days}天{hours}小时',
  'activity.relative.now': '刚刚',
  'activity.relative.minutes': '{n}分钟前',
  'activity.relative.hours': '{n}小时前',
  'activity.relative.days': '{n}天前',
  'activity.relative.months': '{n}个月前',
  'activity.relative.years': '{n}年前',
  'activity.tokens.thousand': '{value}K',
  'activity.tokens.million': '{value}M',
  'activity.tokens.total': '{value} tok',
} as const

/** Every key of the `sessionPanel` namespace. */
export type SessionPanelKey = keyof typeof zh

