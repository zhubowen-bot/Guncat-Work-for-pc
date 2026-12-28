/** Localized copy for the floating Host CPU capture launcher. */
export const zh = {
  launcher: 'NodeJS 诊断与 Host CPU 采样',
  launcherUnread: 'NodeJS 诊断与 Host CPU 采样，{count} 条未查看',
  heading: '卡顿采样',
  empty: '暂无卡顿采样',
  loading: '正在读取采样',
  failed: '无法读取采样',
  refresh: '刷新',
  openPanel: '打开 NodeJS 诊断',
  capturedAt: '{date} {time}',
  date: '{year}年{month}月{day}日',
  time: '{hour}:{minute}:{second}',
  milliseconds: '毫秒',
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Host CPU capture launcher copy. */
    inspectorLauncher: keyof typeof zh
  }
}

