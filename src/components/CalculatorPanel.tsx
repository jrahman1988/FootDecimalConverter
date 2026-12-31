import { useState } from 'react';
import { Copy, Check, Delete, ArrowLeftRight, CornerDownLeft } from 'lucide-react';
import {
  computeBinaryOperation,
  DecimalPrecision,
  DimensionKind,
  evaluateExpression,
  formatDecimal,
  formatFeetToFtIn,
  FractionDenominator,
  parseMeasurement,
} from '../utils/measurements';

interface CalculatorPanelProps {
  operandA: string;
  operandB: string;
  operator: '+' | '-' | '*' | '/';
  operandBMode: 'auto' | 'length' | 'scalar';
  onChangeOperandA: (val: string) => void;
  onChangeOperandB: (val: string) => void;
  onChangeOperator: (op: '+' | '-' | '*' | '/') => void;
  onChangeOperandBMode: (mode: 'auto' | 'length' | 'scalar') => void;
  precision: DecimalPrecision;
  maxDen: FractionDenominator;
  memory: number;
  onMemoryChange: (next: number) => void;
  lastAns: number;
  onCommitResult: (
    expression: string,
    decimalValue: number,
    kind: DimensionKind,
    formattedFtIn: string
  ) => void;
  onCopy: (text: string, label: string) => void;
  converterDecimal: number | null;
}

type CalcMode = 'builder' | 'expression';

const OPERATORS: Array<{ op: '+' | '-' | '*' | '/'; symbol: string; label: string }> = [
  { op: '+', symbol: '+', label: 'Add' },
  { op: '-', symbol: '−', label: 'Subtract' },
  { op: '*', symbol: '×', label: 'Multiply' },
  { op: '/', symbol: '÷', label: 'Divide' },
];

