import { brandTitle } from '@/config/brand'

/** SVG backgrounds keep the transparent lockup and the table's tinted mask independent of fonts in the surrounding UI. */
export function BrandLogo({
  variant = 'full',
  size = 288,
  decorative = false,
}: {
  variant?: 'full' | 'mark' | 'mono'
  size?: number | string
  decorative?: boolean
}) {
  return (
    <span
      className={`brand-logo brand-${variant}`}
      role="img"
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : brandTitle}
      style={{ width: size }}
    />
  )
}
