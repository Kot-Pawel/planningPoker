import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Timestamp } from 'firebase/firestore'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ResultsDisplay from '@/components/ResultsDisplay'
import { useSession } from '@/context/SessionContext'
import type { Participant, Round, Session, Vote } from '@/types/firestore'

vi.mock('@/context/SessionContext', () => ({ useSession: vi.fn() }))

const now = Timestamp.now()
const participants: Participant[] = ['a', 'b'].map((userId) => ({
  userId, name: userId, joinedAt: now, lastSeen: now, isModerator: false,
}))
const session: Session = {
  sessionId: 'session', sessionName: 'Test', createdAt: now, state: 'open',
  cardOptions: ['1', '2', '3', '5', '?'],
  cardValueMap: { '1': 1, '2': 2, '3': 3, '5': 5, '?': null },
  moderatorId: 'a', currentRoundId: 'round-1',
}
const round: Round = { roundId: 'round-1', roundNumber: 1, startedAt: now, revealed: true }
const vote = (userId: string, value: string | null): Vote => ({ userId, value, votedAt: now })

describe('unanimous celebration', () => {
  let container: HTMLDivElement
  let root: Root
  let context: ReturnType<typeof useSession>

  function render() {
    vi.mocked(useSession).mockReturnValue(context)
    act(() => root.render(<StrictMode><ResultsDisplay /></StrictMode>))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    context = {
      userId: 'a', session, participants, currentRound: round,
      votes: [vote('a', '5'), vote('b', '5')],
      myVote: null, isModerator: true, loading: false, error: null,
    }
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('celebrates a revealed unanimous vote and dismisses even after live updates', () => {
    render()
    expect(container.textContent).toContain('UNANIMOUS!')
    expect(container.querySelector('.unanimous-card')?.textContent).toBe('5')
    expect(container.querySelector('[role="status"]')).not.toBeNull()

    act(() => vi.advanceTimersByTime(2000))
    context = { ...context, votes: [...context.votes] }
    render()
    act(() => vi.advanceTimersByTime(3000))
    expect(container.textContent).not.toContain('UNANIMOUS!')
    expect(container.textContent).toContain('Average')
  })

  it('does not celebrate unrevealed, missing, abstained, or differing votes', () => {
    context = { ...context, currentRound: { ...round, revealed: false } }
    render()
    expect(container.textContent).not.toContain('UNANIMOUS!')

    context = { ...context, currentRound: round, votes: [vote('a', '5')] }
    render()
    expect(container.textContent).not.toContain('UNANIMOUS!')

    context = { ...context, votes: [vote('a', '5'), vote('b', null)] }
    render()
    expect(container.textContent).not.toContain('UNANIMOUS!')

    context = { ...context, votes: [vote('a', '1'), vote('b', '5')] }
    render()
    expect(container.textContent).not.toContain('UNANIMOUS!')
    expect(container.querySelector('.text-amber-700')).not.toBeNull()
  })

  it('celebrates non-numeric cards and does not carry a celebration into a new round', () => {
    context = { ...context, votes: [vote('a', '?'), vote('b', '?')] }
    render()
    expect(container.querySelector('.unanimous-card')?.textContent).toBe('?')

    context = {
      ...context,
      currentRound: { ...round, roundId: 'round-2' },
      votes: [vote('a', '1')],
    }
    render()
    expect(container.textContent).not.toContain('UNANIMOUS!')

    context = { ...context, votes: [vote('a', '2'), vote('b', '2')] }
    render()
    expect(container.querySelector('.unanimous-card')?.textContent).toBe('2')
  })
})
