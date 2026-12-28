/** Copy for Remote connection settings and owner approval. */

/** Keys shared by the pairing dictionaries. */
export type PairingLocaleKey = keyof typeof zh

/** Chinese pairing copy. */
export const zh = {
  'pairing.sourceIp': '来源 IP', 'pairing.sourceIpUnknown': '未知',
  'pairing.title': '配对申请',
  'pairing.description': '在另一台设备上打开此应用并申请配对，核对两端配对码后再批准',
  'pairing.permission': '批准后，该浏览器将获得此应用的完整访问权限，也可以批准其他设备',
  'pairing.code': '配对码', 'pairing.approve': '批准', 'pairing.deny': '拒绝', 'pairing.retry': '重试', 'pairing.loading': '正在加载配对申请',
  'pairing.readFailed': '无法加载申请，请重试以刷新列表', 'pairing.approved': '已批准申请', 'pairing.denied': '已拒绝申请',
  'pairing.unavailable': '此申请已不在待审批状态', 'pairing.failed': '无法确认审批结果，请刷新列表后再试',
}

