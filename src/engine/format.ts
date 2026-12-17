import { CellStyle } from '../types/sheet';

export function formatCellValue(
  value: string | number | boolean | null,
  style?: CellStyle
): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';

  const fmt = style?.numberFormat || 'auto';
  if (fmt === 'plain') return String(value);

  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== '' && !isNaN(Number(value))
      ? Number(value)
      : null;

  if (num === null || !isFinite(num)) {
    return String(value);
  }

  const decimals = style?.decimals;

  switch (fmt) {
    case 'currency_krw': {
      const d = decimals ?? 0;
      return (
        '₩' +
        num.toLocaleString('ko-KR', {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        })
      );
    }
    case 'currency_usd': {
      const d = decimals ?? 2;
      return (
        '$' +
        num.toLocaleString('en-US', {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        })
      );
    }
    case 'percent': {
      const d = decimals ?? 1;
      return `${(num * 100).toFixed(d)}%`;
    }
    case 'comma': {
      const d = decimals ?? 0;
      return num.toLocaleString('ko-KR', {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
    }
    case 'number': {
      const d = decimals ?? 2;
      return num.toLocaleString('ko-KR', {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
    }
    case 'date': {
      const date = new Date(num);
      if (!isNaN(date.getTime()) && num > 100000000) {
        return date.toISOString().slice(0, 10);
      }
      return String(value);
    }
    case 'auto':
    default: {
      if (decimals !== undefined) {
        return num.toLocaleString('ko-KR', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        });
      }
      // Keep clean floating point display without ugly 0.30000000000000004
      const rounded = Number(num.toPrecision(12));
      return String(rounded);
    }
  }
}
