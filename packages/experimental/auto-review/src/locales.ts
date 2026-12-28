/** Chinese approval text; reviewer reasons remain verbatim. */
/** Auto review approval messages. */
export const zh = {
  denied: 'Auto review 拒绝了此调用。',
  deniedWithReason: (reason: string): string => 'Auto review 拒绝了此调用：' + reason,
}

/**
 * Build the display map without translating the reviewer's raw reason.
 * @param reason - optional reviewer explanation.
 * @returns Chinese display text map.
 */
export function deniedDisplayReason(reason?: string): { readonly zh: string; readonly [locale: string]: string } {
  return { zh: reason === undefined ? zh.denied : zh.deniedWithReason(reason) }
}
