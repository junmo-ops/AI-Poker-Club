import { brand, brandTitle } from '@/config/brand'

/** Render the wordmark as live type at the device’s native resolution. */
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
    >
      {variant === 'full' && (
        <>
          <span className="brand-mark" />
          <span className="brand-wordmark">
            <span>{brand.name}</span>
            <span lang="en">{brand.english}</span>
          </span>
        </>
      )}
    </span>
  )
}
