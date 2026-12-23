import { useId } from "react";
import { cn } from "@/lib/utils";

const PALETTES = [
  {
    base: "#f5f4f6",
    sky: "#cfe1f8",
    warm: "#f4e6d4",
    lavender: "#e5dcf4",
    meadow: "#dce8df",
    ridgeA: "#d3dfee",
    ridgeB: "#ebe2d6",
    glow: "#ffffff",
  },
  {
    base: "#f4f6f5",
    sky: "#d4e6e2",
    warm: "#f3e8d7",
    lavender: "#dbe5f5",
    meadow: "#e3ece0",
    ridgeA: "#d0e1dc",
    ridgeB: "#eae2d5",
    glow: "#ffffff",
  },
  {
    base: "#f7f4f2",
    sky: "#dde4f5",
    warm: "#f3dfc9",
    lavender: "#eedee9",
    meadow: "#e6e4d8",
    ridgeA: "#e1d6cc",
    ridgeB: "#d8dfec",
    glow: "#ffffff",
  },
] as const;

/**
 * 极简柔和的低饱和水彩晨雾横幅，采用多层柔光光斑与细微纸纹肌理。
 * 纯 SVG 矢量渐变，零外部图片依赖。
 */
export function ArticleBanner({
  variant = 0,
  className,
}: {
  variant?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const palette = PALETTES[Math.abs(variant) % PALETTES.length] ?? PALETTES[0];

  return (
    <div
      data-reader-banner
      className={cn(
        "relative h-28 w-full overflow-hidden rounded-2xl border border-black/[0.03] sm:h-36",
        className,
      )}
      style={{ backgroundColor: palette.base }}
      aria-hidden="true"
    >
      <svg
        className="size-full object-cover"
        viewBox="0 0 960 220"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={`${uid}-sky`} cx="18%" cy="22%" r="56%">
            <stop offset="0%" stopColor={palette.sky} stopOpacity="0.92" />
            <stop offset="65%" stopColor={palette.sky} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette.sky} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-warm`} cx="78%" cy="28%" r="52%">
            <stop offset="0%" stopColor={palette.warm} stopOpacity="0.94" />
            <stop offset="62%" stopColor={palette.warm} stopOpacity="0.32" />
            <stop offset="100%" stopColor={palette.warm} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-lavender`} cx="46%" cy="84%" r="54%">
            <stop offset="0%" stopColor={palette.lavender} stopOpacity="0.72" />
            <stop offset="100%" stopColor={palette.lavender} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-meadow`} cx="62%" cy="94%" r="48%">
            <stop offset="0%" stopColor={palette.meadow} stopOpacity="0.62" />
            <stop offset="100%" stopColor={palette.meadow} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-sun`} cx="30%" cy="46%" r="22%">
            <stop offset="0%" stopColor={palette.glow} stopOpacity="0.88" />
            <stop offset="55%" stopColor={palette.glow} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-veil`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.38" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.24" />
          </linearGradient>
          <filter id={`${uid}-soft`} x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id={`${uid}-grain`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.035" />
            </feComponentTransfer>
          </filter>
        </defs>

        <rect width="960" height="220" fill={palette.base} />
        <rect width="960" height="220" fill={`url(#${uid}-sky)`} />
        <rect width="960" height="220" fill={`url(#${uid}-warm)`} />
        <rect width="960" height="220" fill={`url(#${uid}-lavender)`} />
        <rect width="960" height="220" fill={`url(#${uid}-meadow)`} />

        <g filter={`url(#${uid}-soft)`}>
          <ellipse cx="265" cy="96" rx="130" ry="44" fill={palette.glow} fillOpacity="0.58" />
          <ellipse cx="690" cy="88" rx="150" ry="42" fill={palette.warm} fillOpacity="0.46" />
          <ellipse cx="485" cy="146" rx="210" ry="48" fill={palette.sky} fillOpacity="0.38" />
        </g>

        <path
          d="M0 168 C190 132, 360 182, 560 148 C730 120, 845 154, 960 132 L960 220 L0 220 Z"
          fill={palette.ridgeA}
          fillOpacity="0.36"
        />
        <path
          d="M0 188 C220 156, 430 198, 665 166 C810 148, 895 168, 960 158 L960 220 L0 220 Z"
          fill={palette.ridgeB}
          fillOpacity="0.46"
        />

        <rect width="960" height="220" fill={`url(#${uid}-sun)`} />
        <rect width="960" height="220" fill={`url(#${uid}-veil)`} />
        <rect width="960" height="220" filter={`url(#${uid}-grain)`} />
      </svg>
    </div>
  );
}
