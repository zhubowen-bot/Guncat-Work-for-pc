/** Locale-owned code viewer controls, status notices, and CodeMirror search phrases. */

/** Simplified Chinese dictionary and key source. */
export const zh = {
  editor: '代码',
  loading: '文档渲染中...',
  copy: '复制',
  copied: '已复制',
  copyFailed: '复制失败，请重试',
  search: '在文件中查找',
  find: '查找',
  next: '下一处',
  previous: '上一处',
  matchCase: '区分大小写',
  regexp: '正则表达式',
  wholeWord: '整词匹配',
  close: '关闭查找',
  currentMatch: '当前匹配项',
  onLine: '行号',
  matchCount: '第 {current} 项，共 {total} 项',
  noResults: '无结果',
  partial: '搜索仅包含已加载内容',
  highlightFailed: '语法高亮加载失败',
}

/** Dictionary keys of the `codeViewer` locale namespace. */
export type CodeViewerLocaleKey = keyof typeof zh

