import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Star,
  Plus,
  Copy,
  Trash2,
  Moon,
  Sun,
  Wifi,
  WifiOff,
  Check,
  Download,
  Smartphone,
} from 'lucide-react';
import {
  BorderConfig,
  CellCoord,
  CellData,
  CellStyle,
  ChartConfig,
  ConditionalRule,
  NormalizedRange,
  SelectionRange,
  Sheet,
  Workbook,
} from '../types/sheet';
import {
  cellKey,
  computeSmartFillValue,
  coordToA1,
  normalizeSelection,
  parseA1,
  rangeToA1,
  shiftFormulaReferences,
} from '../engine/cellRef';
import { evaluateWorkbook, FUNCTION_CATALOG } from '../engine/formulaEngine';
import { createEmptySheet, uid } from '../storage/templates';
import {
  exportSheetToCSV,
  exportWorkbookToJSON,
  exportWorkbookToXLSX,
} from '../storage/io';
import { Toolbar } from './Toolbar';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import {
  ConditionalModal,
  FindReplaceModal,
  NoteModal,
  ShortcutsModal,
  ValidationModal,
} from './Modals';

interface WorkbookEditorProps {
  workbook: Workbook;
  isOnline: boolean;
  saveState: 'saved' | 'saving';
  darkMode: boolean;
  canInstallPWA: boolean;
  onToggleDark: () => void;
  onInstallPWA: () => void;
  onChangeWorkbook: (wb: Workbook) => void;
  onBackHome: () => void;
  onImportFile: (file: File) => void;
}

interface ClipboardBuffer {
  rows: number;
  cols: number;
  originRow: number;
  originCol: number;
  cells: (CellData | null)[][];
  isCut?: boolean;
}

