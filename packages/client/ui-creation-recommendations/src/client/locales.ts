
/** Keys shared by both dictionaries. */
export type RecommendationKey = keyof typeof zh

/** Chinese creation and recovery copy. */
export const zh = {
  heading: '个性化页面', location: '添加到',
  creationInfo: '创建方式与 token 消耗',
  creationMethod: '用创造模式制作新页面，可随时移除',
  creationCost: '创建可能耗时较长，并消耗大量 token',
  creationBackground: '点击「创建」后在后台运行，你可以继续聊天',
  initialContent: '预填内容', expandContent: '展开内容', collapseContent: '收起内容',
  'sidebar-right': '右侧栏', page: '会话 Tab', 'sidebar-left': '全局页面', custom: '自行撰写',
  'sidebar-rightHint': '在当前会话旁查看',
  pageHint: '与「对话」「轨迹」并列',
  'sidebar-leftHint': '从左侧入口打开',
  customHint: '描述你希望放在哪里',
  customLabel: '你希望放在哪里？',
  customPlaceholder: '例如：在左侧加一个入口，打开全屏日历',
  create: '创建', starting: '开始创建…', dismiss: '暂不需要', retry: '重新创建', undo: '撤销',
  restore: '恢复', restoring: '恢复中…',
  dismissed: '已忽略', creating: '正在后台创建',
  cancel: '取消创建', cancelling: '正在取消…', installing: '正在安装…',
  sourceRetained: '撤销后，源码仍保留在原工作区的 .dsh-created-plugins/ 文件夹中',
  installed: '已安装', kept: '已保留', removed: '已移除',
  failed: '创建失败，可重试', interrupted: '创建中断，可重试',
  unconfirmed: '结果待确认，请重试',
  'invalid-location': '请选择位置，或填写不超过 1,000 字的位置说明',
  'restart-required': '变更已保存，重启 DSH 后生效',
  overridden: '其他配置覆盖了本次变更', cancelled: '已取消',
  applicationFailed: '上一步更改未生效，请到插件页查看',
  applicationCancelled: '上一步更改已取消',
  transport: '暂时无法确认结果，请重新连接并查看卡片状态后再重试',
  unknown: '这条推荐已不可用', unavailable: '暂时无法执行，请到插件页面查看',
  'access-denied': '当前连接没有修改插件的权限',
  'not-live-root': '请打开原会话后使用这张卡片',
  closing: '创建插件正在停止，请等待重新加载后再试',
  'read-only': '当前会话为只读模式，创建页面需要切换权限预设',
  'source-missing': '页面文件已不在，需要重新提案',
}

