// ReleaseNotes: 设置 →「关于 Guncat Work」→「更新日志」的固定顺序索引。
//
// 重要约定（人类维护者 2026-12-25 明确）：
//   · 电脑版**不自写更新日志/发布说明**。更新日志统一复用鸿蒙版的三端发布说明：
//     原样取自 Guncat-Work-for-hmos 的 entry/src/main/resources/rawfile/releases/。
//   · 起点是**第一个包含电脑版的版本**（7.0.0-alpha：适用平台 HarmonyOS · Windows）；
//     之前的 6.2.0 / 6.3.0 只有鸿蒙版，不收入电脑版更新日志。
//   · 之后无论该版本是否单独发布了电脑版安装包，只要属于三端发布说明序列就收录；
//     例如 8.0.0-preview 仅发布鸿蒙版（Windows / Android 尚在开发中），仍照常收录，
//     它在「本次更新一览」里已列出三端平台列。
//   · 数组顺序就是界面从上到下的顺序，禁止按文件名、版本号或日期自动排序；
//     7.0.0-alpha 是 7.0.0 的后续版本，必须排在 7.0.0 上方。
//   · 运行时经 app://guncat/res/releases/ 读取；同步时从上游整份复制 resources/releases/，
//     再按上游 ReleaseNotes.ts 的顺序更新本索引（摘要/日期只做展示整理，不改发布说明正文）。
export interface ReleaseNoteItem {
  /** 相对 resources/releases/ 的文件名，与上游 rawfile/releases/ 同名，如 v8.0.0-preview.md */
  file: string
  /** 列表与详情标题，如 Version 8.0.0 */
  title: string
  /** 列表副标题：一句话摘要 */
  summary: string
  /** 发布日期文本（与发布说明正文一致） */
  date: string
}

export const RELEASE_NOTES: ReleaseNoteItem[] = [
  {
    file: 'v8.0.0.md',
    title: 'Version 8.0.0',
    summary: '8.0.0 正式发布：Office Studio、Skills v2、文件管理、设置内更新日志与 AI 生成标识等升级。',
    date: '2026-12-25'
  },
  {
    file: 'v8.0.0-preview.md',
    title: 'Version 8.0.0-preview',
    summary: '8.0.0 预览：Office Studio、Skills v2、文件管理、AI生成标识、一句话总结与 Harness 内核升级；仅鸿蒙版发布包，Windows / Android 开发中。',
    date: '2026-12-25'
  },
  {
    file: 'v7.3.0.md',
    title: 'Version 7.3.0',
    summary: '个性化指令与交互模式能力调度九档；三端版本号同步到 7.3.0。',
    date: '2026-11-09'
  },
  {
    file: 'v7.2.0.md',
    title: 'Version 7.2.0',
    summary: '用量与成本本地账本、设置页独立分类；三端同步修复交互模式卡片文本与 Markdown 渲染。',
    date: '2026-11-05'
  },
  {
    file: 'v7.1.0.md',
    title: 'Version 7.1.0',
    summary: 'Agent 跨轮次思考记忆、Word 公式修复与写盘前自检、docx_render、插件热加载修复。',
    date: '2026-11-01'
  },
  // 7.0.0-alpha 是 7.0.0 的后续版本，所以必须排在 7.0.0 上方。
  {
    file: 'v7.0.0-alpha.md',
    title: 'Version 7.0.0-alpha',
    summary: 'Windows 版配置、界面、文件拖拽与粘贴改进；HarmonyOS shell 换 IEC 原生执行核（Android 沿用 7.0.0）。',
    date: '2026-10-30'
  },
  {
    file: 'v7.0.0.md',
    title: 'Version 7.0.0',
    summary: '首个三端同版发布：统一版本号，补齐命令审批、后台任务、终端能力、@ 引用与项目指令。',
    date: '2026-10-28'
  }
]

export const RELEASE_NOTES_COUNT: number = RELEASE_NOTES.length

/** 按文件名查索引项；找不到返回 null（界面据此显示读取失败，而不是空白页） */
export function findReleaseNote(file: string): ReleaseNoteItem | null {
  for (const item of RELEASE_NOTES) {
    if (item.file === file) {
      return item
    }
  }
  return null
}
