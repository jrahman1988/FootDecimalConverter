/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  DecimalPrecision,
  DimensionKind,
  formatDecimal,
  formatFeetToFtIn,
  FractionDenominator,
  parseMeasurement,
  TapeEntry,
} from './utils/measurements';
import { ConverterPanel } from './components/ConverterPanel';
import { CalculatorPanel } from './components/CalculatorPanel';
import { TapeSidebar } from './components/TapeSidebar';
import { BatchTab } from './components/BatchTab';
import { ReferenceTab } from './components/ReferenceTab';

type AppView = 'workspace' | 'batch' | 'reference';

const STORAGE_KEY_TAPE = 'footdec_tape_v1';
const STORAGE_KEY_PREFS = 'footdec_prefs_v1';

const INITIAL_TAPE: TapeEntry[] = [
  {
    id: 'seed-1',
    type: 'convert',
    expression: `10'-6"`,
    decimalValue: 10.5,
    kind: 'length',
    formattedFtIn: `10'-6"`,
    note: 'Example conversion',
    createdAt: Date.now() - 1000 * 60 * 5,
  },
  {
    id: 'seed-2',
    type: 'convert',
    expression: `23'-3 1/4"`,
    decimalValue: 23 + 3.25 / 12,
    kind: 'length',
    formattedFtIn: `23'-3 1/4"`,
    note: 'Example measurement',
    createdAt: Date.now() - 1000 * 60 * 2,
  },
];

function loadSavedTape(): TapeEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TAPE);
    if (!raw) return INITIAL_TAPE;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_TAPE;
  } catch {
    return INITIAL_TAPE;
  }
}

function loadSavedPrefs(): { precision: DecimalPrecision; maxDen: FractionDenominator; memory: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFS);
    if (!raw) return { precision: 4, maxDen: 16, memory: 0 };
    const p = JSON.parse(raw);
    const validPrec: DecimalPrecision[] = [2, 3, 4, 6];
    const validDen: FractionDenominator[] = [4, 8, 16, 32, 64];
    return {
      precision: validPrec.includes(p.precision) ? p.precision : 4,
      maxDen: validDen.includes(p.maxDen) ? p.maxDen : 16,
      memory: typeof p.memory === 'number' && Number.isFinite(p.memory) ? p.memory : 0,
    };
  } catch {
    return { precision: 4, maxDen: 16, memory: 0 };
  }
}

