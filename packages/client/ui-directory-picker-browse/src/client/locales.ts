/** Copy of the Select folder dialog. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'directory-browser'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Select folder dialog copy. */
    'directory-browser': DirectoryBrowserLocaleKey
  }
}

/** Simplified Chinese dictionary and key source of truth. */
export const zh = {
  'browser.title': '选择文件夹',
  'browser.home': '主目录',
  'browser.newFolder': '新建文件夹',
  'browser.folderName': '文件夹名称',
  'browser.createIn': '在"{name}"中新建文件夹',
  'browser.untitledFolder': '未命名文件夹',
  'browser.create': '创建',
  'browser.cancel': '取消',
  'browser.open': '打开',
  'browser.editPath': '编辑路径',
  'browser.loading': '加载中…',
  'browser.truncated': '文件夹过多，仅显示开头部分。',
  'browser.showHidden': '显示隐藏文件',
}

/** Every key the dialog translates. */
export type DirectoryBrowserLocaleKey = keyof typeof zh

