/** Render an `openui-lang` Chat fence through the official OpenUI React runtime. */
import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Renderer, type LibraryActionEvent } from '@openuidev/react-lang'
import { openuiChatLibrary } from '@openuidev/react-ui/genui-lib'
import type { InjectFace, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import css from './OpenUIFenceLayer.module.css'

/** Session-bound callbacks injected into every fence layer. */
export interface OpenUIFenceInjected {
  /** Session whose conversation receives action messages. */
  readonly sessionId: string
  /**
   * Send one user-facing action message into the session.
   * @param text - message text accepted by the conversation.
   * @returns completion of the send.
   */
  readonly send: (text: string) => Promise<void>
  /**
   * Open an external URL after protocol validation.
   * @param url - candidate URL from an OpenUI action.
   */
  readonly openUrl: (url: string) => void
}

type OpenUIFenceLayerProps = Pick<PropsRuntime<'conversation.chat.markdown.fence'>, 'code' | 'streaming'> & InjectFace<OpenUIFenceInjected>

const STORAGE_PREFIX = 'guncat.openui.v1'

/** FNV-1a fingerprint of the program so form state follows its rendered message. */
function fingerprint(code: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < code.length; index += 1) {
    hash ^= code.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

function storageKey(sessionId: string, code: string): string {
  return STORAGE_PREFIX + ':' + sessionId + ':' + fingerprint(code)
}

function readState(key: string): Record<string, unknown> | undefined {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return undefined
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : undefined
  } catch (error) {
    console.warn('interactive: could not restore OpenUI state', error)
    return undefined
  }
}

function writeState(key: string, state: Record<string, unknown>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(state))
  } catch (error) {
    console.warn('interactive: could not persist OpenUI state', error)
  }
}

/** Build the user message for a button or form action, carrying form values and hidden context. */
function actionMessage(event: LibraryActionEvent<typeof openuiChatLibrary>): string {
  const lines: string[] = []
  if (event.humanFriendlyMessage.trim() !== '') lines.push(event.humanFriendlyMessage.trim())
  if (event.formState !== undefined && Object.keys(event.formState).length > 0) {
    lines.push('', 'Form state:', JSON.stringify(event.formState))
  }
  const context: unknown = event.params.context
  if (context !== undefined) lines.push('', 'Context:', JSON.stringify(context))
  return lines.join('\n').trim()
}

/**
 * Render one fenced OpenUI program as live interactive UI.
 * @param props - fence code, streaming flag, and session-bound actions.
 * @returns the official OpenUI renderer inside the DSH message flow.
 */
export function OpenUIFenceLayer({ code, streaming, sessionId, send, openUrl }: OpenUIFenceLayerProps): ReactNode {
  const trimmed = code.trim()
  const key = useMemo(() => storageKey(sessionId, trimmed), [sessionId, trimmed])
  // Hydrate once per fence mount; later code revisions during streaming keep this initial state.
  const [initial] = useState(() => readState(key))

  const handleAction = useCallback((event: LibraryActionEvent<typeof openuiChatLibrary>): void => {
    if (event.type === 'open_url') {
      const url: unknown = event.params.url
      if (typeof url === 'string') openUrl(url)
      return
    }
    if (event.type === 'continue_conversation') {
      const message = actionMessage(event)
      if (message === '') return
      void send(message).catch((error: unknown) => {
        console.error('interactive: action message was not sent', error)
      })
    }
  }, [openUrl, send])

  const handleStateUpdate = useCallback((state: Record<string, unknown>): void => {
    if (!streaming) writeState(key, state)
  }, [key, streaming])

  if (trimmed === '') return null
  return (
    <div className={css.host} data-guncat-openui="">
      <Renderer
        response={trimmed}
        library={openuiChatLibrary}
        isStreaming={streaming}
        {...initial === undefined ? {} : { initialState: initial }}
        onAction={handleAction}
        onStateUpdate={handleStateUpdate}
      />
    </div>
  )
}
