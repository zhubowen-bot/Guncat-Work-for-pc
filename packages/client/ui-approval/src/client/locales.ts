/** `approval` namespace dictionaries. */

/** Simplified Chinese dictionary and key-set source of truth. */
export const zh = {
  waiting: '等待审批',
  'detail.aria': '审批详情',
  escalation: '工具 {toolName} 请求越权执行',
  reject: '拒绝',
  rejectCountdown: '拒绝 ({seconds}s)',
  allow: '允许',
  allowOnce: '允许一次',
  rememberChoice: '记住我的选择',
  rememberChoiceForApp: '记住对此应用的选择',
} satisfies Record<string, string>

/** Approval dictionary key union. */
export type ApprovalKey = keyof typeof zh

