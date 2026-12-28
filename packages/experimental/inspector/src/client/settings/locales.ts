/** Localized copy for the Inspector settings page. */

import type { SettingsFormLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'

/** Simplified Chinese copy; its keys define the settings dictionary. */
export const zh = {
  summary: '选择诊断工具记录的内容以及采集 Host 卡顿的方式。',
  networkSection: '网络',
  stallSection: '卡顿采集',
  invalidHeartbeatOrder: '必须小于卡顿阈值，请调小此值或调大卡顿阈值',
  invalidThresholdOrder: '必须大于心跳间隔，请调大此值或调小心跳间隔',
  captureFetch: '记录 Host fetch 请求',
  captureFetchHint: '记录 Host 的每次 fetch 调用及其请求与响应的头部和正文，供 Network 面板查看；关闭后保留已记录的请求。',
  traceSkill: '提供 inspector-trace 技能',
  traceSkillHint: '把读取卡顿采样的 inspector-trace 技能加入每个 Agent 的技能目录。',
  profileStalls: '采集 Host 卡顿',
  profileStallsHint: '持续对 Host 主线程做 CPU 采样，并把覆盖每次卡顿的采样保留下来。下方的数值仅在开启时生效；关闭后会删除已保留的卡顿采样。',
  stallThreshold: '卡顿阈值（毫秒）',
  stallThresholdHint: 'Host 主线程无响应超过该时长即视为卡顿。',
  stallHeartbeat: '心跳间隔（毫秒）',
  stallHeartbeatHint: '检查 Host 主线程是否卡顿的间隔，必须小于卡顿阈值；间隔越小，测得的卡顿时长越准确。',
  stallWindow: '采样窗口（毫秒）',
  stallWindowHint: '没有卡顿时，采样每隔该时长重新开始，因此一条卡顿采样最多包含卡顿前约这么长的时间。',
  stallMaxCapture: '卡顿持续多久后提前采集（毫秒）',
  stallMaxCaptureHint: '卡顿通常在结束时采集。持续到该时长仍未结束的卡顿会在此时采集，不再等它结束。',
  maxStallProfiles: '保留的卡顿采样数',
  maxStallProfilesHint: '最多保留多少条卡顿采样，上限为 {max}；调低后会移除最早的采样。',
  invalidDuration: '请填不小于 1 的整数毫秒数；留空表示使用默认值。',
  invalidMaxProfiles: '请填 1 到 {max} 之间的整数；留空表示使用默认值。',
  overridden: '已覆盖',
  reset: '恢复默认',
  readOnly: '本部署的设置为只读。',
  unavailable: '该插件当前未加载，暂时无法配置。',
  save: '保存',
  saving: '保存中…',
  saveFailed: '本部署没有接受这些值，已保留供你修改。',
}

/** Locale keys the settings page renders. */
export type InspectorSettingsLocaleKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Inspector settings page copy. */
    inspectorSettings: InspectorSettingsLocaleKey
  }
}

/**
 * The form frame's copy, read from this page's dictionary.
 * @param t - The page's locale reader.
 * @returns The labels the shared settings form renders.
 */
export function formLabels(t: (key: InspectorSettingsLocaleKey) => string): SettingsFormLabels {
  return { unavailable: t('unavailable'), readOnly: t('readOnly'), saveFailed: t('saveFailed'), save: t('save'), saving: t('saving') }
}

