interface PixelIconProps {
  size?: number;
  className?: string;
}

export function PixelCoin({ size = 18, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      {/* Dark pixel border */}
      <rect x="5" y="1" width="6" height="1" fill="#451a03" />
      <rect x="3" y="2" width="2" height="1" fill="#451a03" />
      <rect x="11" y="2" width="2" height="1" fill="#451a03" />
      <rect x="2" y="3" width="1" height="2" fill="#451a03" />
      <rect x="13" y="3" width="1" height="2" fill="#451a03" />
      <rect x="1" y="5" width="1" height="6" fill="#451a03" />
      <rect x="14" y="5" width="1" height="6" fill="#451a03" />
      <rect x="2" y="11" width="1" height="2" fill="#451a03" />
      <rect x="13" y="11" width="1" height="2" fill="#451a03" />
      <rect x="3" y="13" width="2" height="1" fill="#451a03" />
      <rect x="11" y="13" width="2" height="1" fill="#451a03" />
      <rect x="5" y="14" width="6" height="1" fill="#451a03" />

      {/* Warm amber rim */}
      <rect x="5" y="2" width="6" height="12" fill="#d97706" />
      <rect x="3" y="3" width="10" height="10" fill="#d97706" />
      <rect x="2" y="5" width="12" height="6" fill="#d97706" />

      {/* Bright gold face */}
      <rect x="5" y="3" width="6" height="10" fill="#fbbf24" />
      <rect x="4" y="4" width="8" height="8" fill="#fbbf24" />
      <rect x="3" y="5" width="10" height="6" fill="#fbbf24" />

      {/* Specular gleam */}
      <rect x="5" y="3" width="4" height="1" fill="#fef08a" />
      <rect x="4" y="4" width="2" height="2" fill="#fef08a" />
      <rect x="3" y="5" width="1" height="4" fill="#fef08a" />

      {/* Inner mint ridge */}
      <rect x="7" y="5" width="2" height="6" fill="#b45309" />
      <rect x="7" y="5" width="1" height="5" fill="#fde047" />
      {/* Bottom rim shadow */}
      <rect x="5" y="12" width="6" height="1" fill="#b45309" />
      <rect x="11" y="10" width="1" height="2" fill="#b45309" />
    </svg>
  );
}

export function PixelStar({
  size = 16,
  filled = true,
  className = '',
}: PixelIconProps & { filled?: boolean }) {
  const outer = filled ? '#d97706' : '#334155';
  const inner = filled ? '#fbbf24' : '#1e293b';
  const gleam = filled ? '#fef08a' : '#475569';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      <rect x="7" y="1" width="2" height="14" fill={outer} />
      <rect x="6" y="3" width="4" height="10" fill={outer} />
      <rect x="1" y="5" width="14" height="3" fill={outer} />
      <rect x="3" y="7" width="10" height="4" fill={outer} />
      <rect x="4" y="11" width="3" height="3" fill={outer} />
      <rect x="9" y="11" width="3" height="3" fill={outer} />

      <rect x="7" y="2" width="2" height="10" fill={inner} />
      <rect x="2" y="6" width="12" height="2" fill={inner} />
      <rect x="4" y="8" width="8" height="2" fill={inner} />
      <rect x="5" y="10" width="2" height="3" fill={inner} />
      <rect x="9" y="10" width="2" height="3" fill={inner} />

      <rect x="7" y="2" width="1" height="4" fill={gleam} />
      <rect x="3" y="6" width="3" height="1" fill={gleam} />
    </svg>
  );
}

export function PixelSword({ size = 16, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      <rect x="11" y="2" width="3" height="3" fill="#e2e8f0" />
      <rect x="12" y="2" width="2" height="2" fill="#f8fafc" />
      <rect x="9" y="4" width="3" height="3" fill="#cbd5e1" />
      <rect x="7" y="6" width="3" height="3" fill="#94a3b8" />
      <rect x="4" y="8" width="4" height="2" fill="#fbbf24" />
      <rect x="6" y="10" width="2" height="2" fill="#fbbf24" />
      <rect x="3" y="11" width="2" height="2" fill="#92400e" />
      <rect x="2" y="12" width="2" height="2" fill="#d97706" />
    </svg>
  );
}

