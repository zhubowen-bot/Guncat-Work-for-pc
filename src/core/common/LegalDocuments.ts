// LegalDocuments: 设置 →「关于 Guncat Work」→「合规与许可」页面的只读内容（渲染层与纯逻辑共用，无平台 API）。
//
// 只放两类内容：
// 1. AI 生成内容标识说明（电脑版实际的显式 / 隐式标识实现与开关语义）；
// 2. 第三方组件与许可（随应用分发的组件、Office Studio 依赖与动效参考的 MIT 许可）。
//
// 不写隐私政策、用户协议、未成年人条款等需要法务确认的文本。
// 文案按电脑版事实改写（Electron 桌面客户端、本机 Python、无音视频/深度合成能力）；
// 导出 / Office 标识属主进程与 Office 引擎实现，集成后以实际行为为准（见交付说明）。

export interface LegalDoc {
  id: string
  title: string
  summary: string
  /** Markdown 正文（由渲染层现有 Markdown 组件渲染） */
  body: string
}

export interface LegalLicenseRow {
  component: string
  license: string
  usage: string
}

export interface LegalLicenseGroup {
  title: string
  note: string
  rows: LegalLicenseRow[]
}

export const LEGAL_UPDATED: string = '2026-12-27'

export const LEGAL_AIGC: LegalDoc = {
  id: 'aigc',
  title: 'AI 生成内容标识',
  summary:
    '「AI生成标识」开关默认关闭；打开后，应用内、复制回答和导出 / Office Studio 产物才带显式标识，文档元数据才写入隐式标识。',
  body: [
    '## 1. 服务形态',
    '',
    '本应用是电脑端桌面客户端，不内置、不代理、不转售任何大模型服务，也不包含开发者持有的模型 API Key。模型服务由你在「设置 → 供应商与模型」中自行配置：填写服务商 Base URL、API Key 与模型名后，请求由本机直接发送到该服务商。应用提供预置服务商方案或自定义占位，但不含可用 Key。生成合成内容的模型服务由你自行选择，开发者不提供该模型服务。',
    '',
    '9.0 起，电脑版内置官方 Codex CLI（`codex app-server`）作为工作模式 / 交互模式的 Agent 引擎，使用独立 CODEX_HOME（`<应用数据目录>/codex`）：不读取你本机的 `~/.codex`，也不做 Codex 账号登录；供应商、Base URL、API Key 与模型目录由本应用按「供应商与模型」里的设置写入该独立目录。',
    '',
    '「表格识别」不单独保存视觉模型的地址与密钥：直接复用「供应商与模型」里选中的供应商方案（地址与 API Key），识别模型跟随该方案的模型列表（默认使用方案当前模型）。',
    '',
    '## 2. AI生成标识开关',
    '',
    '设置 →「工具」→「AI生成标识」页内的开关是显式与隐式标识的总开关，**默认关闭**，版本更新后也保持关闭；只有你手动打开后，应用才在界面、复制文本、生成与导出的内容中添加以下标识。',
    '',
    '- 关闭时：不显示 AI生成 角标；复制回答不追加标记；导出 Word、Office Studio 产物与工作区压缩包均不写入任何可见标识、文档属性字样或隐式元数据。',
    '- 打开时：按下列方式添加显式标识与隐式标识；随包 Office Studio 引擎（guncat_office）与导出流程统一遵循该开关。',
    '- 开关只影响之后新生成、复制或导出的内容，不追溯修改已有文件；关闭开关后，已完成标识的旧文件保持原样。',
    '',
    '## 3. 显式标识（开关打开时）',
    '',
    '| 场景 | 标识位置 | 形式 |',
    '| --- | --- | --- |',
    '| 对话回答（工作模式 / 交互模式） | 回答正文末尾操作行 | AI生成 小角标 |',
    '| 朗读控制条 | 控制条内 | AI生成 小角标 |',
    '| 复制回答（纯文本） | 文本末尾 | 追加 AI生成 |',
    '| 导出 Word（回答导出） | 正文末尾与页脚 | 可见 AI生成 |',
    '| Office Studio 生成 Word | 正文末尾小字与页脚 | 可见 AI生成 |',
    '| Office Studio 生成 PowerPoint | 每页左下角 | 可见 AI生成 |',
    '| Office Studio 生成 Excel | 打印页脚 | 可见 AI生成 |',
    '| 工作区 ZIP 导出 | 压缩包根目录 | AI生成内容标识.txt 说明文件 |',
    '| SVG / PNG 预览 | SVG metadata 与 PNG tEXt 块 | AI生成 元数据 + 右下角可见 AI生成 |',
    '',
    '界面角标只在模型生成的内容上显示，不加到用户消息、工具时间线（命令 / 文件改动 / 工具调用 / 联网搜索）、审批卡片与系统提示上。代码块复制、路径复制、用户消息复制不追加标识。',
    '',
    '## 4. 隐式标识（开关打开时）',
    '',
    '- Word / PowerPoint / Excel：在 docProps/custom.xml 写入名为 AIGC 的自定义属性，值为附录 E 规定的 JSON，每个文件仅一份；Office Studio 引擎生成的三种文档同样写入。',
    '- 字段包括生成合成标签、生成合成服务提供者名称 / 编码、内容制作编号、内容传播服务提供者与传播编号；首次写入时传播者与制作者一致。',
    '',
    '## 5. 不涉及的场景',
    '',
    '本应用不提供合成人声 / 仿声、人脸生成 / 替换 / 操控、姿态操控、沉浸式拟真场景等深度合成能力，不生成或导出音频、视频文件。',
    '',
    '朗读功能由系统提供的语音合成能力播放文本，不提供音色克隆 / 仿声，也不产生可下载的音频文件；开关打开时朗读控制条显示 AI生成 提示，关闭时不显示。',
    '',
    '## 6. 导出边界',
    '',
    '开关打开时，复制回答、导出 Word、Office Studio 生成的 Word / PowerPoint / Excel 以及导出工作区 ZIP 都会按上述方式添加标识；关闭时上述操作均不添加显式或隐式标识。CSV / JSON 等结构化数据为保持可机读性，不在数据行中插入会破坏结构的标识；其 AI 生成属性通过应用内角标、产物卡片与 ZIP 说明文件体现，关闭时均不出现。',
  ].join('\n')
}

