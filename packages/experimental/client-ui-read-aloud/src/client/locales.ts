/** Locale-owned copy for experimental read-aloud. */
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'

/** Dictionary namespace for every read-aloud control. */
export const NS = 'read-aloud'

/** Chinese dictionary and key source. */
export const zh = {
  'read': '朗读',
  'stop': '停止朗读',
  'notice.no-text': '这条回复没有可朗读的文字',
  'notice.failed': '朗读中断，再次点击朗读按钮可继续',
  'notice.rate-limited': '语音合成请求过于频繁，稍后再次点击朗读按钮可继续',
  'notice.service-unavailable': '语音合成服务暂时不可用，稍后再次点击朗读按钮可继续',
  'notice.timeout': '语音合成超时，再次点击朗读按钮可继续',
  'notice.service-error': '语音合成出错，再次点击朗读按钮可继续',
  'notice.sign-in-required': '朗读需要登录 DeepSeek 账号或配置 API Key',
  'notice.api-key-invalid': 'DeepSeek API Key 无效，请在模型设置中更换',
  'notice.quota-exceeded': 'DeepSeek 账户余额不足，无法继续朗读',
  'notice.text-rejected': '这段内容无法朗读',
  'settings.signInRequired': '登录 DeepSeek 账号或配置 API Key 后，回复下方会显示朗读按钮',
  'settings.signIn': '登录 DeepSeek',
  'settings.unavailable': '语音合成服务尚未就绪，暂时无法朗读',
  'settings.billing': '朗读使用 DeepSeek 云端语音合成，按提交合成的字符计费，由 DeepSeek 账号或 API Key 支付。回复按段提交，停止朗读后不再提交后面的段落。',
  'settings.languages': '朗读支持普通话、粤语、英语、日语、韩语、马来语、阿拉伯语、印尼语、泰语和越南语，按回复的文字自动识别语种。',
  'settings.guide': '语音合成指南',
  'settings.guideUrl': 'https://api-docs.deepseek.com/zh-cn/guides/tts',
  'settings.voice': '音色',
  'settings.sample': '试听',
  'settings.sampleStop': '停止试听',
  'settings.sampleLanguage': 'zh',
  'settings.voiceFailed': '音色没有保存，请稍后再试',
  'voice.stella': '海星（女声）',
  'voice.tide': '暗潮（男声）',
  'sample.unavailable': '试听失败，语音合成服务暂时不可用',
  'sample.credential': '试听失败，请检查 DeepSeek 账号登录、API Key 或账户余额',
}

/** Every dictionary key. */
export type ReadAloudKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Experimental read-aloud control, notices, and bundle details. */
    'read-aloud': ReadAloudKey
  }
}

