import { CellData, Sheet, Workbook } from '../types/sheet';
import { cellKey } from '../engine/cellRef';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function createEmptySheet(name = '시트1'): Sheet {
  return {
    id: uid('sheet'),
    name,
    rowCount: 100,
    colCount: 26,
    cells: {},
    colWidths: {},
    rowHeights: {},
    merges: [],
    frozenRows: 0,
    frozenCols: 0,
    conditionalRules: [],
    charts: [],
    showGridlines: true,
  };
}

export function createBlankWorkbook(title = '제목 없는 스프레드시트'): Workbook {
  const sheet = createEmptySheet('시트1');
  const now = Date.now();
  return {
    id: uid('wb'),
    title,
    starred: false,
    createdAt: now,
    updatedAt: now,
    activeSheetId: sheet.id,
    sheets: [sheet],
  };
}

export function createBudgetTemplate(): Workbook {
  const sheet = createEmptySheet('월간 가계부');
  sheet.frozenRows = 2;
  sheet.colWidths = { 0: 110, 1: 120, 2: 180, 3: 120, 4: 120, 5: 100 };

  const headerStyle = {
    bold: true,
    backgroundColor: '#e6f4ea',
    color: '#137333',
    align: 'center' as const,
    borders: { top: true, right: true, bottom: true, left: true, color: '#b7e1cd' },
  };
  const titleStyle = {
    bold: true,
    fontSize: 15,
    color: '#0f9d58',
    backgroundColor: '#f8faf9',
  };
  const krw = { numberFormat: 'currency_krw' as const, align: 'right' as const };
  const pct = { numberFormat: 'percent' as const, decimals: 1, align: 'right' as const };

  const set = (r: number, c: number, cell: CellData) => {
    sheet.cells[cellKey(r, c)] = cell;
  };

  set(0, 0, { raw: '2026년 월간 가계부 (오프라인)', style: titleStyle });
  sheet.merges.push({ startRow: 0, startCol: 0, endRow: 0, endCol: 5 });

  ['날짜', '카테고리', '내역', '예산', '지출', '소진율'].forEach((h, i) =>
    set(1, i, { raw: h, style: headerStyle })
  );

  const rows: [string, string, string, string, string][] = [
    ['2026-12-01', '주거', '월세 및 관리비', '750000', '750000'],
    ['2026-12-03', '식비', '장보기 (마트)', '500000', '425000'],
    ['2026-12-06', '교통', '대중교통 정기권', '120000', '98000'],
    ['2026-12-10', '구독', '클라우드 및 스트리밍', '80000', '64000'],
    ['2026-12-14', '여가', '영화 및 카페', '200000', '235000'],
    ['2026-12-16', '자기계발', '도서 및 강의', '150000', '115000'],
  ];

  const categories = ['주거', '식비', '교통', '구독', '여가', '자기계발', '기타'];

  rows.forEach((row, idx) => {
    const r = idx + 2;
    set(r, 0, { raw: row[0], style: { align: 'center' } });
    set(r, 1, { raw: row[1], validation: { type: 'list', options: categories } });
    set(r, 2, { raw: row[2] });
    set(r, 3, { raw: row[3], style: krw });
    set(r, 4, { raw: row[4], style: krw });
    set(r, 5, { raw: `=IFERROR(E${r + 1}/D${r + 1}, 0)`, style: pct });
  });

  // Summary row
  const sumRow = 8;
  set(sumRow, 0, { raw: '합계 / 평균', style: { bold: true, backgroundColor: '#f1f3f4' } });
  set(sumRow, 1, { raw: '', style: { backgroundColor: '#f1f3f4' } });
  set(sumRow, 2, { raw: '=COUNTA(C3:C8)&"건"', style: { bold: true, backgroundColor: '#f1f3f4', align: 'center' } });
  set(sumRow, 3, { raw: '=SUM(D3:D8)', style: { ...krw, bold: true, backgroundColor: '#f1f3f4' } });
  set(sumRow, 4, { raw: '=SUM(E3:E8)', style: { ...krw, bold: true, backgroundColor: '#f1f3f4' } });
  set(sumRow, 5, { raw: '=IFERROR(E9/D9, 0)', style: { ...pct, bold: true, backgroundColor: '#f1f3f4' } });

  // Extra KPI
  set(10, 0, { raw: '잔여 예산', style: { bold: true } });
  set(10, 1, { raw: '=D9-E9', style: { ...krw, bold: true, color: '#137333' } });
  set(10, 3, { raw: '상태', style: { bold: true, align: 'right' } });
  set(10, 4, { raw: '=IF(E9<=D9, "예산 내 관리 중", "예산 초과!")', style: { bold: true, align: 'center' } });

  // Conditional formatting: highlight over-budget (> 100%)
  sheet.conditionalRules.push({
    id: uid('cf'),
    range: { startRow: 2, startCol: 5, endRow: 7, endCol: 5 },
    operator: 'gt',
    value1: '1',
    backgroundColor: '#fce8e6',
    textColor: '#c5221f',
    bold: true,
  });

  // Bar chart
  sheet.charts.push({
    id: uid('chart'),
    type: 'bar',
    title: '카테고리별 예산 vs 지출',
    range: { startRow: 1, startCol: 1, endRow: 7, endCol: 4 },
    x: 680,
    y: 36,
    width: 420,
    height: 270,
  });

  const summarySheet = createEmptySheet('요약 메모');
  summarySheet.cells[cellKey(0, 0)] = { raw: '다른 시트 참조 예시', style: { bold: true, fontSize: 13 } };
  summarySheet.cells[cellKey(1, 0)] = { raw: '총 지출액' };
  summarySheet.cells[cellKey(1, 1)] = { raw: "='월간 가계부'!E9", style: krw };
  summarySheet.cells[cellKey(2, 0)] = { raw: '잔여 예산' };
  summarySheet.cells[cellKey(2, 1)] = { raw: "='월간 가계부'!B11", style: krw };
  summarySheet.colWidths = { 0: 140, 1: 150 };

  const now = Date.now();
  return {
    id: uid('wb'),
    title: '2026 월간 가계부',
    starred: true,
    createdAt: now,
    updatedAt: now,
    activeSheetId: sheet.id,
    sheets: [sheet, summarySheet],
  };
}

