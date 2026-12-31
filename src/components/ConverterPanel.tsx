import { useState, useEffect } from 'react';
import { Copy, Check, ArrowRight, Plus, RotateCcw } from 'lucide-react';
import {
  buildFtInString,
  DecimalPrecision,
  feetToUnits,
  formatDecimal,
  formatFeetToFtIn,
  FractionDenominator,
  parseMeasurement,
  QUICK_FRACTIONS,
} from '../utils/measurements';
import { InchRuler } from './InchRuler';

interface ConverterPanelProps {
  rawInput: string;
  onChangeRawInput: (val: string) => void;
  precision: DecimalPrecision;
  maxDen: FractionDenominator;
  onSendToCalc: (decimalFeet: number, target: 'A' | 'B', sourceText: string) => void;
  onLogConversion: (expression: string, decimalFeet: number, formattedFtIn: string) => void;
  onCopy: (text: string, label: string) => void;
}

const EXAMPLE_INPUTS = [`23'-3 1/4"`, `10'-6"`, `8'-11 7/8"`, `4 3/16"`, `14.75'`];

export function ConverterPanel({
  rawInput,
  onChangeRawInput,
  precision,
  maxDen,
  onSendToCalc,
  onLogConversion,
  onCopy,
}: ConverterPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sign, setSign] = useState<1 | -1>(1);
  const [feetField, setFeetField] = useState('23');
  const [inchField, setInchField] = useState('3');
  const [numField, setNumField] = useState('1');
  const [denField, setDenField] = useState('4');

  const parsed = parseMeasurement(rawInput, 'length');
  const result = parsed.result;

  // Keep structured fields synced when the text input changes validly
  useEffect(() => {
    if (!result) return;
    setSign(result.sign);
    setFeetField(String(result.feet));
    const inchDisplay = Number.isInteger(result.inches)
      ? String(result.inches)
      : formatDecimal(result.inches, 3);
    setInchField(inchDisplay);
    setNumField(String(result.numerator));
    setDenField(String(result.denominator || 16));
  }, [rawInput]);

  const applyStructured = (
    nextSign: 1 | -1,
    fStr: string,
    iStr: string,
    nStr: string,
    dStr: string
  ) => {
    setSign(nextSign);
    setFeetField(fStr);
    setInchField(iStr);
    setNumField(nStr);
    setDenField(dStr);
    const f = parseFloat(fStr) || 0;
    const inc = parseFloat(iStr) || 0;
    const n = parseInt(nStr, 10) || 0;
    const d = parseInt(dStr, 10) || 1;
    onChangeRawInput(buildFtInString(nextSign, f, inc, n, d));
  };

  const handleCopy = (value: string, key: string, label: string) => {
    onCopy(value, label);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1400);
  };

  const decFeet = result ? result.decimalFeet : 0;
  const formattedDec = result ? formatDecimal(decFeet, precision) : '—';
  const formattedDecFixed = result ? formatDecimal(decFeet, precision, false) : '—';
  const ftInOut = result ? formatFeetToFtIn(decFeet, maxDen) : null;
  const units = result ? feetToUnits(decFeet) : null;

  // Compute inches remainder in [0, 12) for the ruler
  const absTotalInches = result ? Math.abs(result.totalInches) : 0;
  const inchesRemainder = absTotalInches % 12;

  const currentFracVal = (() => {
    const n = parseInt(numField, 10) || 0;
    const d = parseInt(denField, 10) || 1;
    return d > 0 ? n / d : 0;
  })();

  return (
    <section
      aria-label="Foot and inch converter"
      className="bg-white border border-blue-200/90 rounded-xl overflow-hidden shadow-sm shadow-blue-900/[0.03]"
    >
      <div className="bg-blue-50/85 border-b border-blue-100 px-5 sm:px-6 py-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-blue-950 tracking-tight">
            1. Foot &amp; Inch Converter
          </h2>
          <p className="text-sm text-blue-800/75 mt-0.5">
            Enter feet, inches, and fractions to convert instantly into decimal feet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-blue-700/80">
          <span className="hidden sm:inline">Examples:</span>
          {EXAMPLE_INPUTS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => onChangeRawInput(ex)}
              className="px-2 py-1 rounded-md border border-blue-200/80 bg-white/90 hover:bg-blue-100 hover:text-blue-950 font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 sm:p-6">

      {/* Primary measurement text input */}
      <div className="mb-4">
        <label htmlFor="ft-in-input" className="block text-xs font-medium text-slate-600 mb-1.5">
          Measurement input (supports 23&prime;-3 1/4&Prime;, 10&prime;-6&Prime;, 10ft 6in, 3/4&Prime;, or 10.5&prime;)
        </label>
        <div className="relative flex items-center gap-2">
          <input
            id="ft-in-input"
            type="text"
            value={rawInput}
            onChange={(e) => onChangeRawInput(e.target.value)}
            placeholder={`e.g. 23'-3 1/4"`}
            spellCheck={false}
            autoComplete="off"
            className={`w-full rounded-lg border bg-white px-4 py-3 text-xl sm:text-2xl font-mono tabular-nums tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
              parsed.error
                ? 'border-red-400 focus:ring-red-200'
                : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'
            }`}
          />
          {rawInput && (
            <button
              type="button"
              onClick={() => onChangeRawInput('')}
              aria-label="Clear measurement input"
              className="h-12 px-3 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
        {parsed.error && (
          <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">
            {parsed.error}
          </p>
        )}
      </div>

      {/* Structured numeric entry fields */}
      <div className="grid grid-cols-12 gap-2.5 mb-4">
        <div className="col-span-2 sm:col-span-1 flex flex-col">
          <span className="text-xs text-slate-500 mb-1">Sign</span>
          <button
            type="button"
            onClick={() =>
              applyStructured(sign === 1 ? -1 : 1, feetField, inchField, numField, denField)
            }
            aria-label="Toggle positive or negative sign"
            className="h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-base font-medium text-slate-800 transition-colors cursor-pointer"
          >
            {sign === 1 ? '+' : '−'}
          </button>
        </div>

        <div className="col-span-5 sm:col-span-3">
          <label htmlFor="feet-num" className="block text-xs text-slate-500 mb-1">
            Feet (ft)
          </label>
          <input
            id="feet-num"
            type="number"
            min="0"
            step="any"
            value={feetField}
            onChange={(e) => applyStructured(sign, e.target.value, inchField, numField, denField)}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="col-span-5 sm:col-span-3">
          <label htmlFor="inch-num" className="block text-xs text-slate-500 mb-1">
            Inches (in)
          </label>
          <input
            id="inch-num"
            type="number"
            min="0"
            step="any"
            value={inchField}
            onChange={(e) => applyStructured(sign, feetField, e.target.value, numField, denField)}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="col-span-12 sm:col-span-5">
          <span className="block text-xs text-slate-500 mb-1">Fraction (in)</span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="0"
              aria-label="Fraction numerator"
              value={numField}
              onChange={(e) => applyStructured(sign, feetField, inchField, e.target.value, denField)}
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm text-slate-900 text-center focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
            <span className="text-slate-400 font-mono text-base select-none">/</span>
            <select
              aria-label="Fraction denominator"
              value={denField}
              onChange={(e) => applyStructured(sign, feetField, inchField, numField, e.target.value)}
              className="w-full h-10 px-2 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 cursor-pointer"
            >
              {[1, 2, 4, 8, 16, 32, 64].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Quick sixteenth-inch fraction picker */}
      <div className="mb-5">
        <span className="block text-xs text-slate-500 mb-1.5">Quick fraction</span>
        <div className="grid grid-cols-8 sm:grid-cols-16 gap-1">
          {QUICK_FRACTIONS.map((f) => {
            const val = f.num / f.den;
            const isActive = result ? Math.abs(currentFracVal - val) < 1e-6 : f.num === 0;
            return (
              <button
                key={f.label}
                type="button"
                onClick={() =>
                  applyStructured(
                    sign,
                    feetField || '0',
                    inchField || '0',
                    String(f.num),
                    String(f.den)
                  )
                }
                className={`h-8 rounded-md text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-700 text-white font-medium'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary conversion result band */}
      <div className="rounded-xl bg-blue-50/75 border border-blue-200/80 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-blue-800/80 mb-1">
              <span className="font-medium">Decimal feet output</span>
              {ftInOut && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-blue-900/75">
                    {ftInOut.formatted}
                    {ftInOut.wasRounded ? ` (rounded to 1/${maxDen}")` : ''}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-baseline gap-3">
              <div className="text-4xl sm:text-5xl font-mono font-semibold tabular-nums tracking-tight text-blue-950">
                {formattedDec}
                {result ? <span className="text-blue-700">&prime;</span> : null}
              </div>
              {result && formattedDec !== formattedDecFixed && (
                <span className="text-xs font-mono tabular-nums text-blue-700/70">
                  ({formattedDecFixed}&prime;)
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!result}
              onClick={() => result && handleCopy(formattedDec, 'dec', `${formattedDec} ft`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 bg-white text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-950 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'dec' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copiedKey === 'dec' ? 'Copied' : 'Copy'}
            </button>

            <button
              type="button"
              disabled={!result}
              onClick={() =>
                result &&
                ftInOut &&
                onLogConversion(rawInput.trim() || ftInOut.formatted, decFeet, ftInOut.formatted)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-200 bg-amber-50/70 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log
            </button>

            <button
              type="button"
              disabled={!result}
              onClick={() =>
                result && onSendToCalc(decFeet, 'A', rawInput.trim() || `${formattedDec}'`)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Send to A
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!result}
              onClick={() =>
                result && onSendToCalc(decFeet, 'B', rawInput.trim() || `${formattedDec}'`)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-700 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Send to B
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Secondary equivalent units row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-3 gap-x-4 py-3 border-y border-blue-200/70 mb-4 text-sm">
          <div>
            <div className="text-xs text-blue-800/70">Total inches</div>
            <button
              type="button"
              disabled={!units}
              onClick={() =>
                units && handleCopy(formatDecimal(units.inches, 4), 'in', `${formatDecimal(units.inches, 4)} in`)
              }
              className="font-mono font-medium tabular-nums text-blue-950 hover:text-blue-700 transition-colors cursor-pointer disabled:cursor-default"
            >
              {units ? `${formatDecimal(units.inches, 4)}"` : '—'}
            </button>
          </div>
          <div>
            <div className="text-xs text-blue-800/70">Yards</div>
            <div className="font-mono font-medium tabular-nums text-blue-950">
              {units ? `${formatDecimal(units.yards, 4)} yd` : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-blue-800/70">Meters</div>
            <button
              type="button"
              disabled={!units}
              onClick={() =>
                units && handleCopy(formatDecimal(units.meters, 4), 'm', `${formatDecimal(units.meters, 4)} m`)
              }
              className="font-mono font-medium tabular-nums text-blue-950 hover:text-blue-700 transition-colors cursor-pointer disabled:cursor-default"
            >
              {units ? `${formatDecimal(units.meters, 4)} m` : '—'}
            </button>
          </div>
          <div>
            <div className="text-xs text-blue-800/70">Millimeters</div>
            <div className="font-mono font-medium tabular-nums text-blue-950">
              {units ? `${formatDecimal(units.mm, 2)} mm` : '—'}
            </div>
          </div>
        </div>

        {/* Interactive architectural ruler */}
        <InchRuler
          inchesRemainder={inchesRemainder}
          sign={sign}
          onPickInches={(wholeIn, n, d) => {
            applyStructured(sign, feetField || '0', String(wholeIn), String(n), String(d));
          }}
        />
      </div>
      </div>
    </section>
  );
}
