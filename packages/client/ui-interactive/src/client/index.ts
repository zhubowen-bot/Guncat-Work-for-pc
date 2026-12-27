/** Guncat Work interactive mode: render fenced OpenUI Lang with the official React runtime. */
import '@openuidev/react-ui/styles/index.css'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
import { OpenUIFenceLayer, type OpenUIFenceInjected } from './fence/OpenUIFenceLayer.tsx'

/** Required services: the slot registry, session scopes, and the active theme. */
export const inject = ['slots', 'sessions', 'theme']

/**
 * Register the OpenUI fence layers and synchronize OpenUI's theme attribute with DSH.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => {
    const root = document.documentElement
    const sync = (): void => {
      const scheme = ctx.theme.getTheme().active.colorScheme
      root.dataset.openuiTheme = scheme === 'dark' ? 'dark' : 'light'
    }
    sync()
    const dispose = ctx.on('theme/change', sync)
    return () => {
      dispose()
      delete root.dataset.openuiTheme
    }
  }, 'ui-interactive: theme bridge')

  for (const key of ['openui-lang', 'openui']) {
    ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
      name: 'conversation.chat.markdown.fence',
      key,
      id: '@deepseek-ai/dsh-client-ui-interactive/fence/openui',
      inject: (sessionId: SessionId): OpenUIFenceInjected => ({
        sessionId,
        send: async (text: string): Promise<void> => {
          const scoped = ctx.sessions.scope(sessionId)
          if (scoped === undefined) throw new Error('interactive: session scope is unavailable')
          await scoped.conversation.send(text)
        },
        openUrl: (url: string): void => {
          let target: URL
          try {
            target = new URL(url)
          } catch (error) {
            console.warn('interactive: ignored invalid URL', error)
            return
          }
          if (target.protocol !== 'https:' && target.protocol !== 'http:') return
          window.open(target.href, '_blank', 'noopener,noreferrer')
        },
      }),
    }, OpenUIFenceLayer))
  }
}