export function CalculatorPanel({
  operandA,
  operandB,
  operator,
  operandBMode,
  onChangeOperandA,
  onChangeOperandB,
  onChangeOperator,
  onChangeOperandBMode,
  precision,
  maxDen,
  memory,
  onMemoryChange,
  lastAns,
  onCommitResult,
  onCopy,
  converterDecimal,
}: CalculatorPanelProps) {
  const [mode, setMode] = useState<CalcMode>('builder');
  const [exprInput, setExprInput] = useState(`23'-3 1/4" + 10'-6"`);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // ---- Step Builder Live Computation ----
  const parsedA = parseMeasurement(operandA, 'length');
  const bDefaultKind: DimensionKind =
    operandBMode === 'scalar'
      ? 'scalar'
      : operandBMode === 'length'
        ? 'length'
        : operator === '*' || operator === '/'
          ? 'scalar'
          : 'length';
  const parsedB = parseMeasurement(operandB, bDefaultKind);

  const builderResult = (() => {
    if (!parsedA.result || !parsedB.result) return null;
    if (parsedA.error || parsedB.error) return null;
    return computeBinaryOperation(
      { value: parsedA.result.decimalFeet, kind: parsedA.result.kind },
      operator,
      { value: parsedB.result.decimalFeet, kind: parsedB.result.kind }
    );
  })();

  // ---- Expression Mode Live Computation ----
  const exprResult = mode === 'expression' ? evaluateExpression(exprInput, lastAns) : null;

  const activeResult = mode === 'builder' ? builderResult : exprResult;
  const activeError =
    mode === 'builder'
      ? parsedA.error || parsedB.error || builderResult?.error || null
      : exprResult?.error || null;

  const isValidResult = Boolean(activeResult && !activeResult.error && !activeError);
  const resVal = isValidResult ? activeResult!.value : 0;
  const resKind: DimensionKind = isValidResult ? activeResult!.kind : 'length';

  const resDecimalStr = isValidResult ? formatDecimal(resVal, precision) : '—';
  const resFtIn =
    isValidResult && resKind === 'length' ? formatFeetToFtIn(resVal, maxDen) : null;

  const unitSuffix = resKind === 'area' ? ' sq ft' : resKind === 'scalar' ? '' : "'";
  const kindLabel =
    resKind === 'area' ? 'Area (ft²)' : resKind === 'scalar' ? 'Plain number / ratio' : 'Length (ft)';

  const handleCopy = (text: string, key: string, label: string) => {
    onCopy(text, label);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1400);
  };

  const getOpSymbol = (op: '+' | '-' | '*' | '/') =>
    OPERATORS.find((item) => item.op === op)?.symbol ?? op;

  const handleCommit = () => {
    if (!isValidResult || !activeResult) return;
    if (mode === 'builder') {
      const exprText = `${operandA.trim()} ${getOpSymbol(operator)} ${operandB.trim()}`;
      const ftInText = resFtIn ? resFtIn.formatted : `${resDecimalStr}${unitSuffix}`;
      onCommitResult(exprText, resVal, resKind, ftInText);
    } else {
      const ftInText = resFtIn ? resFtIn.formatted : `${resDecimalStr}${unitSuffix}`;
      onCommitResult(exprInput.trim(), resVal, resKind, ftInText);
    }
  };

  const handleChainIntoA = () => {
    if (!isValidResult) return;
    const nextVal = resKind === 'length' ? `${resDecimalStr}'` : resDecimalStr;
    onChangeOperandA(nextVal);
    onChangeOperandB('');
    setMode('builder');
  };

  const handleSwapOperands = () => {
    const tmp = operandA;
    onChangeOperandA(operandB);
    onChangeOperandB(tmp);
  };

  const appendToExpr = (token: string) => {
    setExprInput((prev) => {
      if (token === 'C') return '';
      if (token === 'BACK') return prev.slice(0, -1);
      return prev + token;
    });
  };

  const keypadRows = [
    ['7', '8', '9', ' ÷ ', '(', ')'],
    ['4', '5', '6', ' × ', "'", '"'],
    ['1', '2', '3', ' − ', '-', '/'],
    ['0', '.', ' ', ' + ', 'ANS', 'BACK'],
  ];

  return (
    <section
      aria-label="Arithmetic calculator"
      className="bg-white border border-emerald-200/90 rounded-xl overflow-hidden shadow-sm shadow-emerald-900/[0.03]"
    >
      {/* Header row with mode toggle */}
      <div className="bg-emerald-50/85 border-b border-emerald-100 px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-emerald-950 tracking-tight">
            2. Decimal Feet Calculator
          </h2>
          <p className="text-sm text-emerald-800/75 mt-0.5">
            Add, subtract, multiply, or divide converted decimal feet or mixed ft-in values.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Calculator input mode"
          className="inline-flex items-center gap-1 p-1 bg-emerald-100/80 rounded-lg"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'builder'}
            onClick={() => setMode('builder')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'builder'
                ? 'bg-white text-emerald-950 shadow-sm'
                : 'text-emerald-800 hover:text-emerald-950'
            }`}
          >
            A op B
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'expression'}
            onClick={() => setMode('expression')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'expression'
                ? 'bg-white text-emerald-950 shadow-sm'
                : 'text-emerald-800 hover:text-emerald-950'
            }`}
          >
            Expression &amp; Keypad
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6">

      {/* Memory register strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-emerald-100 text-xs">
        <div className="flex items-center gap-2 text-slate-500">
          <span>Memory:</span>
          <span className="font-mono font-medium tabular-nums text-slate-800">
            {formatDecimal(memory, precision)}&prime;
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMemoryChange(0)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 font-mono transition-colors cursor-pointer"
          >
            MC
          </button>
          <button
            type="button"
            onClick={() => {
              const recalled = `${formatDecimal(memory, precision)}'`;
              if (mode === 'builder') {
                if (!operandA.trim()) onChangeOperandA(recalled);
                else onChangeOperandB(recalled);
              } else {
                appendToExpr(recalled);
              }
            }}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 font-mono transition-colors cursor-pointer"
          >
            MR
          </button>
          <button
            type="button"
            disabled={!isValidResult}
            onClick={() => onMemoryChange(memory + resVal)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono disabled:opacity-40 transition-colors cursor-pointer"
          >
            M+
          </button>
          <button
            type="button"
            disabled={!isValidResult}
            onClick={() => onMemoryChange(memory - resVal)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono disabled:opacity-40 transition-colors cursor-pointer"
          >
            M−
          </button>
        </div>
      </div>

      {mode === 'builder' ? (
        <div className="space-y-4">
          {/* Operand A + Operator + Operand B */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            {/* Value A */}
            <div className="md:col-span-5">
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="calc-a" className="text-sm font-semibold text-blue-800">
                  Value A (decimal ft or ft-in)
                </label>
                {converterDecimal !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeOperandA(`${formatDecimal(converterDecimal, precision)}'`)
                    }
                    className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Use converter
                  </button>
                )}
              </div>
              <input
                id="calc-a"
                type="text"
                value={operandA}
                onChange={(e) => onChangeOperandA(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommit();
                }}
                placeholder="e.g. 23.2708 or 10'-6&quot;"
                spellCheck={false}
                className="w-full h-11 px-3.5 rounded-lg border border-blue-200 bg-blue-50/30 font-mono tabular-nums text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 min-h-[18px]">
                {parsedA.error ? (
                  <span className="text-red-600 font-sans">{parsedA.error}</span>
                ) : parsedA.result ? (
                  <>
                    = {formatDecimal(parsedA.result.decimalFeet, precision)}&prime;
                    {parsedA.result.kind === 'length' && (
                      <span> · {formatFeetToFtIn(parsedA.result.decimalFeet, maxDen).formatted}</span>
                    )}
                  </>
                ) : (
                  <span className="font-sans text-slate-400">Accepts 10.5 or 10&prime;-6&Prime;</span>
                )}
              </div>
            </div>

            {/* Operation Buttons */}
            <div className="md:col-span-2 flex flex-col items-stretch">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold text-emerald-800">Op</span>
                <button
                  type="button"
                  onClick={handleSwapOperands}
                  title="Swap A and B"
                  aria-label="Swap A and B values"
                  className="text-emerald-600 hover:text-emerald-900 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-4 md:grid-cols-2 gap-1.5">
                {OPERATORS.map((item) => {
                  const active = operator === item.op;
                  return (
                    <button
                      key={item.op}
                      type="button"
                      onClick={() => onChangeOperator(item.op)}
                      aria-label={item.label}
                      className={`h-11 rounded-lg font-mono text-lg font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-emerald-50/60 border border-emerald-200/80 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-950'
                      }`}
                    >
                      {item.symbol}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Value B */}
            <div className="md:col-span-5">
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="calc-b" className="text-sm font-semibold text-violet-800">
                  Value B
                </label>
                <div className="flex items-center gap-1 text-[11px]">
                  {(['auto', 'length', 'scalar'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeOperandBMode(m)}
                      className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                        operandBMode === m
                          ? 'bg-violet-700 text-white font-medium'
                          : 'text-violet-700/80 hover:text-violet-950 hover:bg-violet-100'
                      }`}
                    >
                      {m === 'auto' ? 'Auto' : m === 'length' ? 'ft' : '#'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="calc-b"
                type="text"
                value={operandB}
                onChange={(e) => onChangeOperandB(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommit();
                }}
                placeholder={
                  operator === '*' || operator === '/'
                    ? `e.g. 2, 1.5, or 4'-0"`
                    : `e.g. 8'-4 1/2" or 5.25`
                }
                spellCheck={false}
                className="w-full h-11 px-3.5 rounded-lg border border-violet-200 bg-violet-50/30 font-mono tabular-nums text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-violet-600 focus:ring-2 focus:ring-violet-100"
              />
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 min-h-[18px]">
                {parsedB.error ? (
                  <span className="text-red-600 font-sans">{parsedB.error}</span>
                ) : parsedB.result ? (
                  <>
                    = {formatDecimal(parsedB.result.decimalFeet, precision)}
                    {parsedB.result.kind === 'length' ? `'` : ' (number)'}
                    {parsedB.result.kind === 'length' && (
                      <span> · {formatFeetToFtIn(parsedB.result.decimalFeet, maxDen).formatted}</span>
                    )}
                  </>
                ) : (
                  <span className="font-sans text-slate-400">
                    {operator === '*'
                      ? 'Number keeps length; ft gives sq ft'
                      : operator === '/'
                        ? 'Number keeps length; ft gives ratio'
                        : 'Accepts decimal ft or ft-in'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label htmlFor="expr-input" className="block text-xs font-medium text-slate-600 mb-1.5">
              Mixed expression (e.g. (23&prime;-3 1/4&Prime; + 10&prime;-6&Prime;) * 2 or ANS / 3)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="expr-input"
                type="text"
                value={exprInput}
                onChange={(e) => setExprInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommit();
                }}
                placeholder={`(10'-6" + 23'-3 1/4") * 2`}
                spellCheck={false}
                className="w-full h-12 px-4 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-lg text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setExprInput('')}
                className="h-12 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="mt-1.5 text-xs text-slate-500 min-h-[18px] flex flex-wrap items-center gap-2">
              {exprResult?.error ? (
                <span className="text-red-600 font-medium">{exprResult.error}</span>
              ) : exprResult?.normalizedPreview ? (
                <span className="font-mono tabular-nums text-slate-500">
                  Evaluated as: {exprResult.normalizedPreview}
                </span>
              ) : (
                <span>Use no space inside measurements like 23&prime;-3 1/4&Prime;, and spaces around − to subtract.</span>
              )}
            </div>
          </div>

          {/* Tactile Keypad */}
          <div className="grid grid-cols-6 gap-1.5">
            {keypadRows.flat().map((key) => {
              const isOp = [' ÷ ', ' × ', ' − ', ' + '].includes(key);
              const isBack = key === 'BACK';
              const isSpace = key === ' ';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => appendToExpr(key)}
                  aria-label={isBack ? 'Backspace' : isSpace ? 'Space' : key.trim()}
                  className={`h-10 rounded-lg font-mono text-sm font-medium transition-colors cursor-pointer flex items-center justify-center ${
                    isOp
                      ? 'bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 text-base font-semibold'
                      : isBack
                        ? 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                        : 'bg-slate-50 text-slate-800 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {isBack ? <Delete className="w-4 h-4" /> : isSpace ? 'space' : key.trim()}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Result readout bar */}
      <div className="mt-5 p-4 sm:p-5 rounded-xl bg-emerald-50/75 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-emerald-800/80 mb-1">
            <span className="font-medium">Result</span>
            <span aria-hidden="true">·</span>
            <span>{kindLabel}</span>
            {resFtIn?.wasRounded && (
              <>
                <span aria-hidden="true">·</span>
                <span>rounded to 1/{maxDen}&Prime;</span>
              </>
            )}
          </div>
          {activeError && activeError !== 'Enter an expression to calculate.' ? (
            <p className="text-sm font-medium text-red-600">{activeError}</p>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-3xl sm:text-4xl font-mono font-semibold tabular-nums tracking-tight text-emerald-950">
                {resDecimalStr}
                {isValidResult && (
                  <span className="text-emerald-700 text-2xl sm:text-3xl font-medium">
                    {unitSuffix}
                  </span>
                )}
              </span>
              {resFtIn && (
                <span className="text-lg font-mono font-medium tabular-nums text-emerald-800/80">
                  {resFtIn.formatted}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!isValidResult}
            onClick={() =>
              isValidResult && handleCopy(`${resDecimalStr}`, 'res-dec', `${resDecimalStr}${unitSuffix}`)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 bg-white text-sm font-medium text-slate-700 hover:bg-emerald-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedKey === 'res-dec' ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            {copiedKey === 'res-dec' ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            disabled={!isValidResult}
            onClick={handleChainIntoA}
            className="px-3 py-2 rounded-lg border border-emerald-200 bg-white text-sm font-medium text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Result → A
          </button>

          <button
            type="button"
            disabled={!isValidResult}
            onClick={handleCommit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CornerDownLeft className="w-4 h-4" />
            Save to Tape
          </button>
        </div>
      </div>
      </div>
    </section>
  );
}
