import type { Buzz } from './haptics'
type AppCapability = 'haptic'
type NativeMessage = { type: 'haptic'; buzz: Buzz }
interface PipAppFlag {
  platform: 'ios' | 'android'
  /** The app's own version, which is not the web build's. */
  version: string
  /** What this build handles. */
  supports?: AppCapability[]
}

type BridgeWindow = Window & {
  PipApp?: PipAppFlag
  ReactNativeWebView?: { postMessage: (data: string) => void }
}

function bridge(): BridgeWindow | null {
  if (typeof window === 'undefined') return null
  const w = window as BridgeWindow
  return w.PipApp && typeof w.ReactNativeWebView?.postMessage === 'function' ? w : null
}

/** Running inside the store app rather than a browser or the PWA. */
export function inApp(): boolean {
  return bridge() !== null
}

/**
 * Whether this install of the app handles a message type. Check before relying
 * on one: the website ships ahead of the app, and people keep old builds for
 * months, so a feature that needs a newer app must fall back to the web flow
 * when this is false.
 */
export function appSupports(capability: AppCapability): boolean {
  return bridge()?.PipApp?.supports?.includes(capability) ?? false
}

/** Send a message to the shell. Does nothing outside the app. */
export function postToApp(message: NativeMessage): void {
  bridge()?.ReactNativeWebView?.postMessage(JSON.stringify(message))
}
