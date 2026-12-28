/** Locale bundles for the web-search provider's settings page. */

import type { SettingsFormLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'

/** Locale keys the page renders. */
export type WebSearchSettingsLocaleKey =
  | 'title' | 'description' | 'searchSection' | 'fetchSection'
  | 'providerDeepSeek' | 'providerLocal' | 'providerDeepSeekFetch' | 'providerMissing' | 'providerAuto' | 'searchAutoHint'
  | 'providerLegacy' | 'legacyKeyHint' | 'maxUses' | 'maxUsesHint' | 'invalidMaxUses'
  | 'providersFailed' | 'providersLoading' | 'retry'
  | 'pluginProviderHint' | 'searchGuide' | 'searchGuideUrl'
  | 'credential' | 'apiKeySet' | 'apiKeyUnsetApi'
  | 'baseUrl' | 'baseUrlHint'
  | 'count' | 'countHint'
  | 'overridden' | 'reset' | 'readOnly' | 'unavailable'
  | 'save' | 'saving' | 'saveFailed' | 'invalidNumber' | 'invalidCount'
  | 'billing' | 'billingAuto' | 'billingAutoHint' | 'billingAccount' | 'billingAccountHint' | 'billingApiKey' | 'billingApiKeyHint'
  | 'billingAdvancedOverride'

/** Simplified Chinese copy. */
export const zh: Record<WebSearchSettingsLocaleKey, string> = {
  title: '网页搜索与获取',
  description: '选择网页搜索与网页获取使用的提供方。',
  searchSection: '网页搜索提供方',
  fetchSection: '网页获取提供方',
  providerDeepSeek: 'DeepSeek Search API',
  providerLegacy: 'DeepSeek 服务端搜索',
  legacyKeyHint: '账号模型发起的请求使用已登录账号；其他请求使用此 API Key（{ref}），默认与「模型」页共用',
  maxUses: '单次请求最多搜索次数',
  maxUsesHint: '每次 Messages 请求允许的服务端搜索次数上限，须为正整数，默认 5',
  invalidMaxUses: '请填正整数；留空表示使用默认值',
  providerLocal: '本机直接获取',
  providerDeepSeekFetch: 'DeepSeek Fetch API',
  providerMissing: '{id}（未加载）',
  providerAuto: '自动选择',
  searchAutoHint: '跟随当前会话的模型：DeepSeek 模型使用 DeepSeek 服务端搜索，搜索不按次收费；其他模型使用 DeepSeek Search API。',
  providersFailed: '未能加载全部选项',
  providersLoading: '正在加载选项…',
  retry: '重试',
  pluginProviderHint: '请在该插件自己的设置中配置',
  credential: 'API Key',
  baseUrl: 'Base URL',
  baseUrlHint: '填写含 API 前缀的地址；留空时使用官方地址；程序追加 {path}',
  apiKeyUnsetApi: '未配置密钥。',
  searchGuide: '网页搜索与获取指南',
  searchGuideUrl: 'https://api-docs.deepseek.com/zh-cn/guides/search',
  apiKeySet: '已配置密钥。',
  count: '每次搜索结果数',
  countHint: '每次搜索返回的结果条数，1–50，默认 10。',
  overridden: '已覆盖',
  reset: '恢复默认',
  readOnly: '本部署的设置为只读。',
  unavailable: '该插件当前未加载，暂时无法配置。',
  save: '保存',
  saving: '保存中…',
  saveFailed: '本部署没有接受这些值，已保留供你修改。',
  invalidNumber: '请填数字；留空表示使用默认值。',
  invalidCount: '请填 1–50 的整数；留空表示使用默认值。',
  billing: '计费方式',
  billingAuto: '自动',
  billingAutoHint: '跟随当前会话的 DeepSeek 账号或 API Key；会话用其他模型时，优先用 API Key，没有则用已登录账号。',
  billingAccount: '已登录的 DeepSeek 账号',
  billingAccountHint: '需要先登录 DeepSeek 账号。',
  billingApiKey: 'DeepSeek API Key',
  billingApiKeyHint: '使用「模型」页配置的 API Key，需要先配置。',
  billingAdvancedOverride: '已被 {fields} 覆盖',
}

/**
 * The form frame's copy, read from this page's dictionary.
 * @param t - the page's locale reader.
 * @returns the labels the shared settings form renders.
 */
export function formLabels(t: (key: WebSearchSettingsLocaleKey) => string): SettingsFormLabels {
  return { unavailable: t('unavailable'), readOnly: t('readOnly'), saveFailed: t('saveFailed'), save: t('save'), saving: t('saving') }
}

