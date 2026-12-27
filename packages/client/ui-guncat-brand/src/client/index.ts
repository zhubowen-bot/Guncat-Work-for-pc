/** Guncat Work brand occupants for the sidebar and blank-home brand slots. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { GuncatBrandMark, GuncatBrandName } from './GuncatBrand.tsx'
import { zh, en, ja, es, fr, de, ru, pt } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Guncat Work brand copy. */
    guncatBrand: 'brandName'
  }
}

/** Required services: UI slots and the locale registry. */
export const inject = ['slots', 'locale']

/**
 * Fill the brand slots with Guncat Work artwork instead of the DSH fallback whale.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register('guncatBrand', { zh, en, ja, es, fr, de, ru, pt }), 'ui-guncat-brand: dictionaries')
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, GuncatBrandMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name', locale: 'guncatBrand' }, GuncatBrandName)
    }))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
    name: 'conversation.hero.brand.mark',
  }, GuncatBrandMark))
}
