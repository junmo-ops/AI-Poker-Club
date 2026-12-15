'use client'

import { useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { loadFree, withTableLock } from '@/lib/freeSave'
import { FREE_ID, freeVenue } from '@/config/freeTable'
import { Table } from '@/components/table/Table'
import { Splash } from '@/components/Splash'
import { useProfile } from '@/store/profile'
import { useGame } from '@/store/game'

export function PlayClient() {
  const { venue: venueId } = useParams<{ venue: string }>()
  const router = useRouter()
  const started = useRef<string | null>(null)
  // Readiness is derived from the game store (external), so no in-effect setState.
  const activeVenue = useGame((s) => s.venue)
  useEffect(() => {
    const pause = () => useGame.getState().pauseAI(true)
    const resume = () => {
      if (!document.hidden && useGame.getState().venue?.id === venueId)
        useGame.getState().pauseAI(false)
    }
    // A reload can reject fetch before pagehide. Invalidate the turn before
    // that rejection can commit a network fallback to the saved hand.
    window.addEventListener('beforeunload', pause)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', resume)
    if (useGame.getState().venue?.id === venueId && started.current === venueId) resume()
    const visibility = () => {
      if (venueId === FREE_ID) document.hidden ? pause() : resume()
    }
    document.addEventListener('freeze', pause)
    document.addEventListener('resume', resume)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('freeze', pause)
      document.removeEventListener('resume', resume)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('beforeunload', pause)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('pageshow', resume)
      pause()
    }
  }, [venueId])

  useEffect(() => {
    if (started.current === venueId) return
    started.current = venueId

    const profile = useProfile.getState()
    if (!profile.created || !profile.avatar) {
      router.replace('/welcome')
      return
    }
    if (venueId === FREE_ID) {
      let active = true
      void withTableLock(() => {
        if (!active) return
        const saved = loadFree()
        if (!saved || (!saved.snapshot && !saved.pending)) {
          router.replace('/game/free')
          return
        }
        const venue = freeVenue(saved.spec)
        if (saved.snapshot)
          useGame.getState().resumeTable(venue, {
            ...saved.snapshot,
            seats: saved.snapshot.seats.map((s) =>
              s.isHuman ? { ...s, name: profile.name, avatar: profile.avatar! } : s,
            ),
          })
        else useGame.getState().sitDown(venue, { name: profile.name, avatar: profile.avatar! })
      })
      return () => {
        active = false
        started.current = null
      }
    }
    router.replace('/game')
  }, [venueId, router])
  if (activeVenue?.id !== venueId) return <Splash />
  return <Table />
}
