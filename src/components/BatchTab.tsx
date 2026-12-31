import { useState } from 'react';
import { Plus, Trash2, Download, ArrowRight, Copy } from 'lucide-react';
import {
  DecimalPrecision,
  formatDecimal,
  formatFeetToFtIn,
  FractionDenominator,
  parseMeasurement,
} from '../utils/measurements';

interface BatchRow {
  id: string;
  label: string;
  raw: string;
  qty: string;
}

interface BatchTabProps {
  precision: DecimalPrecision;
  maxDen: FractionDenominator;
  onSendTotalToCalc: (decimalFeet: number, label: string) => void;
  onCopy: (text: string, label: string) => void;
}

const DEFAULT_ROWS: BatchRow[] = [
  { id: 'r1', label: 'North wall', raw: `23'-3 1/4"`, qty: '1' },
  { id: 'r2', label: 'South wall', raw: `23'-3 1/4"`, qty: '1' },
  { id: 'r3', label: 'East wall', raw: `10'-6"`, qty: '1' },
  { id: 'r4', label: 'West wall', raw: `10'-6"`, qty: '1' },
];

export function BatchTab({ precision, maxDen, onSendTotalToCalc, onCopy }: BatchTabProps) {
  const [rows, setRows] = useState<BatchRow[]>(DEFAULT_ROWS);
  const [pasteBox, setPasteBox] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [factorOp, setFactorOp] = useState<'*' | '/'>('*');
  const [factorVal, setFactorVal] = useState('1');

  const computed = rows.map((row) => {
    const parsed = parseMeasurement(row.raw, 'length');
    const qtyNum = parseFloat(row.qty);
    const validQty = Number.isFinite(qtyNum) ? qtyNum : 1;
    const eachDec = parsed.result && !parsed.error ? parsed.result.decimalFeet : null;
    const lineDec = eachDec !== null ? eachDec * validQty : null;
    return {
      ...row,
      error: parsed.error,
      eachDec,
      lineDec,
      validQty,
    };
  });

  const validLines = computed.filter((r) => r.lineDec !== null).map((r) => r.lineDec as number);
  const totalDec = validLines.reduce((acc, v) => acc + v, 0);
  const avgDec = validLines.length > 0 ? totalDec / validLines.length : 0;
  const maxVal = validLines.length > 0 ? Math.max(...validLines) : 0;
  const minVal = validLines.length > 0 ? Math.min(...validLines) : 0;

  const parsedFactor = parseFloat(factorVal);
  const adjustedTotal = (() => {
    if (!Number.isFinite(parsedFactor)) return totalDec;
    if (factorOp === '*') return totalDec * parsedFactor;
    return Math.abs(parsedFactor) > 1e-12 ? totalDec / parsedFactor : NaN;
  })();

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: '', raw: '', qty: '1' },
    ]);
  };

  const updateRow = (id: string, patch: Partial<BatchRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleImportLines = () => {
    const lines = pasteBox
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const newRows: BatchRow[] = lines.map((line) => {
      // Support optional "Label, measurement" or "Label\tmeasurement"
      const parts = line.split(/[,\t]/).map((p) => p.trim());
      if (parts.length >= 2) {
        return { id: crypto.randomUUID(), label: parts[0], raw: parts[1], qty: parts[2] || '1' };
      }
      return { id: crypto.randomUUID(), label: '', raw: line, qty: '1' };
    });

    setRows((prev) => [...prev, ...newRows]);
    setPasteBox('');
    setShowPaste(false);
  };

  const handleExportCsv = () => {
    const header = ['Label', 'Input', 'Qty', 'Each (ft)', 'Line Total (ft)', 'Line Ft-In'];
    const lines = computed.map((r) => {
      const each = r.eachDec !== null ? formatDecimal(r.eachDec, precision) : '';
      const tot = r.lineDec !== null ? formatDecimal(r.lineDec, precision) : '';
      const ftin = r.lineDec !== null ? formatFeetToFtIn(r.lineDec, maxDen).formatted : '';
      return [
        `"${r.label.replace(/"/g, '""')}"`,
        `"${r.raw.replace(/"/g, '""')}"`,
        r.validQty,
        each,
        tot,
        `"${ftin.replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'footdec-batch.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-indigo-200/90 rounded-xl overflow-hidden shadow-sm shadow-indigo-900/[0.03]">
        <div className="bg-indigo-50/85 border-b border-indigo-100 px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-indigo-950 tracking-tight">
              Batch Measurement Sheet
            </h2>
            <p className="text-sm text-indigo-800/75 mt-0.5">
              Convert a list of foot-inch-fraction lengths together, multiply by quantity, and sum totals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPaste((v) => !v)}
              className="px-3 py-2 rounded-lg border border-indigo-200 bg-white hover:bg-indigo-50 text-sm font-medium text-indigo-900 transition-colors cursor-pointer"
            >
              {showPaste ? 'Close Paste' : 'Paste List'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-white hover:bg-indigo-50 text-sm font-medium text-indigo-900 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Row
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6">

        {showPaste && (
          <div className="mb-5 p-4 rounded-lg bg-slate-50 border border-slate-200">
            <label htmlFor="batch-paste" className="block text-xs font-medium text-slate-600 mb-1.5">
              Paste one measurement per line (optional comma format: Label, 12&prime;-4 1/2&Prime;, Qty)
            </label>
            <textarea
              id="batch-paste"
              rows={4}
              value={pasteBox}
              onChange={(e) => setPasteBox(e.target.value)}
              placeholder={`Beam A, 14'-6 1/2", 2\nBeam B, 9'-3 3/4", 1\n8'-11 1/4"`}
              className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPaste(false)}
                className="px-3 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportLines}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
              >
                Import Rows
              </button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto thin-scroll -mx-5 px-5 sm:mx-0 sm:px-0">
          <table className="w-full text-sm border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 text-left">
                <th className="pb-2.5 pr-3 font-medium">Label</th>
                <th className="pb-2.5 pr-3 font-medium">Measurement (ft-in-frac)</th>
                <th className="pb-2.5 pr-3 font-medium w-20 text-right">Qty</th>
                <th className="pb-2.5 pr-3 font-medium text-right">Each (dec ft)</th>
                <th className="pb-2.5 pr-3 font-medium text-right">Line Total (ft)</th>
                <th className="pb-2.5 pr-3 font-medium text-right">Ft-In Total</th>
                <th className="pb-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {computed.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2 pr-3">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => updateRow(row.id, { label: e.target.value })}
                      placeholder="Item label"
                      className="w-full h-9 px-2.5 rounded-md border border-transparent hover:border-slate-200 focus:border-blue-500 focus:bg-white bg-transparent text-slate-800 focus:outline-none"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="text"
                      value={row.raw}
                      onChange={(e) => updateRow(row.id, { raw: e.target.value })}
                      placeholder={`e.g. 12'-3 1/4"`}
                      spellCheck={false}
                      className={`w-full h-9 px-2.5 rounded-md border font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                        row.error
                          ? 'border-red-400 focus:ring-red-100'
                          : 'border-slate-200 focus:border-blue-600 focus:ring-blue-100'
                      }`}
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="number"
                      step="any"
                      value={row.qty}
                      onChange={(e) => updateRow(row.id, { qty: e.target.value })}
                      className="w-20 h-9 px-2 rounded-md border border-slate-200 bg-white font-mono tabular-nums text-right text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-600">
                    {row.eachDec !== null ? `${formatDecimal(row.eachDec, precision)}'` : '—'}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {row.lineDec !== null ? `${formatDecimal(row.lineDec, precision)}'` : '—'}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-500">
                    {row.lineDec !== null ? formatFeetToFtIn(row.lineDec, maxDen).formatted : '—'}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      aria-label="Remove row"
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 text-sm">
                    No rows yet. Click Add Row or Paste List to begin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Totals & Factor Bar */}
        <div className="mt-6 p-4 sm:p-5 rounded-xl bg-indigo-50/75 border border-indigo-200/80 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-indigo-800/75 font-medium">Total length</div>
              <div className="text-xl font-mono font-semibold tabular-nums text-indigo-950">
                {formatDecimal(totalDec, precision)}&prime;
              </div>
              <div className="text-xs font-mono tabular-nums text-indigo-800/70">
                {formatFeetToFtIn(totalDec, maxDen).formatted}
              </div>
            </div>
            <div>
              <div className="text-xs text-indigo-800/75 font-medium">Average</div>
              <div className="text-xl font-mono font-semibold tabular-nums text-indigo-950">
                {formatDecimal(avgDec, precision)}&prime;
              </div>
              <div className="text-xs text-indigo-700/70">{validLines.length} lines</div>
            </div>
            <div>
              <div className="text-xs text-indigo-800/75">Shortest</div>
              <div className="text-lg font-mono tabular-nums text-indigo-900">
                {validLines.length ? `${formatDecimal(minVal, precision)}'` : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-indigo-800/75">Longest</div>
              <div className="text-lg font-mono tabular-nums text-indigo-900">
                {validLines.length ? `${formatDecimal(maxVal, precision)}'` : '—'}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-end justify-end gap-2">
            <div>
              <span className="block text-xs text-indigo-800/75 mb-1">Apply factor to total</span>
              <div className="flex items-center gap-1">
                <select
                  aria-label="Factor operation"
                  value={factorOp}
                  onChange={(e) => setFactorOp(e.target.value as '*' | '/')}
                  className="h-9 px-2 rounded-lg border border-indigo-200 bg-white font-mono text-sm text-indigo-900 cursor-pointer"
                >
                  <option value="*">×</option>
                  <option value="/">÷</option>
                </select>
                <input
                  type="number"
                  step="any"
                  aria-label="Factor value"
                  value={factorVal}
                  onChange={(e) => setFactorVal(e.target.value)}
                  className="w-20 h-9 px-2.5 rounded-lg border border-indigo-200 bg-white font-mono tabular-nums text-sm text-slate-900"
                />
                <span className="px-2 font-mono font-semibold tabular-nums text-indigo-950 text-sm">
                  = {Number.isFinite(adjustedTotal) ? formatDecimal(adjustedTotal, precision) : 'Err'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onCopy(
                  formatDecimal(Number.isFinite(adjustedTotal) ? adjustedTotal : totalDec, precision),
                  'Batch total'
                )
              }
              className="h-9 px-3 rounded-lg border border-indigo-200 bg-white hover:bg-indigo-100/70 text-xs font-medium text-indigo-900 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>

            <button
              type="button"
              onClick={() =>
                Number.isFinite(adjustedTotal) &&
                onSendTotalToCalc(
                  adjustedTotal,
                  `Batch total (${validLines.length} items${factorVal !== '1' ? ` ${factorOp === '*' ? '×' : '÷'} ${factorVal}` : ''})`
                )
              }
              className="h-9 px-3.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              Send to Calc
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        </div>
      </section>
    </div>
  );
}
