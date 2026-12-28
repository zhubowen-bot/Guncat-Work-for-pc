/** File drag failure copy owned by the transfer plugin. */
export const zh = { failed: '拖放失败，请重试' }

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** File transfer failure feedback. */
    fileDrag: keyof typeof zh
  }
}
