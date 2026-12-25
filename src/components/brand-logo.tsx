import logoFull from '@/assets/brand/TresAssist-logo-completo.svg'
import logoMark from '@/assets/brand/TresAssist-isotipo.svg'
import { cn } from '@/lib/utils'

export type BrandLogoVariant = 'full' | 'mark' | 'auto'

type BrandLogoProps = {
  variant?: BrandLogoVariant
  className?: string
  markClassName?: string
  fullClassName?: string
}

export function BrandLogo({
  variant = 'auto',
  className,
  markClassName,
  fullClassName,
}: BrandLogoProps) {
  if (variant === 'mark') {
    return (
      <img
        src={logoMark}
        alt="TresAssist"
        className={cn('size-9 shrink-0', markClassName, className)}
      />
    )
  }

  if (variant === 'full') {
    return (
      <img
        src={logoFull}
        alt="TresAssist"
        className={cn('h-9 w-auto shrink-0', fullClassName, className)}
      />
    )
  }

  return (
    <span
      className={cn('inline-flex items-center', className)}
      role="img"
      aria-label="TresAssist"
    >
      <img
        src={logoMark}
        alt=""
        className={cn('size-9 shrink-0 sm:hidden', markClassName)}
      />
      <img
        src={logoFull}
        alt=""
        className={cn('hidden h-9 w-auto shrink-0 sm:block', fullClassName)}
      />
    </span>
  )
}
