import { cn } from "@/lib/utils";

const PALETTES = [
  {
    base: "#f5f4f7",
    washA: "#dce7f7",
    washB: "#efe7dc",
    washC: "#e4dff2",
    ridgeA: "#d8dfeb",
    ridgeB: "#e6dfd4",
    accent: "#b6cbe8",
  },
  {
    base: "#f5f6f4",
    washA: "#ddeae5",
    washB: "#f2eadc",
    washC: "#e1e8f5",
    ridgeA: "#d6e2dd",
    ridgeB: "#e7e1d5",
    accent: "#b8d4cc",
  },
  {
    base: "#f7f5f3",
    washA: "#f2e5d8",
    washB: "#e3e8f6",
    washC: "#ede3ec",
    ridgeA: "#e4d8cc",
    ridgeB: "#dbe0ec",
    accent: "#d9c2b2",
  },
] as const;

/**
 * 极简柔和的低饱和水彩晨雾横幅，呼应文档阅读页的轻盈留白质感。
 * 纯 SVG 矢量渐变，零外部图片依赖。
 */
export function ArticleBanner({
  variant = 0,
  className,
}: {
  variant?: number;
  className?: string;
}) {
  const palette = PALETTES[Math.abs(variant) % PALETTES.length] ?? PALETTES[0];

  return (
    <div
      className={cn(
        "relative h-24 w-full overflow-hidden rounded-2xl border border-black/[0.035] sm:h-32",
        className,
      )}
      style={{ backgroundColor: palette.base }}
      aria-hidden="true"
    >
      <svg
        className="size-full object-cover"
        viewBox="0 0 960 200"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={`mist-a-${variant}`} cx="24%" cy="32%" r="52%">
            <stop offset="0%" stopColor={palette.washA} stopOpacity="0.92" />
            <stop offset="100%" stopColor={palette.washA} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`mist-b-${variant}`} cx="72%" cy="38%" r="48%">
            <stop offset="0%" stopColor={palette.washB} stopOpacity="0.9" />
            <stop offset="100%" stopColor={palette.washB} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`mist-c-${variant}`} cx="48%" cy="78%" r="56%">
            <stop offset="0%" stopColor={palette.washC} stopOpacity="0.72" />
            <stop offset="100%" stopColor={palette.washC} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`horizon-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        <rect width="960" height="200" fill={palette.base} />
        <rect width="960" height="200" fill={`url(#mist-a-${variant})`} />
        <rect width="960" height="200" fill={`url(#mist-b-${variant})`} />
        <rect width="960" height="200" fill={`url(#mist-c-${variant})`} />

        <path
          d="M0 158 C180 124, 340 168, 540 138 C720 112, 830 144, 960 122 L960 200 L0 200 Z"
          fill={palette.ridgeA}
          fillOpacity="0.42"
        />
        <path
          d="M0 176 C210 146, 410 184, 640 154 C790 136, 885 156, 960 148 L960 200 L0 200 Z"
          fill={palette.ridgeB}
          fillOpacity="0.52"
        />
        <circle cx="248" cy="76" r="24" fill={palette.accent} fillOpacity="0.28" />
        <circle cx="268" cy="86" r="14" fill="#ffffff" fillOpacity="0.55" />
        <rect width="960" height="200" fill={`url(#horizon-${variant})`} />
      </svg>
    </div>
  );
}
