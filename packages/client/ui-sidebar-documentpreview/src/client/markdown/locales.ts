/** Markdown implementation labels and primitive chrome. */
export const zh = {
  'viewer.label': 'Markdown',
  'summary.title': '上下文摘要',
  'summary.expired': '此预览已失效，重新加载页面后不再保留之前窗口打开的内容',
  'code.copy': '复制',
  'code.copied': '已复制',
  'footnotes': '脚注',
} satisfies Record<string, string>

/** Markdown namespace keys. */
export type MarkdownPreviewKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Markdown document renderer and its code/footnote controls. */
    documentMarkdown: MarkdownPreviewKey
  }
}