/** 第三方组件许可分组：只列随应用分发 / 实际使用且有把握的许可事实 */
export const LEGAL_LICENSE_GROUPS: LegalLicenseGroup[] = [
  {
    title: '界面与运行时组件',
    note: '随应用分发的桌面运行时、界面库与渲染组件（已打包进 out/ 或随 Electron 分发）。',
    rows: [
      { component: 'Electron', license: 'MIT', usage: '桌面应用运行时；内含 Chromium、Node.js、V8 等组件，其各自许可与版权声明随 Electron 分发' },
      { component: 'React / React DOM', license: 'MIT', usage: '界面渲染' },
      { component: 'Zustand', license: 'MIT', usage: '界面状态管理' },
      { component: 'react-markdown / remark-gfm / remark-math / rehype-katex', license: 'MIT', usage: 'Markdown、GFM 表格与 LaTeX 公式渲染' },
      { component: 'KaTeX', license: 'MIT', usage: 'LaTeX 公式排版' },
      { component: 'highlight.js', license: 'BSD-3-Clause', usage: '代码块语法高亮' },
      { component: 'Mermaid', license: 'MIT', usage: '代码块中的流程图、时序图等渲染' },
      { component: 'PDF.js（pdfjs-dist）', license: 'Apache-2.0', usage: 'PDF 工具链的解析与预览' },
      { component: '@napi-rs/canvas', license: 'MIT', usage: 'PDF 与图像的原生画布渲染' },
      { component: 'fflate', license: 'MIT', usage: 'ZIP 压缩与解压' },
      { component: 'Codex CLI（@openai/codex 0.180.0，随包内置）', license: 'Apache-2.0', usage: '工作模式 / 交互模式的 Agent 引擎（codex app-server）与其随附工具；许可原文 resources/codex/LICENSE' }
    ]
  },
  {
    title: 'Office Studio 与本机 Python 依赖',
    note: '电脑版不随包内置 Python 解释器：run_python 与 Office Studio 使用你本机安装的 Python 及第三方库。随包 resources/python/guncat_office 为原创纯 Python 设计引擎；下列第三方库由本机 Python 环境提供，许可以各自发行版为准。',
    rows: [
      { component: 'python-pptx', license: 'MIT', usage: 'PowerPoint 生成' },
      { component: 'python-docx', license: 'MIT', usage: 'Word 生成' },
      { component: 'openpyxl', license: 'MIT', usage: 'Excel 回读与校验' },
      { component: 'XlsxWriter', license: 'BSD-2-Clause', usage: 'Excel 工作簿写入' },
      { component: 'Pillow', license: 'HPND', usage: '图像处理、程序化动效 GIF 与静态纹理' },
      { component: 'lxml', license: 'BSD-3-Clause', usage: 'OOXML / XML 处理' },
      { component: 'numpy', license: 'BSD-3-Clause', usage: '动效与图像计算的可选加速（缺失时回退纯 Pillow 实现）' }
    ]
  },
  {
    title: 'Office Studio 动效参考与 MIT 许可',
    note: '随包 Office Studio 的部分实现参考了以下 MIT 许可项目；许可原文随包位于 resources/licenses/ 目录。',
    rows: [
      { component: 'player462/dsh-pptx-animation', license: 'MIT', usage: 'PPT 原生动画 OOXML 编译器（ppt_motion.py）参考并改写其时序树与物理过冲曲线实现；原文 resources/licenses/dsh-pptx-animation-MIT.txt' },
      { component: 'Cennyk-learner/ppt-cinematic-animation', license: 'MIT', usage: '电影感动画与排版方法参考其公开文档（未直接复制代码）；原文 resources/licenses/ppt-cinematic-animation-MIT.txt' }
    ]
  }
]

