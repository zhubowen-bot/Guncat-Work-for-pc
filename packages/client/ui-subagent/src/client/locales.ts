/** `subagent` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'subagent'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'section.title': '子智能体',
  'duration.seconds': '{seconds}秒',
  'duration.minutes': '{minutes}分{seconds}秒',
  'duration.hours': '{hours}小时{minutes}分{seconds}秒',
  'duration.days': '{days}天',
  'duration.daysHours': '{days}天{hours}小时',
  'duration.months': '约{months}个月',
  'duration.monthsDays': '约{months}个月{days}天',
  'duration.years': '约{years}年',
  'duration.yearsMonths': '约{years}年{months}个月',
  'duration.exactDays': '{days}天{hours}小时{minutes}分{seconds}秒',
  'tokens.thousand': '{value}K',
  'tokens.million': '{value}M',
  'tokens.total': '{value} tok',
  'hover.name': '名称：{name}',
  'hover.from': '来自：{path}',
  'loading.label': '正在加载子智能体…',
  'load.idle': '尚未加载子智能体',
  'load.error': '无法加载子智能体',
  'retry': '重试',
  'mode.external': '外部任务',
  'mode.oneShot': '一次性',
  'mode.continuable': '可继续',
  'mode.unknown': '模式未知',
  'readonly.unknown.body': '读取子会话后才能确定是否可继续。',
  'activity.running': '正在运行',
  'activity.completed': '已完成',
  'activity.inactive': '当前未运行',
  'branch.collapse': '收起 {label} 的下级子智能体',
  'branch.expand': '展开 {label} 的下级子智能体',
  'switcher.aria': '切换子智能体：{title}',
  'tree.aria': '子智能体会话',
  'open.sidebar': '在侧边栏打开',
  'open.sidebar.aria': '在侧边栏打开 {label}',
  'sidebar.chat': '聊天',
  'readonly.oneShot.title': '一次性子智能体记录',
  'readonly.title': '此子智能体暂时只读',
  'readonly.oneShot.body': '一次性任务不支持后续消息，可在这里查看完整执行记录。',
} as const

/** Key domain of the `subagent` namespace (zh is the source of truth). */
export type SubagentKey = keyof typeof zh

