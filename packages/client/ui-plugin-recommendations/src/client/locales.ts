/** Typed product copy for recommendation cards. */
export const zh = {
  official: '官方插件',
  dismiss: '暂不需要',
  detailsFor: '查看详情：{title}',
  'version-error': '插件与当前 DSH 版本不兼容，请更新 DSH 后重试。',
  'management-error': '无法启用插件，请打开详情检查错误后重试。',
  enable: '启用',
  working: '正在处理…',
  'restart-required': '已保存，重启 DSH 后生效',
  enableFailedToast: '启用失败',
  installFailedToast: '安装失败',
  dismissFailedToast: '操作失败，请稍后重试',
  failed: '启用失败。可重试或在插件页检查。',
  retry: '重试启用',
  unconfirmed: '无法确认插件是否已启用，可重试确认',
  retryLookup: '重试',
  unavailable: '当前无法启用，请在插件页检查',
  unknown: '找不到这条推荐',
  'access-denied': '没有修改此配置的权限',
  'not-live-root': '请在原会话中操作这条推荐',
  closing: '服务正在重载，请稍后重试',
  transport: '无法确认操作结果，请刷新后重试',
  install: '安装并启用',
  installing: '正在安装…',
  connect: '连接账号',
  'builds-blocked': '以下包声明了安装脚本，pnpm 默认不运行。允许后，脚本会以你的权限在本机运行，授权保存在当前 profile，之后不再询问。只在信任这些包时允许。',
  approveBuilds: '允许这些脚本并重试',
  'install-failed': '安装失败。可重试，或在「插件」页的「连接器」里安装。',
} satisfies Record<string, string>

/** Keys shared by every card dictionary. */
export type RecommendationKey = keyof typeof zh

