import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Timestamp } from 'firebase/firestore'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RoundAnnouncement from '@/components/RoundAnnouncement'
import { useSession } from '@/context/SessionContext'
import type { Round, Session } from '@/types/firestore'

vi.mock('@/context/SessionContext', () => ({ useSession: vi.fn() }))

const now = Timestamp.now()
const session: Session = {
  sessionId: 'session', sessionName: 'Test', createdAt: now, state: 'open',
  cardOptions: ['1'], cardValueMap: { '1': 1 },
  moderatorId: 'a', currentRoundId: 'round-1',
}
const round: Round = { roundId: 'round-1', roundNumber: 1, startedAt: now, revealed: false }

describe('round announcement', () => {
  let container: HTMLDivElement
  let root: Root
  let context: ReturnType<typeof useSession>

  function render() {
    vi.mocked(useSession).mockReturnValue(context)
    act(() => root.render(<StrictMode><RoundAnnouncement /></StrictMode>))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    context = {
      userId: 'a', session, participants: [], currentRound: round, votes: [],
      myVote: null, isModerator: false, loading: false, error: null,
    }
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('announces a new round only after its data arrives, then dismisses', () => {
    render()
    expect(container.textContent).toBe('')

    context = { ...context, session: { ...session, currentRoundId: 'round-2' } }
    render()
    expect(container.textContent).toBe('')

    context = { ...context, currentRound: { ...round, roundId: 'round-2', roundNumber: 2 } }
    render()
    expect(container.querySelector('[role="status"] .sr-only')?.textContent).toBe('Round 2. Fight!')

    act(() => vi.advanceTimersByTime(2800))
    expect(container.textContent).toBe('')
    render()
    expect(container.textContent).toBe('')
  })

  it('replaces an active announcement when another round starts', () => {
    render()
    context = {
      ...context,
      session: { ...session, currentRoundId: 'round-2' },
      currentRound: { ...round, roundId: 'round-2', roundNumber: 2 },
    }
    render()
    act(() => vi.advanceTimersByTime(2000))

    context = {
      ...context,
      session: { ...session, currentRoundId: 'round-3' },
      currentRound: { ...round, roundId: 'round-3', roundNumber: 3 },
    }
    render()
    act(() => vi.advanceTimersByTime(800))
    expect(container.querySelector('.sr-only')?.textContent).toBe('Round 3. Fight!')
    act(() => vi.advanceTimersByTime(2000))
    expect(container.textContent).toBe('')
  })

  it('ignores a stale round snapshot if another round has already started', () => {
    render()
    context = { ...context, session: { ...session, currentRoundId: 'round-2' } }
    render()
    context = {
      ...context,
      session: { ...session, currentRoundId: 'round-3' },
      currentRound: { ...round, roundId: 'round-2', roundNumber: 2 },
    }
    render()
    expect(container.textContent).toBe('')

    context = { ...context, currentRound: { ...round, roundId: 'round-3', roundNumber: 3 } }
    render()
    expect(container.querySelector('.sr-only')?.textContent).toBe('Round 3. Fight!')
  })

  it('does not replay the current round when joining or refreshing', () => {
    context = {
      ...context,
      session: { ...session, currentRoundId: 'round-5' },
      currentRound: null,
    }
    render()
    context = { ...context, currentRound: { ...round, roundId: 'round-5', roundNumber: 5 } }
    render()
    expect(container.textContent).toBe('')
  })
})
