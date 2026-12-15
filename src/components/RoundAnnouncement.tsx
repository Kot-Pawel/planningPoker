import { useEffect, useRef, useState } from 'react'
import { useSession } from '@/context/SessionContext'

interface Announcement {
  roundId: string
  roundNumber: number
}

export default function RoundAnnouncement() {
  const { session, currentRound } = useSession()
  const previousRoundId = useRef(session?.currentRoundId)
  const pendingRoundId = useRef<string | null>(null)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)

  useEffect(() => {
    const roundId = session?.currentRoundId
    if (!roundId) return

    if (!previousRoundId.current) {
      previousRoundId.current = roundId
      return
    }

    if (roundId !== previousRoundId.current) {
      previousRoundId.current = roundId
      pendingRoundId.current = roundId
    }

    if (pendingRoundId.current === roundId && currentRound?.roundId === roundId) {
      pendingRoundId.current = null
      setAnnouncement({ roundId, roundNumber: currentRound.roundNumber })
    }
  }, [session?.currentRoundId, currentRound?.roundId, currentRound?.roundNumber])

  useEffect(() => {
    if (!announcement) return
    const timer = setTimeout(() => setAnnouncement(null), 2800)
    return () => clearTimeout(timer)
  }, [announcement])

  const visible = announcement?.roundId === session?.currentRoundId ? announcement : null

  return (
    <div role="status" aria-live="polite">
      {visible && (
        <div className="round-announcement" key={visible.roundId}>
          <span className="sr-only">Round {visible.roundNumber}. Fight!</span>
          <div className="round-announcement-stage" aria-hidden="true">
            <div className="round-announcement-glow" />
            <p className="round-announcement-round">Round {visible.roundNumber}</p>
            <p className="round-announcement-fight">Fight!</p>
          </div>
        </div>
      )}
    </div>
  )
}
