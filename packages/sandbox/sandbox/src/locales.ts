/** Locale-owned sandbox approval text; audit inputs remain verbatim. */

import type { EscalationHost } from './escalation.ts'

/** Chinese escalation messages. */
export const zh = {
  escalation: (mode: string, justification: string): string => '允许本次操作使用 ' + mode + ' 权限：' + justification,
  escalationIn: (mode: string, host: string, directory: string, justification: string): string =>
    '允许本次操作在 ' + host + ' 的 ' + directory + ' 中使用 ' + mode + ' 权限：' + justification,
}

/**
 * Build the display map without translating the raw model justification.
 * @param mode - requested sandbox mode.
 * @param justification - raw model justification, preserved verbatim.
 * @param host - execution host named in the approval text; absent for this host.
 * @returns localized approval text map.
 */
export function escalationDisplayReason(
  mode: string, justification: string, host?: EscalationHost,
): { readonly zh: string; readonly [locale: string]: string } {
  const text = host === undefined
    ? zh.escalation(mode, justification)
    : zh.escalationIn(mode, host.name, host.directory, justification)
  return { zh: text }
}
