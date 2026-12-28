/** Localized labels of the Slot inspector and its DOM tools. */

export const NS = 'slotInspector' as const

/** Chinese labels. */
export const zh = {
  'tab.title': '插槽',
  'tree.label': 'Slot 树',
  'tree.empty': '没有 Slot',
  'tree.expand': '展开',
  'tree.collapse': '收起',
  'tree.factory': 'Factory',
  'tree.resize': '调整树与属性面板宽度',
  'tree.registeredShort': '注册',
  'tree.instancesShort': '实例',
  'tree.registeredTitle': '已注册项：{count}',
  'tree.instancesTitle': '实例：{count}',
  'action.pick': '在页面中选择 Slot',
  'action.boxes': '显示全部 Slot 边框',
  'action.reveal': '定位并高亮该 DOM 实例',
  'picker.instructions': '在页面上移动并点击选择 Slot；Esc 取消',
  'status.notMounted': '这个 Slot 当前没有渲染到页面',
  'details.title': '属性',
  'details.empty': '在树或页面中选择一个 Slot 或 Factory 查看属性。',
  'details.declaration': '声明',
  'details.dom': 'DOM',
  'details.kind': '类型',
  'details.scope': '作用域',
  'details.declaredBy': '声明者',
  'details.registrant': '注册者',
  'details.children': '子 Slot',
  'details.occupants': '占用项',
  'details.noOccupants': '没有注册项',
  'details.notRendered': '没有渲染出的 DOM 实例',
  'details.active': '生效',
  'details.shadowed': '被遮蔽',
  'details.order': '顺序',
  'details.priority': '优先级',
  'details.slot': 'Slot',
  'details.factory': 'Factory',
  'details.id': 'ID',
  'details.key': '键',
  'details.plugin': '插件',
  'details.ownerModule': '渲染来源',
  'details.module': '模块',
  'details.renderProps': '渲染 Props',
  'details.entry': '注册项',
  'details.noEntry': '没有渲染出的注册项',
  'details.runtimeUnavailable': '无法读取这个 DOM 实例的运行时数据',
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Copy owned by the Slot inspector tab. */
    slotInspector: keyof typeof zh
  }
}
