/** Copy for the Remote connection settings section. */
import * as pairing from './pairing-locales.ts'


/** Typed keys for all panel content and accessible names. */
export type RemoteConnectionLocaleKey = keyof typeof zh

/** Simplified Chinese dictionary. */
export const zh = {
  ...pairing.zh,
  title: '远程连接',
  qrTitle: '二维码登录',
  addressTitle: '访问地址',
  addressDescription: '通过以下方式，在其他设备上登录并使用 Guncat Work。',
  copyLink: '复制链接',
  linkWarningTitle: '请勿公开分享登录链接',
  linkWarning: '此链接包含登录凭据，能访问此地址的人可凭链接登录，请仅发送给自己的设备，勿公开分享；重启服务后链接失效',
  linkCopied: '链接已复制',
  copyFailed: '无法复制登录链接，请检查剪贴板权限后重试',
  generate: '生成二维码',
  regenerate: '重新生成',
  cancel: '取消',
  retry: '重试',
  qr: '一次性登录二维码',
  warningTitle: '请勿分享登录二维码',
  warning: '二维码使用或过期前，持有它的人都可以登录，请勿传播',
  httpWarning: 'HTTP 会明文传输登录凭据，请仅在可信网络中使用',
  expires: '{seconds} 秒后过期',
  used: '二维码已使用，请在手机上确认是否已登录',
  expired: '二维码已过期，请生成新二维码登录',
  replaced: '此二维码已被替换，请生成新二维码继续',
  loading: '正在加载远程连接',
  creating: '正在生成登录二维码',
  cancelling: '正在取消登录二维码',
  'unreachable-host': [
    '当前地址无法用于跨设备登录。请用另一台设备能访问的地址重新启动服务。',
    '两台设备在同一局域网时，可用局域网 IP。',
    '通过 VPN 或公网访问时，可用已开通访问的 VPN 地址或公网 IP。',
  ].join('\n'),
  'untrusted-host': '请先将此访问地址加入 Host 的可信主机配置，才能使用下方的登录方式',
  loadFailed: '无法加载远程连接设置，请重试',
  createFailed: '无法确认二维码是否生成，可能仍有有效二维码；生成新二维码会将其替换',
  cancelFailed: '无法确认是否已取消，此二维码可能仍然有效，请重试取消',
  statusFailed: '无法确认二维码状态，它可能仍然有效，请重试或取消',
}






