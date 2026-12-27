/** Guncat Work artwork for the sidebar brand slots and the blank-home hero. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import guncatIcon from './assets/guncat-icon.png'
import css from './GuncatBrand.module.css'

/** Props shared by every square Guncat Work mark. */
export interface GuncatBrandMarkProps {
  /** Requested square edge in pixels. */
  readonly size: number
}

/**
 * Render the Guncat Work app icon as the sidebar or hero mark.
 * @param props - square edge size supplied by the slot owner.
 * @returns the branded raster mark.
 */
export function GuncatBrandMark({ size }: GuncatBrandMarkProps) {
  return <img className={css.icon} src={guncatIcon} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
}

/**
 * Render the Guncat Work name beside the expanded sidebar mark.
 * @param props - locale translator for the brand dictionary.
 * @returns the brand name text.
 */
export function GuncatBrandName({ t }: PropsLocale<'guncatBrand'>) {
  return <span className={css.name}>{t('brandName')}</span>
}
