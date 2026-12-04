"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Знак ColorCRM в интерфейсе: двухцветное кольцо с диагональным швом.
 * Фон прозрачный — в отличие от иконки приложения, здесь знак живёт на
 * поверхности сайдбара и не должен нести свою плашку.
 *
 * Градиенты, clipPath и mask используют useId(): два знака на одной странице
 * (например, скрытый AppSidebar и видимый TopBar на мобильном) не должны
 * делить одинаковые SVG id.
 */
export function ColorCrmLogo({
  className,
  seamColor = "var(--color-chrome)",
}: {
  className?: string;
  seamColor?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const warmId = `${uid}-warm`;
  const coolId = `${uid}-cool`;
  const warmClipId = `${uid}-warm-clip`;
  const coolClipId = `${uid}-cool-clip`;
  const maskId = `${uid}-ring`;

  return (
    <svg
      viewBox="0 0 1024 1024"
      className={cn("h-5 w-5 shrink-0", className)}
      role="img"
      aria-label="ColorCRM"
    >
      <defs>
        <linearGradient
          id={warmId}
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
          id={coolId}
          x1="400"
          y1="340"
          x2="880"
          y2="900"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#35D6C2" />
          <stop offset="1" stopColor="#4F8CFF" />
        </linearGradient>
        <clipPath id={warmClipId}>
          <polygon points="-300,-300 1324,-300 -300,1324" />
        </clipPath>
        <clipPath id={coolClipId}>
          <polygon points="1324,1324 1324,-300 -300,1324" />
        </clipPath>
        <mask id={maskId}>
          <circle cx="512" cy="512" r="298" fill="none" stroke="#FFFFFF" strokeWidth="244" />
        </mask>
      </defs>

      <g clipPath={`url(#${warmClipId})`}>
        <circle
          cx="512"
          cy="512"
          r="298"
          fill="none"
          stroke={`url(#${warmId})`}
          strokeWidth="244"
        />
      </g>
      <g clipPath={`url(#${coolClipId})`}>
        <circle
          cx="512"
          cy="512"
          r="298"
          fill="none"
          stroke={`url(#${coolId})`}
          strokeWidth="244"
        />
      </g>

      {/* Шов цветом поверхности: кольцо читается как разрезанное. */}
      <g mask={`url(#${maskId})`}>
        <line x1="-300" y1="1324" x2="1324" y2="-300" stroke={seamColor} strokeWidth="40" />
      </g>
    </svg>
  );
}
