"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Знак ColorCRM в интерфейсе: аддитивная триада «Colorist Triad — Liquid Glass»
 * (три оптические линзы с пересечениями и белым ядром D65) без подложки.
 *
 * Градиенты и clipPath используют useId(): два знака на одной странице
 * (например, скрытый AppSidebar и видимый TopBar на мобильном) не должны
 * делить одинаковые SVG id.
 */
export function ColorCrmLogo({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const rId = `${uid}-r`;
  const gId = `${uid}-g`;
  const bId = `${uid}-b`;
  const rgId = `${uid}-rg`;
  const rbId = `${uid}-rb`;
  const gbId = `${uid}-gb`;
  const wId = `${uid}-w`;
  const rimId = `${uid}-rim`;
  const clipR = `${uid}-clip-r`;
  const clipG = `${uid}-clip-g`;

  return (
    <svg
      viewBox="0 0 1024 1024"
      className={cn("h-5 w-5 shrink-0", className)}
      role="img"
      aria-label="ColorCRM"
    >
      <defs>
        <radialGradient id={rId} cx="468" cy="296" r="320" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF9580" />
          <stop offset="0.55" stopColor="#F43F5E" />
          <stop offset="1" stopColor="#BE123C" />
        </radialGradient>
        <radialGradient id={gId} cx="312" cy="560" r="320" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6EE7B7" />
          <stop offset="0.55" stopColor="#10B981" />
          <stop offset="1" stopColor="#0F766E" />
        </radialGradient>
        <radialGradient id={bId} cx="624" cy="560" r="320" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#93C5FD" />
          <stop offset="0.55" stopColor="#5B8CFF" />
          <stop offset="1" stopColor="#3730A3" />
        </radialGradient>

        <linearGradient
          id={rgId}
          x1="340"
          y1="400"
          x2="495"
          y2="555"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#FEF08A" />
          <stop offset="1" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient
          id={rbId}
          x1="530"
          y1="400"
          x2="685"
          y2="555"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#F5D0FE" />
          <stop offset="1" stopColor="#E879F9" />
        </linearGradient>
        <linearGradient
          id={gbId}
          x1="512"
          y1="535"
          x2="512"
          y2="795"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#A5F3FC" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
        <radialGradient id={wId} cx="512" cy="528" r="120" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.75" stopColor="#F8FAFC" />
          <stop offset="1" stopColor="#E2E8F0" />
        </radialGradient>

        <linearGradient
          id={rimId}
          x1="200"
          y1="140"
          x2="840"
          y2="860"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.04" />
        </linearGradient>

        <clipPath id={clipR}>
          <circle cx="512" cy="362" r="276" />
        </clipPath>
        <clipPath id={clipG}>
          <circle cx="362" cy="622" r="276" />
        </clipPath>
      </defs>

      <circle cx="512" cy="362" r="276" fill={`url(#${rId})`} />
      <circle cx="362" cy="622" r="276" fill={`url(#${gId})`} />
      <circle cx="662" cy="622" r="276" fill={`url(#${bId})`} />

      <g clipPath={`url(#${clipR})`}>
        <circle cx="362" cy="622" r="276" fill={`url(#${rgId})`} />
      </g>
      <g clipPath={`url(#${clipR})`}>
        <circle cx="662" cy="622" r="276" fill={`url(#${rbId})`} />
      </g>
      <g clipPath={`url(#${clipG})`}>
        <circle cx="662" cy="622" r="276" fill={`url(#${gbId})`} />
      </g>
      <g clipPath={`url(#${clipR})`}>
        <g clipPath={`url(#${clipG})`}>
          <circle cx="662" cy="622" r="276" fill={`url(#${wId})`} />
        </g>
      </g>

      <circle cx="512" cy="362" r="270" fill="none" stroke={`url(#${rimId})`} strokeWidth="12" />
      <circle cx="362" cy="622" r="270" fill="none" stroke={`url(#${rimId})`} strokeWidth="12" />
      <circle cx="662" cy="622" r="270" fill="none" stroke={`url(#${rimId})`} strokeWidth="12" />
    </svg>
  );
}
