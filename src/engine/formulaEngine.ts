import { EvaluatedCell, Sheet } from '../types/sheet';
import { cellKey, parseA1 } from './cellRef';
import { formatCellValue } from './format';

export interface FunctionHelp {
  name: string;
  syntax: string;
  desc: string;
  category: '수학' | '통계' | '논리' | '조회' | '텍스트' | '날짜';
}

export const FUNCTION_CATALOG: FunctionHelp[] = [
  { name: 'SUM', syntax: 'SUM(값1, [값2, ...])', desc: '범위 또는 숫자의 합계를 구합니다.', category: '수학' },
  { name: 'AVERAGE', syntax: 'AVERAGE(값1, [값2, ...])', desc: '숫자들의 산술 평균을 구합니다.', category: '통계' },
  { name: 'COUNT', syntax: 'COUNT(값1, [값2, ...])', desc: '숫자가 포함된 셀의 개수를 셉니다.', category: '통계' },
  { name: 'COUNTA', syntax: 'COUNTA(값1, [값2, ...])', desc: '비어 있지 않은 셀의 개수를 셉니다.', category: '통계' },
  { name: 'COUNTBLANK', syntax: 'COUNTBLANK(범위)', desc: '비어 있는 셀의 개수를 셉니다.', category: '통계' },
  { name: 'COUNTIF', syntax: 'COUNTIF(범위, 조건)', desc: '조건에 맞는 셀의 개수를 셉니다.', category: '통계' },
  { name: 'COUNTIFS', syntax: 'COUNTIFS(범위1, 조건1, ...)', desc: '여러 조건을 모두 만족하는 셀의 개수를 셉니다.', category: '통계' },
  { name: 'SUMIF', syntax: 'SUMIF(범위, 조건, [합계범위])', desc: '조건에 맞는 셀들의 합계를 구합니다.', category: '수학' },
  { name: 'SUMIFS', syntax: 'SUMIFS(합계범위, 범위1, 조건1, ...)', desc: '여러 조건을 모두 만족하는 셀들의 합계를 구합니다.', category: '수학' },
  { name: 'AVERAGEIF', syntax: 'AVERAGEIF(범위, 조건, [평균범위])', desc: '조건에 맞는 셀들의 평균을 구합니다.', category: '통계' },
  { name: 'RANK', syntax: 'RANK(값, 범위, [오름차순])', desc: '범위 내에서 값의 순위를 반환합니다.', category: '통계' },
  { name: 'LARGE', syntax: 'LARGE(범위, n)', desc: '범위에서 n번째로 큰 값을 반환합니다.', category: '통계' },
  { name: 'SMALL', syntax: 'SMALL(범위, n)', desc: '범위에서 n번째로 작은 값을 반환합니다.', category: '통계' },
  { name: 'PMT', syntax: 'PMT(이율, 기간, 현재가치)', desc: '일정 이율과 기간에 대한 정기 납입금을 계산합니다.', category: '수학' },
  { name: 'MIN', syntax: 'MIN(값1, [값2, ...])', desc: '가장 작은 숫자를 반환합니다.', category: '통계' },
  { name: 'MAX', syntax: 'MAX(값1, [값2, ...])', desc: '가장 큰 숫자를 반환합니다.', category: '통계' },
  { name: 'MEDIAN', syntax: 'MEDIAN(값1, [값2, ...])', desc: '중앙값을 반환합니다.', category: '통계' },
  { name: 'STDEV', syntax: 'STDEV(값1, [값2, ...])', desc: '표본 표준편차를 계산합니다.', category: '통계' },
  { name: 'ROUND', syntax: 'ROUND(숫자, 자릿수)', desc: '지정한 소수 자릿수로 반올림합니다.', category: '수학' },
  { name: 'ROUNDUP', syntax: 'ROUNDUP(숫자, 자릿수)', desc: '지정한 자릿수로 올림합니다.', category: '수학' },
  { name: 'ROUNDDOWN', syntax: 'ROUNDDOWN(숫자, 자릿수)', desc: '지정한 자릿수로 내림합니다.', category: '수학' },
  { name: 'ABS', syntax: 'ABS(숫자)', desc: '절댓값을 반환합니다.', category: '수학' },
  { name: 'SQRT', syntax: 'SQRT(숫자)', desc: '양의 제곱근을 반환합니다.', category: '수학' },
  { name: 'POWER', syntax: 'POWER(밑, 지수)', desc: '거듭제곱 값을 반환합니다.', category: '수학' },
  { name: 'MOD', syntax: 'MOD(피제수, 제수)', desc: '나눗셈의 나머지를 반환합니다.', category: '수학' },
  { name: 'INT', syntax: 'INT(숫자)', desc: '가장 가까운 정수로 내림합니다.', category: '수학' },
  { name: 'PRODUCT', syntax: 'PRODUCT(값1, [값2, ...])', desc: '모든 인수의 곱을 반환합니다.', category: '수학' },
  { name: 'PI', syntax: 'PI()', desc: '원주율 π 값을 반환합니다.', category: '수학' },
  { name: 'RAND', syntax: 'RAND()', desc: '0과 1 사이의 난수를 반환합니다.', category: '수학' },
  { name: 'RANDBETWEEN', syntax: 'RANDBETWEEN(최소, 최대)', desc: '두 정수 사이의 난수를 반환합니다.', category: '수학' },
  { name: 'IF', syntax: 'IF(조건, 참일때, 거짓일때)', desc: '조건에 따라 다른 값을 반환합니다.', category: '논리' },
  { name: 'IFS', syntax: 'IFS(조건1, 값1, ...)', desc: '여러 조건을 순서대로 평가합니다.', category: '논리' },
  { name: 'AND', syntax: 'AND(조건1, [조건2, ...])', desc: '모든 인수가 참이면 TRUE를 반환합니다.', category: '논리' },
  { name: 'OR', syntax: 'OR(조건1, [조건2, ...])', desc: '하나라도 참이면 TRUE를 반환합니다.', category: '논리' },
  { name: 'NOT', syntax: 'NOT(논리값)', desc: '논리값을 반대로 바꿉니다.', category: '논리' },
  { name: 'IFERROR', syntax: 'IFERROR(값, 오류시대체값)', desc: '오류가 발생하면 대체값을 반환합니다.', category: '논리' },
  { name: 'ISBLANK', syntax: 'ISBLANK(셀)', desc: '셀이 비어 있으면 TRUE를 반환합니다.', category: '논리' },
  { name: 'ISNUMBER', syntax: 'ISNUMBER(값)', desc: '값이 숫자이면 TRUE를 반환합니다.', category: '논리' },
  { name: 'VLOOKUP', syntax: 'VLOOKUP(검색키, 범위, 열번호, [정확도])', desc: '첫 열에서 값을 찾아 지정 열의 값을 반환합니다.', category: '조회' },
  { name: 'HLOOKUP', syntax: 'HLOOKUP(검색키, 범위, 행번호, [정확도])', desc: '첫 행에서 값을 찾아 지정 행의 값을 반환합니다.', category: '조회' },
  { name: 'INDEX', syntax: 'INDEX(범위, 행, [열])', desc: '범위에서 지정 위치의 값을 반환합니다.', category: '조회' },
  { name: 'MATCH', syntax: 'MATCH(검색키, 범위, [유형])', desc: '범위 내 값의 상대 위치를 반환합니다.', category: '조회' },
  { name: 'CONCAT', syntax: 'CONCAT(값1, 값2)', desc: '두 문자열을 이어 붙입니다.', category: '텍스트' },
  { name: 'CONCATENATE', syntax: 'CONCATENATE(값1, [값2, ...])', desc: '여러 문자열을 이어 붙입니다.', category: '텍스트' },
  { name: 'LEFT', syntax: 'LEFT(텍스트, [글자수])', desc: '왼쪽에서 지정 글자수를 추출합니다.', category: '텍스트' },
  { name: 'RIGHT', syntax: 'RIGHT(텍스트, [글자수])', desc: '오른쪽에서 지정 글자수를 추출합니다.', category: '텍스트' },
  { name: 'MID', syntax: 'MID(텍스트, 시작위치, 길이)', desc: '중간 문자열을 추출합니다.', category: '텍스트' },
  { name: 'LEN', syntax: 'LEN(텍스트)', desc: '문자열의 길이를 반환합니다.', category: '텍스트' },
  { name: 'UPPER', syntax: 'UPPER(텍스트)', desc: '영문을 모두 대문자로 변환합니다.', category: '텍스트' },
  { name: 'LOWER', syntax: 'LOWER(텍스트)', desc: '영문을 모두 소문자로 변환합니다.', category: '텍스트' },
  { name: 'TRIM', syntax: 'TRIM(텍스트)', desc: '앞뒤 및 중복 공백을 제거합니다.', category: '텍스트' },
  { name: 'SUBSTITUTE', syntax: 'SUBSTITUTE(텍스트, 찾을문자, 바꿀문자)', desc: '텍스트의 일부를 새 문자열로 바꿉니다.', category: '텍스트' },
  { name: 'FIND', syntax: 'FIND(찾을문자, 텍스트)', desc: '문자열이 처음 나타나는 위치를 반환합니다.', category: '텍스트' },
  { name: 'TODAY', syntax: 'TODAY()', desc: '오늘 날짜(YYYY-MM-DD)를 반환합니다.', category: '날짜' },
  { name: 'NOW', syntax: 'NOW()', desc: '현재 날짜와 시간을 반환합니다.', category: '날짜' },
  { name: 'YEAR', syntax: 'YEAR(날짜)', desc: '날짜에서 연도를 추출합니다.', category: '날짜' },
  { name: 'MONTH', syntax: 'MONTH(날짜)', desc: '날짜에서 월을 추출합니다.', category: '날짜' },
  { name: 'DAY', syntax: 'DAY(날짜)', desc: '날짜에서 일을 추출합니다.', category: '날짜' },
];

