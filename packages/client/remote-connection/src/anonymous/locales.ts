/** Anonymous pairing copy available before the application locale service. */

const zh = {
  pairTitle: '配对此设备',
  pairHint: '申请后，在另一台已登录设备的“设置 → 远程连接”核对配对码并批准，此设备将自动登录。',
  pairCreating: '正在申请配对…',
  pairWaiting: '正在等待批准…',
  pairCancelling: '正在取消申请…',
  pairReplacing: '正在取消原申请，随后重新申请…',
  pairChecking: '正在确认登录状态…',
  pairRecovering: '正在自动重新连接…',
  pairRateLimited: '请求过于频繁，稍后自动重试…',
  pairRateLimitError: '请求过于频繁，请稍后重新申请',
  pairCheckError: '无法确认登录状态，请检查网络后重新申请',
  pairCode: '配对码',
  pairRemaining: '剩余时间：{time}',
  pairDenied: '申请已被拒绝，可以重新申请',
  pairExpired: '申请已过期，请重新申请',
  pairError: '无法完成配对，请检查网络后重新申请',
  pairCreateError: '无法申请配对，请检查网络后重新申请',
  pairCancel: '取消申请',
  pairAgain: '重新申请',
}

/** Stable keys shared by the anonymous pairing translations. */
export type PairingLocaleKey = keyof typeof zh

/** Public dictionaries embedded in the anonymous script before application startup. */
export const pairingLocales = { zh }

/** Labels for the anonymous method and its initial request action. */
export const pairingMethodLabels: Readonly<Record<string, string> & { zh: string }> = {
  zh: '申请配对',
}
