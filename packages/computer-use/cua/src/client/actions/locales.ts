/** Product copy for Computer Use action rows in the conversation. */
import type { CuaActionKind } from './action-model.ts'

/** Locale namespace of the action row. */
export const NS = 'cuaActions'

/**
 * Keys shared by every dictionary. `action.*` names a call in the verb's base
 * form, so one label reads correctly while the call runs and after it
 * completes, fails, or is stopped. `scroll.*` states a direction and a line
 * count, in the `one` form for a single line. `detail.quoted` wraps literal
 * text in the language's quotation marks, and `detail.pair` joins the
 * vertical and horizontal parts of a diagonal scroll.
 */
export type CuaActionLocaleKey =
  | 'row.title' | 'row.preparing' | 'row.running' | 'row.failed' | 'row.failedWith' | 'row.stopped'
  | 'row.input' | 'row.output' | 'row.inspect' | 'row.imageSize'
  | 'detail.quoted' | 'detail.pair'
  | `scroll.${'up' | 'down' | 'left' | 'right'}.${'one' | 'other'}`
  | `action.${CuaActionKind}`

type Dictionary = Record<CuaActionLocaleKey, string>

/** Chinese action-row dictionary. */
export const zh: Dictionary = {
  'row.title': '电脑操作',
  'row.preparing': '正在准备电脑操作',
  'row.running': '运行中',
  'row.failed': '失败',
  'row.failedWith': '失败：{reason}',
  'row.stopped': '已停止',
  'row.input': '输入',
  'row.output': '输出',
  'row.inspect': '查看',
  'row.imageSize': '{width}x{height}px，{bytes} 字节',
  'detail.quoted': '“{text}”',
  'detail.pair': '{first}，{second}',
  'scroll.up.one': '向上 {count} 行',
  'scroll.up.other': '向上 {count} 行',
  'scroll.down.one': '向下 {count} 行',
  'scroll.down.other': '向下 {count} 行',
  'scroll.left.one': '向左 {count} 行',
  'scroll.left.other': '向左 {count} 行',
  'scroll.right.one': '向右 {count} 行',
  'scroll.right.other': '向右 {count} 行',
  'action.getCapabilities': '检查电脑访问状态',
  'action.listApps': '列出应用',
  'action.findApps': '搜索应用',
  'action.getApp': '选择应用',
  'action.launchApp': '启动应用',
  'action.activate': '激活应用',
  'action.show': '显示窗口',
  'action.listWindows': '列出窗口',
  'action.getState': '读取窗口内容',
  'action.listActions': '列出元素操作',
  'action.getActionSchema': '查看操作参数',
  'action.performAction': '执行操作',
  'action.mouseMove': '移动指针',
  'action.click': '点击',
  'action.doubleClick': '双击',
  'action.rightClick': '右键点击',
  'action.mouseDown': '按下鼠标按键',
  'action.mouseUp': '松开鼠标按键',
  'action.setValue': '设置值',
  'action.selectText': '选中文本',
  'action.typeText': '输入文本',
  'action.paste': '粘贴文本',
  'action.pressKey': '按键',
  'action.keyDown': '按住按键',
  'action.keyUp': '松开按键',
  'action.scroll': '滚动',
  'action.drag': '拖动',
  'action.screenshot': '截图',
  'action.middleClick': '中键点击',
  'action.rightDoubleClick': '右键双击',
  'action.middleDoubleClick': '中键双击',
  'action.rightDrag': '右键拖动',
  'action.middleDrag': '中键拖动',
  'action.rightMouseDown': '按下鼠标右键',
  'action.rightMouseUp': '松开鼠标右键',
  'action.middleMouseDown': '按下鼠标中键',
  'action.middleMouseUp': '松开鼠标中键',
  'action.clickAndHold': '点击并按住',
  'action.doubleClickAndHold': '双击并按住',
  'action.rightClickAndHold': '右键点击并按住',
  'action.middleClickAndHold': '中键点击并按住',
  'action.rightDoubleClickAndHold': '右键双击并按住',
  'action.middleDoubleClickAndHold': '中键双击并按住',
  'action.findAllApps': '列出所有应用',
  'action.getAppState': '读取应用内容',
  'action.getStateChanges': '读取窗口变化',
  'action.getAppStateChanges': '读取应用变化',
  'action.placeCursorBefore': '将光标移到文本前',
  'action.placeCursorAfter': '将光标移到文本后',
}

