/**
 * `sidebarRight` namespace dictionaries.
 *
 * Everything a user reads in this column is here, including the strings handed
 * to the docking kit — the kit renders no copy of its own, so its whole
 * vocabulary is this package's to own and translate.
 */

/** Simplified Chinese dictionary and key-set source of truth. */
export const zh = {
  'menu.close': '关闭',
  'menu.closeOthers': '关闭其他标签页',
  'menu.closeRight': '关闭右侧标签页',
  'command.close': '关闭当前页面／窗口',
  'command.refresh': '刷新当前页面',
  'command.noRefresh': '当前页面不支持刷新',
  'command.toggle': '展开／收起右侧栏',
  'command.fullscreen': '面板全屏／退出全屏',
  'command.noSession': '请先选择会话',
  'command.noFocus': '请先聚焦右侧面板',
  'command.stale': '页面已切换，请重新聚焦',
  'command.collapsed': '请先展开右侧栏',
  'command.float': '浮动面板不支持此操作',
  'command.empty': '请先打开页面',
  'command.budget': '已达两格上限',
  'command.width': '栏宽不足，拖宽侧边栏后再分栏',
  'chrome.expand': '打开侧边栏',
  'chrome.expandAria': '打开右侧边栏',
  'chrome.collapse': '收起侧边栏',
  'chrome.collapseAria': '收起右侧边栏',
  'chrome.toFullscreen': '全屏',
  'chrome.exitFullscreen': '退出全屏',
  'dock.emptyPane': '空面板',
  'dock.splitPane': '分栏',
  'dock.splitPaneDisabled': '已达两格上限',
  'dock.splitPaneNarrow': '栏宽不足，拖宽侧边栏后再分栏',
  'dock.closeTab': '关闭',
  'dock.addTab': '新标签页',
  'dock.dockFloat': '收回到侧边栏',
  'dock.closeFloat': '关闭',
  'dock.drop.center': '移到这里',
  'dock.drop.left': '左分栏',
  'dock.drop.right': '右分栏',
  'dock.drop.top': '上分栏',
  'dock.drop.bottom': '下分栏',
  'tab.guide.title': '开始',
  'tab.guide.more': '更多工具',
  'tab.unavailable': '这类内容还没有可用的查看方式。',
} satisfies Record<string, string>

/** Right-Sidebar dictionary key union. */
export type SidebarRightKey = keyof typeof zh

