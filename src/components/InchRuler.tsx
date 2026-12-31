import React, { useRef } from 'react';
import { reduceFraction } from '../utils/measurements';

interface InchRulerProps {
  /** Remainder inches in [0, 12) */
  inchesRemainder: number;
  /** Sign of the overall measurement */
  sign: 1 | -1;
  /** Called when user clicks or drags on the ruler to pick inches & 1/16" fraction */
  onPickInches?: (inches: number, num: number, den: number) => void;
}

export function InchRuler({ inchesRemainder, sign, onPickInches }: InchRulerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const clamped = Math.max(0, Math.min(12, inchesRemainder));

  const viewWidth = 760;
  const padX = 24;
  const usable = viewWidth - padX * 2;
  const totalTicks = 12 * 16; // 192 sixteenths

  const markerX = padX + (clamped / 12) * usable;

  const pickFromClientX = (clientX: number) => {
    if (!onPickInches || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    const svgX = ratio * viewWidth;
    const rawIn = ((svgX - padX) / usable) * 12;
    const clampedIn = Math.max(0, Math.min(11.9375, rawIn));
    const totalSixteenths = Math.round(clampedIn * 16);
    const wholeIn = Math.min(11, Math.floor(totalSixteenths / 16));
    const rem = totalSixteenths % 16;
    const red = rem > 0 ? reduceFraction(rem, 16) : { num: 0, den: 1 };
    onPickInches(wholeIn, red.num, red.den);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!onPickInches) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pickFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!onPickInches || !e.buttons) return;
    pickFromClientX(e.clientX);
  };

  return (
    <div className="select-none">
      <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
        <span>One-foot scale (click or drag to set inches)</span>
        <span className="font-mono tabular-nums text-slate-700">
          {sign < 0 ? '−' : ''}
          {clamped.toFixed(4)}&Prime; of 12&Prime;
        </span>
      </div>
      <div className="rounded-lg border border-blue-200/80 bg-white px-2 py-1.5 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${viewWidth} 68`}
          className={`w-full h-auto block ${onPickInches ? 'cursor-ew-resize' : ''}`}
          role="img"
          aria-label={`Architectural ruler highlighting ${clamped.toFixed(3)} inches out of 12 inches`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
        >
          {/* Filled active bar up to marker */}
          <rect
            x={padX}
            y={8}
            width={Math.max(0, markerX - padX)}
            height={14}
            rx={2}
            fill="#1d4ed8"
            fillOpacity={0.14}
          />

          {/* Top datum rule */}
          <line x1={padX} y1={22} x2={viewWidth - padX} y2={22} stroke="#94a3b8" strokeWidth={1} />

          {/* Graduations 0..12 inches in 1/16" steps */}
          {Array.from({ length: totalTicks + 1 }).map((_, step) => {
            const x = padX + (step / totalTicks) * usable;
            const isInch = step % 16 === 0;
            const isHalf = step % 8 === 0 && !isInch;
            const isQuarter = step % 4 === 0 && !isHalf && !isInch;
            const isEighth = step % 2 === 0 && !isQuarter && !isHalf && !isInch;

            const tickH = isInch ? 22 : isHalf ? 15 : isQuarter ? 11 : isEighth ? 7.5 : 4.5;
            const stroke = isInch
              ? '#0f172a'
              : isHalf
                ? '#334155'
                : isQuarter
                  ? '#475569'
                  : '#94a3b8';
            const strokeWidth = isInch ? 1.4 : isHalf ? 1 : 0.75;

            return (
              <g key={step}>
                <line x1={x} y1={22} x2={x} y2={22 + tickH} stroke={stroke} strokeWidth={strokeWidth} />
                {isInch && (
                  <text
                    x={x}
                    y={58}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={500}
                    fill="#334155"
                  >
                    {step / 16}&Prime;
                  </text>
                )}
              </g>
            );
          })}

          {/* Indicator needle */}
          <line x1={markerX} y1={4} x2={markerX} y2={44} stroke="#1d4ed8" strokeWidth={2} />
          <polygon
            points={`${markerX - 5},4 ${markerX + 5},4 ${markerX},11`}
            fill="#1d4ed8"
          />
        </svg>
      </div>
    </div>
  );
}
