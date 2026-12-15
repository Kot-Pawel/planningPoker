import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AnimationSwitch from '@/components/AnimationSwitch'

describe('animation preference', () => {
  let container: HTMLDivElement
  let root: Root
  let motionChange: ((event: MediaQueryListEvent) => void) | undefined

  function render() {
    act(() => root.render(<StrictMode><AnimationSwitch /></StrictMode>))
  }

  function toggle() {
    const button = container.querySelector('button')
    if (!button) throw new Error('Animation switch not found')
    act(() => button.click())
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      addEventListener: (_type: string, handler: (event: MediaQueryListEvent) => void) => {
        motionChange = handler
      },
      removeEventListener: () => {},
    })))
    localStorage.clear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    localStorage.clear()
    delete document.documentElement.dataset.animations
    motionChange = undefined
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('saves the switch state and restores it after remounting', () => {
    render()
    expect(container.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('true')
    toggle()
    expect(document.documentElement.dataset.animations).toBe('off')
    expect(localStorage.getItem('planning-poker-animations')).toBe('off')

    act(() => root.unmount())
    root = createRoot(container)
    render()
    expect(container.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false')
    toggle()
    expect(document.documentElement.dataset.animations).toBe('on')
    expect(localStorage.getItem('planning-poker-animations')).toBe('on')
  })

  it('follows system motion changes until the user chooses a preference', () => {
    render()
    act(() => motionChange?.({ matches: true } as MediaQueryListEvent))
    expect(document.documentElement.dataset.animations).toBe('off')
    expect(container.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false')

    toggle()
    act(() => motionChange?.({ matches: false } as MediaQueryListEvent))
    act(() => motionChange?.({ matches: true } as MediaQueryListEvent))
    expect(document.documentElement.dataset.animations).toBe('on')
  })

  it('starts with animations off when the system requests reduced motion', () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })
    render()
    expect(container.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false')
    expect(document.documentElement.dataset.animations).toBe('off')
  })

  it('keeps the selection for the current page and reports storage failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage unavailable') })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render()
    toggle()
    expect(document.documentElement.dataset.animations).toBe('off')
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('could not be saved')
    expect(console.error).toHaveBeenCalled()
  })
})
