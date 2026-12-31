import { reduceFraction, formatDecimal, DecimalPrecision } from '../utils/measurements';

interface ReferenceTabProps {
  precision: DecimalPrecision;
  onInsertMeasurement: (text: string) => void;
  onCopy: (text: string, label: string) => void;
}

export function ReferenceTab({ precision, onInsertMeasurement, onCopy }: ReferenceTabProps) {
  const sixteenths = Array.from({ length: 16 }, (_, i) => {
    const red = i === 0 ? { num: 0, den: 1 } : reduceFraction(i, 16);
    const decIn = i / 16;
    const decFt = decIn / 12;
    const fracLabel = i === 0 ? '0"' : `${red.num}/${red.den}"`;
    return { i, fracLabel, decIn, decFt };
  });

  const wholeInches = Array.from({ length: 12 }, (_, i) => {
    const decFt = i / 12;
    return { inches: i, decFt, mm: i * 25.4 };
  });

  const examples = [
    { input: `23'-3 1/4"`, note: 'Standard architectural format' },
    { input: `10'-6"`, note: 'Equals exactly 10.5\'' },
    { input: `12' 9 5/8"`, note: 'Space instead of hyphen' },
    { input: `12-9 5/8`, note: 'Fast keyboard shorthand' },
    { input: `14ft 3.5in`, note: 'Word units with decimal inches' },
    { input: `3 1/4"`, note: 'Inches and fraction only' },
    { input: `-4'-2 1/2"`, note: 'Negative offset measurement' },
    { input: `10.75'`, note: 'Decimal feet to ft-in check' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Whole inches to decimal feet */}
        <section className="bg-white border border-teal-200/90 rounded-xl overflow-hidden shadow-sm shadow-teal-900/[0.03]">
          <div className="bg-teal-50/85 border-b border-teal-100 px-5 sm:px-6 py-4">
            <h2 className="text-base font-semibold text-teal-950">
              Inches to Decimal Feet
            </h2>
            <p className="text-xs text-teal-800/75 mt-0.5">
              Click any row to load into the converter, or click a decimal to copy it.
            </p>
          </div>
          <div className="p-5 sm:p-6 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-teal-100 text-xs font-medium text-teal-800/75 text-left">
                  <th className="pb-2 font-medium">Inches</th>
                  <th className="pb-2 font-medium text-right">Decimal Feet</th>
                  <th className="pb-2 font-medium text-right">Millimeters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {wholeInches.map((row) => {
                  const ftStr = formatDecimal(row.decFt, Math.max(precision, 4) as DecimalPrecision);
                  return (
                    <tr
                      key={row.inches}
                      className="hover:bg-teal-50/50 transition-colors cursor-pointer"
                      onClick={() => onInsertMeasurement(`0'-${row.inches}"`)}
                    >
                      <td className="py-2 text-slate-900 font-medium">{row.inches}&Prime;</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCopy(ftStr, `${ftStr} ft`);
                          }}
                          className="text-teal-700 font-medium hover:underline cursor-pointer"
                        >
                          {ftStr}&prime;
                        </button>
                      </td>
                      <td className="py-2 text-right text-slate-500">{row.mm.toFixed(1)} mm</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Fractions (1/16" steps) */}
        <section className="bg-white border border-sky-200/90 rounded-xl overflow-hidden shadow-sm shadow-sky-900/[0.03]">
          <div className="bg-sky-50/85 border-b border-sky-100 px-5 sm:px-6 py-4">
            <h2 className="text-base font-semibold text-sky-950">
              Fraction Equivalents (1/16&Prime; Steps)
            </h2>
            <p className="text-xs text-sky-800/75 mt-0.5">
              Common fractional inch increments in decimal inches and decimal feet.
            </p>
          </div>
          <div className="p-5 sm:p-6 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-sky-100 text-xs font-medium text-sky-800/75 text-left">
                  <th className="pb-2 font-medium">Fraction</th>
                  <th className="pb-2 font-medium text-right">Decimal In</th>
                  <th className="pb-2 font-medium text-right">Decimal Ft</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {sixteenths.map((row) => {
                  const inStr = formatDecimal(row.decIn, 4);
                  const ftStr = formatDecimal(row.decFt, 6);
                  return (
                    <tr
                      key={row.i}
                      className="hover:bg-sky-50/50 transition-colors cursor-pointer"
                      onClick={() => onInsertMeasurement(row.i === 0 ? `0'` : row.fracLabel)}
                    >
                      <td className="py-1.5 text-slate-900 font-medium">{row.fracLabel}</td>
                      <td className="py-1.5 text-right text-slate-600">{inStr}&Prime;</td>
                      <td className="py-1.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCopy(ftStr, `${ftStr} ft`);
                          }}
                          className="text-sky-700 font-medium hover:underline cursor-pointer"
                        >
                          {ftStr}&prime;
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Supported input formats guide */}
      <section className="bg-white border border-amber-200/90 rounded-xl overflow-hidden shadow-sm shadow-amber-900/[0.03]">
        <div className="bg-amber-50/80 border-b border-amber-100 px-5 sm:px-6 py-3.5">
          <h2 className="text-base font-semibold text-amber-950">
            Accepted Input Formats
          </h2>
        </div>
        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {examples.map((ex) => (
            <button
              key={ex.input}
              type="button"
              onClick={() => onInsertMeasurement(ex.input)}
              className="text-left p-3 rounded-lg border border-amber-200/70 bg-amber-50/30 hover:border-amber-400 hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <div className="font-mono font-medium text-sm text-slate-900 tabular-nums">
                {ex.input}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{ex.note}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
