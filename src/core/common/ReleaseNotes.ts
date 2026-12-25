// ReleaseNotes: 设置 →「系统」→「更新日志」的固定顺序索引。
//
// 数组顺序就是界面从上到下的顺序，禁止按文件名、版本号或日期自动排序。
// 每个版本对应 resources/releases/ 下的一份电脑版发布说明（运行时经 app://guncat/res/releases/ 读取）；
// 发布说明与当前应用版本没有强对应关系，这里保留全部电脑版发布说明。
// 每次 resources/releases/ 增删改后，先改发布说明文件，再手工维护本清单。
export interface ReleaseNoteItem {
  /** 相对 resources/releases/ 的文件名，如 v8.0.0.md */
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
    summary: '同步鸿蒙版 8.0.0：Office Studio、Skills v2、文件管理、AI生成标识、更新日志与配置指引、一句话总结等。',
    date: '2026-12-25'
  },
  {
    file: 'v7.3.0.md',
    title: 'Version 7.3.0',
    summary: '个性化指令按生效范围拼进系统提示词；交互模式能力调度九档提示词与组件清单修正。',
    date: '2026-11-09'
  },
  {
    file: 'v7.2.0.md',
    title: 'Version 7.2.0',
    summary: '新增用量与成本页；设置页改为独立分类页面；交互模式卡片文本与 Markdown 渲染修复。',
    date: '2026-11-05'
  },
  {
    file: 'v7.1.0.md',
    title: 'Version 7.1.0',
    summary: 'Agent 内核跨轮次思考记忆、Word 工具链公式与渲染、插件热加载工具注册修复。',
    date: '2026-11-01'
  },
  // 7.0.0-alpha 是 7.0.0 的后续版本，所以必须排在 7.0.0 上方。
  {
    file: 'v7.0.0-alpha.md',
    title: 'Version 7.0.0-alpha',
    summary: '预置方案与多模型、设置面板折叠栏、文件拖拽、Ctrl+V 粘贴附件、默认自动审批。',
    date: '2026-10-30'
  },
  {
    file: 'v7.0.0.md',
    title: 'Version 7.0.0',
    summary: '电脑版首个正式版：三个形态共用一套内核，工作模式、Shell 安全审计、Agent Loop 与界面程序。',
    date: '首个正式版'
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
