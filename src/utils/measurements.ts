/**
 * Pure TypeScript measurement parser, formatter, and dimensional arithmetic engine
 * for architectural feet, inches, fractions, and decimal feet.
 */

export type FractionDenominator = 4 | 8 | 16 | 32 | 64;
export type DecimalPrecision = 2 | 3 | 4 | 6;
export type DimensionKind = 'length' | 'area' | 'scalar';

export interface ParsedMeasurement {
  /** Exact value in decimal feet */
  decimalFeet: number;
  /** Exact value in total inches */
  totalInches: number;
  /** Sign: 1 or -1 */
  sign: 1 | -1;
  /** Extracted components (magnitude only, before normalization) */
  feet: number;
  inches: number;
  numerator: number;
  denominator: number;
  /** Whether the user input explicitly contained feet/inch unit markers */
  hasExplicitUnits: boolean;
  /** What dimension it represents */
  kind: DimensionKind;
  /** Normalized architectural representation string */
  canonicalInput: string;
}

export interface FormattedFtIn {
  sign: 1 | -1;
  feet: number;
  inches: number;
  numerator: number;
  denominator: number;
  /** Formatted string e.g. `23'-3 1/4"` */
  formatted: string;
  /** Whether rounding changed the exact value */
  wasRounded: boolean;
}

export interface EvalResult {
  value: number;
  kind: DimensionKind;
  error?: string;
}

export interface TapeEntry {
  id: string;
  type: 'convert' | 'calc' | 'batch';
  expression: string;
  decimalValue: number;
  kind: DimensionKind;
  formattedFtIn: string;
  note: string;
  createdAt: number;
}

/** Greatest common divisor for positive integers */
export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Reduce a fraction numerator/denominator to lowest terms */
export function reduceFraction(num: number, den: number): { num: number; den: number } {
  if (den === 0) return { num: 0, den: 1 };
  const sign = num < 0 !== den < 0 ? -1 : 1;
  const absN = Math.abs(num);
  const absD = Math.abs(den);
  const g = gcd(absN, absD);
  return {
    num: (sign * absN) / g,
    den: absD / g,
  };
}

