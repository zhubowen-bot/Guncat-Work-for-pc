/** Locale-owned copy for reasoning translation and its preferences. */
import type { SettingsFormLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'

/** Dictionary namespace for this plugin. */
export const NS = 'cotTranslation'

/** Locale dictionary key union. */
export type CotTranslationKey = keyof typeof zh

/** Chinese copy. */
export const zh = {
  provider: '翻译服务', google: 'Google', bing: 'Bing',
  selectedModel: '所选模型',
  providerUnavailableOption: '{provider} — 不可用',
  providerUnavailable: '模型服务未启用。请改选 Bing 或 Google，或启用模型服务',
  modelFailed: '模型翻译失败，已显示原文。请检查凭据和 cordis.patch.yml 中的翻译模型配置',
  modelNotice: '每个未缓存片段都会单独发送给本页选定的翻译模型，模型提供商可能会收费。原文、语言、模型和请求设置相同时，重新展开会复用已保存的译文',
  modelHint: '将翻译服务设为“{selectedModel}”并保存后，翻译模型设置才会生效',
  anonymousNotice: 'Bing 和 Google 翻译无需额外登录或 API key，但匿名接口可能拒绝或限制请求', targetLanguage: '目标语言',
  targetLanguageHint: 'auto 使用界面语言；也可填写语言代码，例如 zh、en、ja',
  privacy: '展开的思考内容会发送给所选翻译服务，可能包含私有代码或对话细节。',
  translation: '查看译文', original: '查看原文', retry: '重试', failed: '翻译暂不可用，已显示原文',
  translating: '正在翻译思考内容', invalidProvider: '请选择翻译服务', invalidLanguage: '请填写 auto 或语言代码，例如 zh、en、ja',
  overridden: '已覆盖', reset: '恢复默认',
  unavailable: '翻译设置暂不可用', readOnly: '本部署的设置为只读',
  saveFailed: '本部署没有接受这些值，已保留供你修改', save: '保存', saving: '保存中…',
  copy: '复制', copied: '已复制', codeTitle: '代码块', wrap: '自动换行', unwrap: '不换行', footnotes: '脚注',
}

/**
 * Read shared form chrome from the plugin dictionary.
 * @param t - current locale reader.
 * @returns localized form labels.
 */
export function formLabels(t: (key: CotTranslationKey) => string): SettingsFormLabels {
  return { unavailable: t('unavailable'), readOnly: t('readOnly'), saveFailed: t('saveFailed'), save: t('save'), saving: t('saving') }
}

