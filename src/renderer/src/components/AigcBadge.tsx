// AigcBadge: 统一的「AI生成」小角标 + 复制回答时的显式标识追加。
//
// 只在设置「系统 → AI生成标识」打开时渲染 / 追加；默认关闭，关闭时界面零标识、复制原文不变。
// 角标只标注模型生成的内容（对话回答 / 工作模式最终回答 / 交互模式消息 / 产物卡片 / 朗读控制条），
// 不加到用户消息、工具行与系统提示上。纯外观用电脑版现有设计令牌（.aigc-badge），不抄鸿蒙样式。
import { AigcMark } from '@core/common/AigcMark'

/** 角标文案（与主进程 AigcMark.LABEL 同源，避免两处各写一份「AI生成」） */
export const AIGC_LABEL: string = AigcMark.LABEL

export interface AigcBadgeProps {
  /** 角标文案，默认 AI生成 */
  label?: string
}

export function AigcBadge({ label = AIGC_LABEL }: AigcBadgeProps) {
  return (
    <span className="aigc-badge" title={AigcMark.NOTICE}>
      {label}
    </span>
  )
}

/**
 * 复制模型回答时按「AI生成标识」开关追加显式标识。
 *
 * - enabled=false：原样返回（不写入任何标识）；
 * - markdown=false（复制纯文本）：末尾追加 `AI生成`；
 * - markdown=true（复制 Markdown）：末尾追加 `> AI生成`；
 * - 空文本、或末尾 64 字内已有「AI生成 / AI 生成」：不重复追加（AigcMark 内部判定）。
 *
 * 渲染层与主进程各自打包，AigcMark 的静态开关不共享；这里按调用时刻的设置显式开启标记、
 * 用完恢复原值，不依赖主进程状态，也不把状态泄漏到其它调用。
 * 仅用于「复制回答」：代码块复制、路径复制、用户消息复制一律不经过这里。
 */
export function stampReplyForCopy(text: string, markdown: boolean, enabled: boolean): string {
  if (!enabled || text.trim() === '') {
    return text
  }
  const previous = AigcMark.isEnabled()
  AigcMark.setEnabled(true)
  try {
    return markdown ? AigcMark.stampMarkdown(text) : AigcMark.stampPlainText(text)
  } finally {
    AigcMark.setEnabled(previous)
  }
}
