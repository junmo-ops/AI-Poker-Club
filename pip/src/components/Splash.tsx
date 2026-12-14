import { BrandLogo } from './BrandLogo'

// Prerendered for first paint, with no timer or JS transition.
export function Splash() {
  return (
    <div data-safe-top data-plain className="brand-splash">
      <BrandLogo size="min(78vw, 340px)" />
    </div>
  )
}