export function createSalesTemplate(): Workbook {
  const sheet = createEmptySheet('분기 매출');
  sheet.frozenRows = 1;
  sheet.colWidths = { 0: 130, 1: 110, 2: 110, 3: 110, 4: 110, 5: 125, 6: 110 };

  const set = (r: number, c: number, cell: CellData) => {
    sheet.cells[cellKey(r, c)] = cell;
  };
  const header = {
    bold: true,
    backgroundColor: '#1a73e8',
    color: '#ffffff',
    align: 'center' as const,
  };
  const krw = { numberFormat: 'currency_krw' as const, align: 'right' as const };

  ['제품군', '1분기', '2분기', '3분기', '4분기', '연간 합계', '분기 평균'].forEach((h, i) =>
    set(0, i, { raw: h, style: header })
  );

  const data: [string, number, number, number, number][] = [
    ['클라우드 SaaS', 42000000, 48500000, 53000000, 61200000],
    ['모바일 앱', 28000000, 31200000, 36800000, 41500000],
    ['엔터프라이즈', 65000000, 62000000, 74500000, 88000000],
    ['컨설팅', 18500000, 21000000, 19500000, 24000000],
  ];

  data.forEach((row, idx) => {
    const r = idx + 1;
    set(r, 0, { raw: row[0], style: { bold: true } });
    for (let q = 1; q <= 4; q++) {
      set(r, q, { raw: String(row[q]), style: krw });
    }
    set(r, 5, { raw: `=SUM(B${r + 1}:E${r + 1})`, style: { ...krw, bold: true, backgroundColor: '#e8f0fe' } });
    set(r, 6, { raw: `=AVERAGE(B${r + 1}:E${r + 1})`, style: krw });
  });

  set(5, 0, { raw: '총 매출', style: { bold: true, backgroundColor: '#f1f3f4' } });
  for (let c = 1; c <= 6; c++) {
    const colChar = String.fromCharCode(65 + c);
    set(5, c, {
      raw: `=SUM(${colChar}2:${colChar}5)`,
      style: { ...krw, bold: true, backgroundColor: '#f1f3f4' },
    });
  }

  sheet.charts.push({
    id: uid('chart'),
    type: 'line',
    title: '제품군별 분기 매출 추이',
    range: { startRow: 0, startCol: 0, endRow: 4, endCol: 4 },
    x: 40,
    y: 220,
    width: 480,
    height: 270,
  });

  const now = Date.now();
  return {
    id: uid('wb'),
    title: '2026 분기별 매출 대시보드',
    starred: false,
    createdAt: now,
    updatedAt: now,
    activeSheetId: sheet.id,
    sheets: [sheet],
  };
}

