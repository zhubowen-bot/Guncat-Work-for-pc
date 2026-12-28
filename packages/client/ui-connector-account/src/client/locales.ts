/** Locale-owned copy the connector account surfaces share; each registrant's own text arrives from the Host. */
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'

/** Dictionary namespace of the shared account copy. */
export const NS = 'connectorAccount'

/** Chinese dictionary and key source. */
export const zh = {
  close: '关闭',
  'action.cancel': '取消',
  'activation.later': '稍后',
  'failure.details': '排障信息：{details}',
  'notice.action-failed': '操作未完成，请重试',
}

/** Every key the shared account surfaces translate. */
export type ConnectorAccountKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    connectorAccount: ConnectorAccountKey
  }
}
