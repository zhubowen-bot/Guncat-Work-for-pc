/**
 * `sidebarFiles` namespace dictionaries, and the namespace's declaration.
 *
 * The failure lines name what the tree could not list, one code each, because a
 * directory that is gone, one outside the workspace, and a path that is not a
 * directory each suggest a different next step.
 *
 * The namespace merge lives with its key set so that any module naming
 * `TranslateNS<'sidebarFiles'>` or `PropsLocale<'sidebarFiles'>` needs only this
 * file, whichever entry a program loads first.
 */
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** File-tree type name, guide entry, navigator controls, row states, and failure lines. */
    sidebarFiles: SidebarFilesKey
  }
}

/** Simplified Chinese dictionary and key-set source of truth. */
export const zh = {
  'shortcut.noSession': '请先选择会话',
  'type.label': '文件',
  'guide.title': '工作区文件',
  'guide.description': '浏览会话工作区的文件',
  loading: '正在读取…',
  empty: '空目录',
  emptyHidden: '隐藏项未显示',
  truncated: '条目太多，只显示了一部分。',
  noWorkspace: '这个会话没有工作区目录。',
  reload: '重新读取',
  autoRefresh: '自动刷新',
  'autoRefresh.enable': '开启自动刷新',
  'autoRefresh.disable': '关闭自动刷新',
  'entry.other': '这不是文件或目录，没法打开。',
  'entry.noViewer': '没有可以打开此文件的查看器。',
  'navigator.show': '显示文件树',
  'navigator.hide': '隐藏文件树',
  'navigator.resize': '调整文件树宽度',
  'error.notFound': '这个目录不在了。可能已被移动或删除。',
  'error.outsideWorkspace': '这个目录在工作区之外，侧栏不会读取它。',
  'error.notDirectory': '这不是一个目录。',
  'error.unavailable': '读取失败：{message}',
  'search.placeholder': '搜索文件',
  'search.settings': '搜索设置',
  'search.clear': '清空搜索',
  'search.showHidden': '显示隐藏项',
  'search.results': '{count} 个结果',
  'search.empty': '没有匹配项',
  'search.emptyHint.hidden': '隐藏项不会显示。',
  'search.emptyHint.excluded': '排除的文件和目录不会显示。',
  'search.emptyHint.both': '隐藏项以及排除的文件和目录不会显示。',
  'search.emptyHint.ignored': '被忽略文件（如 .gitignore）忽略的文件和目录不会显示。',
  'search.emptyHint.hiddenIgnored': '隐藏项，以及被忽略文件（如 .gitignore）忽略的文件和目录不会显示。',
  'search.emptyHint.excludedIgnored': '排除的文件和目录，以及被忽略文件（如 .gitignore）忽略的文件和目录不会显示。',
  'search.emptyHint.all': '隐藏项、排除的文件和目录，以及被忽略文件（如 .gitignore）忽略的文件和目录不会显示。',
  'search.emptyHint.label': '为什么没有匹配项',
  'search.truncated': '只显示前 {count} 个结果，请缩小搜索范围。',
  'search.incomplete': '文件数超过搜索上限，或部分目录未能读取，因此结果可能不完整。',
  'search.failed': '搜索失败：{message}',
  'search.retry': '重试',
  'settings.title': '排除的文件和目录',
  'settings.description': '只影响搜索结果，不影响文件树。',
  'settings.respectGitignore': '尊重忽略文件（.gitignore 等）',
  'settings.add': '添加文件或目录',
  'settings.close': '关闭',
  'settings.restore': '还原默认列表',
  'settings.remove': '删除 {path}',
  'settings.toggle': '排除 {path}',
  'settings.invalid.empty': '请输入名称或相对路径。',
  'settings.invalid.nul': '路径不能包含 NUL 字符。',
  'settings.invalid.absolute': '请使用相对于工作区的路径。',
  'settings.invalid.parent': '路径不能包含 . 或 .. 段。',
  'settings.invalid.glob': '路径不能包含通配符 * ? [ ] { } !。',
} satisfies Record<string, string>

/** Files dictionary key union. */
export type SidebarFilesKey = keyof typeof zh

