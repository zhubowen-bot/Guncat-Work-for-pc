
/** Keys shared by every dictionary. */
export type ActionCardKey = keyof typeof zh

/** Chinese card frame, fallback and settings copy. */
export const zh = {
  expandBrief: '展开', collapseBrief: '收起',
  dismiss: '暂不需要', dismissed: '已忽略',
  unavailable: '暂时无法执行，请到插件页面查看',
  transport: '暂时无法确认结果，请重新连接并查看卡片状态后再重试',
  'settings.title': '个性化推荐',
  'settings.description': '针对你对 DSH 的个性化需求，在回答下方展示推荐卡片',
  'settings.details': '想要能长期使用的页面或小工具时，提议新增个性化页面，点击创建后在后台生成；问到本应用怎么做某件事或缺少某项能力时，推荐对应的内置插件，点击启用后开启。',
  'settings.detailsLabel': '个性化推荐说明',
  'settings.error': '保存失败，请重试',
}