export function PixelSwords({ size = 18, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      {/* Left-to-right blade */}
      <rect x="2" y="2" width="2" height="2" fill="#f8fafc" />
      <rect x="4" y="4" width="2" height="2" fill="#cbd5e1" />
      <rect x="6" y="6" width="2" height="2" fill="#94a3b8" />
      <rect x="8" y="8" width="2" height="2" fill="#cbd5e1" />
      {/* Right-to-left blade */}
      <rect x="12" y="2" width="2" height="2" fill="#f8fafc" />
      <rect x="10" y="4" width="2" height="2" fill="#cbd5e1" />
      <rect x="8" y="6" width="2" height="2" fill="#e2e8f0" />
      <rect x="6" y="8" width="2" height="2" fill="#94a3b8" />
      {/* Guards & pommels */}
      <rect x="4" y="10" width="2" height="2" fill="#fbbf24" />
      <rect x="10" y="10" width="2" height="2" fill="#fbbf24" />
      <rect x="2" y="12" width="2" height="2" fill="#d97706" />
      <rect x="12" y="12" width="2" height="2" fill="#d97706" />
    </svg>
  );
}

export function PixelTower({ size = 18, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      <rect x="4" y="2" width="2" height="2" fill="#38bdf8" />
      <rect x="7" y="2" width="2" height="2" fill="#38bdf8" />
      <rect x="10" y="2" width="2" height="2" fill="#38bdf8" />
      <rect x="4" y="4" width="8" height="2" fill="#64748b" />
      <rect x="5" y="6" width="6" height="8" fill="#475569" />
      <rect x="6" y="7" width="4" height="7" fill="#64748b" />
      <rect x="7" y="7" width="2" height="2" fill="#38bdf8" />
      <rect x="7" y="11" width="2" height="3" fill="#0f172a" />
      <rect x="3" y="14" width="10" height="1" fill="#334155" />
    </svg>
  );
}

export function PixelShield({ size = 18, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      <rect x="3" y="2" width="10" height="7" fill="#0284c7" />
      <rect x="4" y="9" width="8" height="2" fill="#0284c7" />
      <rect x="5" y="11" width="6" height="2" fill="#0284c7" />
      <rect x="7" y="13" width="2" height="2" fill="#0284c7" />
      <rect x="4" y="3" width="8" height="5" fill="#38bdf8" />
      <rect x="5" y="8" width="6" height="2" fill="#38bdf8" />
      <rect x="7" y="10" width="2" height="3" fill="#38bdf8" />
      <rect x="7" y="4" width="2" height="5" fill="#e0f2fe" />
      <rect x="5" y="6" width="6" height="2" fill="#e0f2fe" />
    </svg>
  );
}

export function PixelUser({ size = 16, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      <rect x="5" y="2" width="6" height="6" fill="#94a3b8" />
      <rect x="6" y="3" width="4" height="4" fill="#cbd5e1" />
      <rect x="6" y="5" width="4" height="1" fill="#0f172a" />
      <rect x="7" y="5" width="2" height="1" fill="#38bdf8" />
      <rect x="4" y="9" width="8" height="5" fill="#475569" />
      <rect x="5" y="10" width="6" height="4" fill="#64748b" />
      <rect x="7" y="10" width="2" height="3" fill="#fbbf24" />
    </svg>
  );
}

export function PixelSkull({ size = 16, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 pixelated ${className}`}
      aria-hidden="true"
    >
      <rect x="4" y="2" width="8" height="8" fill="#cbd5e1" />
      <rect x="3" y="4" width="10" height="5" fill="#e2e8f0" />
      <rect x="5" y="5" width="2" height="2" fill="#0f172a" />
      <rect x="9" y="5" width="2" height="2" fill="#0f172a" />
      <rect x="7" y="8" width="2" height="1" fill="#475569" />
      <rect x="5" y="10" width="6" height="3" fill="#94a3b8" />
      <rect x="6" y="11" width="1" height="2" fill="#0f172a" />
      <rect x="9" y="11" width="1" height="2" fill="#0f172a" />
    </svg>
  );
}
