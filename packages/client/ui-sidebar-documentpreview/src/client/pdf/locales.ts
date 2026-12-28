import { zoomZh } from '../zoom/locales.ts'/** Copy owned by the PDF renderer. */
export const zh = {
  ...zoomZh,
  title: 'PDF',
  pageImage: 'PDF 第 {page} 页',
  pageFailed: 'PDF 第 {page} 页无法显示',
  viewFailedPages: '{count} 页无法显示，点击查看',
  failedPagesTitle: '无法显示的页面',
  failedPagesDescription: '以下页面无法渲染，其余页面仍可正常预览',
  failedPagesCount: '{count} 页',
  closeDetails: '关闭页面详情',
  loading: '文档渲染中...',
  failed: '无法显示 PDF：{message}',
  password: '此 PDF 需要密码，暂不支持预览',
  workerFailed: 'PDF 渲染进程无法继续，请重试',
  unsupported: 'PDF 预览需要完整文件内容',
  retry: '重试',
} satisfies Record<string, string>

/** PDF translation keys shared by both dictionaries. */
export type PdfLocaleKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** PDF page, loading, and failure messages. */
    sidebarPdf: PdfLocaleKey
  }
}

