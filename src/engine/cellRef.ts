import { CellCoord, NormalizedRange, SelectionRange } from '../types/sheet';

export function colToLetter(col: number): string {
  let result = '';
  let n = col;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToCol(letters: string): number {
  let col = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function parseCellKey(key: string): CellCoord {
  const [r, c] = key.split(',').map(Number);
  return { row: r, col: c };
}

export function coordToA1(row: number, col: number): string {
  return `${colToLetter(col)}${row + 1}`;
}

export function rangeToA1(range: NormalizedRange): string {
  const start = coordToA1(range.startRow, range.startCol);
  if (range.startRow === range.endRow && range.startCol === range.endCol) {
    return start;
  }
  return `${start}:${coordToA1(range.endRow, range.endCol)}`;
}

export function parseA1(ref: string): {
  sheetName?: string;
  row: number;
  col: number;
  absRow: boolean;
  absCol: boolean;
} | null {
  const trimmed = ref.trim();
  let sheetName: string | undefined;
  let cellPart = trimmed;

  const bangIdx = trimmed.lastIndexOf('!');
  if (bangIdx !== -1) {
    sheetName = trimmed.slice(0, bangIdx).replace(/^'|'$/g, '');
    cellPart = trimmed.slice(bangIdx + 1);
  }

  const match = cellPart.match(/^(\$?)([A-Za-z]+)(\$?)(\d+)$/);
  if (!match) return null;

  const absCol = match[1] === '$';
  const col = letterToCol(match[2]);
  const absRow = match[3] === '$';
  const row = parseInt(match[4], 10) - 1;

  if (row < 0 || col < 0) return null;
  return { sheetName, row, col, absRow, absCol };
}

export function normalizeSelection(sel: SelectionRange): NormalizedRange {
  return {
    startRow: Math.min(sel.anchor.row, sel.focus.row),
    endRow: Math.max(sel.anchor.row, sel.focus.row),
    startCol: Math.min(sel.anchor.col, sel.focus.col),
    endCol: Math.max(sel.anchor.col, sel.focus.col),
  };
}

export function isCellInRange(row: number, col: number, range: NormalizedRange): boolean {
  return (
    row >= range.startRow &&
    row <= range.endRow &&
    col >= range.startCol &&
    col <= range.endCol
  );
}

export interface FormulaRefHighlight {
  range: NormalizedRange;
  color: string;
}

const FORMULA_HIGHLIGHT_COLORS = [
  '#f97316', // orange
  '#9333ea', // purple
  '#0891b2', // cyan
  '#16a34a', // green
  '#db2777', // pink
];

export function extractFormulaHighlights(formula: string): FormulaRefHighlight[] {
  if (!formula.startsWith('=')) return [];
  const highlights: FormulaRefHighlight[] = [];
  const seen = new Set<string>();
  const parts = formula.split(/(".*?")/g);
  const regex = /(?:'[^']+'!|[A-Za-z0-9_가-힣]+!)?(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/g;

  for (let i = 0; i < parts.length; i += 2) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(parts[i])) !== null) {
      if (m[0].includes('!')) continue; // skip other-sheet refs for current grid highlight
      const start = parseA1(m[1]);
      if (!start) continue;
      const end = m[2] ? parseA1(m[2]) : start;
      if (!end) continue;
      const key = `${start.row},${start.col}:${end.row},${end.col}`;
      if (seen.has(key)) continue;
      seen.add(key);
      highlights.push({
        range: {
          startRow: Math.min(start.row, end.row),
          endRow: Math.max(start.row, end.row),
          startCol: Math.min(start.col, end.col),
          endCol: Math.max(start.col, end.col),
        },
        color: FORMULA_HIGHLIGHT_COLORS[highlights.length % FORMULA_HIGHLIGHT_COLORS.length],
      });
    }
  }
  return highlights;
}

/**
 * Smart auto-fill sequence generator for dates, Korean weekdays, months, quarters, and numbers.
 */
