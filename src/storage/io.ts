import * as XLSX from 'xlsx';
import { EvaluatedCell, Sheet, Workbook } from '../types/sheet';
import { cellKey } from '../engine/cellRef';
import { createEmptySheet, uid } from './templates';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSheetToCSV(
  sheet: Sheet,
  evaluated: Record<string, EvaluatedCell>,
  title: string
) {
  let maxRow = 0;
  let maxCol = 0;
  for (const key of Object.keys(sheet.cells)) {
    const [r, c] = key.split(',').map(Number);
    if (sheet.cells[key]?.raw) {
      maxRow = Math.max(maxRow, r);
      maxCol = Math.max(maxCol, c);
    }
  }

  const lines: string[] = [];
  for (let r = 0; r <= maxRow; r++) {
    const cols: string[] = [];
    for (let c = 0; c <= maxCol; c++) {
      const k = cellKey(r, c);
      const val = evaluated[k]?.display ?? sheet.cells[k]?.raw ?? '';
      const escaped = `"${String(val).replace(/"/g, '""')}"`;
      cols.push(escaped);
    }
    lines.push(cols.join(','));
  }

  // UTF-8 BOM for Korean Excel compatibility
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, `${title}_${sheet.name}.csv`);
}

export function exportWorkbookToXLSX(
  workbook: Workbook,
  evaluatedAll: Record<string, Record<string, EvaluatedCell>>
) {
  const wb = XLSX.utils.book_new();
  for (const sheet of workbook.sheets) {
    let maxRow = 0;
    let maxCol = 0;
    for (const key of Object.keys(sheet.cells)) {
      const [r, c] = key.split(',').map(Number);
      if (sheet.cells[key]?.raw) {
        maxRow = Math.max(maxRow, r);
        maxCol = Math.max(maxCol, c);
      }
    }

    const aoa: (string | number | boolean | null)[][] = [];
    const evalMap = evaluatedAll[sheet.id] || {};
    for (let r = 0; r <= maxRow; r++) {
      const row: (string | number | boolean | null)[] = [];
      for (let c = 0; c <= maxCol; c++) {
        const k = cellKey(r, c);
        const cell = sheet.cells[k];
        if (!cell) {
          row.push('');
        } else if (cell.raw.startsWith('=')) {
          row.push(evalMap[k]?.value ?? cell.raw);
        } else {
          const v = evalMap[k]?.value;
          row.push(v !== undefined ? v : cell.raw);
        }
      }
      aoa.push(row);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Preserve formulas in xlsx cells
    for (const [key, cell] of Object.entries(sheet.cells)) {
      if (cell.raw.startsWith('=')) {
        const [r, c] = key.split(',').map(Number);
        const addr = XLSX.utils.encode_cell({ r, c });
        if (ws[addr]) {
          ws[addr].f = cell.raw.slice(1);
        }
      }
    }

    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `${workbook.title}.xlsx`);
}

export function exportWorkbookToJSON(workbook: Workbook) {
  const blob = new Blob([JSON.stringify(workbook, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `${workbook.title}.sheetflow.json`);
}

export async function importFileToWorkbook(file: File): Promise<Workbook> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  const baseName = file.name.replace(/\.[^.]+$/, '');

  if (ext === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text) as Workbook;
    if (!parsed.sheets || !Array.isArray(parsed.sheets)) {
      throw new Error('올바른 SheetFlow JSON 파일이 아닙니다.');
    }
    const now = Date.now();
    return {
      ...parsed,
      id: uid('wb'),
      createdAt: now,
      updatedAt: now,
    };
  }

  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheets: Sheet[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const sheet = createEmptySheet(name);
    const ref = ws['!ref'];
    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      sheet.rowCount = Math.max(100, range.e.r + 30);
      sheet.colCount = Math.max(26, range.e.c + 10);
      for (let r = range.s.r; r <= range.e.r; r++) {
        for (let c = range.s.c; c <= range.e.c; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr];
          if (cell) {
            const raw = cell.f ? `=${cell.f}` : cell.v !== undefined ? String(cell.v) : '';
            if (raw !== '') {
              sheet.cells[cellKey(r, c)] = { raw };
            }
          }
        }
      }
    }
    return sheet;
  });

  if (sheets.length === 0) {
    sheets.push(createEmptySheet('시트1'));
  }

  const now = Date.now();
  return {
    id: uid('wb'),
    title: baseName || '가져온 스프레드시트',
    starred: false,
    createdAt: now,
    updatedAt: now,
    activeSheetId: sheets[0].id,
    sheets,
  };
}
