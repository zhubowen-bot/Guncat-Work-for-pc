/** `deepseekChatImport` namespace dictionaries for the General settings row and the import dialog. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'deepseekChatImport'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'settings.title': '导入 DeepSeek 会话',
  'settings.description': '从 DeepSeek 账号或官网导出的 ZIP 文件导入聊天记录，在 Guncat Work 中继续对话',
  'settings.action': '导入',
  'dialog.title': '导入 DeepSeek 会话',
  'dialog.drop': '将 ZIP 文件拖到此处，或点击选择',
  'dialog.dropActive': '松开以选择此文件',
  'dialog.dropHint': 'DeepSeek 官网导出的 deepseek_data-*.zip',
  'dialog.source': '导入方式',
  'dialog.sourceAccount': '从账号导入',
  'dialog.sourceFile': '上传 ZIP 文件',
  'dialog.accountFallback': 'DeepSeek 账号',
  'dialog.accountSignedOut': '登录 DeepSeek 账号后，可以直接导入聊天记录。',
  'dialog.signIn': '登录',
  'dialog.file': '导出文件',
  'dialog.changeFile': '重新选择',
  'dialog.workspace': '导入到',
  'dialog.chooseWorkspace': '选择工作区',
  'dialog.oneTimeNote': '导入是一次性的，之后在 DeepSeek 官网的对话不会自动同步。',
  'dialog.limitNote': '每次最多导入最近更新的 {count} 个对话，再次导入可能重复。',
  'dialog.cancel': '取消',
  'dialog.close': '关闭',
  'dialog.import': '导入',
  'dialog.importing': '正在导入…',
  'dialog.importingCount': '正在导入 {done}/{total}',
  'dialog.uploading': '正在上传 {percent}%',
  'dialog.requestingExport': '正在请求导出聊天记录…',
  'dialog.waitingExport': 'DeepSeek 正在导出聊天记录…',
  'dialog.waitingExportHint': '聊天记录较多时需要几分钟。关闭后导出仍会继续，再次点“导入”会接着进行。',
  'dialog.downloading': '正在下载 {percent}%',
  'dialog.downloadingSize': '正在下载，已下载 {size}',
  'dialog.done': '完成',
  'result.imported.one': '已导入 {count} 个会话到“{name}”。',
  'result.imported.other': '已导入 {count} 个会话到“{name}”。',
  'result.omitted.one': '{count} 个较早的会话超出导入上限，未导入。',
  'result.omitted.other': '{count} 个较早的会话超出导入上限，未导入。',
  'result.skipped.one': '{count} 个会话无法导入。',
  'result.skipped.other': '{count} 个会话无法导入。',
  'result.reusedExport': '这份导出生成于 {time}，之后的新对话不在其中。',
  'error.missing-manifest': '这不是 DeepSeek 导出数据：缺少 manifest.json。',
  'error.missing-index': '这不是 DeepSeek 导出数据：缺少 chat_session_index.json，或该文件无法读取。',
  'error.unsupported-version': '不支持该导出格式版本。',
  'error.unreadable-archive': '该文件不是可读取的 ZIP 压缩包',
  'error.no-conversations': '导出数据中没有可导入的会话。',
  'error.too-large': '文件过大：最多 {limit}。',
  'error.workspace-not-found': '所选工作区已不存在，请重新选择。',
  'error.busy': '已有一个导入正在进行，请稍后再试。',
  'error.signed-out': '登录已过期，请重新登录。',
  'error.no-chat-account': '当前登录的 DeepSeek 账号没有聊天记录。',
  'error.account-request-failed': '无法连接 DeepSeek，请稍后重试。',
  'error.export-failed': 'DeepSeek 导出聊天记录失败，请稍后重试。',
  'error.export-timeout': '导出还没有完成。稍后再点“导入”，会接着等待这次导出。',
  'error.download-failed': '下载导出文件失败，请重试。',
  'error.staging-failed': '无法保存导出文件，请检查磁盘空间后重试。',
  'error.upload-failed': '上传失败：{message}',
  'error.request-failed': '导入请求失败：{message}',
  'error.unknown': '导入失败：{message}',
} satisfies Record<string, string>

/** The namespace key union. */
export type DeepseekChatImportKey = keyof typeof zh







