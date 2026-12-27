// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { OpenUIFenceLayer } from '../src/client/fence/OpenUIFenceLayer.tsx'

const PROGRAM = [
  'root = Card([header, text, actions, linkBtn], [src])',
  'header = CardHeader("Guncat Demo", "OpenUI Lang")',
  'text = TextContent("Hello interactive")',
  'actions = Buttons([btn], "row")',
  'btn = Button("Tell me more", @ToAssistant("More details please"), "primary")',
  'linkBtn = Button("Open site", @OpenUrl("https://example.com"), "secondary")',
  'src = { title: "Example", sourceName: "Guncat", url: "https://example.com" }',
].join('\n')

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(() => {
  act(() => { root?.unmount() })
  container?.remove()
  root = undefined
  container = undefined
  window.localStorage.clear()
})

async function mount(code: string, streaming: boolean, send = vi.fn(async () => {}), openUrl = vi.fn()) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root!.render(<OpenUIFenceLayer code={code} streaming={streaming} sessionId="session-1" send={send} openUrl={openUrl} />)
  })
  return { send, openUrl }
}

function button(label: string): HTMLButtonElement {
  const found = Array.from(container!.querySelectorAll('button')).find(item => item.textContent?.includes(label))
  if (found === undefined) throw new Error('button not found: ' + label)
  return found as HTMLButtonElement
}

describe('OpenUIFenceLayer', () => {
  it('renders a standard OpenUI Lang program with card, text, buttons, and sources', async () => {
    await mount(PROGRAM, false)
    expect(container!.querySelector('[data-guncat-openui]')).not.toBeNull()
    expect(container!.textContent).toContain('Guncat Demo')
    expect(container!.textContent).toContain('Hello interactive')
    expect(container!.textContent).toContain('Tell me more')
    expect(container!.textContent).toContain('Open site')
    expect(container!.textContent).toContain('Example')
  })

  it('sends @ToAssistant actions into the conversation and opens only validated @OpenUrl targets', async () => {
    const openUrl = vi.fn((url: string) => { window.open(url, '_blank') })
    const { send } = await mount(PROGRAM, false, vi.fn(async () => {}), openUrl)
    await act(async () => { button('Tell me more').click() })
    expect(send).toHaveBeenCalledWith('More details please')
    await act(async () => { button('Open site').click() })
    expect(openUrl).toHaveBeenCalledWith('https://example.com')
  })

  it('renders nothing for an empty fence', async () => {
    await mount('   ', false)
    expect(container!.querySelector('[data-guncat-openui]')).toBeNull()
  })
})