type RawValue = string | number | boolean | null;
type MatrixValue = RawValue[][];
type EvalResult = RawValue | MatrixValue;

class FormulaError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

interface Token {
  type: 'number' | 'string' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma' | 'colon' | 'bang' | 'eof';
  value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal
    if (ch === '"') {
      let str = '';
      i++;
      while (i < len) {
        if (input[i] === '"' && input[i + 1] === '"') {
          str += '"';
          i += 2;
        } else if (input[i] === '"') {
          i++;
          break;
        } else {
          str += input[i++];
        }
      }
      tokens.push({ type: 'string', value: str });
      continue;
    }

    // Quoted sheet name e.g. 'Sheet 2'!A1
    if (ch === "'") {
      let str = "'";
      i++;
      while (i < len && input[i] !== "'") {
        str += input[i++];
      }
      if (i < len) str += input[i++];
      if (input[i] === '!') {
        i++;
        let ref = '';
        while (i < len && /[A-Za-z0-9$]/.test(input[i])) {
          ref += input[i++];
        }
        tokens.push({ type: 'ident', value: `${str}!${ref}` });
        continue;
      }
      tokens.push({ type: 'string', value: str.slice(1, -1) });
      continue;
    }

    // Number
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] || ''))) {
      let num = '';
      while (i < len && /[0-9.]/.test(input[i])) {
        num += input[i++];
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }

    // Two-char operators
    const two = input.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/^=&<>%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') { tokens.push({ type: 'lparen', value: ch }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'rparen', value: ch }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'comma', value: ch }); i++; continue; }
    if (ch === ':') { tokens.push({ type: 'colon', value: ch }); i++; continue; }

    // Identifier / Cell ref / Sheet!Cell ref
    if (/[A-Za-z_$가-힣]/.test(ch)) {
      let id = '';
      while (i < len && /[A-Za-z0-9_$가-힣.]/.test(input[i])) {
        id += input[i++];
      }
      if (input[i] === '!') {
        id += input[i++];
        while (i < len && /[A-Za-z0-9$]/.test(input[i])) {
          id += input[i++];
        }
      }
      tokens.push({ type: 'ident', value: id });
      continue;
    }

    throw new FormulaError('#ERROR!');
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

function toNumber(v: RawValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === null || v === '') return 0;
  const cleaned = String(v).replace(/[₩$,\s]/g, '');
  if (cleaned.endsWith('%')) {
    const p = Number(cleaned.slice(0, -1));
    if (!isNaN(p)) return p / 100;
  }
  const n = Number(cleaned);
  if (isNaN(n)) throw new FormulaError('#VALUE!');
  return n;
}

