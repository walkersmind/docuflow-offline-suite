import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Filter } from 'lucide-react';
import {
  CellCoord,
  ChartConfig,
  ConditionalRule,
  EvaluatedCell,
  MergeRange,
  NormalizedRange,
  SelectionRange,
  Sheet,
} from '../types/sheet';
import {
  cellKey,
  colToLetter,
  extractFormulaHighlights,
  isCellInRange,
  normalizeSelection,
} from '../engine/cellRef';
import { ChartOverlay } from './ChartOverlay';

const DEFAULT_COL_WIDTH = 104;
const DEFAULT_ROW_HEIGHT = 25;

interface SpreadsheetGridProps {
  sheet: Sheet;
  evaluated: Record<string, EvaluatedCell>;
  selection: SelectionRange;
  zoom: number;
  editingCell: CellCoord | null;
  editValue: string;
  onEditValueChange: (val: string) => void;
  onStartEdit: (coord: CellCoord, initial?: string) => void;
  onCommitEdit: (moveDir?: 'down' | 'right' | 'up' | 'left' | 'none') => void;
  onCancelEdit: () => void;
  onSelectionChange: (sel: SelectionRange) => void;
  onCellClickWhileEditing: (coord: CellCoord) => void;
  onResizeCol: (col: number, width: number) => void;
  onResizeRow: (row: number, height: number) => void;
  onFillRange: (source: NormalizedRange, target: NormalizedRange) => void;
  onSetCellRaw: (row: number, col: number, raw: string) => void;
  onContextMenu: (e: React.MouseEvent, target: { type: 'cell' | 'row' | 'col'; row?: number; col?: number }) => void;
  onUpdateChart: (id: string, patch: Partial<ChartConfig>) => void;
  onDeleteChart: (id: string) => void;
  onOpenFilterPopover: (col: number, rect: DOMRect) => void;
  onAddRows: () => void;
  onAddCols: () => void;
}

function evalConditionalRule(
  rule: ConditionalRule,
  row: number,
  col: number,
  ev?: EvaluatedCell
): boolean {
  if (!isCellInRange(row, col, rule.range)) return false;
  const val = ev?.value;
  const display = ev?.display ?? '';
  const numVal = typeof val === 'number' ? val : Number(String(val ?? '').replace(/[₩$,%\s]/g, ''));
  const num1 = Number(rule.value1);
  const num2 = Number(rule.value2);

  switch (rule.operator) {
    case 'empty':
      return val === null || val === undefined || display === '';
    case 'notEmpty':
      return val !== null && val !== undefined && display !== '';
    case 'gt':
      return !isNaN(numVal) && !isNaN(num1) && display !== '' && numVal > num1;
    case 'lt':
      return !isNaN(numVal) && !isNaN(num1) && display !== '' && numVal < num1;
    case 'eq':
      return (
        String(val ?? '').toLowerCase() === rule.value1.toLowerCase() ||
        display.toLowerCase() === rule.value1.toLowerCase()
      );
    case 'between':
      return !isNaN(numVal) && !isNaN(num1) && !isNaN(num2) && display !== '' && numVal >= num1 && numVal <= num2;
    case 'contains':
      return display.toLowerCase().includes(rule.value1.toLowerCase());
    default:
      return false;
  }
}

