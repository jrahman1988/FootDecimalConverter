import { useState } from 'react';
import { Trash2, Copy, Check, Download } from 'lucide-react';
import { DecimalPrecision, formatDecimal, TapeEntry } from '../utils/measurements';

interface TapeSidebarProps {
  entries: TapeEntry[];
  precision: DecimalPrecision;
  onReuseValue: (decimalVal: number, target: 'A' | 'B', isLength: boolean) => void;
  onUpdateNote: (id: string, note: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onCopy: (text: string, label: string) => void;
}

export function TapeSidebar({
  entries,
  precision,
  onReuseValue,
  onUpdateNote,
  onDeleteEntry,
  onClearAll,
  onCopy,
}: TapeSidebarProps) {
  const [filter, setFilter] = useState<'all' | 'convert' | 'calc'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleEntries = entries.filter((e) => {
    if (filter === 'all') return true;
    if (filter === 'convert') return e.type === 'convert';
    return e.type === 'calc' || e.type === 'batch';
  });

  const handleCopyRow = (entry: TapeEntry) => {
    const valStr = formatDecimal(entry.decimalValue, precision);
    onCopy(valStr, `${valStr}`);
    setCopiedId(entry.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === entry.id ? null : prev));
    }, 1200);
  };

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    const header = ['Type', 'Expression', 'Decimal Output', 'Unit', 'Ft-In Equivalent', 'Note'];
    const rows = entries.map((e) => {
      const unit = e.kind === 'area' ? 'sq ft' : e.kind === 'scalar' ? 'ratio' : 'ft';
      return [
        e.type,
        `"${e.expression.replace(/"/g, '""')}"`,
        formatDecimal(e.decimalValue, precision),
        unit,
        `"${e.formattedFtIn.replace(/"/g, '""')}"`,
        `"${(e.note || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'footdec-history.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const sumLength = visibleEntries
    .filter((e) => e.kind === 'length')
    .reduce((acc, e) => acc + e.decimalValue, 0);

  return (
    <aside
      aria-label="Calculation history tape"
      className="bg-white border border-amber-200/90 rounded-xl overflow-hidden shadow-sm shadow-amber-900/[0.03] flex flex-col lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)]"
    >
      <div className="p-4 bg-amber-50/85 border-b border-amber-100">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-semibold text-amber-950">History Tape</h2>
            <span className="text-xs font-mono tabular-nums text-amber-800/70">
              {entries.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {entries.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  title="Export CSV"
                  aria-label="Export history as CSV"
                  className="p-1.5 rounded-md text-amber-800/75 hover:text-amber-950 hover:bg-amber-100/80 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  title="Clear history"
                  aria-label="Clear history tape"
                  className="px-2 py-1 rounded-md text-xs text-amber-800/80 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Segmented filter */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-amber-100/75 rounded-lg text-xs">
          {(['all', 'convert', 'calc'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`py-1 rounded-md font-medium transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-white text-amber-950 shadow-sm'
                  : 'text-amber-900/75 hover:text-amber-950'
              }`}
            >
              {tab === 'all' ? 'All' : tab === 'convert' ? 'Converted' : 'Math'}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable tape rows */}
      <div className="flex-1 overflow-y-auto thin-scroll divide-y divide-slate-100 min-h-[220px]">
        {visibleEntries.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            <p className="font-medium text-slate-700 mb-1">No entries yet</p>
            <p className="text-xs text-slate-400">
              Click Log or Save to Tape to keep a running list of conversions and calculations.
            </p>
          </div>
        ) : (
          visibleEntries.map((entry) => {
            const valStr = formatDecimal(entry.decimalValue, precision);
            const suffix =
              entry.kind === 'area' ? ' sq ft' : entry.kind === 'scalar' ? '' : "'";
            const timeStr = new Date(entry.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={entry.id}
                className="p-3.5 hover:bg-slate-50/80 transition-colors group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs flex items-center gap-1.5 mb-0.5">
                      <span
                        className={`font-medium ${
                          entry.type === 'convert'
                            ? 'text-blue-700'
                            : entry.type === 'batch'
                              ? 'text-indigo-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {entry.type === 'convert'
                          ? 'Convert'
                          : entry.type === 'batch'
                            ? 'Batch'
                            : 'Calc'}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-500">{timeStr}</span>
                    </div>
                    <div className="text-xs font-mono text-slate-600 truncate" title={entry.expression}>
                      {entry.expression}
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                      <span className="text-base font-mono font-semibold tabular-nums text-slate-900">
                        {valStr}
                        <span
                          className={`font-medium ${
                            entry.type === 'convert'
                              ? 'text-blue-700'
                              : entry.type === 'batch'
                                ? 'text-indigo-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {suffix}
                        </span>
                      </span>
                      {entry.kind === 'length' && (
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {entry.formattedFtIn}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyRow(entry)}
                      title="Copy decimal value"
                      aria-label="Copy decimal value"
                      className="p-1.5 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      title="Delete entry"
                      aria-label="Delete history entry"
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline note + quick reuse */}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={entry.note}
                    onChange={(e) => onUpdateNote(entry.id, e.target.value)}
                    placeholder="Add label..."
                    aria-label="Entry note"
                    className="min-w-0 flex-1 bg-transparent border-b border-transparent focus:border-slate-300 text-xs text-slate-600 placeholder:text-slate-300 focus:outline-none py-0.5"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onReuseValue(entry.decimalValue, 'A', entry.kind === 'length')
                      }
                      className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 text-[11px] font-mono text-slate-600 transition-colors cursor-pointer"
                    >
                      → A
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onReuseValue(entry.decimalValue, 'B', entry.kind === 'length')
                      }
                      className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-mono text-slate-600 transition-colors cursor-pointer"
                    >
                      → B
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer running sum for length rows */}
      {visibleEntries.some((e) => e.kind === 'length') && (
        <div className="px-4 py-3 border-t border-amber-200 bg-amber-50/85 rounded-b-xl flex items-center justify-between text-xs">
          <span className="text-amber-900/80 font-medium">Sum of shown lengths</span>
          <button
            type="button"
            onClick={() => onReuseValue(sumLength, 'A', true)}
            title="Send sum to Calculator A"
            className="font-mono font-semibold tabular-nums text-amber-950 hover:text-blue-700 transition-colors cursor-pointer"
          >
            {formatDecimal(sumLength, precision)}&prime;
          </button>
        </div>
      )}
    </aside>
  );
}