function toScalar(v: EvalResult): RawValue {
  if (Array.isArray(v)) {
    return v[0]?.[0] ?? null;
  }
  return v;
}

function flatten(args: EvalResult[]): RawValue[] {
  const out: RawValue[] = [];
  for (const arg of args) {
    if (Array.isArray(arg)) {
      for (const row of arg) {
        for (const cell of row) {
          out.push(cell);
        }
      }
    } else {
      out.push(arg);
    }
  }
  return out;
}

function extractNumbers(args: EvalResult[]): number[] {
  const nums: number[] = [];
  for (const item of flatten(args)) {
    if (typeof item === 'number' && isFinite(item)) {
      nums.push(item);
    } else if (typeof item === 'string' && item.trim() !== '') {
      const cleaned = item.replace(/[₩$,\s]/g, '');
      const n = Number(cleaned);
      if (!isNaN(n) && isFinite(n)) nums.push(n);
    }
  }
  return nums;
}

function matchCriteria(cellVal: RawValue, criteria: RawValue): boolean {
  if (criteria === null) return cellVal === null || cellVal === '';
  const critStr = String(criteria).trim();
  const opMatch = critStr.match(/^(<=|>=|<>|<|>|=)(.*)$/);
  if (opMatch) {
    const op = opMatch[1];
    const rhs = opMatch[2].trim();
    const rhsNum = Number(rhs);
    const lhsNum = typeof cellVal === 'number' ? cellVal : Number(cellVal);
    const bothNumeric = !isNaN(rhsNum) && rhs !== '' && !isNaN(lhsNum) && cellVal !== null && cellVal !== '';
    if (bothNumeric) {
      if (op === '<') return lhsNum < rhsNum;
      if (op === '<=') return lhsNum <= rhsNum;
      if (op === '>') return lhsNum > rhsNum;
      if (op === '>=') return lhsNum >= rhsNum;
      if (op === '=') return lhsNum === rhsNum;
      if (op === '<>') return lhsNum !== rhsNum;
    } else {
      const l = String(cellVal ?? '').toLowerCase();
      const r = rhs.toLowerCase();
      if (op === '=') return l === r;
      if (op === '<>') return l !== r;
    }
    return false;
  }
  if (typeof cellVal === 'number' && !isNaN(Number(critStr)) && critStr !== '') {
    return cellVal === Number(critStr);
  }
  return String(cellVal ?? '').toLowerCase() === critStr.toLowerCase();
}

