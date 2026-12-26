interface SparkleBurstProps {
  /** Change key to retrigger the animation */
  triggerKey?: string | number;
  intensity?: 'normal' | 'victory';
}

const PARTICLES = [
  { x: -110, y: -65, d: 0, s: 8, c: '#f0b429' },
  { x: -85, y: -95, d: 40, s: 6, c: '#ffd369' },
  { x: -55, y: -110, d: 80, s: 9, c: '#10b981' },
  { x: -25, y: -120, d: 20, s: 7, c: '#f0b429' },
  { x: 15, y: -118, d: 60, s: 8, c: '#3b82f6' },
  { x: 48, y: -108, d: 10, s: 6, c: '#ffd369' },
  { x: 82, y: -92, d: 70, s: 9, c: '#f0b429' },
  { x: 112, y: -60, d: 30, s: 7, c: '#ec4899' },
  { x: -98, y: -20, d: 90, s: 6, c: '#ffd369' },
  { x: 96, y: -18, d: 50, s: 7, c: '#f0b429' },
  { x: -64, y: -58, d: 110, s: 8, c: '#8b5cf6' },
  { x: 64, y: -56, d: 100, s: 6, c: '#10b981' },
  { x: -35, y: -74, d: 130, s: 7, c: '#ffd369' },
  { x: 35, y: -72, d: 120, s: 8, c: '#f0b429' },
  { x: 0, y: -88, d: 140, s: 10, c: '#ffd369' },
  { x: 10, y: -42, d: 150, s: 6, c: '#f97316' },
];

export function SparkleBurst({ triggerKey, intensity = 'normal' }: SparkleBurstProps) {
  const mult = intensity === 'victory' ? 1.35 : 1;

  return (
    <div key={triggerKey} className="sparkle-burst" aria-hidden="true">
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="sparkle-dot"
          style={
            {
              '--tx': `${Math.round(p.x * mult)}px`,
              '--ty': `${Math.round(p.y * mult)}px`,
              '--size': `${p.s}px`,
              '--delay': `${p.d}ms`,
              background: p.c,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
