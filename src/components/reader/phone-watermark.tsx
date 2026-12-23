const WATERMARK_WIDTH = 360;
const WATERMARK_HEIGHT = 190;

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => {
    switch (character) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case '"':
        return "&quot;";
      default:
        return "&apos;";
    }
  });
}

/**
 * 用 CSS 平铺背景替代整篇文档高度的 SVG pattern DOM，
 * 减少长文档滚动时的图层节点和重绘压力。
 */
export function PhoneWatermark({ phone }: { phone: string }) {
  const pattern = `<svg xmlns="http://www.w3.org/2000/svg" width="${WATERMARK_WIDTH}" height="${WATERMARK_HEIGHT}"><text x="34" y="96" fill="#64748b" font-size="14" font-family="sans-serif">${escapeXml(phone)}</text></svg>`;

  return (
    <div
      className="pointer-events-none absolute inset-0 select-none bg-repeat opacity-[0.05]"
      style={{
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(pattern)}")`,
        backgroundSize: `${WATERMARK_WIDTH}px ${WATERMARK_HEIGHT}px`,
      }}
      aria-hidden="true"
    />
  );
}
