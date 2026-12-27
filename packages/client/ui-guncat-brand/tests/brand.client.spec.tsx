// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GuncatBrandMark } from '../src/client/GuncatBrand.tsx'
import { zh, en } from '../src/client/locales.ts'

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(() => {
  act(() => { root?.unmount() })
  container?.remove()
  root = undefined
  container = undefined
})

describe('Guncat brand artwork', () => {
  it('renders the square Guncat Work mark and ships the product name in brand dictionaries', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(<GuncatBrandMark size={24} />) })
    const image = container.querySelector('img')
    expect(image?.getAttribute('width')).toBe('24')
    expect(image?.getAttribute('height')).toBe('24')
    expect(image?.getAttribute('alt')).toBe('')
    expect(zh.brandName).toBe('Guncat Work')
    expect(en.brandName).toBe('Guncat Work')
  })
})
