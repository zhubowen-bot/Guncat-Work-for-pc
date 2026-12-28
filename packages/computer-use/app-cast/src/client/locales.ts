/** Locale-owned application casting controls. */
import { assertNever } from '@deepseek-ai/dsh-util-values'
import type { AppCastFailureCode } from '../types.ts'

/** en preview controls. */
/** Registered preview strings. */
export type AppCastKey = keyof typeof zh
/** zh preview controls. */
export const zh = {
  title: '应用投屏',
  active: '操作中',
  close: '关闭 {name}',
  openPermissions: '打开权限设置',
  retry: '重试',
  failureScreenRecordingRequired: '需要允许「DSH Computer Use」录制屏幕才能显示预览',
  failureUnavailable: '当前 Desktop 不支持实时预览',
  failureCapture: '预览无法开始',
  failureDisplay: '无法显示预览画面',
}
/** de preview controls. */
/** es preview controls. */
/** fr preview controls. */
/** ja preview controls. */
/** pt preview controls. */
/** ru preview controls. */

/**
 * Locale key naming what the person has to do about a failed capture.
 * @param code Classification of the failure.
 * @returns The key of the failure notice.
 */
export function failureKey(code: AppCastFailureCode): AppCastKey {
  switch (code) {
    case 'screen-recording-required': return 'failureScreenRecordingRequired'
    case 'capture-unavailable': return 'failureUnavailable'
    case 'capture-failed': return 'failureCapture'
    /* v8 ignore next -- the generated Remote codec validates this closed union. */
    default: return assertNever(code)
  }
}