export default function App() {
  const initialPrefs = loadSavedPrefs();

  const [view, setView] = useState<AppView>('workspace');
  const [precision, setPrecision] = useState<DecimalPrecision>(initialPrefs.precision);
  const [maxDen, setMaxDen] = useState<FractionDenominator>(initialPrefs.maxDen);
  const [memory, setMemory] = useState<number>(initialPrefs.memory);

  // Converter state
  const [rawInput, setRawInput] = useState<string>(`23'-3 1/4"`);

  // Calculator state
  const [operandA, setOperandA] = useState<string>(`23.2708'`);
  const [operandB, setOperandB] = useState<string>(`10'-6"`);
  const [operator, setOperator] = useState<'+' | '-' | '*' | '/'>('+');
  const [operandBMode, setOperandBMode] = useState<'auto' | 'length' | 'scalar'>('auto');
  const [lastAns, setLastAns] = useState<number>(33.7708);

  // Persistent History Tape
  const [tape, setTape] = useState<TapeEntry[]>(loadSavedTape);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TAPE, JSON.stringify(tape));
    } catch {
      // Ignore storage quota errors
    }
  }, [tape]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_PREFS,
        JSON.stringify({ precision, maxDen, memory })
      );
    } catch {
      // Ignore storage errors
    }
  }, [precision, maxDen, memory]);

  const handleCopy = useCallback(
    (text: string, label: string) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast(`Copied ${label}`),
          () => showToast(`Ready to copy: ${label}`)
        );
      } else {
        showToast(`Value: ${text}`);
      }
    },
    [showToast]
  );

  const addTapeEntry = useCallback(
    (entry: Omit<TapeEntry, 'id' | 'createdAt' | 'note'>) => {
      setTape((prev) => [
        {
          ...entry,
          id: crypto.randomUUID(),
          note: '',
          createdAt: Date.now(),
        },
        ...prev,
      ]);
    },
    []
  );

  const converterParsed = parseMeasurement(rawInput, 'length');
  const converterDecimal =
    converterParsed.result && !converterParsed.error
      ? converterParsed.result.decimalFeet
      : null;

  const handleSendToCalc = (decimalFeet: number, target: 'A' | 'B', sourceText: string) => {
    const formatted = `${formatDecimal(decimalFeet, precision)}'`;
    if (target === 'A') {
      setOperandA(formatted);
    } else {
      setOperandB(formatted);
      setOperandBMode('length');
    }
    showToast(`Sent ${sourceText} (${formatted}) to ${target}`);
    setView('workspace');
  };

  const handleLogConversion = (expression: string, decimalFeet: number, formattedFtIn: string) => {
    addTapeEntry({
      type: 'convert',
      expression,
      decimalValue: decimalFeet,
      kind: 'length',
      formattedFtIn,
    });
    setLastAns(decimalFeet);
    showToast(`Logged ${formatDecimal(decimalFeet, precision)}'`);
  };

  const handleCommitCalc = (
    expression: string,
    decimalValue: number,
    kind: DimensionKind,
    formattedFtIn: string
  ) => {
    addTapeEntry({
      type: 'calc',
      expression,
      decimalValue,
      kind,
      formattedFtIn,
    });
    setLastAns(decimalValue);
    showToast(`Saved result to tape`);
  };

  const handleReuseFromTape = (val: number, target: 'A' | 'B', isLength: boolean) => {
    const formatted = isLength ? `${formatDecimal(val, precision)}'` : formatDecimal(val, precision);
    if (target === 'A') {
      setOperandA(formatted);
    } else {
      setOperandB(formatted);
      setOperandBMode(isLength ? 'length' : 'scalar');
    }
    setView('workspace');
    showToast(`Loaded ${formatted} into ${target}`);
  };

  const handleSendBatchTotal = (decimalFeet: number, label: string) => {
    const ftIn = formatFeetToFtIn(decimalFeet, maxDen).formatted;
    addTapeEntry({
      type: 'batch',
      expression: label,
      decimalValue: decimalFeet,
      kind: 'length',
      formattedFtIn: ftIn,
    });
    setOperandA(`${formatDecimal(decimalFeet, precision)}'`);
    setLastAns(decimalFeet);
    setView('workspace');
    showToast(`Loaded batch total (${formatDecimal(decimalFeet, precision)}') into A`);
  };

  const handleInsertFromReference = (text: string) => {
    setRawInput(text);
    setView('workspace');
    showToast(`Loaded ${text} into converter`);
  };

  const handleResetWorkspace = () => {
    setRawInput('');
    setOperandA('');
    setOperandB('');
    setOperator('+');
    setOperandBMode('auto');
    showToast('Cleared active inputs');
  };

  return (
    <div className="min-h-screen drafting-canvas text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setView('workspace')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            FootDec
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium">
            {(
              [
                { id: 'workspace', label: 'Calculator', activeClass: 'border-blue-700 text-blue-950' },
                { id: 'batch', label: 'Batch Sheet', activeClass: 'border-indigo-700 text-indigo-950' },
                { id: 'reference', label: 'Reference', activeClass: 'border-teal-600 text-teal-950' },
              ] as const
            ).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? item.activeClass
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleResetWorkspace}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Inputs
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Heading + precision controls toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {view === 'workspace'
                ? 'Foot & Inch Decimal Calculator'
                : view === 'batch'
                  ? 'Batch Measurement Sheet'
                  : 'Fraction & Decimal Reference'}
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              {view === 'workspace'
                ? `Convert measurements like 23'-3 1/4" or 10'-6" to decimal feet and run +, −, ×, and ÷ calculations.`
                : view === 'batch'
                  ? 'Normalize multiple architectural dimensions into decimal feet and calculate combined totals.'
                  : 'Quick lookup table for converting whole inches and sixteenth-inch fractions into decimal feet.'}
            </p>
          </div>

          {/* Precision & rounding toolbar */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <label htmlFor="precision-select" className="whitespace-nowrap">
                Decimals
              </label>
              <select
                id="precision-select"
                value={precision}
                onChange={(e) => setPrecision(Number(e.target.value) as DecimalPrecision)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value={2}>2 (0.00)</option>
                <option value={3}>3 (0.000)</option>
                <option value={4}>4 (0.0000)</option>
                <option value={6}>6 (0.000000)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <label htmlFor="rounding-select" className="whitespace-nowrap">
                Fraction
              </label>
              <select
                id="rounding-select"
                value={maxDen}
                onChange={(e) => setMaxDen(Number(e.target.value) as FractionDenominator)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value={4}>1/4&Prime;</option>
                <option value={8}>1/8&Prime;</option>
                <option value={16}>1/16&Prime;</option>
                <option value={32}>1/32&Prime;</option>
                <option value={64}>1/64&Prime;</option>
              </select>
            </div>
          </div>
        </div>

        {/* Active View */}
        {view === 'workspace' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <ConverterPanel
                rawInput={rawInput}
                onChangeRawInput={setRawInput}
                precision={precision}
                maxDen={maxDen}
                onSendToCalc={handleSendToCalc}
                onLogConversion={handleLogConversion}
                onCopy={handleCopy}
              />

              <CalculatorPanel
                operandA={operandA}
                operandB={operandB}
                operator={operator}
                operandBMode={operandBMode}
                onChangeOperandA={setOperandA}
                onChangeOperandB={setOperandB}
                onChangeOperator={setOperator}
                onChangeOperandBMode={setOperandBMode}
                precision={precision}
                maxDen={maxDen}
                memory={memory}
                onMemoryChange={setMemory}
                lastAns={lastAns}
                onCommitResult={handleCommitCalc}
                onCopy={handleCopy}
                converterDecimal={converterDecimal}
              />
            </div>

            <div className="lg:col-span-4">
              <TapeSidebar
                entries={tape}
                precision={precision}
                onReuseValue={handleReuseFromTape}
                onUpdateNote={(id, note) =>
                  setTape((prev) => prev.map((e) => (e.id === id ? { ...e, note } : e)))
                }
                onDeleteEntry={(id) => setTape((prev) => prev.filter((e) => e.id !== id))}
                onClearAll={() => {
                  setTape([]);
                  showToast('History tape cleared');
                }}
                onCopy={handleCopy}
              />
            </div>
          </div>
        )}

        {view === 'batch' && (
          <BatchTab
            precision={precision}
            maxDen={maxDen}
            onSendTotalToCalc={handleSendBatchTotal}
            onCopy={handleCopy}
          />
        )}

        {view === 'reference' && (
          <ReferenceTab
            precision={precision}
            onInsertMeasurement={handleInsertFromReference}
            onCopy={handleCopy}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/70 mt-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>FootDec · Architectural feet, inches, and decimal calculator</span>
          <span>1 ft = 12 in · 1 in = 25.4 mm · Saved locally in your browser</span>
        </div>
      </footer>

      {/* Subtle toast feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