export function evaluateWorkbook(sheets: Sheet[]): Record<string, Record<string, EvaluatedCell>> {
  const sheetById = new Map<string, Sheet>();
  const sheetByName = new Map<string, Sheet>();
  for (const s of sheets) {
    sheetById.set(s.id, s);
    sheetByName.set(s.name.toLowerCase(), s);
  }

  const cache = new Map<string, RawValue>();
  const errors = new Map<string, string>();
  const visiting = new Set<string>();

  function getCellValue(sheetId: string, row: number, col: number): RawValue {
    const globalKey = `${sheetId}|${row},${col}`;
    if (errors.has(globalKey)) {
      throw new FormulaError(errors.get(globalKey)!);
    }
    if (cache.has(globalKey)) {
      return cache.get(globalKey)!;
    }
    if (visiting.has(globalKey)) {
      throw new FormulaError('#CIRC!');
    }

    const sheet = sheetById.get(sheetId);
    if (!sheet) throw new FormulaError('#REF!');
    const cell = sheet.cells[cellKey(row, col)];
    if (!cell || cell.raw === '') {
      cache.set(globalKey, null);
      return null;
    }

    const raw = cell.raw;
    if (!raw.startsWith('=')) {
      let val: RawValue = raw;
      const upper = raw.trim().toUpperCase();
      if (upper === 'TRUE') val = true;
      else if (upper === 'FALSE') val = false;
      else {
        const cleaned = raw.trim().replace(/,/g, '');
        if (cleaned !== '' && /^-?\d+(\.\d+)?$/.test(cleaned)) {
          val = Number(cleaned);
        } else if (/^-?\d+(\.\d+)?%$/.test(cleaned)) {
          val = Number(cleaned.slice(0, -1)) / 100;
        }
      }
      cache.set(globalKey, val);
      return val;
    }

    visiting.add(globalKey);
    try {
      const tokens = tokenize(raw.slice(1));
      const val = toScalar(parseExpression(tokens, sheetId));
      cache.set(globalKey, val);
      return val;
    } catch (err) {
      const code = err instanceof FormulaError ? err.code : '#ERROR!';
      errors.set(globalKey, code);
      throw new FormulaError(code);
    } finally {
      visiting.delete(globalKey);
    }
  }

  function resolveSheetId(sheetName: string | undefined, currentSheetId: string): string {
    if (!sheetName) return currentSheetId;
    const target = sheetByName.get(sheetName.toLowerCase());
    if (!target) throw new FormulaError('#REF!');
    return target.id;
  }

  function parseExpression(tokens: Token[], currentSheetId: string): EvalResult {
    let pos = 0;

    function peek(): Token {
      return tokens[pos] || { type: 'eof', value: '' };
    }

    function consume(): Token {
      return tokens[pos++];
    }

    function parseComparison(): EvalResult {
      let left = parseConcat();
      while (peek().type === 'op' && ['=', '<>', '<', '<=', '>', '>='].includes(peek().value)) {
        const op = consume().value;
        const right = parseConcat();
        const l = toScalar(left);
        const r = toScalar(right);
        const lNum = typeof l === 'number' ? l : (l === null || l === '' ? 0 : Number(l));
        const rNum = typeof r === 'number' ? r : (r === null || r === '' ? 0 : Number(r));
        const numeric = !isNaN(lNum) && !isNaN(rNum) && typeof l !== 'boolean' && typeof r !== 'boolean';

        if (op === '=') {
          left = numeric ? lNum === rNum : String(l ?? '').toLowerCase() === String(r ?? '').toLowerCase();
        } else if (op === '<>') {
          left = numeric ? lNum !== rNum : String(l ?? '').toLowerCase() !== String(r ?? '').toLowerCase();
        } else if (op === '<') {
          left = numeric ? lNum < rNum : String(l ?? '') < String(r ?? '');
        } else if (op === '<=') {
          left = numeric ? lNum <= rNum : String(l ?? '') <= String(r ?? '');
        } else if (op === '>') {
          left = numeric ? lNum > rNum : String(l ?? '') > String(r ?? '');
        } else if (op === '>=') {
          left = numeric ? lNum >= rNum : String(l ?? '') >= String(r ?? '');
        }
      }
      return left;
    }

    function parseConcat(): EvalResult {
      let left = parseAddSub();
      while (peek().type === 'op' && peek().value === '&') {
        consume();
        const right = parseAddSub();
        left = String(toScalar(left) ?? '') + String(toScalar(right) ?? '');
      }
      return left;
    }

    function parseAddSub(): EvalResult {
      let left = parseMulDiv();
      while (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMulDiv();
        const l = toNumber(toScalar(left));
        const r = toNumber(toScalar(right));
        left = op === '+' ? l + r : l - r;
      }
      return left;
    }

    function parseMulDiv(): EvalResult {
      let left = parsePower();
      while (peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parsePower();
        const l = toNumber(toScalar(left));
        const r = toNumber(toScalar(right));
        if (op === '/') {
          if (r === 0) throw new FormulaError('#DIV/0!');
          left = l / r;
        } else {
          left = l * r;
        }
      }
      return left;
    }

    function parsePower(): EvalResult {
      let left = parseUnary();
      while (peek().type === 'op' && peek().value === '^') {
        consume();
        const right = parseUnary();
        left = Math.pow(toNumber(toScalar(left)), toNumber(toScalar(right)));
      }
      return left;
    }

    function parseUnary(): EvalResult {
      if (peek().type === 'op' && peek().value === '-') {
        consume();
        return -toNumber(toScalar(parseUnary()));
      }
      if (peek().type === 'op' && peek().value === '+') {
        consume();
        return toNumber(toScalar(parseUnary()));
      }
      let val = parsePrimary();
      if (peek().type === 'op' && peek().value === '%') {
        consume();
        val = toNumber(toScalar(val)) / 100;
      }
      return val;
    }

    function parsePrimary(): EvalResult {
      const tok = peek();

      if (tok.type === 'number') {
        consume();
        return Number(tok.value);
      }

      if (tok.type === 'string') {
        consume();
        return tok.value;
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseComparison();
        if (peek().type !== 'rparen') throw new FormulaError('#ERROR!');
        consume();
        return val;
      }

      if (tok.type === 'ident') {
        consume();
        const upper = tok.value.toUpperCase();

        // Function call
        if (peek().type === 'lparen') {
          consume();
          // Special handling for IFERROR to catch errors during argument evaluation
          if (upper === 'IFERROR') {
            let firstVal: EvalResult = null;
            let hasError = false;
            try {
              firstVal = parseComparison();
            } catch {
              hasError = true;
              // Skip remaining tokens until comma or rparen at depth 0
              let depth = 0;
              while (peek().type !== 'eof') {
                if (peek().type === 'lparen') depth++;
                else if (peek().type === 'rparen') {
                  if (depth === 0) break;
                  depth--;
                } else if (peek().type === 'comma' && depth === 0) {
                  break;
                }
                consume();
              }
            }
            let fallback: EvalResult = '';
            if (peek().type === 'comma') {
              consume();
              fallback = parseComparison();
            }
            if (peek().type === 'rparen') consume();
            return hasError ? fallback : firstVal;
          }

          const args: EvalResult[] = [];
          if (peek().type !== 'rparen') {
            args.push(parseComparison());
            while (peek().type === 'comma') {
              consume();
              args.push(parseComparison());
            }
          }
          if (peek().type !== 'rparen') throw new FormulaError('#ERROR!');
          consume();
          return evalFunction(upper, args);
        }

        if (upper === 'TRUE') return true;
        if (upper === 'FALSE') return false;

        // Cell or Range reference
        const startRef = parseA1(tok.value);
        if (!startRef) throw new FormulaError('#NAME?');
        const targetSheetId = resolveSheetId(startRef.sheetName, currentSheetId);

        if (peek().type === 'colon') {
          consume();
          const endTok = consume();
          if (endTok.type !== 'ident') throw new FormulaError('#REF!');
          const endRef = parseA1(endTok.value);
          if (!endRef) throw new FormulaError('#REF!');

          const r1 = Math.min(startRef.row, endRef.row);
          const r2 = Math.max(startRef.row, endRef.row);
          const c1 = Math.min(startRef.col, endRef.col);
          const c2 = Math.max(startRef.col, endRef.col);

          const matrix: MatrixValue = [];
          for (let r = r1; r <= r2; r++) {
            const rowVals: RawValue[] = [];
            for (let c = c1; c <= c2; c++) {
              rowVals.push(getCellValue(targetSheetId, r, c));
            }
            matrix.push(rowVals);
          }
          return matrix;
        }

        return getCellValue(targetSheetId, startRef.row, startRef.col);
      }

      throw new FormulaError('#ERROR!');
    }

    const result = parseComparison();
    return result;
  }

  function evalFunction(name: string, args: EvalResult[]): EvalResult {
    switch (name) {
      case 'SUM':
        return extractNumbers(args).reduce((a, b) => a + b, 0);
      case 'AVERAGE':
      case 'AVG': {
        const nums = extractNumbers(args);
        if (nums.length === 0) throw new FormulaError('#DIV/0!');
        return nums.reduce((a, b) => a + b, 0) / nums.length;
      }
      case 'COUNT':
        return extractNumbers(args).length;
      case 'COUNTA':
        return flatten(args).filter((v) => v !== null && v !== '').length;
      case 'COUNTBLANK':
        return flatten(args).filter((v) => v === null || v === '').length;
      case 'MIN': {
        const nums = extractNumbers(args);
        return nums.length ? Math.min(...nums) : 0;
      }
      case 'MAX': {
        const nums = extractNumbers(args);
        return nums.length ? Math.max(...nums) : 0;
      }
      case 'MEDIAN': {
        const nums = extractNumbers(args).sort((a, b) => a - b);
        if (!nums.length) throw new FormulaError('#NUM!');
        const mid = Math.floor(nums.length / 2);
        return nums.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      }
      case 'STDEV': {
        const nums = extractNumbers(args);
        if (nums.length < 2) throw new FormulaError('#DIV/0!');
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const variance = nums.reduce((acc, n) => acc + (n - mean) ** 2, 0) / (nums.length - 1);
        return Math.sqrt(variance);
      }
      case 'PRODUCT': {
        const nums = extractNumbers(args);
        return nums.length ? nums.reduce((a, b) => a * b, 1) : 0;
      }
      case 'COUNTIF': {
        if (args.length < 2) throw new FormulaError('#N/A');
        const range = flatten([args[0]]);
        const crit = toScalar(args[1]);
        return range.filter((v) => matchCriteria(v, crit)).length;
      }
      case 'COUNTIFS': {
        if (args.length < 2 || args.length % 2 !== 0) throw new FormulaError('#N/A');
        const ranges: RawValue[][] = [];
        const crits: RawValue[] = [];
        for (let i = 0; i < args.length; i += 2) {
          ranges.push(flatten([args[i]]));
          crits.push(toScalar(args[i + 1]));
        }
        const len = ranges[0].length;
        let count = 0;
        for (let idx = 0; idx < len; idx++) {
          if (ranges.every((r, ri) => matchCriteria(r[idx], crits[ri]))) count++;
        }
        return count;
      }
      case 'SUMIF': {
        if (args.length < 2) throw new FormulaError('#N/A');
        const range = flatten([args[0]]);
        const crit = toScalar(args[1]);
        const sumRange = args[2] ? flatten([args[2]]) : range;
        let total = 0;
        for (let i = 0; i < range.length; i++) {
          if (matchCriteria(range[i], crit)) {
            const v = sumRange[i];
            if (typeof v === 'number') total += v;
            else if (typeof v === 'string' && !isNaN(Number(v)) && v.trim() !== '') total += Number(v);
          }
        }
        return total;
      }
      case 'SUMIFS': {
        if (args.length < 3 || args.length % 2 === 0) throw new FormulaError('#N/A');
        const sumRange = flatten([args[0]]);
        const ranges: RawValue[][] = [];
        const crits: RawValue[] = [];
        for (let i = 1; i < args.length; i += 2) {
          ranges.push(flatten([args[i]]));
          crits.push(toScalar(args[i + 1]));
        }
        let total = 0;
        for (let idx = 0; idx < sumRange.length; idx++) {
          if (ranges.every((r, ri) => matchCriteria(r[idx], crits[ri]))) {
            const v = sumRange[idx];
            if (typeof v === 'number') total += v;
            else if (typeof v === 'string' && !isNaN(Number(v)) && v.trim() !== '') total += Number(v);
          }
        }
        return total;
      }
      case 'AVERAGEIF': {
        if (args.length < 2) throw new FormulaError('#N/A');
        const range = flatten([args[0]]);
        const crit = toScalar(args[1]);
        const avgRange = args[2] ? flatten([args[2]]) : range;
        let total = 0;
        let cnt = 0;
        for (let i = 0; i < range.length; i++) {
          if (matchCriteria(range[i], crit)) {
            const v = avgRange[i];
            const n = typeof v === 'number' ? v : Number(v);
            if (v !== null && v !== '' && !isNaN(n)) {
              total += n;
              cnt++;
            }
          }
        }
        if (cnt === 0) throw new FormulaError('#DIV/0!');
        return total / cnt;
      }
      case 'RANK': {
        const val = toNumber(toScalar(args[0] ?? 0));
        const nums = extractNumbers([args[1] ?? []]);
        const asc = Boolean(toScalar(args[2] ?? false));
        const sorted = [...nums].sort((a, b) => (asc ? a - b : b - a));
        const idx = sorted.indexOf(val);
        if (idx === -1) throw new FormulaError('#N/A');
        return idx + 1;
      }
      case 'LARGE': {
        const nums = extractNumbers([args[0] ?? []]).sort((a, b) => b - a);
        const k = Math.floor(toNumber(toScalar(args[1] ?? 1)));
        if (k < 1 || k > nums.length) throw new FormulaError('#NUM!');
        return nums[k - 1];
      }
      case 'SMALL': {
        const nums = extractNumbers([args[0] ?? []]).sort((a, b) => a - b);
        const k = Math.floor(toNumber(toScalar(args[1] ?? 1)));
        if (k < 1 || k > nums.length) throw new FormulaError('#NUM!');
        return nums[k - 1];
      }
      case 'PMT': {
        const rate = toNumber(toScalar(args[0] ?? 0));
        const nper = toNumber(toScalar(args[1] ?? 1));
        const pv = toNumber(toScalar(args[2] ?? 0));
        if (nper === 0) throw new FormulaError('#DIV/0!');
        if (rate === 0) return -pv / nper;
        return (-pv * rate * Math.pow(1 + rate, nper)) / (Math.pow(1 + rate, nper) - 1);
      }
      case 'XLOOKUP': {
        if (args.length < 3) throw new FormulaError('#N/A');
        const key = toScalar(args[0]);
        const lookup = flatten([args[1]]);
        const ret = flatten([args[2]]);
        const notFound = args[3] !== undefined ? toScalar(args[3]) : null;
        const idx = lookup.findIndex(
          (v) => String(v ?? '').toLowerCase() === String(key ?? '').toLowerCase()
        );
        if (idx === -1) {
          if (args[3] !== undefined) return notFound;
          throw new FormulaError('#N/A');
        }
        return ret[idx] ?? '';
      }
      case 'ROUND': {
        const num = toNumber(toScalar(args[0] ?? 0));
        const digits = toNumber(toScalar(args[1] ?? 0));
        const factor = Math.pow(10, digits);
        return Math.round(num * factor) / factor;
      }
      case 'ROUNDUP': {
        const num = toNumber(toScalar(args[0] ?? 0));
        const digits = toNumber(toScalar(args[1] ?? 0));
        const factor = Math.pow(10, digits);
        return (num >= 0 ? Math.ceil(num * factor) : Math.floor(num * factor)) / factor;
      }
      case 'ROUNDDOWN': {
        const num = toNumber(toScalar(args[0] ?? 0));
        const digits = toNumber(toScalar(args[1] ?? 0));
        const factor = Math.pow(10, digits);
        return Math.trunc(num * factor) / factor;
      }
      case 'ABS':
        return Math.abs(toNumber(toScalar(args[0] ?? 0)));
      case 'SQRT': {
        const n = toNumber(toScalar(args[0] ?? 0));
        if (n < 0) throw new FormulaError('#NUM!');
        return Math.sqrt(n);
      }
      case 'POWER':
        return Math.pow(toNumber(toScalar(args[0] ?? 0)), toNumber(toScalar(args[1] ?? 1)));
      case 'MOD': {
        const a = toNumber(toScalar(args[0] ?? 0));
        const b = toNumber(toScalar(args[1] ?? 1));
        if (b === 0) throw new FormulaError('#DIV/0!');
        return ((a % b) + b) % b;
      }
      case 'INT':
        return Math.floor(toNumber(toScalar(args[0] ?? 0)));
      case 'PI':
        return Math.PI;
      case 'RAND':
        return Math.random();
      case 'RANDBETWEEN': {
        const lo = Math.ceil(toNumber(toScalar(args[0] ?? 0)));
        const hi = Math.floor(toNumber(toScalar(args[1] ?? 1)));
        return Math.floor(Math.random() * (hi - lo + 1)) + lo;
      }
      case 'IF': {
        const cond = Boolean(toScalar(args[0] ?? false));
        return cond ? (args[1] ?? true) : (args[2] ?? false);
      }
      case 'IFS': {
        for (let i = 0; i < args.length; i += 2) {
          if (Boolean(toScalar(args[i]))) return args[i + 1] ?? '';
        }
        throw new FormulaError('#N/A');
      }
      case 'AND':
        return flatten(args).every((v) => Boolean(v));
      case 'OR':
        return flatten(args).some((v) => Boolean(v));
      case 'NOT':
        return !Boolean(toScalar(args[0] ?? false));
      case 'ISBLANK': {
        const v = toScalar(args[0] ?? null);
        return v === null || v === '';
      }
      case 'ISNUMBER':
        return typeof toScalar(args[0] ?? null) === 'number';
      case 'ISTEXT':
        return typeof toScalar(args[0] ?? null) === 'string';
      case 'VLOOKUP': {
        if (args.length < 3) throw new FormulaError('#N/A');
        const key = toScalar(args[0]);
        const table = args[1];
        const colIdx = Math.floor(toNumber(toScalar(args[2]))) - 1;
        if (!Array.isArray(table) || colIdx < 0) throw new FormulaError('#REF!');
        for (const row of table) {
          if (String(row[0] ?? '').toLowerCase() === String(key ?? '').toLowerCase()) {
            if (colIdx >= row.length) throw new FormulaError('#REF!');
            return row[colIdx] ?? '';
          }
        }
        throw new FormulaError('#N/A');
      }
      case 'HLOOKUP': {
        if (args.length < 3) throw new FormulaError('#N/A');
        const key = toScalar(args[0]);
        const table = args[1];
        const rowIdx = Math.floor(toNumber(toScalar(args[2]))) - 1;
        if (!Array.isArray(table) || rowIdx < 0 || rowIdx >= table.length) throw new FormulaError('#REF!');
        const firstRow = table[0] || [];
        for (let c = 0; c < firstRow.length; c++) {
          if (String(firstRow[c] ?? '').toLowerCase() === String(key ?? '').toLowerCase()) {
            return table[rowIdx][c] ?? '';
          }
        }
        throw new FormulaError('#N/A');
      }
      case 'INDEX': {
        const matrix = args[0];
        const r = Math.floor(toNumber(toScalar(args[1] ?? 1))) - 1;
        const c = Math.floor(toNumber(toScalar(args[2] ?? 1))) - 1;
        if (!Array.isArray(matrix) || r < 0 || r >= matrix.length || c < 0 || c >= (matrix[r]?.length ?? 0)) {
          throw new FormulaError('#REF!');
        }
        return matrix[r][c] ?? '';
      }
      case 'MATCH': {
        const key = toScalar(args[0]);
        const range = flatten([args[1] ?? []]);
        const idx = range.findIndex((v) => String(v ?? '').toLowerCase() === String(key ?? '').toLowerCase());
        if (idx === -1) throw new FormulaError('#N/A');
        return idx + 1;
      }
      case 'CONCAT':
      case 'CONCATENATE':
        return flatten(args).map((v) => String(v ?? '')).join('');
      case 'LEFT': {
        const s = String(toScalar(args[0] ?? '') ?? '');
        const n = toNumber(toScalar(args[1] ?? 1));
        return s.slice(0, Math.max(0, n));
      }
      case 'RIGHT': {
        const s = String(toScalar(args[0] ?? '') ?? '');
        const n = toNumber(toScalar(args[1] ?? 1));
        return n <= 0 ? '' : s.slice(-n);
      }
      case 'MID': {
        const s = String(toScalar(args[0] ?? '') ?? '');
        const start = Math.max(1, toNumber(toScalar(args[1] ?? 1))) - 1;
        const len = Math.max(0, toNumber(toScalar(args[2] ?? 0)));
        return s.slice(start, start + len);
      }
      case 'LEN':
        return String(toScalar(args[0] ?? '') ?? '').length;
      case 'UPPER':
        return String(toScalar(args[0] ?? '') ?? '').toUpperCase();
      case 'LOWER':
        return String(toScalar(args[0] ?? '') ?? '').toLowerCase();
      case 'TRIM':
        return String(toScalar(args[0] ?? '') ?? '').trim().replace(/\s+/g, ' ');
      case 'SUBSTITUTE': {
        const s = String(toScalar(args[0] ?? '') ?? '');
        const oldStr = String(toScalar(args[1] ?? '') ?? '');
        const newStr = String(toScalar(args[2] ?? '') ?? '');
        return oldStr ? s.split(oldStr).join(newStr) : s;
      }
      case 'FIND': {
        const needle = String(toScalar(args[0] ?? '') ?? '');
        const haystack = String(toScalar(args[1] ?? '') ?? '');
        const idx = haystack.indexOf(needle);
        if (idx === -1) throw new FormulaError('#VALUE!');
        return idx + 1;
      }
      case 'TODAY':
        return new Date().toISOString().slice(0, 10);
      case 'NOW': {
        const d = new Date();
        return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
      }
      case 'YEAR': {
        const d = new Date(String(toScalar(args[0] ?? '')));
        if (isNaN(d.getTime())) throw new FormulaError('#VALUE!');
        return d.getFullYear();
      }
      case 'MONTH': {
        const d = new Date(String(toScalar(args[0] ?? '')));
        if (isNaN(d.getTime())) throw new FormulaError('#VALUE!');
        return d.getMonth() + 1;
      }
      case 'DAY': {
        const d = new Date(String(toScalar(args[0] ?? '')));
        if (isNaN(d.getTime())) throw new FormulaError('#VALUE!');
        return d.getDate();
      }
      default:
        throw new FormulaError('#NAME?');
    }
  }

  const output: Record<string, Record<string, EvaluatedCell>> = {};
  for (const sheet of sheets) {
    const sheetMap: Record<string, EvaluatedCell> = {};
    for (const [key, cell] of Object.entries(sheet.cells)) {
      const [r, c] = key.split(',').map(Number);
      try {
        const val = getCellValue(sheet.id, r, c);
        sheetMap[key] = {
          value: val,
          display: formatCellValue(val, cell.style),
        };
      } catch (err) {
        const code = err instanceof FormulaError ? err.code : '#ERROR!';
        sheetMap[key] = {
          value: code,
          display: code,
          error: code,
        };
      }
    }
    output[sheet.id] = sheetMap;
  }

  return output;
}
