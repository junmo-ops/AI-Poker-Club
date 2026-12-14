'use client'
import { useEffect } from 'react'
import { Splash } from '@/components/Splash'
export default function Welcome() {
  useEffect(() => {
    location.replace('/game')
  }, [])
  return <Splash />
}
