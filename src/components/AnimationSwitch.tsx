import { useEffect, useLayoutEffect, useState } from 'react'

const STORAGE_KEY = 'planning-poker-animations'

function readPreference(): boolean | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'on') return true
    if (saved === 'off') return false
  } catch (error) {
    console.error('Could not read animation preference', error)
  }
  return null
}

export default function AnimationSwitch() {
  const [preference, setPreference] = useState<boolean | null>(readPreference)
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  )
  const [storageError, setStorageError] = useState(false)
  const enabled = preference ?? !reducedMotion

  useLayoutEffect(() => {
    document.documentElement.dataset.animations = enabled ? 'on' : 'off'
  }, [enabled])

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!media) return
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  function toggle() {
    const next = !enabled
    setPreference(next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
      setStorageError(false)
    } catch (error) {
      console.error('Could not save animation preference', error)
      setStorageError(true)
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={toggle}
        className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Animations
        <span
          aria-hidden="true"
          className={`relative h-5 w-9 rounded-full ${enabled ? 'bg-indigo-600' : 'bg-gray-400'}`}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white ${enabled ? 'right-0.5' : 'left-0.5'}`} />
        </span>
        <span aria-hidden="true">{enabled ? 'On' : 'Off'}</span>
      </button>
      {storageError && <p role="alert" className="text-xs text-red-600">Preference could not be saved.</p>}
    </div>
  )
}