/** Normalize curly quotes and unicode symbols to ASCII */
export function normalizeMeasurementText(raw: string): string {
  return raw
    .replace(/[′’‘`]/g, "'")
    .replace(/[″“”]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/¼/g, ' 1/4')
    .replace(/½/g, ' 1/2')
    .replace(/¾/g, ' 3/4')
    .replace(/⅛/g, ' 1/8')
    .replace(/⅜/g, ' 3/8')
    .replace(/⅝/g, ' 5/8')
    .replace(/⅞/g, ' 7/8')
    .replace(/(?<=\d|\s)(?:feet|foot|ft\.?)(?=\s|$|[^a-zA-Z])/gi, "'")
    .replace(/(?<=\d|\s)(?:inches|inch|in\.?)(?=\s|$|[^a-zA-Z])/gi, '"')
    .replace(/\s+'/g, "'")
    .replace(/\s+"/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Format a decimal number cleanly without noisy trailing zeros (or fixed if requested) */
export function formatDecimal(val: number, precision: DecimalPrecision, trimTrailing = true): string {
  if (!Number.isFinite(val)) return '—';
  const cleaned = Math.abs(val) < 1e-12 ? 0 : val;
  const fixed = cleaned.toFixed(precision);
  if (!trimTrailing) return fixed;
  // Preserve at least 1 decimal digit when zero? No, clean integer display is nicer: 10.5 or 10
  return fixed.replace(/\.?0+$/, '');
}

/** Format a decimal feet value as architectural feet-inches-fraction with proper rollover */
export function formatFeetToFtIn(
  decimalFeet: number,
  maxDen: FractionDenominator = 16
): FormattedFtIn {
  if (!Number.isFinite(decimalFeet)) {
    return {
      sign: 1,
      feet: 0,
      inches: 0,
      numerator: 0,
      denominator: 1,
      formatted: '—',
      wasRounded: false,
    };
  }

  const sign: 1 | -1 = decimalFeet < -1e-10 ? -1 : 1;
  const absTotalInches = Math.abs(decimalFeet) * 12;

  const exactSteps = absTotalInches * maxDen;
  const roundedSteps = Math.round(exactSteps);
  const wasRounded = Math.abs(exactSteps - roundedSteps) > 1e-6;

  const totalWholeInches = Math.floor(roundedSteps / maxDen);
  const remNumerator = roundedSteps % maxDen;

  const feet = Math.floor(totalWholeInches / 12);
  const inches = totalWholeInches % 12;

  const reduced = remNumerator > 0 ? reduceFraction(remNumerator, maxDen) : { num: 0, den: 1 };

  const prefix = sign < 0 ? '-' : '';
  let formatted = '';
  if (feet === 0 && inches === 0 && reduced.num === 0) {
    formatted = `0'-0"`;
  } else if (inches === 0 && reduced.num === 0) {
    formatted = `${prefix}${feet}'-0"`;
  } else if (reduced.num === 0) {
    formatted = `${prefix}${feet}'-${inches}"`;
  } else if (inches === 0) {
    formatted = `${prefix}${feet}'-${reduced.num}/${reduced.den}"`;
  } else {
    formatted = `${prefix}${feet}'-${inches} ${reduced.num}/${reduced.den}"`;
  }

  return {
    sign,
    feet,
    inches,
    numerator: reduced.num,
    denominator: reduced.den,
    formatted,
    wasRounded,
  };
}

/**
 * Parse a single measurement string into decimal feet & components.
 * Supports:
 *   23'-3 1/4"   10'-6"   10' - 6"   10' 6 1/2"   10-6 1/2
 *   10ft 6in     14'      10.5'      3 1/4"       3/4"
 *   14"          -4'-2 1/2"          10.5         2'-3/4"
 */
export function parseMeasurement(
  rawInput: string,
  defaultPlainNumberKind: DimensionKind = 'length'
): { result: ParsedMeasurement | null; error: string | null } {
  const s0 = normalizeMeasurementText(rawInput);
  if (!s0) {
    return { result: null, error: null };
  }

  // Handle leading sign
  let sign: 1 | -1 = 1;
  let s = s0;
  if (s.startsWith('-')) {
    sign = -1;
    s = s.slice(1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }

  if (!s) {
    return { result: null, error: 'Enter a measurement value.' };
  }

  const parseFracToken = (
    numStr: string,
    denStr: string
  ): { val: number; num: number; den: number; error?: string } => {
    const n = Number(numStr);
    const d = Number(denStr);
    if (!Number.isFinite(n) || !Number.isFinite(d)) {
      return { val: 0, num: 0, den: 1, error: 'Invalid fraction.' };
    }
    if (d === 0) {
      return { val: 0, num: 0, den: 1, error: 'Fraction denominator cannot be zero.' };
    }
    return { val: n / d, num: n, den: d };
  };

  // Case 1: Contains feet marker `'`
  if (s.includes("'")) {
    // Reject multiple prime marks
    if ((s.match(/'/g) || []).length > 1) {
      return { result: null, error: 'Only one foot marker (\') is allowed.' };
    }
    const [ftPartRaw, restRaw = ''] = s.split("'");
    const ftStr = ftPartRaw.trim();
    const ftVal = Number(ftStr);
    if (!ftStr || !Number.isFinite(ftVal) || ftVal < 0) {
      return { result: null, error: 'Enter a valid number of feet before (\').' };
    }

    // Strip leading separator `-` and trailing `"`
    let rest = restRaw.trim();
    if (rest.startsWith('-')) {
      rest = rest.slice(1).trim();
    }
    rest = rest.replace(/"/g, '').trim();

    if (!rest) {
      const decFeet = sign * ftVal;
      const wholeFt = Math.floor(ftVal);
      const fracIn = (ftVal - wholeFt) * 12;
      return {
        result: {
          decimalFeet: decFeet,
          totalInches: decFeet * 12,
          sign,
          feet: Number.isInteger(ftVal) ? ftVal : wholeFt,
          inches: Number.isInteger(ftVal) ? 0 : fracIn,
          numerator: 0,
          denominator: 1,
          hasExplicitUnits: true,
          kind: 'length',
          canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
        },
        error: null,
      };
    }

    // Check rest for: `inches num/den`, `num/den`, or `inches`
    const mixedMatch = rest.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
    const hyphenMixedMatch = rest.match(/^(\d+(?:\.\d+)?)-(\d+)\s*\/\s*(\d+)$/);
    const fracOnlyMatch = rest.match(/^(\d+)\s*\/\s*(\d+)$/);
    const inchOnlyMatch = rest.match(/^(\d+(?:\.\d+)?)$/);

    let inches = 0;
    let num = 0;
    let den = 1;

    if (mixedMatch || hyphenMixedMatch) {
      const m = (mixedMatch || hyphenMixedMatch)!;
      inches = Number(m[1]);
      const f = parseFracToken(m[2], m[3]);
      if (f.error) return { result: null, error: f.error };
      num = f.num;
      den = f.den;
    } else if (fracOnlyMatch) {
      const f = parseFracToken(fracOnlyMatch[1], fracOnlyMatch[2]);
      if (f.error) return { result: null, error: f.error };
      inches = 0;
      num = f.num;
      den = f.den;
    } else if (inchOnlyMatch) {
      inches = Number(inchOnlyMatch[1]);
    } else {
      return { result: null, error: 'Check inch format (e.g. 23\'-3 1/4").' };
    }

    const totalInchesMag = ftVal * 12 + inches + num / den;
    const decFeet = sign * (totalInchesMag / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * totalInchesMag,
        sign,
        feet: ftVal,
        inches,
        numerator: num,
        denominator: den,
        hasExplicitUnits: true,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 2: Hyphenated shorthand without prime marks, e.g. `10-6 1/2` or `10-6"` or `10-6`
  const shortFtInMatch = s.replace(/"/g, '').trim().match(
    /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)(?:\s+(\d+)\s*\/\s*(\d+))?$/
  );
  if (shortFtInMatch) {
    const ftVal = Number(shortFtInMatch[1]);
    const inches = Number(shortFtInMatch[2]);
    let num = 0;
    let den = 1;
    if (shortFtInMatch[3] && shortFtInMatch[4]) {
      const f = parseFracToken(shortFtInMatch[3], shortFtInMatch[4]);
      if (f.error) return { result: null, error: f.error };
      num = f.num;
      den = f.den;
    }
    const totalInchesMag = ftVal * 12 + inches + num / den;
    const decFeet = sign * (totalInchesMag / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * totalInchesMag,
        sign,
        feet: ftVal,
        inches,
        numerator: num,
        denominator: den,
        hasExplicitUnits: true,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 3: Pure inches with `"` marker, e.g. `3 1/4"`, `3/4"`, `14"`
  if (s.includes('"')) {
    const inStr = s.replace(/"/g, '').trim();
    const mixedMatch = inStr.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
    const fracOnlyMatch = inStr.match(/^(\d+)\s*\/\s*(\d+)$/);
    const numOnlyMatch = inStr.match(/^(\d+(?:\.\d+)?)$/);

    let inches = 0;
    let num = 0;
    let den = 1;

    if (mixedMatch) {
      inches = Number(mixedMatch[1]);
      const f = parseFracToken(mixedMatch[2], mixedMatch[3]);
      if (f.error) return { result: null, error: f.error };
      num = f.num;
      den = f.den;
    } else if (fracOnlyMatch) {
      const f = parseFracToken(fracOnlyMatch[1], fracOnlyMatch[2]);
      if (f.error) return { result: null, error: f.error };
      num = f.num;
      den = f.den;
    } else if (numOnlyMatch) {
      inches = Number(numOnlyMatch[1]);
    } else {
      return { result: null, error: 'Check inch format (e.g. 3 1/4" or 14").' };
    }

    const totalInchesMag = inches + num / den;
    const decFeet = sign * (totalInchesMag / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * totalInchesMag,
        sign,
        feet: 0,
        inches,
        numerator: num,
        denominator: den,
        hasExplicitUnits: true,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 4: Three-part space-separated shorthand `10 6 1/2` (ft in frac)
  const threePart = s.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (threePart) {
    const ftVal = Number(threePart[1]);
    const inches = Number(threePart[2]);
    const f = parseFracToken(threePart[3], threePart[4]);
    if (f.error) return { result: null, error: f.error };
    const totalInchesMag = ftVal * 12 + inches + f.val;
    const decFeet = sign * (totalInchesMag / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * totalInchesMag,
        sign,
        feet: ftVal,
        inches,
        numerator: f.num,
        denominator: f.den,
        hasExplicitUnits: true,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 5: Mixed fraction without quote, e.g. `3 1/4` (interpret as inches if defaultPlainNumberKind is length? Wait: `10 6` is ambiguous, let's handle carefully)
  const twoPartFrac = s.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (twoPartFrac) {
    // e.g. `3 1/4` -> 3.25 in (or 3.25 if scalar)
    const whole = Number(twoPartFrac[1]);
    const f = parseFracToken(twoPartFrac[2], twoPartFrac[3]);
    if (f.error) return { result: null, error: f.error };
    const totalInchesMag = whole + f.val;
    const decFeet = sign * (totalInchesMag / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * totalInchesMag,
        sign,
        feet: 0,
        inches: whole,
        numerator: f.num,
        denominator: f.den,
        hasExplicitUnits: false,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 6: Two numbers space-separated e.g. `10 6` -> 10 ft 6 in
  const twoPartNums = s.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/);
  if (twoPartNums) {
    const ftVal = Number(twoPartNums[1]);
    const inches = Number(twoPartNums[2]);
    const totalInchesMag = ftVal * 12 + inches;
    const decFeet = sign * (totalInchesMag / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * totalInchesMag,
        sign,
        feet: ftVal,
        inches,
        numerator: 0,
        denominator: 1,
        hasExplicitUnits: false,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 7: Simple fraction without units, e.g. `1/4` -> treat as decimal number for scalar or inches?
  const pureFrac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (pureFrac) {
    const f = parseFracToken(pureFrac[1], pureFrac[2]);
    if (f.error) return { result: null, error: f.error };
    if (defaultPlainNumberKind === 'scalar') {
      return {
        result: {
          decimalFeet: sign * f.val,
          totalInches: sign * f.val * 12,
          sign,
          feet: 0,
          inches: 0,
          numerator: f.num,
          denominator: f.den,
          hasExplicitUnits: false,
          kind: 'scalar',
          canonicalInput: `${sign < 0 ? '-' : ''}${f.num}/${f.den}`,
        },
        error: null,
      };
    }
    const decFeet = sign * (f.val / 12);
    return {
      result: {
        decimalFeet: decFeet,
        totalInches: sign * f.val,
        sign,
        feet: 0,
        inches: 0,
        numerator: f.num,
        denominator: f.den,
        hasExplicitUnits: false,
        kind: 'length',
        canonicalInput: formatFeetToFtIn(decFeet, 64).formatted,
      },
      error: null,
    };
  }

  // Case 8: Plain decimal number, e.g. `10.5` or `2`
  const plainNum = s.match(/^(\d+(?:\.\d*)?|\.\d+)$/);
  if (plainNum) {
    const val = Number(plainNum[1]);
    if (!Number.isFinite(val)) {
      return { result: null, error: 'Invalid number.' };
    }
    const signedVal = sign * val;
    const totalInches = signedVal * 12;
    const absFt = Math.floor(val);
    const absIn = (val - absFt) * 12;
    return {
      result: {
        decimalFeet: signedVal,
        totalInches,
        sign,
        feet: absFt,
        inches: absIn,
        numerator: 0,
        denominator: 1,
        hasExplicitUnits: false,
        kind: defaultPlainNumberKind,
        canonicalInput:
          defaultPlainNumberKind === 'scalar'
            ? `${signedVal}`
            : `${signedVal}'`,
      },
      error: null,
    };
  }

  return {
    result: null,
    error: 'Format not recognized. Try 23\'-3 1/4", 10\'-6", 3/4", or 10.5.',
  };
}

/** Build a canonical measurement string from structured inputs */
export function buildFtInString(
  sign: 1 | -1,
  feet: number,
  inches: number,
  num: number,
  den: number
): string {
  const f = Math.max(0, Math.abs(feet));
  const i = Math.max(0, Math.abs(inches));
  const n = Math.max(0, Math.abs(num));
  const d = Math.max(1, Math.abs(den));
  const prefix = sign < 0 ? '-' : '';
  if (n > 0 && d > 0) {
    const red = reduceFraction(n, d);
    return `${prefix}${f}'-${i} ${red.num}/${red.den}"`;
  }
  return `${prefix}${f}'-${i}"`;
}

/** Dimensional arithmetic for two operands */
export function computeBinaryOperation(
  a: { value: number; kind: DimensionKind },
  op: '+' | '-' | '*' | '/',
  b: { value: number; kind: DimensionKind }
): EvalResult {
  if (op === '+') {
    const kind: DimensionKind =
      a.kind === 'area' || b.kind === 'area'
        ? 'area'
        : a.kind === 'length' || b.kind === 'length'
          ? 'length'
          : 'scalar';
    return { value: a.value + b.value, kind };
  }
  if (op === '-') {
    const kind: DimensionKind =
      a.kind === 'area' || b.kind === 'area'
        ? 'area'
        : a.kind === 'length' || b.kind === 'length'
          ? 'length'
          : 'scalar';
    return { value: a.value - b.value, kind };
  }
  if (op === '*') {
    if (a.kind === 'length' && b.kind === 'length') {
      return { value: a.value * b.value, kind: 'area' };
    }
    if (a.kind === 'area' || b.kind === 'area') {
      return { value: a.value * b.value, kind: 'area' };
    }
    if (a.kind === 'length' || b.kind === 'length') {
      return { value: a.value * b.value, kind: 'length' };
    }
    return { value: a.value * b.value, kind: 'scalar' };
  }
  // Division
  if (Math.abs(b.value) < 1e-12) {
    return { value: 0, kind: 'scalar', error: 'Cannot divide by zero.' };
  }
  if (a.kind === 'length' && b.kind === 'length') {
    return { value: a.value / b.value, kind: 'scalar' };
  }
  if (a.kind === 'area' && b.kind === 'length') {
    return { value: a.value / b.value, kind: 'length' };
  }
  if (a.kind === 'length' && b.kind === 'scalar') {
    return { value: a.value / b.value, kind: 'length' };
  }
  if (a.kind === 'area' && b.kind === 'scalar') {
    return { value: a.value / b.value, kind: 'area' };
  }
  return { value: a.value / b.value, kind: 'scalar' };
}

// ---------- Safe Recursive-Descent Expression Evaluator ----------

type ExprToken =
  | { type: 'val'; value: number; kind: DimensionKind; raw: string }
  | { type: 'op'; op: '+' | '-' | '*' | '/' }
  | { type: 'lparen' }
  | { type: 'rparen' };

/**
 * Tokenizes a mixed architectural expression like:
 *   `10'-6" + 23'-3 1/4" * 2`
 *   `(12'-4 1/2" + 5'-9") / 2`
 *   `ANS * 1.5`
 */
function tokenizeExpression(input: string, ansValue: number): { tokens: ExprToken[]; error: string | null } {
  const s = normalizeMeasurementText(input).replace(/\bANS\b/gi, `${ansValue}'`);
  const tokens: ExprToken[] = [];
  let i = 0;

  const isDigit = (ch: string) => ch >= '0' && ch <= '9';

  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ') {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === '+' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === '-') {
      tokens.push({ type: 'op', op: '-' });
      i++;
      continue;
    }

    if (isDigit(ch) || ch === '.') {
      const rest = s.slice(i);

      // 1) Foot-inch-fraction literal: `23'-3 1/4"`, `23'-3"`, `23'-1/4"`, `23' 3 1/4"`, `23'`
      //    Note: hyphen with NO space after `'` is part of the measurement (`23'-3 1/4"`),
      //    while `23' - 3"` (spaces around `-`) is parsed as subtraction `23'` minus `3"`.
      const ftInFull = rest.match(
        /^(\d+(?:\.\d+)?)'(?:-\s*|\s+)(\d+(?:\.\d+)?)(?:\s+(\d+)\s*\/\s*(\d+))?"?/
      );
      if (ftInFull) {
        const consumed = ftInFull[0];
        // Guard: if match was `23' 3` followed immediately by `/`, let inch/frac parse handle it
        const after = rest.slice(consumed.length);
        // Only treat `23' 3 1/4` as a foot-inch literal if followed by `"`, end, space+op, or `)`
        const nextOk =
          consumed.includes('"') ||
          consumed.includes('-') ||
          after === '' ||
          /^[\s+\-*/)]/.test(after);
        if (nextOk) {
          const parsed = parseMeasurement(consumed, 'length');
          if (parsed.error || !parsed.result) {
            return { tokens: [], error: parsed.error || 'Invalid measurement.' };
          }
          tokens.push({
            type: 'val',
            value: parsed.result.decimalFeet,
            kind: 'length',
            raw: consumed,
          });
          i += consumed.length;
          continue;
        }
      }

      // 1b) Foot with direct fraction: `2'-3/4"`
      const ftFrac = rest.match(/^(\d+(?:\.\d+)?)'-\s*(\d+)\s*\/\s*(\d+)"?/);
      if (ftFrac) {
        const parsed = parseMeasurement(ftFrac[0], 'length');
        if (parsed.error || !parsed.result) {
          return { tokens: [], error: parsed.error || 'Invalid fraction.' };
        }
        tokens.push({
          type: 'val',
          value: parsed.result.decimalFeet,
          kind: 'length',
          raw: ftFrac[0],
        });
        i += ftFrac[0].length;
        continue;
      }

      // 1c) Feet only: `10.5'` or `14'`
      const ftOnly = rest.match(/^(\d+(?:\.\d+)?)'/);
      if (ftOnly) {
        const val = Number(ftOnly[1]);
        tokens.push({ type: 'val', value: val, kind: 'length', raw: ftOnly[0] });
        i += ftOnly[0].length;
        continue;
      }

      // 2) Mixed inch literal with quotes: `3 1/4"`, `3/4"`, `14"`
      const inMixed = rest.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)"/);
      if (inMixed) {
        const parsed = parseMeasurement(inMixed[0], 'length');
        if (parsed.error || !parsed.result) {
          return { tokens: [], error: parsed.error || 'Invalid inches.' };
        }
        tokens.push({
          type: 'val',
          value: parsed.result.decimalFeet,
          kind: 'length',
          raw: inMixed[0],
        });
        i += inMixed[0].length;
        continue;
      }

      const inFrac = rest.match(/^(\d+)\s*\/\s*(\d+)"/);
      if (inFrac) {
        const parsed = parseMeasurement(inFrac[0], 'length');
        if (parsed.error || !parsed.result) {
          return { tokens: [], error: parsed.error || 'Invalid inch fraction.' };
        }
        tokens.push({
          type: 'val',
          value: parsed.result.decimalFeet,
          kind: 'length',
          raw: inFrac[0],
        });
        i += inFrac[0].length;
        continue;
      }

      const inOnly = rest.match(/^(\d+(?:\.\d+)?)"/);
      if (inOnly) {
        const val = Number(inOnly[1]) / 12;
        tokens.push({ type: 'val', value: val, kind: 'length', raw: inOnly[0] });
        i += inOnly[0].length;
        continue;
      }

      // 3) Plain number literal
      const numMatch = rest.match(/^(\d+(?:\.\d*)?|\.\d+)/);
      if (numMatch) {
        const val = Number(numMatch[1]);
        tokens.push({ type: 'val', value: val, kind: 'scalar', raw: numMatch[0] });
        i += numMatch[0].length;
        continue;
      }
    }

    return { tokens: [], error: `Unexpected character "${ch}" in expression.` };
  }

  return { tokens, error: null };
}

export function evaluateExpression(
  expression: string,
  ansValue = 0
): EvalResult & { normalizedPreview?: string } {
  if (!expression.trim()) {
    return { value: 0, kind: 'scalar', error: 'Enter an expression to calculate.' };
  }
  const { tokens, error } = tokenizeExpression(expression, ansValue);
  if (error) return { value: 0, kind: 'scalar', error };
  if (tokens.length === 0) return { value: 0, kind: 'scalar', error: 'Enter an expression.' };

  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseAddSub = (): EvalResult => {
    let left = parseMulDiv();
    if (left.error) return left;
    while (pos < tokens.length) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.op === '+' || tok.op === '-')) {
        consume();
        const right = parseMulDiv();
        if (right.error) return right;
        left = computeBinaryOperation(left, tok.op, right);
        if (left.error) return left;
      } else {
        break;
      }
    }
    return left;
  };

  const parseMulDiv = (): EvalResult => {
    let left = parseUnary();
    if (left.error) return left;
    while (pos < tokens.length) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.op === '*' || tok.op === '/')) {
        consume();
        const right = parseUnary();
        if (right.error) return right;
        left = computeBinaryOperation(left, tok.op, right);
        if (left.error) return left;
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): EvalResult => {
    const tok = peek();
    if (tok && tok.type === 'op' && (tok.op === '+' || tok.op === '-')) {
      consume();
      const inner = parseUnary();
      if (inner.error) return inner;
      return { value: tok.op === '-' ? -inner.value : inner.value, kind: inner.kind };
    }
    return parsePrimary();
  };

  const parsePrimary = (): EvalResult => {
    const tok = peek();
    if (!tok) {
      return { value: 0, kind: 'scalar', error: 'Incomplete expression.' };
    }
    if (tok.type === 'val') {
      consume();
      return { value: tok.value, kind: tok.kind };
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseAddSub();
      if (inner.error) return inner;
      const close = peek();
      if (!close || close.type !== 'rparen') {
        return { value: 0, kind: 'scalar', error: 'Missing closing parenthesis.' };
      }
      consume();
      return inner;
    }
    return { value: 0, kind: 'scalar', error: 'Invalid expression syntax.' };
  };

  const result = parseAddSub();
  if (result.error) return result;
  if (pos < tokens.length) {
    return { value: 0, kind: 'scalar', error: 'Unexpected extra values in expression.' };
  }
  if (!Number.isFinite(result.value)) {
    return { value: 0, kind: 'scalar', error: 'Result is out of range.' };
  }

  const normalizedPreview = tokens
    .map((t) => {
      if (t.type === 'val') return t.kind === 'length' ? `${formatDecimal(t.value, 4)}'` : `${t.value}`;
      if (t.type === 'op') return ` ${t.op === '*' ? '×' : t.op === '/' ? '÷' : t.op} `;
      return t.type === 'lparen' ? '(' : ')';
    })
    .join('');

  return { ...result, normalizedPreview };
}

/** Unit conversions from decimal feet */
export function feetToUnits(decimalFeet: number) {
  const inches = decimalFeet * 12;
  const meters = decimalFeet * 0.3048;
  const cm = meters * 100;
  const mm = meters * 1000;
  const yards = decimalFeet / 3;
  return { inches, meters, cm, mm, yards };
}

/** Common architectural fraction quick-picks (sixteenths) */
export const QUICK_FRACTIONS: Array<{ num: number; den: number; label: string }> = [
  { num: 0, den: 1, label: '0' },
  { num: 1, den: 16, label: '1/16' },
  { num: 1, den: 8, label: '1/8' },
  { num: 3, den: 16, label: '3/16' },
  { num: 1, den: 4, label: '1/4' },
  { num: 5, den: 16, label: '5/16' },
  { num: 3, den: 8, label: '3/8' },
  { num: 7, den: 16, label: '7/16' },
  { num: 1, den: 2, label: '1/2' },
  { num: 9, den: 16, label: '9/16' },
  { num: 5, den: 8, label: '5/8' },
  { num: 11, den: 16, label: '11/16' },
  { num: 3, den: 4, label: '3/4' },
  { num: 13, den: 16, label: '13/16' },
  { num: 7, den: 8, label: '7/8' },
  { num: 15, den: 16, label: '15/16' },
];