export const WorkbookEditor: React.FC<WorkbookEditorProps> = ({
  workbook,
  isOnline,
  saveState,
  darkMode,
  canInstallPWA,
  onToggleDark,
  onInstallPWA,
  onChangeWorkbook,
  onBackHome,
  onImportFile,
}) => {
  const [selection, setSelection] = useState<SelectionRange>({
    anchor: { row: 0, col: 0 },
    focus: { row: 0, col: 0 },
  });
  const [editingCell, setEditingCell] = useState<CellCoord | null>(null);
  const [editValue, setEditValue] = useState('');
  const [nameBoxText, setNameBoxText] = useState('A1');
  const [zoom, setZoom] = useState(100);
  const [undoStack, setUndoStack] = useState<Sheet[][]>([]);
  const [redoStack, setRedoStack] = useState<Sheet[][]>([]);
  const [clipboard, setClipboard] = useState<ClipboardBuffer | null>(null);
  const [formatPainterStyle, setFormatPainterStyle] = useState<CellStyle | null>(null);

  // Menus & Modals
  const [openMenu, setOpenMenu] = useState<{ name: string; x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    type: 'cell' | 'row' | 'col';
    row?: number;
    col?: number;
  } | null>(null);
  const [modal, setModal] = useState<
    null | 'find' | 'conditional' | 'validation' | 'note' | 'shortcuts'
  >(null);
  const [filterPopover, setFilterPopover] = useState<{
    col: number;
    x: number;
    y: number;
  } | null>(null);
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement>(null);
  const findCursorRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const activeSheet = useMemo(
    () => workbook.sheets.find((s) => s.id === workbook.activeSheetId) || workbook.sheets[0],
    [workbook.sheets, workbook.activeSheetId]
  );

  const evaluatedAll = useMemo(() => evaluateWorkbook(workbook.sheets), [workbook.sheets]);
  const evaluated = evaluatedAll[activeSheet.id] || {};
  const normSel = useMemo(() => normalizeSelection(selection), [selection]);

  // Sync Name Box with selection
  useEffect(() => {
    setNameBoxText(rangeToA1(normSel));
  }, [normSel]);

  const activeCellData = activeSheet.cells[cellKey(selection.anchor.row, selection.anchor.col)];

  // Push history & mutate active sheet
  const updateSheet = useCallback(
    (updater: (sheet: Sheet) => Sheet, recordHistory = true) => {
      if (recordHistory) {
        setUndoStack((prev) => [...prev.slice(-39), workbook.sheets]);
        setRedoStack([]);
      }
      const nextSheets = workbook.sheets.map((s) =>
        s.id === activeSheet.id ? updater(s) : s
      );
      onChangeWorkbook({ ...workbook, sheets: nextSheets });
    },
    [workbook, activeSheet.id, onChangeWorkbook]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevSheets = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, workbook.sheets]);
    onChangeWorkbook({ ...workbook, sheets: prevSheets });
  }, [undoStack, workbook, onChangeWorkbook]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextSheets = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, workbook.sheets]);
    onChangeWorkbook({ ...workbook, sheets: nextSheets });
  }, [redoStack, workbook, onChangeWorkbook]);

  // Format painter auto-apply on selection change
  const handleSelectionChange = useCallback(
    (sel: SelectionRange) => {
      setSelection(sel);
      if (formatPainterStyle) {
        const range = normalizeSelection(sel);
        updateSheet((s) => {
          const cells = { ...s.cells };
          for (let r = range.startRow; r <= range.endRow; r++) {
            for (let c = range.startCol; c <= range.endCol; c++) {
              const k = cellKey(r, c);
              cells[k] = {
                ...(cells[k] || { raw: '' }),
                style: { ...formatPainterStyle },
              };
            }
          }
          return { ...s, cells };
        });
        setFormatPainterStyle(null);
      }
    },
    [formatPainterStyle, updateSheet]
  );

  // Editing lifecycle
  const startEdit = useCallback(
    (coord: CellCoord, initial?: string) => {
      const existing = activeSheet.cells[cellKey(coord.row, coord.col)]?.raw ?? '';
      setEditingCell(coord);
      setEditValue(initial !== undefined ? initial : existing);
    },
    [activeSheet.cells]
  );

  const commitEdit = useCallback(
    (moveDir: 'down' | 'right' | 'up' | 'left' | 'none' = 'down') => {
      if (!editingCell) return;
      const { row, col } = editingCell;
      const key = cellKey(row, col);
      const prevRaw = activeSheet.cells[key]?.raw ?? '';

      if (editValue !== prevRaw) {
        updateSheet((s) => {
          const cells = { ...s.cells };
          if (editValue === '' && !cells[key]?.style && !cells[key]?.note && !cells[key]?.validation) {
            delete cells[key];
          } else {
            cells[key] = { ...cells[key], raw: editValue };
          }
          return { ...s, cells };
        });
      }

      setEditingCell(null);
      if (moveDir !== 'none') {
        const dr = moveDir === 'down' ? 1 : moveDir === 'up' ? -1 : 0;
        const dc = moveDir === 'right' ? 1 : moveDir === 'left' ? -1 : 0;
        const nr = Math.max(0, Math.min(activeSheet.rowCount - 1, row + dr));
        const nc = Math.max(0, Math.min(activeSheet.colCount - 1, col + dc));
        setSelection({ anchor: { row: nr, col: nc }, focus: { row: nr, col: nc } });
      }
    },
    [editingCell, editValue, activeSheet.cells, activeSheet.rowCount, activeSheet.colCount, updateSheet]
  );

  const cancelEdit = useCallback(() => {
    setEditingCell(null);
  }, []);

  const handleCellClickWhileEditing = useCallback((coord: CellCoord) => {
    const a1 = coordToA1(coord.row, coord.col);
    setEditValue((v) => v + a1);
  }, []);

  // Style application
  const applyStyle = useCallback(
    (patch: Partial<CellStyle>) => {
      updateSheet((s) => {
        const cells = { ...s.cells };
        for (let r = normSel.startRow; r <= normSel.endRow; r++) {
          for (let c = normSel.startCol; c <= normSel.endCol; c++) {
            const k = cellKey(r, c);
            const cur = cells[k] || { raw: '' };
            cells[k] = {
              ...cur,
              style: { ...cur.style, ...patch },
            };
          }
        }
        return { ...s, cells };
      });
    },
    [normSel, updateSheet]
  );

  const applyBorders = useCallback(
    (borders: BorderConfig | undefined) => {
      applyStyle({ borders });
    },
    [applyStyle]
  );

  const clearSelectionContents = useCallback(() => {
    updateSheet((s) => {
      const cells = { ...s.cells };
      for (let r = normSel.startRow; r <= normSel.endRow; r++) {
        for (let c = normSel.startCol; c <= normSel.endCol; c++) {
          const k = cellKey(r, c);
          if (cells[k]) {
            if (cells[k].style || cells[k].validation) {
              cells[k] = { ...cells[k], raw: '' };
            } else {
              delete cells[k];
            }
          }
        }
      }
      return { ...s, cells };
    });
  }, [normSel, updateSheet]);

  const clearSelectionFormatting = useCallback(() => {
    updateSheet((s) => {
      const cells = { ...s.cells };
      for (let r = normSel.startRow; r <= normSel.endRow; r++) {
        for (let c = normSel.startCol; c <= normSel.endCol; c++) {
          const k = cellKey(r, c);
          if (cells[k]) {
            const { style: _removed, ...rest } = cells[k];
            cells[k] = rest;
          }
        }
      }
      return { ...s, cells };
    });
    showToast('선택 영역의 서식을 초기화했습니다.');
  }, [normSel, updateSheet, showToast]);

  // Copy / Cut / Paste
  const copySelection = useCallback(
    (isCut = false) => {
      const rows = normSel.endRow - normSel.startRow + 1;
      const cols = normSel.endCol - normSel.startCol + 1;
      const grid: (CellData | null)[][] = [];
      const tsvLines: string[] = [];

      for (let r = 0; r < rows; r++) {
        const rowCells: (CellData | null)[] = [];
        const tsvRow: string[] = [];
        for (let c = 0; c < cols; c++) {
          const k = cellKey(normSel.startRow + r, normSel.startCol + c);
          const cell = activeSheet.cells[k];
          rowCells.push(cell ? JSON.parse(JSON.stringify(cell)) : null);
          tsvRow.push(evaluated[k]?.display ?? cell?.raw ?? '');
        }
        grid.push(rowCells);
        tsvLines.push(tsvRow.join('\t'));
      }

      setClipboard({
        rows,
        cols,
        originRow: normSel.startRow,
        originCol: normSel.startCol,
        cells: grid,
        isCut,
      });

      navigator.clipboard?.writeText(tsvLines.join('\n')).catch(() => {});
      if (isCut) {
        clearSelectionContents();
        showToast('잘라내기 완료');
      } else {
        showToast('복사됨');
      }
    },
    [normSel, activeSheet.cells, evaluated, clearSelectionContents, showToast]
  );

  const pasteSelection = useCallback(
    async (valuesOnly = false) => {
      const startR = selection.anchor.row;
      const startC = selection.anchor.col;

      if (clipboard) {
        const dRow = startR - clipboard.originRow;
        const dCol = startC - clipboard.originCol;
        updateSheet((s) => {
          const cells = { ...s.cells };
          for (let r = 0; r < clipboard.rows; r++) {
            for (let c = 0; c < clipboard.cols; c++) {
              const targetR = startR + r;
              const targetC = startC + c;
              if (targetR >= s.rowCount || targetC >= s.colCount) continue;
              const src = clipboard.cells[r][c];
              const tk = cellKey(targetR, targetC);
              if (!src) {
                delete cells[tk];
              } else if (valuesOnly) {
                const origKey = cellKey(clipboard.originRow + r, clipboard.originCol + c);
                const val = evaluated[origKey]?.display ?? src.raw;
                cells[tk] = { ...cells[tk], raw: val };
              } else {
                const shiftedRaw = src.raw.startsWith('=')
                  ? shiftFormulaReferences(src.raw, dRow, dCol)
                  : src.raw;
                cells[tk] = { ...JSON.parse(JSON.stringify(src)), raw: shiftedRaw };
              }
            }
          }
          return { ...s, cells };
        });
        return;
      }

      // Fallback: read plain text / TSV from system clipboard
      try {
        const text = await navigator.clipboard.readText();
        if (!text) return;
        const lines = text.replace(/\r\n/g, '\n').split('\n');
        updateSheet((s) => {
          const cells = { ...s.cells };
          lines.forEach((line, rIdx) => {
            const cols = line.split('\t');
            cols.forEach((val, cIdx) => {
              const tr = startR + rIdx;
              const tc = startC + cIdx;
              if (tr < s.rowCount && tc < s.colCount) {
                const tk = cellKey(tr, tc);
                cells[tk] = { ...cells[tk], raw: val };
              }
            });
          });
          return { ...s, cells };
        });
      } catch {
        // Clipboard permission denied
      }
    },
    [clipboard, selection.anchor, evaluated, updateSheet]
  );

  // Smart Fill Handle
  const handleFillRange = useCallback(
    (source: NormalizedRange, target: NormalizedRange) => {
      updateSheet((s) => {
        const cells = { ...s.cells };
        const srcRows = source.endRow - source.startRow + 1;
        const srcCols = source.endCol - source.startCol + 1;

        for (let r = target.startRow; r <= target.endRow; r++) {
          for (let c = target.startCol; c <= target.endCol; c++) {
            if (
              r >= source.startRow &&
              r <= source.endRow &&
              c >= source.startCol &&
              c <= source.endCol
            ) {
              continue;
            }
            const srcR = source.startRow + (((r - source.startRow) % srcRows) + srcRows) % srcRows;
            const srcC = source.startCol + (((c - source.startCol) % srcCols) + srcCols) % srcCols;
            const srcCell = s.cells[cellKey(srcR, srcC)];
            if (!srcCell) continue;

            let nextRaw = srcCell.raw;
            if (srcCell.raw.startsWith('=')) {
              nextRaw = shiftFormulaReferences(srcCell.raw, r - srcR, c - srcC);
            } else if (c >= source.startCol && c <= source.endCol) {
              const colSrcVals: string[] = [];
              for (let sr = source.startRow; sr <= source.endRow; sr++) {
                colSrcVals.push(s.cells[cellKey(sr, c)]?.raw ?? '');
              }
              const smart = computeSmartFillValue(colSrcVals, r - source.startRow);
              if (smart !== null) nextRaw = smart;
            } else if (r >= source.startRow && r <= source.endRow) {
              const rowSrcVals: string[] = [];
              for (let sc = source.startCol; sc <= source.endCol; sc++) {
                rowSrcVals.push(s.cells[cellKey(r, sc)]?.raw ?? '');
              }
              const smart = computeSmartFillValue(rowSrcVals, c - source.startCol);
              if (smart !== null) nextRaw = smart;
            }

            cells[cellKey(r, c)] = {
              ...JSON.parse(JSON.stringify(srcCell)),
              raw: nextRaw,
            };
          }
        }
        return { ...s, cells };
      });
    },
    [updateSheet]
  );

  // Merge / Unmerge
  const toggleMerge = useCallback(() => {
    const isSingle = normSel.startRow === normSel.endRow && normSel.startCol === normSel.endCol;
    updateSheet((s) => {
      const existingIdx = s.merges.findIndex(
        (m) =>
          !(
            m.endRow < normSel.startRow ||
            m.startRow > normSel.endRow ||
            m.endCol < normSel.startCol ||
            m.startCol > normSel.endCol
          )
      );
      if (existingIdx >= 0) {
        const nextMerges = s.merges.filter((_, i) => i !== existingIdx);
        return { ...s, merges: nextMerges };
      }
      if (isSingle) return s;
      return { ...s, merges: [...s.merges, { ...normSel }] };
    });
  }, [normSel, updateSheet]);

  // Row / Col Insert & Delete
  const insertRow = useCallback(
    (atRow: number) => {
      updateSheet((s) => {
        const nextCells: Record<string, CellData> = {};
        for (const [k, v] of Object.entries(s.cells)) {
          const [r, c] = k.split(',').map(Number);
          nextCells[cellKey(r >= atRow ? r + 1 : r, c)] = v;
        }
        return { ...s, rowCount: s.rowCount + 1, cells: nextCells };
      });
    },
    [updateSheet]
  );

  const deleteRow = useCallback(
    (atRow: number) => {
      updateSheet((s) => {
        const nextCells: Record<string, CellData> = {};
        for (const [k, v] of Object.entries(s.cells)) {
          const [r, c] = k.split(',').map(Number);
          if (r === atRow) continue;
          nextCells[cellKey(r > atRow ? r - 1 : r, c)] = v;
        }
        return { ...s, rowCount: Math.max(10, s.rowCount - 1), cells: nextCells };
      });
    },
    [updateSheet]
  );

  const insertCol = useCallback(
    (atCol: number) => {
      updateSheet((s) => {
        const nextCells: Record<string, CellData> = {};
        for (const [k, v] of Object.entries(s.cells)) {
          const [r, c] = k.split(',').map(Number);
          nextCells[cellKey(r, c >= atCol ? c + 1 : c)] = v;
        }
        return { ...s, colCount: s.colCount + 1, cells: nextCells };
      });
    },
    [updateSheet]
  );

  const deleteCol = useCallback(
    (atCol: number) => {
      updateSheet((s) => {
        const nextCells: Record<string, CellData> = {};
        for (const [k, v] of Object.entries(s.cells)) {
          const [r, c] = k.split(',').map(Number);
          if (c === atCol) continue;
          nextCells[cellKey(r, c > atCol ? c - 1 : c)] = v;
        }
        return { ...s, colCount: Math.max(5, s.colCount - 1), cells: nextCells };
      });
    },
    [updateSheet]
  );

  // Sorting
  const sortByColumn = useCallback(
    (col: number, asc: boolean) => {
      const startR = normSel.startRow === normSel.endRow ? (activeSheet.frozenRows || 0) : normSel.startRow;
      let endR = normSel.startRow === normSel.endRow ? activeSheet.rowCount - 1 : normSel.endRow;

      // Trim empty trailing rows
      while (endR > startR) {
        let hasData = false;
        for (let c = 0; c < activeSheet.colCount; c++) {
          if (activeSheet.cells[cellKey(endR, c)]?.raw) {
            hasData = true;
            break;
          }
        }
        if (hasData) break;
        endR--;
      }

      if (endR <= startR) return;

      updateSheet((s) => {
        const rowsData: { r: number; sortVal: string | number; cells: Record<number, CellData> }[] = [];
        for (let r = startR; r <= endR; r++) {
          const rowCells: Record<number, CellData> = {};
          for (let c = 0; c < s.colCount; c++) {
            const cell = s.cells[cellKey(r, c)];
            if (cell) rowCells[c] = cell;
          }
          const ev = evaluated[cellKey(r, col)]?.value;
          const sortVal =
            typeof ev === 'number' ? ev : String(evaluated[cellKey(r, col)]?.display ?? '');
          rowsData.push({ r, sortVal, cells: rowCells });
        }

        rowsData.sort((a, b) => {
          const aEmpty = a.sortVal === '';
          const bEmpty = b.sortVal === '';
          if (aEmpty && bEmpty) return 0;
          if (aEmpty) return 1;
          if (bEmpty) return -1;
          let cmp = 0;
          if (typeof a.sortVal === 'number' && typeof b.sortVal === 'number') {
            cmp = a.sortVal - b.sortVal;
          } else {
            cmp = String(a.sortVal).localeCompare(String(b.sortVal), 'ko');
          }
          return asc ? cmp : -cmp;
        });

        const nextCells = { ...s.cells };
        for (let r = startR; r <= endR; r++) {
          for (let c = 0; c < s.colCount; c++) {
            delete nextCells[cellKey(r, c)];
          }
        }
        rowsData.forEach((rd, idx) => {
          const targetR = startR + idx;
          for (const [cStr, cell] of Object.entries(rd.cells)) {
            nextCells[cellKey(targetR, Number(cStr))] = cell;
          }
        });
        return { ...s, cells: nextCells };
      });
      showToast(`${asc ? '오름차순(A→Z)' : '내림차순(Z→A)'}으로 정렬했습니다.`);
    },
    [normSel, activeSheet, evaluated, updateSheet, showToast]
  );

  // Remove duplicate rows
  const removeDuplicates = useCallback(() => {
    const seen = new Set<string>();
    const dupRows: number[] = [];
    for (let r = normSel.startRow; r <= normSel.endRow; r++) {
      const sig: string[] = [];
      for (let c = normSel.startCol; c <= normSel.endCol; c++) {
        sig.push(evaluated[cellKey(r, c)]?.display ?? '');
      }
      const key = sig.join('||');
      if (sig.every((v) => v === '')) continue;
      if (seen.has(key)) dupRows.push(r);
      else seen.add(key);
    }
    if (dupRows.length === 0) {
      showToast('선택 범위에 중복 행이 없습니다.');
      return;
    }
    updateSheet((s) => {
      const cells = { ...s.cells };
      for (const r of dupRows) {
        for (let c = normSel.startCol; c <= normSel.endCol; c++) {
          delete cells[cellKey(r, c)];
        }
      }
      return { ...s, cells };
    });
    showToast(`중복 행 ${dupRows.length}개를 제거했습니다.`);
  }, [normSel, evaluated, updateSheet, showToast]);

  // AutoSum (Σ)
  const handleAutoSum = useCallback(() => {
    const isSingle = normSel.startRow === normSel.endRow && normSel.startCol === normSel.endCol;
    if (!isSingle) {
      // Put SUM right below the selected range for each column
      const targetRow = Math.min(activeSheet.rowCount - 1, normSel.endRow + 1);
      updateSheet((s) => {
        const cells = { ...s.cells };
        for (let c = normSel.startCol; c <= normSel.endCol; c++) {
          const ref = `${coordToA1(normSel.startRow, c)}:${coordToA1(normSel.endRow, c)}`;
          const k = cellKey(targetRow, c);
          cells[k] = {
            ...(cells[k] || { raw: '' }),
            raw: `=SUM(${ref})`,
            style: { ...(cells[k]?.style || {}), bold: true },
          };
        }
        return { ...s, cells };
      });
      setSelection({
        anchor: { row: targetRow, col: normSel.startCol },
        focus: { row: targetRow, col: normSel.endCol },
      });
      showToast('선택 범위 아래에 자동 합계(SUM)를 삽입했습니다.');
      return;
    }

    // Single cell: scan upward for contiguous numbers
    const { row, col } = selection.anchor;
    let r = row - 1;
    while (r >= 0) {
      const ev = evaluated[cellKey(r, col)];
      if (ev && typeof ev.value === 'number') r--;
      else break;
    }
    const startR = r + 1;
    if (startR < row) {
      const formula = `=SUM(${coordToA1(startR, col)}:${coordToA1(row - 1, col)})`;
      updateSheet((s) => ({
        ...s,
        cells: {
          ...s.cells,
          [cellKey(row, col)]: {
            ...(s.cells[cellKey(row, col)] || { raw: '' }),
            raw: formula,
            style: { ...(s.cells[cellKey(row, col)]?.style || {}), bold: true },
          },
        },
      }));
      showToast(`${formula} 입력됨`);
    } else {
      startEdit(selection.anchor, '=SUM(');
    }
  }, [normSel, selection.anchor, activeSheet.rowCount, evaluated, updateSheet, startEdit, showToast]);

  // Toggle Checkboxes
  const handleToggleCheckbox = useCallback(() => {
    const firstKey = cellKey(normSel.startRow, normSel.startCol);
    const turningOn = !activeSheet.cells[firstKey]?.checkbox;
    updateSheet((s) => {
      const cells = { ...s.cells };
      for (let r = normSel.startRow; r <= normSel.endRow; r++) {
        for (let c = normSel.startCol; c <= normSel.endCol; c++) {
          const k = cellKey(r, c);
          const cur = cells[k] || { raw: '' };
          cells[k] = {
            ...cur,
            checkbox: turningOn || undefined,
            raw: turningOn ? (cur.raw.toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE') : cur.raw,
          };
        }
      }
      return { ...s, cells };
    });
    showToast(turningOn ? '체크박스를 삽입했습니다.' : '체크박스를 해제했습니다.');
  }, [normSel, activeSheet.cells, updateSheet, showToast]);

  // Insert Hyperlink
  const handleInsertLink = useCallback(() => {
    const k = cellKey(selection.anchor.row, selection.anchor.col);
    const cur = activeSheet.cells[k];
    const url = prompt('연결할 URL을 입력하세요 (비워두면 링크 삭제):', cur?.link || 'https://');
    if (url === null) return;
    const trimmed = url.trim();
    updateSheet((s) => {
      const cells = { ...s.cells };
      const existing = cells[k] || { raw: '' };
      if (!trimmed) {
        const { link: _removed, ...rest } = existing;
        cells[k] = rest;
      } else {
        cells[k] = {
          ...existing,
          raw: existing.raw || trimmed,
          link: /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
        };
      }
      return { ...s, cells };
    });
  }, [selection.anchor, activeSheet.cells, updateSheet]);

  // Alternating Row Colors (교차 색상)
  const applyAlternatingColors = useCallback(() => {
    updateSheet((s) => {
      const cells = { ...s.cells };
      for (let r = normSel.startRow; r <= normSel.endRow; r++) {
        const idx = r - normSel.startRow;
        const bg = idx === 0 ? '#0f9d58' : idx % 2 === 1 ? '#ffffff' : '#f1f8f4';
        const color = idx === 0 ? '#ffffff' : undefined;
        for (let c = normSel.startCol; c <= normSel.endCol; c++) {
          const k = cellKey(r, c);
          const cur = cells[k] || { raw: '' };
          cells[k] = {
            ...cur,
            style: {
              ...cur.style,
              backgroundColor: bg,
              ...(color ? { color, bold: true } : {}),
            },
          };
        }
      }
      return { ...s, cells };
    });
    showToast('선택 범위에 교차 색상을 적용했습니다.');
  }, [normSel, updateSheet, showToast]);

  // Insert chart from selection
  const insertChart = useCallback(() => {
    const chart: ChartConfig = {
      id: uid('chart'),
      type: 'bar',
      title: `차트 (${rangeToA1(normSel)})`,
      range: { ...normSel },
      x: 120,
      y: 100,
      width: 420,
      height: 270,
    };
    updateSheet((s) => ({ ...s, charts: [...s.charts, chart] }));
    showToast('차트를 삽입했습니다. 헤더를 드래그해 이동할 수 있습니다.');
  }, [normSel, updateSheet, showToast]);

  // Toggle Auto-Filter
  const toggleFilter = useCallback(() => {
    updateSheet((s) => {
      if (s.filter) {
        return { ...s, filter: undefined };
      }
      const headerRow = normSel.startRow;
      let startCol = normSel.startCol;
      let endCol = normSel.endCol;
      if (startCol === endCol) {
        // Auto-expand across contiguous non-empty headers
        startCol = 0;
        endCol = 0;
        for (let c = 0; c < s.colCount; c++) {
          if (s.cells[cellKey(headerRow, c)]?.raw) endCol = c;
        }
      }
      return {
        ...s,
        filter: { headerRow, startCol, endCol, hiddenValues: {} },
      };
    });
  }, [normSel, updateSheet]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inTextInput =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
      if (inTextInput || modal) return;

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelection(false);
        return;
      }
      if (mod && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        copySelection(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteSelection(e.shiftKey);
        return;
      }
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        applyStyle({ bold: !activeCellData?.style?.bold });
        return;
      }
      if (mod && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        applyStyle({ italic: !activeCellData?.style?.italic });
        return;
      }
      if (mod && e.key.toLowerCase() === 'u') {
        e.preventDefault();
        applyStyle({ underline: !activeCellData?.style?.underline });
        return;
      }
      if (mod && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
        e.preventDefault();
        setModal('find');
        return;
      }
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleInsertLink();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelection({
          anchor: { row: 0, col: 0 },
          focus: { row: activeSheet.rowCount - 1, col: activeSheet.colCount - 1 },
        });
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (normSel.endRow > normSel.startRow) {
          handleFillRange(
            { startRow: normSel.startRow, endRow: normSel.startRow, startCol: normSel.startCol, endCol: normSel.endCol },
            normSel
          );
          showToast('아래로 채우기 완료');
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        if (normSel.endCol > normSel.startCol) {
          handleFillRange(
            { startRow: normSel.startRow, endRow: normSel.endRow, startCol: normSel.startCol, endCol: normSel.startCol },
            normSel
          );
          showToast('오른쪽으로 채우기 완료');
        }
        return;
      }
      if (mod && e.key === '/') {
        e.preventDefault();
        setModal('shortcuts');
        return;
      }

      // Navigation
      const move = (dr: number, dc: number) => {
        const base = e.shiftKey ? selection.focus : selection.anchor;
        const nr = Math.max(0, Math.min(activeSheet.rowCount - 1, base.row + dr));
        const nc = Math.max(0, Math.min(activeSheet.colCount - 1, base.col + dc));
        if (e.shiftKey) {
          setSelection({ anchor: selection.anchor, focus: { row: nr, col: nc } });
        } else {
          setSelection({ anchor: { row: nr, col: nc }, focus: { row: nr, col: nc } });
        }
      };

      if (e.key === 'ArrowDown') { e.preventDefault(); move(1, 0); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); move(-1, 0); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); move(0, 1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); move(0, -1); return; }
      if (e.key === 'Tab') { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); return; }
      if (e.key === 'Enter') { e.preventDefault(); startEdit(selection.anchor); return; }
      if (e.key === 'F2') { e.preventDefault(); startEdit(selection.anchor); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        clearSelectionContents();
        return;
      }

      // Start typing directly into cell
      if (!mod && !e.altKey && e.key.length === 1) {
        e.preventDefault();
        startEdit(selection.anchor, e.key);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    modal,
    selection,
    activeSheet.rowCount,
    activeSheet.colCount,
    activeCellData,
    handleUndo,
    handleRedo,
    copySelection,
    pasteSelection,
    applyStyle,
    startEdit,
    clearSelectionContents,
    handleInsertLink,
  ]);

  // Formula autocomplete suggestions
  const formulaSuggestions = useMemo(() => {
    const val = editingCell ? editValue : '';
    if (!val.startsWith('=')) return [];
    const match = val.match(/([A-Za-z]+)$/);
    if (!match) return [];
    const prefix = match[1].toUpperCase();
    return FUNCTION_CATALOG.filter((f) => f.name.startsWith(prefix)).slice(0, 8);
  }, [editingCell, editValue]);

  // Live selection status bar stats (SUM, AVG, COUNT, MIN, MAX)
  const selectionStats = useMemo(() => {
    const nums: number[] = [];
    let countNonEmpty = 0;
    const totalCells =
      (normSel.endRow - normSel.startRow + 1) * (normSel.endCol - normSel.startCol + 1);
    if (totalCells <= 1) return null;

    for (let r = normSel.startRow; r <= normSel.endRow; r++) {
      for (let c = normSel.startCol; c <= normSel.endCol; c++) {
        const ev = evaluated[cellKey(r, c)];
        if (ev && ev.display !== '') {
          countNonEmpty++;
          if (typeof ev.value === 'number' && isFinite(ev.value)) {
            nums.push(ev.value);
          }
        }
      }
    }
    if (countNonEmpty === 0) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      count: countNonEmpty,
      numCount: nums.length,
      sum,
      avg: nums.length ? sum / nums.length : 0,
      min: nums.length ? Math.min(...nums) : 0,
      max: nums.length ? Math.max(...nums) : 0,
    };
  }, [normSel, evaluated]);

  // Sheet tab operations
  const addSheet = () => {
    const nextNum = workbook.sheets.length + 1;
    const s = createEmptySheet(`시트${nextNum}`);
    onChangeWorkbook({
      ...workbook,
      sheets: [...workbook.sheets, s],
      activeSheetId: s.id,
    });
  };

  const duplicateSheet = (sheet: Sheet) => {
    const copy: Sheet = {
      ...JSON.parse(JSON.stringify(sheet)),
      id: uid('sheet'),
      name: `${sheet.name} 사본`,
    };
    onChangeWorkbook({
      ...workbook,
      sheets: [...workbook.sheets, copy],
      activeSheetId: copy.id,
    });
  };

  const deleteSheet = (sheetId: string) => {
    if (workbook.sheets.length <= 1) {
      showToast('최소 1개의 시트가 필요합니다.');
      return;
    }
    const nextSheets = workbook.sheets.filter((s) => s.id !== sheetId);
    onChangeWorkbook({
      ...workbook,
      sheets: nextSheets,
      activeSheetId:
        workbook.activeSheetId === sheetId ? nextSheets[0].id : workbook.activeSheetId,
    });
  };

  // Unique values for filter popover
  const filterUniqueValues = useMemo(() => {
    if (!filterPopover || !activeSheet.filter) return [];
    const vals = new Set<string>();
    for (let r = activeSheet.filter.headerRow + 1; r < activeSheet.rowCount; r++) {
      const disp = evaluated[cellKey(r, filterPopover.col)]?.display ?? '';
      if (disp !== '') vals.add(disp);
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b, 'ko'));
  }, [filterPopover, activeSheet, evaluated]);

  // Menu items definition
  const menuNames = ['파일', '수정', '보기', '삽입', '서식', '데이터', '도구', '도움말'];

  return (
    <div className="editor-shell">
      {/* Hidden import input */}
      <input
        ref={importInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportFile(f);
          e.target.value = '';
        }}
      />

      {/* TOP BAR */}
      <header className="top-bar">
        <div className="top-bar-left">
          <button className="logo-btn" onClick={onBackHome} title="문서 홈으로 이동">
            <FileSpreadsheet size={26} color="#0F9D58" />
          </button>

          <div className="title-menu-col">
            <div className="title-row">
              <input
                className="doc-title-input"
                value={workbook.title}
                onChange={(e) => onChangeWorkbook({ ...workbook, title: e.target.value })}
                aria-label="문서 제목"
              />
              <button
                className="icon-btn"
                onClick={() => onChangeWorkbook({ ...workbook, starred: !workbook.starred })}
                title="중요 표시"
              >
                <Star
                  size={15}
                  color={workbook.starred ? '#f9ab00' : 'var(--text-muted)'}
                  fill={workbook.starred ? '#f9ab00' : 'none'}
                />
              </button>
              <span className={`save-badge ${isOnline ? 'saved' : 'offline'}`}>
                {isOnline ? <Check size={12} /> : <WifiOff size={12} />}
                <span>
                  {saveState === 'saving'
                    ? '저장 중...'
                    : isOnline
                    ? '로컬 자동 저장됨'
                    : '오프라인 저장됨'}
                </span>
              </span>
            </div>

            <nav className="menu-bar">
              {menuNames.map((name) => (
                <button
                  key={name}
                  className={`menu-trigger ${openMenu?.name === name ? 'open' : ''}`}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setOpenMenu((cur) =>
                      cur?.name === name ? null : { name, x: rect.left, y: rect.bottom + 4 }
                    );
                  }}
                >
                  {name}
                </button>
              ))}
            </nav>
          </div>
        </div>

        <div className="top-bar-right">
          {canInstallPWA && (
            <button className="btn-secondary" onClick={onInstallPWA} title="데스크톱/모바일 앱으로 설치">
              <Smartphone size={14} />
              앱 설치
            </button>
          )}
          <button
            className="btn-primary"
            onClick={() => exportWorkbookToXLSX(workbook, evaluatedAll)}
            title="Excel (.xlsx) 파일로 오프라인 내보내기"
          >
            <Download size={14} />
            내보내기
          </button>
          <button className="icon-btn" onClick={onToggleDark} title="다크 모드 전환">
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* FORMATTING TOOLBAR */}
      <Toolbar
        activeStyle={activeCellData?.style}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        zoom={zoom}
        formatPainterActive={Boolean(formatPainterStyle)}
        hasFilter={Boolean(activeSheet.filter)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onPrint={() => window.print()}
        onToggleFormatPainter={() => {
          if (formatPainterStyle) {
            setFormatPainterStyle(null);
          } else {
            setFormatPainterStyle(activeCellData?.style ? { ...activeCellData.style } : {});
            showToast('복사할 서식을 선택했습니다. 적용할 셀을 클릭하세요.');
          }
        }}
        onZoomChange={setZoom}
        onStyleChange={applyStyle}
        onBorderChange={applyBorders}
        onToggleMerge={toggleMerge}
        onInsertChart={insertChart}
        onToggleFilter={toggleFilter}
        onOpenConditional={() => setModal('conditional')}
        onOpenValidation={() => setModal('validation')}
        onOpenNote={() => setModal('note')}
        onAdjustDecimals={(delta) => {
          const cur = activeCellData?.style?.decimals ?? 0;
          applyStyle({ decimals: Math.max(0, Math.min(6, cur + delta)) });
        }}
        onAutoSum={handleAutoSum}
        onToggleCheckbox={handleToggleCheckbox}
        onInsertLink={handleInsertLink}
      />

      {/* FORMULA BAR */}
      <div className="formula-bar">
        <input
          className="name-box"
          value={nameBoxText}
          onChange={(e) => setNameBoxText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const parsed = parseA1(nameBoxText);
              if (parsed) {
                const r = Math.min(activeSheet.rowCount - 1, parsed.row);
                const c = Math.min(activeSheet.colCount - 1, parsed.col);
                setSelection({ anchor: { row: r, col: c }, focus: { row: r, col: c } });
              }
              (e.target as HTMLInputElement).blur();
            }
          }}
          title="셀 주소 입력 후 Enter로 이동"
        />
        <div className="fx-label" title="수식 입력줄">
          fx
        </div>
        <input
          className="formula-input"
          value={editingCell ? editValue : activeCellData?.raw ?? ''}
          placeholder="값 또는 =SUM(A1:A10) 같은 수식을 입력하세요"
          onFocus={() => {
            if (!editingCell) {
              startEdit(selection.anchor);
            }
          }}
          onChange={(e) => {
            if (!editingCell) {
              startEdit(selection.anchor, e.target.value);
            } else {
              setEditValue(e.target.value);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitEdit('down');
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelEdit();
            }
          }}
        />
        {editingCell && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 2, paddingRight: 6 }}>
            <button
              className="icon-btn"
              style={{ width: 24, height: 24, color: 'var(--accent-red)' }}
              title="편집 취소 (Esc)"
              onMouseDown={(e) => {
                e.preventDefault();
                cancelEdit();
              }}
            >
              ✕
            </button>
            <button
              className="icon-btn"
              style={{ width: 24, height: 24, color: 'var(--accent-green)' }}
              title="입력 확정 (Enter)"
              onMouseDown={(e) => {
                e.preventDefault();
                commitEdit('down');
              }}
            >
              ✓
            </button>
          </div>
        )}

        {/* Formula Autocomplete Popover */}
        {formulaSuggestions.length > 0 && (
          <div className="formula-autocomplete">
            {formulaSuggestions.map((fn) => (
              <button
                key={fn.name}
                className="formula-ac-item"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setEditValue((v) => v.replace(/([A-Za-z]+)$/, `${fn.name}(`));
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="formula-ac-name">{fn.name}</span>
                  <span className="formula-ac-syntax">{fn.syntax}</span>
                </div>
                <span className="formula-ac-desc">{fn.desc}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* MAIN GRID */}
      <SpreadsheetGrid
        sheet={activeSheet}
        evaluated={evaluated}
        selection={selection}
        zoom={zoom}
        editingCell={editingCell}
        editValue={editValue}
        onEditValueChange={setEditValue}
        onStartEdit={startEdit}
        onCommitEdit={commitEdit}
        onCancelEdit={cancelEdit}
        onSelectionChange={handleSelectionChange}
        onCellClickWhileEditing={handleCellClickWhileEditing}
        onResizeCol={(col, width) =>
          updateSheet((s) => ({ ...s, colWidths: { ...s.colWidths, [col]: width } }), false)
        }
        onResizeRow={(row, height) =>
          updateSheet((s) => ({ ...s, rowHeights: { ...s.rowHeights, [row]: height } }), false)
        }
        onFillRange={handleFillRange}
        onSetCellRaw={(r, c, raw) =>
          updateSheet((s) => ({
            ...s,
            cells: { ...s.cells, [cellKey(r, c)]: { ...s.cells[cellKey(r, c)], raw } },
          }))
        }
        onContextMenu={(e, target) => {
          e.preventDefault();
          setContextMenu({
            x: Math.min(window.innerWidth - 220, e.clientX),
            y: Math.min(window.innerHeight - 280, e.clientY),
            ...target,
          });
        }}
        onUpdateChart={(id, patch) =>
          updateSheet(
            (s) => ({
              ...s,
              charts: s.charts.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)),
            }),
            false
          )
        }
        onDeleteChart={(id) =>
          updateSheet((s) => ({
            ...s,
            charts: s.charts.filter((ch) => ch.id !== id),
          }))
        }
        onOpenFilterPopover={(col, rect) =>
          setFilterPopover({
            col,
            x: Math.min(window.innerWidth - 230, rect.left),
            y: rect.bottom + 4,
          })
        }
        onAddRows={() =>
          updateSheet((s) => ({ ...s, rowCount: s.rowCount + 50 }), false)
        }
        onAddCols={() =>
          updateSheet((s) => ({ ...s, colCount: s.colCount + 10 }), false)
        }
      />

      {/* BOTTOM SHEET TABS & STATUS BAR */}
      <footer className="bottom-bar">
        <div className="sheet-tabs-area">
          <button className="icon-btn" onClick={addSheet} title="새 시트 추가">
            <Plus size={16} />
          </button>

          {workbook.sheets.map((s) => {
            const isActive = s.id === activeSheet.id;
            return (
              <div
                key={s.id}
                className={`sheet-tab ${isActive ? 'active' : ''}`}
                onClick={() => {
                  if (editingCell) commitEdit('none');
                  onChangeWorkbook({ ...workbook, activeSheetId: s.id });
                }}
                onDoubleClick={() => {
                  setRenamingSheetId(s.id);
                  setRenameText(s.name);
                }}
              >
                {renamingSheetId === s.id ? (
                  <input
                    autoFocus
                    value={renameText}
                    style={{
                      width: 90,
                      border: '1px solid var(--accent-blue)',
                      borderRadius: 3,
                      padding: '1px 4px',
                      fontSize: 12,
                    }}
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={() => {
                      const trimmed = renameText.trim();
                      if (trimmed) {
                        onChangeWorkbook({
                          ...workbook,
                          sheets: workbook.sheets.map((sh) =>
                            sh.id === s.id ? { ...sh, name: trimmed } : sh
                          ),
                        });
                      }
                      setRenamingSheetId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setRenamingSheetId(null);
                    }}
                  />
                ) : (
                  <span>{s.name}</span>
                )}

                {isActive && (
                  <span style={{ display: 'inline-flex', gap: 2, marginLeft: 4 }}>
                    <button
                      className="icon-btn"
                      style={{ width: 18, height: 18 }}
                      title="시트 복제"
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicateSheet(s);
                      }}
                    >
                      <Copy size={11} />
                    </button>
                    {workbook.sheets.length > 1 && (
                      <button
                        className="icon-btn"
                        style={{ width: 18, height: 18 }}
                        title="시트 삭제"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSheet(s.id);
                        }}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Live selection stats */}
        {selectionStats && (
          <div className="status-stats">
            <span>
              개수 <strong>{selectionStats.count}</strong>
            </span>
            {selectionStats.numCount > 0 && (
              <>
                <span>
                  합계 <strong>{selectionStats.sum.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}</strong>
                </span>
                <span>
                  평균 <strong>{selectionStats.avg.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}</strong>
                </span>
                <span>
                  최소 <strong>{selectionStats.min.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}</strong>
                </span>
                <span>
                  최대 <strong>{selectionStats.max.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}</strong>
                </span>
              </>
            )}
          </div>
        )}
      </footer>

      {/* ==================== TOP MENU DROPDOWN ==================== */}
      {openMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 95 }} onClick={() => setOpenMenu(null)} />
          <div className="dropdown-menu" style={{ left: openMenu.x, top: openMenu.y }}>
            {openMenu.name === '파일' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); onBackHome(); }}>
                  문서 홈으로 이동
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); importInputRef.current?.click(); }}>
                  가져오기 (.xlsx / .csv / .json)
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); exportWorkbookToXLSX(workbook, evaluatedAll); }}>
                  Excel (.xlsx) 다운로드
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); exportSheetToCSV(activeSheet, evaluated, workbook.title); }}>
                  CSV (.csv) 다운로드
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); exportWorkbookToJSON(workbook); }}>
                  오프라인 백업 (.json)
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); window.print(); }}>
                  <span>인쇄 / PDF 저장</span>
                  <span className="dropdown-shortcut">⌘P</span>
                </button>
              </>
            )}

            {openMenu.name === '수정' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); handleUndo(); }}>
                  <span>실행 취소</span><span className="dropdown-shortcut">⌘Z</span>
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); handleRedo(); }}>
                  <span>다시 실행</span><span className="dropdown-shortcut">⌘Y</span>
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); copySelection(true); }}>
                  <span>잘라내기</span><span className="dropdown-shortcut">⌘X</span>
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); copySelection(false); }}>
                  <span>복사</span><span className="dropdown-shortcut">⌘C</span>
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); pasteSelection(false); }}>
                  <span>붙여넣기</span><span className="dropdown-shortcut">⌘V</span>
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); pasteSelection(true); }}>
                  <span>값만 붙여넣기</span><span className="dropdown-shortcut">⌘⇧V</span>
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('find'); }}>
                  <span>찾기 및 바꾸기</span><span className="dropdown-shortcut">⌘F</span>
                </button>
                <button className="dropdown-item danger" onClick={() => { setOpenMenu(null); clearSelectionContents(); }}>
                  선택 내용 지우기
                </button>
              </>
            )}

            {openMenu.name === '보기' && (
              <>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setOpenMenu(null);
                    updateSheet((s) => ({ ...s, showGridlines: s.showGridlines === false }));
                  }}
                >
                  눈금선 {activeSheet.showGridlines === false ? '표시' : '숨기기'}
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); updateSheet((s) => ({ ...s, frozenRows: 1 })); }}>
                  1행 고정
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); updateSheet((s) => ({ ...s, frozenRows: selection.anchor.row + 1 })); }}>
                  현재 행({selection.anchor.row + 1}행)까지 고정
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); updateSheet((s) => ({ ...s, frozenCols: 1 })); }}>
                  1열 고정
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); updateSheet((s) => ({ ...s, frozenRows: 0, frozenCols: 0 })); }}>
                  행/열 고정 해제
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); onToggleDark(); }}>
                  {darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
                </button>
              </>
            )}

            {openMenu.name === '삽입' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); insertRow(selection.anchor.row); }}>
                  위에 1행 삽입
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); insertRow(selection.anchor.row + 1); }}>
                  아래에 1행 삽입
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); insertCol(selection.anchor.col); }}>
                  왼쪽에 1열 삽입
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); insertCol(selection.anchor.col + 1); }}>
                  오른쪽에 1열 삽입
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); insertChart(); }}>
                  차트 삽입
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); handleToggleCheckbox(); }}>
                  체크박스 삽입 / 해제
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); handleInsertLink(); }}>
                  <span>하이퍼링크 삽입</span><span className="dropdown-shortcut">⌘K</span>
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('note'); }}>
                  셀 메모 삽입
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); addSheet(); }}>
                  새 시트 추가
                </button>
              </>
            )}

            {openMenu.name === '서식' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); applyStyle({ bold: !activeCellData?.style?.bold }); }}>
                  굵게
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); applyStyle({ italic: !activeCellData?.style?.italic }); }}>
                  기울임꼴
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); applyStyle({ underline: !activeCellData?.style?.underline }); }}>
                  밑줄
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); toggleMerge(); }}>
                  셀 병합 / 병합 해제
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('conditional'); }}>
                  조건부 서식
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); applyAlternatingColors(); }}>
                  교차 색상 적용
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item danger" onClick={() => { setOpenMenu(null); clearSelectionFormatting(); }}>
                  서식 지우기
                </button>
              </>
            )}

            {openMenu.name === '데이터' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); sortByColumn(selection.anchor.col, true); }}>
                  선택 열 기준 오름차순 정렬 (A→Z)
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); sortByColumn(selection.anchor.col, false); }}>
                  선택 열 기준 내림차순 정렬 (Z→A)
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); toggleFilter(); }}>
                  {activeSheet.filter ? '필터 해제' : '필터 만들기'}
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('validation'); }}>
                  데이터 확인 (드롭다운 목록)
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); removeDuplicates(); }}>
                  중복 행 제거
                </button>
              </>
            )}

            {openMenu.name === '도구' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('find'); }}>
                  찾기 및 바꾸기
                </button>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('shortcuts'); }}>
                  단축키 안내
                </button>
              </>
            )}

            {openMenu.name === '도움말' && (
              <>
                <button className="dropdown-item" onClick={() => { setOpenMenu(null); setModal('shortcuts'); }}>
                  단축키 목록 보기 (⌘/)
                </button>
                <div className="dropdown-item" style={{ color: 'var(--text-secondary)', cursor: 'default' }}>
                  지원 함수: {FUNCTION_CATALOG.length}개 (SUM, VLOOKUP, IF 등)
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ==================== RIGHT-CLICK CONTEXT MENU ==================== */}
      {contextMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 95 }} onClick={() => setContextMenu(null)} />
          <div className="dropdown-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); copySelection(true); }}>
              잘라내기
            </button>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); copySelection(false); }}>
              복사
            </button>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); pasteSelection(false); }}>
              붙여넣기
            </button>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); pasteSelection(true); }}>
              값만 붙여넣기
            </button>
            <div className="dropdown-sep" />
            <button className="dropdown-item" onClick={() => { setContextMenu(null); insertRow(contextMenu.row ?? selection.anchor.row); }}>
              위에 행 삽입
            </button>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); insertCol(contextMenu.col ?? selection.anchor.col); }}>
              왼쪽에 열 삽입
            </button>
            <button className="dropdown-item danger" onClick={() => { setContextMenu(null); deleteRow(contextMenu.row ?? selection.anchor.row); }}>
              행 삭제
            </button>
            <button className="dropdown-item danger" onClick={() => { setContextMenu(null); deleteCol(contextMenu.col ?? selection.anchor.col); }}>
              열 삭제
            </button>
            <div className="dropdown-sep" />
            <button className="dropdown-item" onClick={() => { setContextMenu(null); sortByColumn(contextMenu.col ?? selection.anchor.col, true); }}>
              오름차순 정렬 (A→Z)
            </button>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); sortByColumn(contextMenu.col ?? selection.anchor.col, false); }}>
              내림차순 정렬 (Z→A)
            </button>
            <div className="dropdown-sep" />
            <button className="dropdown-item" onClick={() => { setContextMenu(null); setModal('note'); }}>
              메모 삽입 / 편집
            </button>
            <button className="dropdown-item" onClick={() => { setContextMenu(null); setModal('conditional'); }}>
              조건부 서식
            </button>
          </div>
        </>
      )}

      {/* ==================== AUTO-FILTER POPOVER ==================== */}
      {filterPopover && activeSheet.filter && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 95 }} onClick={() => setFilterPopover(null)} />
          <div
            className="color-palette-popover"
            style={{ left: filterPopover.x, top: filterPopover.y, width: 220 }}
          >
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <button
                className="btn-secondary"
                style={{ flex: 1, justifyContent: 'center', padding: '4px 6px' }}
                onClick={() => {
                  sortByColumn(filterPopover.col, true);
                  setFilterPopover(null);
                }}
              >
                A→Z
              </button>
              <button
                className="btn-secondary"
                style={{ flex: 1, justifyContent: 'center', padding: '4px 6px' }}
                onClick={() => {
                  sortByColumn(filterPopover.col, false);
                  setFilterPopover(null);
                }}
              >
                Z→A
              </button>
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>값으로 필터링</div>
            <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {filterUniqueValues.map((val) => {
                const hiddenList = activeSheet.filter?.hiddenValues[filterPopover.col] || [];
                const checked = !hiddenList.includes(val);
                return (
                  <label key={val} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        updateSheet((s) => {
                          if (!s.filter) return s;
                          const cur = s.filter.hiddenValues[filterPopover.col] || [];
                          const next = checked
                            ? [...cur, val]
                            : cur.filter((x) => x !== val);
                          return {
                            ...s,
                            filter: {
                              ...s.filter,
                              hiddenValues: { ...s.filter.hiddenValues, [filterPopover.col]: next },
                            },
                          };
                        });
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {val}
                    </span>
                  </label>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <button
                style={{ fontSize: 11.5, color: 'var(--accent-blue)' }}
                onClick={() => {
                  updateSheet((s) => {
                    if (!s.filter) return s;
                    const next = { ...s.filter.hiddenValues };
                    delete next[filterPopover.col];
                    return { ...s, filter: { ...s.filter, hiddenValues: next } };
                  });
                }}
              >
                필터 초기화
              </button>
            </div>
          </div>
        </>
      )}

      {/* ==================== MODALS ==================== */}
      {modal === 'find' && (
        <FindReplaceModal
          onClose={() => setModal(null)}
          onFindNext={(q, matchCase) => {
            if (!q) return 0;
            const needle = matchCase ? q : q.toLowerCase();
            const matches: CellCoord[] = [];
            for (let r = 0; r < activeSheet.rowCount; r++) {
              for (let c = 0; c < activeSheet.colCount; c++) {
                const k = cellKey(r, c);
                const text = evaluated[k]?.display ?? activeSheet.cells[k]?.raw ?? '';
                const hay = matchCase ? text : text.toLowerCase();
                if (hay.includes(needle)) matches.push({ row: r, col: c });
              }
            }
            if (matches.length > 0) {
              const target = matches[findCursorRef.current % matches.length];
              findCursorRef.current++;
              setSelection({ anchor: target, focus: target });
            }
            return matches.length;
          }}
          onReplaceAll={(q, rep, matchCase) => {
            if (!q) return 0;
            let count = 0;
            updateSheet((s) => {
              const cells = { ...s.cells };
              const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), matchCase ? 'g' : 'gi');
              for (const [k, cell] of Object.entries(cells)) {
                if (regex.test(cell.raw)) {
                  cells[k] = { ...cell, raw: cell.raw.replace(regex, rep) };
                  count++;
                }
              }
              return { ...s, cells };
            });
            return count;
          }}
        />
      )}

      {modal === 'conditional' && (
        <ConditionalModal
          range={normSel}
          rules={activeSheet.conditionalRules}
          onClose={() => setModal(null)}
          onAddRule={(rule: Omit<ConditionalRule, 'id'>) =>
            updateSheet((s) => ({
              ...s,
              conditionalRules: [...s.conditionalRules, { ...rule, id: uid('cf') }],
            }))
          }
          onDeleteRule={(id) =>
            updateSheet((s) => ({
              ...s,
              conditionalRules: s.conditionalRules.filter((r) => r.id !== id),
            }))
          }
        />
      )}

      {modal === 'validation' && (
        <ValidationModal
          range={normSel}
          initialOptions={activeCellData?.validation?.options || []}
          onClose={() => setModal(null)}
          onSave={(options) => {
            updateSheet((s) => {
              const cells = { ...s.cells };
              for (let r = normSel.startRow; r <= normSel.endRow; r++) {
                for (let c = normSel.startCol; c <= normSel.endCol; c++) {
                  const k = cellKey(r, c);
                  const cur = cells[k] || { raw: '' };
                  cells[k] = {
                    ...cur,
                    validation: options ? { type: 'list', options } : undefined,
                  };
                }
              }
              return { ...s, cells };
            });
            showToast(options ? '드롭다운 목록을 적용했습니다.' : '데이터 확인 규칙을 삭제했습니다.');
          }}
        />
      )}

      {modal === 'note' && (
        <NoteModal
          address={coordToA1(selection.anchor.row, selection.anchor.col)}
          initialNote={activeCellData?.note || ''}
          onClose={() => setModal(null)}
          onSave={(note) => {
            updateSheet((s) => {
              const k = cellKey(selection.anchor.row, selection.anchor.col);
              const cur = s.cells[k] || { raw: '' };
              return {
                ...s,
                cells: { ...s.cells, [k]: { ...cur, note: note || undefined } },
              };
            });
          }}
        />
      )}

      {modal === 'shortcuts' && <ShortcutsModal onClose={() => setModal(null)} />}

      {/* TOAST */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
