import { cn } from "@/lib/utils";

/**
 * Знак ColorCRM в интерфейсе: двухцветное кольцо с диагональным швом.
 * Фон прозрачный — в отличие от иконки приложения, здесь знак живёт на
 * поверхности сайдбара и не должен нести свою плашку.
 *
 * Градиенты имеют уникальные id: два знака на одной странице с одинаковыми
 * id в SVG ломают заливку во втором.
 */
export function ColorCrmLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={cn("h-5 w-5 shrink-0", className)}
      role="img"
      aria-label="ColorCRM"
    >
      <defs>
        <linearGradient
          id="crm-logo-warm"
          x1="170"
          y1="150"
          x2="640"
          y2="740"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#FFC24B" />
          <stop offset="1" stopColor="#FF6A38" />
        </linearGradient>
        <linearGradient
          id="crm-logo-cool"
          x1="400"
          y1="340"
          x2="880"
          y2="900"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#35D6C2" />
          <stop offset="1" stopColor="#4F8CFF" />
        </linearGradient>
        <clipPath id="crm-logo-warm-clip">
          <polygon points="-300,-300 1324,-300 -300,1324" />
        </clipPath>
        <clipPath id="crm-logo-cool-clip">
          <polygon points="1324,1324 1324,-300 -300,1324" />
        </clipPath>
        <mask id="crm-logo-ring">
          <circle cx="512" cy="512" r="298" fill="none" stroke="#FFFFFF" strokeWidth="244" />
        </mask>
      </defs>

      <g clipPath="url(#crm-logo-warm-clip)">
        <circle
          cx="512"
          cy="512"
          r="298"
          fill="none"
          stroke="url(#crm-logo-warm)"
          strokeWidth="244"
        />
      </g>
      <g clipPath="url(#crm-logo-cool-clip)">
        <circle
          cx="512"
          cy="512"
          r="298"
          fill="none"
          stroke="url(#crm-logo-cool)"
          strokeWidth="244"
        />
      </g>

      {/* Шов цветом поверхности сайдбара: кольцо читается как разрезанное. */}
      <g mask="url(#crm-logo-ring)">
        <line
          x1="-300"
          y1="1324"
          x2="1324"
          y2="-300"
          stroke="var(--color-surface)"
          strokeWidth="40"
        />
      </g>
    </svg>
  );
}