export function createProjectTemplate(): Workbook {
  const sheet = createEmptySheet('프로젝트 일정');
  sheet.frozenRows = 1;
  sheet.colWidths = { 0: 70, 1: 210, 2: 100, 3: 110, 4: 110, 5: 100, 6: 90 };

  const set = (r: number, c: number, cell: CellData) => {
    sheet.cells[cellKey(r, c)] = cell;
  };
  const header = { bold: true, backgroundColor: '#34495e', color: '#ffffff', align: 'center' as const };
  const statuses = ['완료', '진행 중', '대기', '보류'];

  ['번호', '작업명', '담당자', '시작일', '마감일', '상태', '진행률'].forEach((h, i) =>
    set(0, i, { raw: h, style: header })
  );

  const tasks = [
    ['1', '요구사항 정의 및 기획', '김민수', '2026-12-01', '2026-12-05', '완료', '1'],
    ['2', 'UI/UX 와이어프레임 설계', '이지은', '2026-12-06', '2026-12-11', '완료', '1'],
    ['3', '오프라인 스토리지 구현', '박서준', '2026-12-10', '2026-12-18', '진행 중', '0.75'],
    ['4', '수식 엔진 및 차트 연동', '최유나', '2026-12-12', '2026-12-22', '진행 중', '0.5'],
    ['5', 'QA 테스트 및 PWA 배포', '김민수', '2026-12-23', '2026-12-28', '대기', '0'],
  ];

  tasks.forEach((t, idx) => {
    const r = idx + 1;
    set(r, 0, { raw: t[0], style: { align: 'center' } });
    set(r, 1, { raw: t[1] });
    set(r, 2, { raw: t[2], style: { align: 'center' } });
    set(r, 3, { raw: t[3], style: { align: 'center' } });
    set(r, 4, { raw: t[4], style: { align: 'center' } });
    set(r, 5, { raw: t[5], style: { align: 'center' }, validation: { type: 'list', options: statuses } });
    set(r, 6, { raw: t[6], style: { numberFormat: 'percent', decimals: 0, align: 'right' } });
  });

  set(7, 1, { raw: '전체 평균 진행률', style: { bold: true } });
  set(7, 6, { raw: '=AVERAGE(G2:G6)', style: { numberFormat: 'percent', decimals: 1, bold: true, align: 'right' } });

  sheet.conditionalRules.push(
    {
      id: uid('cf'),
      range: { startRow: 1, startCol: 5, endRow: 10, endCol: 5 },
      operator: 'eq',
      value1: '완료',
      backgroundColor: '#e6f4ea',
      textColor: '#137333',
      bold: true,
    },
    {
      id: uid('cf'),
      range: { startRow: 1, startCol: 5, endRow: 10, endCol: 5 },
      operator: 'eq',
      value1: '진행 중',
      backgroundColor: '#e8f0fe',
      textColor: '#1967d2',
      bold: true,
    }
  );

  const now = Date.now();
  return {
    id: uid('wb'),
    title: '프로젝트 일정 관리표',
    starred: false,
    createdAt: now,
    updatedAt: now,
    activeSheetId: sheet.id,
    sheets: [sheet],
  };
}