export function computeSmartFillValue(
  sourceValues: string[],
  stepOffset: number
): string | null {
  if (sourceValues.length === 0) return null;
  const first = sourceValues[0].trim();

  // Korean short weekdays
  const krDays = ['월', '화', '수', '목', '금', '토', '일'];
  const krDayIdx = krDays.indexOf(first);
  if (krDayIdx !== -1 && sourceValues.length === 1) {
    return krDays[((krDayIdx + stepOffset) % 7 + 7) % 7];
  }

  // Korean full weekdays
  const krFullDays = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
  const krFullIdx = krFullDays.indexOf(first);
  if (krFullIdx !== -1 && sourceValues.length === 1) {
    return krFullDays[((krFullIdx + stepOffset) % 7 + 7) % 7];
  }

  // Korean months: 1월, 2월...
  const monthMatch = first.match(/^(\d{1,2})월$/);
  if (monthMatch && sourceValues.length === 1) {
    const m = parseInt(monthMatch[1], 10);
    if (m >= 1 && m <= 12) {
      const next = (((m - 1 + stepOffset) % 12) + 12) % 12 + 1;
      return `${next}월`;
    }
  }

  // Quarters: 1분기 / Q1
  const qKrMatch = first.match(/^(\d)분기$/);
  if (qKrMatch && sourceValues.length === 1) {
    const q = parseInt(qKrMatch[1], 10);
    const next = (((q - 1 + stepOffset) % 4) + 4) % 4 + 1;
    return `${next}분기`;
  }
  const qEnMatch = first.match(/^Q(\d)$/i);
  if (qEnMatch && sourceValues.length === 1) {
    const q = parseInt(qEnMatch[1], 10);
    const next = (((q - 1 + stepOffset) % 4) + 4) % 4 + 1;
    return `Q${next}`;
  }

  // ISO Date: YYYY-MM-DD (UTC-safe across all timezones including KST +09:00)
  if (/^\d{4}-\d{2}-\d{2}$/.test(first)) {
    const d0 = new Date(first + 'T00:00:00Z');
    if (!isNaN(d0.getTime())) {
      let dayStep = 1;
      if (sourceValues.length >= 2 && /^\d{4}-\d{2}-\d{2}$/.test(sourceValues[1].trim())) {
        const d1 = new Date(sourceValues[1].trim() + 'T00:00:00Z');
        if (!isNaN(d1.getTime())) {
          dayStep = Math.round((d1.getTime() - d0.getTime()) / 86400000);
        }
      }
      const target = new Date(d0.getTime() + stepOffset * dayStep * 86400000);
      return target.toISOString().slice(0, 10);
    }
  }

  // Linear numeric progression when 2+ numbers selected
  if (sourceValues.length >= 2) {
    const n0 = Number(sourceValues[0]);
    const n1 = Number(sourceValues[1]);
    if (!isNaN(n0) && !isNaN(n1) && sourceValues[0].trim() !== '' && sourceValues[1].trim() !== '') {
      return String(n0 + (n1 - n0) * stepOffset);
    }
  }

  return null;
}

/**
 * Shift relative cell references inside a formula when copying or drag-filling.
 */
export function shiftFormulaReferences(
  formula: string,
  rowDelta: number,
  colDelta: number
): string {
  if (!formula.startsWith('=')) return formula;
  // Match cell refs (outside string literals)
  const parts = formula.split(/(".*?")/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // Inside quotes
      return part.replace(
        /(?:'[^']+'!|[A-Za-z0-9_가-힣]+!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?!\()/g,
        (full, absC, colStr, absR, rowStr) => {
          const bangIdx = full.lastIndexOf('!');
          const prefix = bangIdx !== -1 ? full.slice(0, bangIdx + 1) : '';
          let col = letterToCol(colStr);
          let row = parseInt(rowStr, 10) - 1;

          if (!absC) col += colDelta;
          if (!absR) row += rowDelta;

          if (col < 0 || row < 0) return '#REF!';
          return `${prefix}${absC}${colToLetter(col)}${absR}${row + 1}`;
        }
      );
    })
    .join('');
}