export const LEGAL_THIRD_PARTY: LegalDoc = {
  id: 'thirdparty',
  title: '第三方组件与许可',
  summary: '随应用分发的桌面组件、Office Studio 与本机 Python 依赖及其许可证；应用本体以 Apache License 2.0 分发。',
  body: [
    '## 1. 应用本体与许可证',
    '',
    'Guncat Work 电脑版以 **Apache License 2.0** 分发，完整许可证原文见仓库根目录 `LICENSE`。',
    '',
    '## 2. 随包第三方许可原文',
    '',
    '- `resources/codex/LICENSE`：OpenAI Codex CLI（Apache License 2.0，随包内置 0.180.0，工作模式 / 交互模式的 Agent 引擎）。',
    '- `resources/licenses/dsh-pptx-animation-MIT.txt`：player462/dsh-pptx-animation（MIT，Copyright (c) 2026 YG）。',
    '- `resources/licenses/ppt-cinematic-animation-MIT.txt`：Cennyk-learner/ppt-cinematic-animation（MIT，Copyright (c) 2026 Cennyk-learner）。',
    '',
    'Electron、Chromium、Node.js 及各界面依赖的完整许可与版权声明，随对应的发行包 / 运行时一并分发；若依赖版本变更，以对应版本附带的 LICENSE 为准。',
    '',
    '## 3. 本机 Python 与技能脚本',
    '',
    '电脑版不随安装包内置 Python 解释器，也不随包分发 Python 第三方库；工作模式里由本地 MCP 工具 `guncat.run_python` 调用的 Python 与 Office Studio 使用你本机上已安装的 Python 3.10+ 环境（随包 `resources/python/guncat_office` 为原创纯 Python 设计引擎）。工作模式下的命令执行、文件读写与联网搜索由内置 Codex CLI 的原生工具提供；技能脚本可能按需使用其它本机 Python 库（如 pandas、matplotlib 等），这些库由本机环境提供，适用其各自的许可。',
    '',
    '## 4. 说明',
    '',
    '本页只列 AI 生成内容标识说明与第三方组件许可，不构成隐私政策、用户协议或未成年人保护条款。上述清单覆盖随应用分发的主要第三方组件；如发现遗漏或依赖升级，以对应版本附带的许可原文为准。',
  ].join('\n')
}

export const LEGAL_DOCS: LegalDoc[] = [LEGAL_AIGC, LEGAL_THIRD_PARTY]

export function findLegalDoc(id: string): LegalDoc | null {
  for (const doc of LEGAL_DOCS) {
    if (doc.id === id) {
      return doc
    }
  }
  return null
}
