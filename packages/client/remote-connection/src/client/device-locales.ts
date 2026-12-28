/** Device directory, presence and sign-out messages in Remote connection settings. */
const zh = {
  title: '设备管理',
  list: '设备列表',
  order: '已确认的当前设备排在首位，其余按最近登录时间排列，无记录的设备排在最后',
  loading: '正在加载设备列表',
  loadFailed: '无法加载设备列表',
  reload: '重新加载',
  current: '当前设备',
  phone: '移动设备',
  desktop: '桌面客户端',
  browser: '浏览器',
  unknownDevice: '未知设备',
  browserOnPlatform: '{platform} 上的 {browser}',
  kindOnPlatform: '{platform} {kind}',
  recent: '最近登录',
  live: '在线',
  pairing: '配对中',
  waitingForConnection: '等待连接',
  disconnected: '离线',
  unknownPresence: '连接状态未知',
  logout: '退出登录',
  'confirm.logout': '退出 {name} 的登录？',
  'impact.logout': '退出成功后，需要重新登录才能在该设备上访问',
  actionFor: '{action}：{name}',
  'logout.completed': '已退出 {name} 的相关登录',
  'logout.partial': '{name} 的部分登录已退出，其他登录未能确认',
  'logout.failed': '未能完成 {name} 的退出登录',
  'logout.unknown': '无法确认 {name} 的退出结果',
  'logout.not-found': '{name} 已不在设备列表中',
  'logout.in-progress': '{name} 正在退出登录',
  'logout.no-known-issuer': '未找到 {name} 的相关登录',
  'logout.unsupported': '{name} 不支持远程退出登录',
  'logout.current-device': '请在另一台设备上退出 {name} 的登录',
  'logout.device-required': '识别出当前浏览器后才能退出 {name} 的登录',
}

/** Device management in Remote connection settings. */
type DeviceLocaleKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Device management in Remote connection settings. */
    remoteDevices: DeviceLocaleKey
  }
}

/** Dictionaries for the device section's locale registration. */
export const deviceLocales = { zh }