export const SpreadsheetGrid: React.FC<SpreadsheetGridProps> = ({
  sheet,
  evaluated,
  selection,
  zoom,
  editingCell,
  editValue,
  onEditValueChange,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onSelectionChange,
  onCellClickWhileEditing,
  onResizeCol,
  onResizeRow,
  onFillRange,
  onSetCellRaw,
  onContextMenu,
  onUpdateChart,
  onDeleteChart,
  onOpenFilterPopover,
  onAddRows,
  onAddCols,
}) => {
  const [isSelecting, setIsSelecting] = useState(false);
  const [fillTarget, setFillTarget] = useState<NormalizedRange | null>(null);
  const [hoveredNote, setHoveredNote] = useState<{ text: string; x: number; y: number } | null>(null);
  const fillStartRef = useRef<NormalizedRange | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normSel = useMemo(() => normalizeSelection(selection), [selection]);
  const formulaHighlights = useMemo(
    () => (editingCell && editValue.startsWith('=') ? extractFormulaHighlights(editValue) : []),
    [editingCell, editValue]
  );

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingCell]);

  // Precompute merge lookup map
  const mergeInfo = useMemo(() => {
    const origins = new Map<string, MergeRange>();
    const covered = new Set<string>();
    for (const m of sheet.merges) {
      origins.set(cellKey(m.startRow, m.startCol), m);
      for (let r = m.startRow; r <= m.endRow; r++) {
        for (let c = m.startCol; c <= m.endCol; c++) {
          if (r !== m.startRow || c !== m.startCol) {
            covered.add(cellKey(r, c));
          }
        }
      }
    }
    return { origins, covered };
  }, [sheet.merges]);

  // Compute frozen offsets
  const colLeftOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 46; // row header width
    for (let c = 0; c < sheet.colCount; c++) {
      offsets.push(acc);
      acc += sheet.colWidths[c] ?? DEFAULT_COL_WIDTH;
    }
    return offsets;
  }, [sheet.colCount, sheet.colWidths]);

  const rowTopOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 26; // col header height
    for (let r = 0; r < sheet.rowCount; r++) {
      offsets.push(acc);
      acc += sheet.rowHeights[r] ?? DEFAULT_ROW_HEIGHT;
    }
    return offsets;
  }, [sheet.rowCount, sheet.rowHeights]);

  // Compute visible rows when Auto-Filter is active
  const visibleRows = useMemo(() => {
    const rows: number[] = [];
    const filter = sheet.filter;
    for (let r = 0; r < sheet.rowCount; r++) {
      if (filter && r > filter.headerRow) {
        let hidden = false;
        for (const [colStr, hiddenList] of Object.entries(filter.hiddenValues)) {
          if (hiddenList.length === 0) continue;
          const c = Number(colStr);
          const disp = evaluated[cellKey(r, c)]?.display ?? '';
          if (hiddenList.includes(disp)) {
            hidden = true;
            break;
          }
        }
        if (hidden) continue;
      }
      rows.push(r);
    }
    return rows;
  }, [sheet.rowCount, sheet.filter, evaluated]);

  useEffect(() => {
    const handlePointerUp = () => {
      if (isSelecting) setIsSelecting(false);
      if (fillStartRef.current && fillTarget) {
        onFillRange(fillStartRef.current, fillTarget);
      }
      fillStartRef.current = null;
      setFillTarget(null);
    };
    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, [isSelecting, fillTarget, onFillRange]);

  const startColResize = (e: React.PointerEvent, col: number) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const origW = sheet.colWidths[col] ?? DEFAULT_COL_WIDTH;

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(40, Math.round(origW + (ev.clientX - startX) / (zoom / 100)));
      onResizeCol(col, next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const autoFitCol = (col: number) => {
    let maxLen = 6;
    for (let r = 0; r < sheet.rowCount; r++) {
      const disp = evaluated[cellKey(r, col)]?.display ?? '';
      if (disp.length > maxLen) maxLen = disp.length;
    }
    onResizeCol(col, Math.min(360, Math.max(68, maxLen * 9 + 24)));
  };

  const startRowResize = (e: React.PointerEvent, row: number) => {
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    const origH = sheet.rowHeights[row] ?? DEFAULT_ROW_HEIGHT;

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(20, Math.round(origH + (ev.clientY - startY) / (zoom / 100)));
      onResizeRow(row, next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleCellMouseDown = (e: React.MouseEvent, row: number, col: number) => {
    if (e.button === 2) {
      if (!isCellInRange(row, col, normSel)) {
        onSelectionChange({ anchor: { row, col }, focus: { row, col } });
      }
      return;
    }

    // If editing a formula, clicking another cell inserts its reference!
    if (editingCell && editValue.startsWith('=')) {
      if (editingCell.row !== row || editingCell.col !== col) {
        e.preventDefault();
        onCellClickWhileEditing({ row, col });
        return;
      }
      return;
    }

    if (editingCell && (editingCell.row !== row || editingCell.col !== col)) {
      onCommitEdit('none');
    }

    if (e.shiftKey) {
      onSelectionChange({ anchor: selection.anchor, focus: { row, col } });
    } else {
      onSelectionChange({ anchor: { row, col }, focus: { row, col } });
      setIsSelecting(true);
    }
  };

  const handleCellMouseEnter = (row: number, col: number) => {
    if (fillStartRef.current) {
      const src = fillStartRef.current;
      const dRow = Math.max(0, row - src.endRow, src.startRow - row);
      const dCol = Math.max(0, col - src.endCol, src.startCol - col);
      if (dRow >= dCol) {
        setFillTarget({
          startRow: Math.min(src.startRow, row),
          endRow: Math.max(src.endRow, row),
          startCol: src.startCol,
          endCol: src.endCol,
        });
      } else {
        setFillTarget({
          startRow: src.startRow,
          endRow: src.endRow,
          startCol: Math.min(src.startCol, col),
          endCol: Math.max(src.endCol, col),
        });
      }
      return;
    }

    if (isSelecting) {
      onSelectionChange({ anchor: selection.anchor, focus: { row, col } });
    }
  };

  const showGridlines = sheet.showGridlines !== false;

  return (
    <div className="grid-viewport">
      <div
        style={{
          transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
          transformOrigin: 'top left',
          position: 'relative',
          width: 'max-content',
        }}
      >
        <table className="sheet-table">
          <colgroup>
            <col style={{ width: 46 }} />
            {Array.from({ length: sheet.colCount }, (_, c) => (
              <col key={c} style={{ width: sheet.colWidths[c] ?? DEFAULT_COL_WIDTH }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th
                className="corner-header"
                title="전체 선택"
                onClick={() =>
                  onSelectionChange({
                    anchor: { row: 0, col: 0 },
                    focus: { row: sheet.rowCount - 1, col: sheet.colCount - 1 },
                  })
                }
              />
              {Array.from({ length: sheet.colCount }, (_, c) => {
                const isSelected = c >= normSel.startCol && c <= normSel.endCol;
                const isFrozen = c < sheet.frozenCols;
                return (
                  <th
                    key={c}
                    className={`col-header ${isSelected ? 'selected' : ''} ${isFrozen ? 'frozen' : ''}`}
                    style={isFrozen ? { left: colLeftOffsets[c] } : undefined}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        onSelectionChange({
                          anchor: { row: 0, col: selection.anchor.col },
                          focus: { row: sheet.rowCount - 1, col: c },
                        });
                      } else {
                        onSelectionChange({
                          anchor: { row: 0, col: c },
                          focus: { row: sheet.rowCount - 1, col: c },
                        });
                      }
                    }}
                    onContextMenu={(e) => onContextMenu(e, { type: 'col', col: c })}
                  >
                    {colToLetter(c)}
                    <div
                      className="col-resizer"
                      style={{ touchAction: 'none' }}
                      onPointerDown={(e) => startColResize(e, c)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        autoFitCol(c);
                      }}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {visibleRows.map((r) => {
              const rowH = sheet.rowHeights[r] ?? DEFAULT_ROW_HEIGHT;
              const isRowSelected = r >= normSel.startRow && r <= normSel.endRow;
              const isFrozenRow = r < sheet.frozenRows;
              return (
                <tr key={r} style={{ height: rowH }}>
                  <th
                    className={`row-header ${isRowSelected ? 'selected' : ''} ${isFrozenRow ? 'frozen' : ''}`}
                    style={isFrozenRow ? { top: rowTopOffsets[r], height: rowH } : { height: rowH }}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        onSelectionChange({
                          anchor: { row: selection.anchor.row, col: 0 },
                          focus: { row: r, col: sheet.colCount - 1 },
                        });
                      } else {
                        onSelectionChange({
                          anchor: { row: r, col: 0 },
                          focus: { row: r, col: sheet.colCount - 1 },
                        });
                      }
                    }}
                    onContextMenu={(e) => onContextMenu(e, { type: 'row', row: r })}
                  >
                    {r + 1}
                    <div className="row-resizer" style={{ touchAction: 'none' }} onPointerDown={(e) => startRowResize(e, r)} />
                  </th>

                  {Array.from({ length: sheet.colCount }, (_, c) => {
                    const key = cellKey(r, c);
                    if (mergeInfo.covered.has(key)) return null;

                    const merge = mergeInfo.origins.get(key);
                    const cell = sheet.cells[key];
                    const ev = evaluated[key];
                    const style = cell?.style;

                    const isActive = selection.anchor.row === r && selection.anchor.col === c;
                    const inSel = isCellInRange(r, c, normSel);
                    const inFill = fillTarget ? isCellInRange(r, c, fillTarget) : false;
                    const isEditing = editingCell?.row === r && editingCell?.col === c;

                    const isFrozenCol = c < sheet.frozenCols;
                    const isFrozenBoth = isFrozenRow && isFrozenCol;

                    // Conditional formatting override
                    let condBg: string | undefined;
                    let condColor: string | undefined;
                    let condBold: boolean | undefined;
                    for (const rule of sheet.conditionalRules) {
                      if (evalConditionalRule(rule, r, c, ev)) {
                        condBg = rule.backgroundColor;
                        condColor = rule.textColor;
                        if (rule.bold) condBold = true;
                      }
                    }

                    const isNum = typeof ev?.value === 'number';
                    const textAlign = style?.align || (isNum ? 'right' : 'left');
                    const textDecoration = [
                      style?.underline ? 'underline' : '',
                      style?.strikethrough ? 'line-through' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    const borders = style?.borders;
                    const borderColor = borders?.color || 'var(--text-primary)';

                    const refHighlight = formulaHighlights.find((h) => isCellInRange(r, c, h.range));

                    const inlineStyle: React.CSSProperties = {
                      fontWeight: condBold || style?.bold ? 700 : undefined,
                      fontStyle: style?.italic ? 'italic' : undefined,
                      textDecoration: textDecoration || undefined,
                      fontSize: style?.fontSize ? `${style.fontSize}px` : undefined,
                      fontFamily: style?.fontFamily || undefined,
                      color: condColor || style?.color || undefined,
                      backgroundColor: condBg || style?.backgroundColor || undefined,
                      textAlign: cell?.checkbox ? 'center' : textAlign,
                      verticalAlign: style?.verticalAlign || 'middle',
                      borderTop: borders?.top ? `1.5px solid ${borderColor}` : undefined,
                      borderRight: borders?.right ? `1.5px solid ${borderColor}` : undefined,
                      borderBottom: borders?.bottom ? `1.5px solid ${borderColor}` : undefined,
                      borderLeft: borders?.left ? `1.5px solid ${borderColor}` : undefined,
                      ...(isFrozenRow ? { top: rowTopOffsets[r] } : {}),
                      ...(isFrozenCol ? { left: colLeftOffsets[c] } : {}),
                      ...(inFill ? { outline: '1.5px dashed var(--accent-blue)' } : {}),
                      ...(refHighlight ? { outline: `2px dashed ${refHighlight.color}`, outlineOffset: '-2px' } : {}),
                    };

                    const showFillHandle =
                      !isEditing && r === normSel.endRow && c === normSel.endCol;

                    const isFilterHeader =
                      sheet.filter &&
                      r === sheet.filter.headerRow &&
                      c >= sheet.filter.startCol &&
                      c <= sheet.filter.endCol;
                    const isColFiltered =
                      isFilterHeader && (sheet.filter?.hiddenValues[c]?.length ?? 0) > 0;

                    const classes = [
                      'grid-cell',
                      !showGridlines && 'no-gridlines',
                      style?.wrap === 'wrap' && 'wrap-text',
                      inSel && !(normSel.startRow === normSel.endRow && normSel.startCol === normSel.endCol) && 'in-selection',
                      isActive && 'active-cell',
                      inSel && r === normSel.startRow && 'sel-top',
                      inSel && r === normSel.endRow && 'sel-bottom',
                      inSel && c === normSel.startCol && 'sel-left',
                      inSel && c === normSel.endCol && 'sel-right',
                      isFrozenBoth
                        ? 'frozen-both'
                        : isFrozenRow
                        ? 'frozen-row'
                        : isFrozenCol
                        ? 'frozen-col'
                        : '',
                      sheet.frozenRows > 0 && r === sheet.frozenRows - 1 && 'frozen-row-edge',
                      sheet.frozenCols > 0 && c === sheet.frozenCols - 1 && 'frozen-col-edge',
                      ev?.error && 'error-cell',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <td
                        key={c}
                        colSpan={merge ? merge.endCol - merge.startCol + 1 : undefined}
                        rowSpan={merge ? merge.endRow - merge.startRow + 1 : undefined}
                        className={classes}
                        style={inlineStyle}
                        onMouseDown={(e) => handleCellMouseDown(e, r, c)}
                        onMouseEnter={(e) => {
                          handleCellMouseEnter(r, c);
                          if (cell?.note) {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredNote({ text: cell.note, x: rect.right + 6, y: rect.top });
                          }
                        }}
                        onMouseLeave={() => {
                          if (hoveredNote) setHoveredNote(null);
                        }}
                        onDoubleClick={() => onStartEdit({ row: r, col: c })}
                        onContextMenu={(e) => onContextMenu(e, { type: 'cell', row: r, col: c })}
                      >
                        {isEditing ? (
                          <input
                            ref={inputRef}
                            className="cell-editor-input"
                            value={editValue}
                            onChange={(e) => onEditValueChange(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                onCommitEdit(e.shiftKey ? 'up' : 'down');
                              } else if (e.key === 'Tab') {
                                e.preventDefault();
                                onCommitEdit(e.shiftKey ? 'left' : 'right');
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                onCancelEdit();
                              }
                            }}
                          />
                        ) : (
                          <>
                            {cell?.checkbox ? (
                              <input
                                type="checkbox"
                                checked={String(ev?.value ?? cell.raw).toUpperCase() === 'TRUE'}
                                onMouseDown={(e) => e.stopPropagation()}
                                onChange={(e) => onSetCellRaw(r, c, e.target.checked ? 'TRUE' : 'FALSE')}
                                style={{ width: 15, height: 15, accentColor: 'var(--accent-green)', cursor: 'pointer' }}
                              />
                            ) : cell?.link ? (
                              <a
                                href={cell.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                onMouseDown={(e) => e.stopPropagation()}
                                style={{ color: 'var(--accent-blue)', textDecoration: 'underline' }}
                                title={cell.link}
                              >
                                {ev?.display || cell.link}
                              </a>
                            ) : (
                              <span>{ev?.display ?? ''}</span>
                            )}
                            {cell?.note && <span className="cell-note-indicator" />}
                            {cell?.validation?.type === 'list' && (
                              <select
                                className="cell-validation-select"
                                value={cell.raw}
                                title="드롭다운 선택"
                                onMouseDown={(e) => e.stopPropagation()}
                                onChange={(e) => onSetCellRaw(r, c, e.target.value)}
                                style={{
                                  opacity: isActive ? 0.9 : 0.45,
                                  width: 18,
                                  cursor: 'pointer',
                                }}
                              >
                                <option value="">-</option>
                                {cell.validation.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            )}
                            {isFilterHeader && (
                              <button
                                className={`filter-btn ${isColFiltered ? 'filtered' : ''}`}
                                title="필터 설정"
                                onMouseDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenFilterPopover(c, e.currentTarget.getBoundingClientRect());
                                }}
                              >
                                <Filter size={10} />
                              </button>
                            )}
                            {showFillHandle && (
                              <div
                                className="fill-handle"
                                style={{ touchAction: 'none' }}
                                title="드래그하여 자동 채우기"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  fillStartRef.current = normSel;
                                  setFillTarget(normSel);
                                }}
                              />
                            )}
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Add more rows bar at bottom of grid */}
        <div
          style={{
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--bg-header)',
            borderTop: '1px solid var(--border-grid)',
          }}
        >
          <button className="btn-secondary" onClick={onAddRows}>
            + 50행 추가 (현재 {sheet.rowCount}행)
          </button>
          <button className="btn-secondary" onClick={onAddCols}>
            + 10열 추가 (현재 {sheet.colCount}열)
          </button>
        </div>

        {/* Floating Charts */}
        {sheet.charts.map((chart) => (
          <ChartOverlay
            key={chart.id}
            chart={chart}
            evaluated={evaluated}
            onUpdate={(patch) => onUpdateChart(chart.id, patch)}
            onDelete={() => onDeleteChart(chart.id)}
          />
        ))}
      </div>

      {/* Note hover tooltip */}
      {hoveredNote && (
        <div
          style={{
            position: 'fixed',
            left: Math.min(window.innerWidth - 230, hoveredNote.x),
            top: hoveredNote.y,
            maxWidth: 220,
            padding: '8px 10px',
            background: '#fff8e1',
            color: '#202124',
            border: '1px solid #f9ab00',
            borderRadius: 6,
            boxShadow: 'var(--shadow-sm)',
            fontSize: 12,
            zIndex: 130,
            pointerEvents: 'none',
            whiteSpace: 'pre-wrap',
          }}
        >
          {hoveredNote.text}
        </div>
      )}
    </div>
  );
};
