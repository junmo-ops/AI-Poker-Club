'use client'

import { useEffect } from 'react'
import { useProfile } from '@/store/profile'
import { soundPackById } from '@/config/cosmetics'
import { haptics } from '@/lib/haptics'
import { inApp } from '@/lib/nativeApp'
import { sound } from '@/lib/sound'

export function AppBoot() {
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => {})

    const profile = useProfile.getState()
    sound.boot()
    sound.setPack(soundPackById(profile.soundPack))

    // Haptics follow sound: every cue that plays fires its matching buzz, so
    // nothing has to remember to call both. The setting is read live at each
    // cue rather than copied in, so switching it off stops the next one.
    sound.onPlay((cue) => {
      if (useProfile.getState().haptics) haptics.fire(cue)
    })

    // In the store app, a marker for CSS (globals.css): springy scroll, and
    // the page padding itself past the notch and home bar, which the shell
    // draws the web view behind. Set after hydration: React never renders
    // this attribute, so it never takes it away.
    if (inApp()) document.documentElement.dataset.pipApp = ''

    return () => sound.onPlay(null)
  }, [])

  return null
}
