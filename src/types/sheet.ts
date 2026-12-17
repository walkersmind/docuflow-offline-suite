export type HorizontalAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type WrapMode = 'overflow' | 'wrap' | 'clip';

export type NumberFormatType =
  | 'auto'
  | 'plain'
  | 'number'
  | 'comma'
  | 'currency_krw'
  | 'currency_usd'
  | 'percent'
  | 'date';

export interface BorderConfig {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
  color?: string;
}

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  backgroundColor?: string;
  align?: HorizontalAlign;
  verticalAlign?: VerticalAlign;
  wrap?: WrapMode;
  numberFormat?: NumberFormatType;
  decimals?: number;
  borders?: BorderConfig;
}

export interface DataValidation {
  type: 'list';
  options: string[];
}

export interface CellData {
  raw: string; // User-entered value or formula (e.g. "=SUM(A1:A5)")
  style?: CellStyle;
  note?: string;
  validation?: DataValidation;
  checkbox?: boolean;
  link?: string;
}

export interface MergeRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

export type ConditionalOperator =
  | 'gt'
  | 'lt'
  | 'eq'
  | 'between'
  | 'contains'
  | 'empty'
  | 'notEmpty';

export interface ConditionalRule {
  id: string;
  range: MergeRange;
  operator: ConditionalOperator;
  value1: string;
  value2?: string;
  backgroundColor: string;
  textColor: string;
  bold?: boolean;
}

export type ChartType = 'bar' | 'line' | 'area' | 'pie';

export interface ChartConfig {
  id: string;
  type: ChartType;
  title: string;
  range: MergeRange;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SheetFilter {
  headerRow: number;
  startCol: number;
  endCol: number;
  /** col index -> set of hidden display values */
  hiddenValues: Record<number, string[]>;
}

export interface Sheet {
  id: string;
  name: string;
  color?: string;
  rowCount: number;
  colCount: number;
  cells: Record<string, CellData>; // key: "r,c"
  colWidths: Record<number, number>;
  rowHeights: Record<number, number>;
  merges: MergeRange[];
  frozenRows: number;
  frozenCols: number;
  conditionalRules: ConditionalRule[];
  charts: ChartConfig[];
  filter?: SheetFilter;
  showGridlines?: boolean;
}

export interface Workbook {
  id: string;
  title: string;
  starred?: boolean;
  createdAt: number;
  updatedAt: number;
  activeSheetId: string;
  sheets: Sheet[];
}

export interface CellCoord {
  row: number;
  col: number;
}

export interface SelectionRange {
  anchor: CellCoord;
  focus: CellCoord;
}

export interface NormalizedRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

export interface EvaluatedCell {
  value: string | number | boolean | null;
  display: string;
  error?: string;
}
