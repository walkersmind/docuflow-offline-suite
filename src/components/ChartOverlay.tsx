import React, { useMemo, useRef } from 'react';
import { Trash2, BarChart2, TrendingUp, PieChart, Activity } from 'lucide-react';
import { ChartConfig, ChartType, EvaluatedCell } from '../types/sheet';
import { cellKey } from '../engine/cellRef';

interface ChartOverlayProps {
  chart: ChartConfig;
  evaluated: Record<string, EvaluatedCell>;
  onUpdate: (patch: Partial<ChartConfig>) => void;
  onDelete: () => void;
}

const CHART_COLORS = ['#1a73e8', '#0f9d58', '#f9ab00', '#ea4335', '#9334e6', '#00acc1'];

export const ChartOverlay: React.FC<ChartOverlayProps> = ({
  chart,
  evaluated,
  onUpdate,
  onDelete,
}) => {
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const { labels, series } = useMemo(() => {
    const { startRow, endRow, startCol, endCol } = chart.range;
    const rows = endRow - startRow + 1;
    const cols = endCol - startCol + 1;
    if (rows < 2 || cols < 2) {
      return { labels: [] as string[], series: [] as { name: string; values: number[] }[] };
    }

    const lbls: string[] = [];
    for (let r = startRow + 1; r <= endRow; r++) {
      lbls.push(evaluated[cellKey(r, startCol)]?.display || `${r + 1}`);
    }

    const sers: { name: string; values: number[] }[] = [];
    for (let c = startCol + 1; c <= endCol; c++) {
      const name = evaluated[cellKey(startRow, c)]?.display || `시리즈 ${c - startCol}`;
      const values: number[] = [];
      let hasNum = false;
      for (let r = startRow + 1; r <= endRow; r++) {
        const raw = evaluated[cellKey(r, c)]?.value;
        const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(/[₩$,%\s]/g, ''));
        if (!isNaN(n) && isFinite(n) && raw !== null && raw !== '') {
          hasNum = true;
          values.push(n);
        } else {
          values.push(0);
        }
      }
      if (hasNum) {
        sers.push({ name, values });
      }
    }
    return { labels: lbls, series: sers };
  }, [chart.range, evaluated]);

  const handleHeaderPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: chart.x,
      origY: chart.y,
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      onUpdate({
        x: Math.max(0, dragRef.current.origX + dx),
        y: Math.max(0, dragRef.current.origY + dy),
      });
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const renderSVG = () => {
    const W = chart.width - 20;
    const H = chart.height - 54;
    if (labels.length === 0 || series.length === 0) {
      return (
        <div style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'center' }}>
          차트를 그릴 숫자 데이터가 부족합니다.
        </div>
      );
    }

    if (chart.type === 'pie') {
      const vals = series[0].values.map((v) => Math.max(0, v));
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const cx = W * 0.36;
      const cy = H * 0.5;
      const r = Math.min(cx - 12, cy - 12, 82);
      let angle = -Math.PI / 2;

      return (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {vals.map((v, i) => {
            const slice = (v / total) * Math.PI * 2;
            const x1 = cx + r * Math.cos(angle);
            const y1 = cy + r * Math.sin(angle);
            angle += slice;
            const x2 = cx + r * Math.cos(angle);
            const y2 = cy + r * Math.sin(angle);
            const largeArc = slice > Math.PI ? 1 : 0;
            const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            return (
              <path
                key={i}
                d={d}
                fill={CHART_COLORS[i % CHART_COLORS.length]}
                stroke="var(--bg-surface)"
                strokeWidth={1.5}
              >
                <title>{`${labels[i]}: ${v.toLocaleString()} (${((v / total) * 100).toFixed(1)}%)`}</title>
              </path>
            );
          })}
          {/* Legend */}
          {labels.slice(0, 7).map((lbl, i) => (
            <g key={i} transform={`translate(${W * 0.68}, ${18 + i * 20})`}>
              <rect width={10} height={10} rx={2} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              <text x={15} y={9} fontSize={10.5} fill="var(--text-secondary)">
                {lbl.slice(0, 10)}
              </text>
            </g>
          ))}
        </svg>
      );
    }

    const padLeft = 52;
    const padRight = 14;
    const padTop = 22;
    const padBottom = 30;
    const plotW = Math.max(40, W - padLeft - padRight);
    const plotH = Math.max(40, H - padTop - padBottom);

    const allVals = series.flatMap((s) => s.values);
    const maxVal = Math.max(...allVals, 1);
    const minVal = Math.min(0, ...allVals);
    const span = maxVal - minVal || 1;

    const yFor = (v: number) => padTop + plotH - ((v - minVal) / span) * plotH;
    const groupW = plotW / labels.length;

    const formatAxis = (v: number) => {
      if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
      if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
      return String(Math.round(v));
    };

    return (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {/* Legend */}
        <g transform={`translate(${padLeft}, 6)`}>
          {series.map((s, si) => (
            <g key={si} transform={`translate(${si * 86}, 0)`}>
              <rect width={9} height={9} rx={2} fill={CHART_COLORS[si % CHART_COLORS.length]} />
              <text x={13} y={8} fontSize={10} fill="var(--text-secondary)">
                {s.name.slice(0, 9)}
              </text>
            </g>
          ))}
        </g>

        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const val = minVal + span * t;
          const y = yFor(val);
          return (
            <g key={idx}>
              <line x1={padLeft} y1={y} x2={padLeft + plotW} y2={y} stroke="var(--border-grid)" strokeDasharray="2 2" />
              <text x={padLeft - 6} y={y + 3} fontSize={9.5} textAnchor="end" fill="var(--text-muted)">
                {formatAxis(val)}
              </text>
            </g>
          );
        })}

        {/* Bar Chart */}
        {chart.type === 'bar' &&
          labels.map((lbl, li) => {
            const barW = Math.max(4, Math.min(28, (groupW - 10) / series.length));
            const startX = padLeft + li * groupW + (groupW - barW * series.length) / 2;
            return (
              <g key={li}>
                {series.map((s, si) => {
                  const v = s.values[li] ?? 0;
                  const y0 = yFor(0);
                  const yv = yFor(v);
                  const h = Math.abs(y0 - yv);
                  const y = Math.min(y0, yv);
                  return (
                    <rect
                      key={si}
                      x={startX + si * barW}
                      y={y}
                      width={barW - 1}
                      height={Math.max(1, h)}
                      rx={2}
                      fill={CHART_COLORS[si % CHART_COLORS.length]}
                    >
                      <title>{`${lbl} · ${s.name}: ${v.toLocaleString()}`}</title>
                    </rect>
                  );
                })}
                <text
                  x={padLeft + li * groupW + groupW / 2}
                  y={padTop + plotH + 16}
                  fontSize={10}
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                >
                  {lbl.slice(0, 7)}
                </text>
              </g>
            );
          })}

        {/* Line / Area Chart */}
        {(chart.type === 'line' || chart.type === 'area') && (
          <>
            {series.map((s, si) => {
              const pts = s.values.map((v, li) => ({
                x: padLeft + li * groupW + groupW / 2,
                y: yFor(v),
                v,
              }));
              const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${yFor(0)} L ${pts[0].x} ${yFor(0)} Z`;
              const color = CHART_COLORS[si % CHART_COLORS.length];
              return (
                <g key={si}>
                  {chart.type === 'area' && (
                    <path d={areaPath} fill={color} fillOpacity={0.18} />
                  )}
                  <path d={linePath} fill="none" stroke={color} strokeWidth={2.2} />
                  {pts.map((p, li) => (
                    <circle key={li} cx={p.x} cy={p.y} r={3.2} fill={color}>
                      <title>{`${labels[li]} · ${s.name}: ${p.v.toLocaleString()}`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
            {labels.map((lbl, li) => (
              <text
                key={li}
                x={padLeft + li * groupW + groupW / 2}
                y={padTop + plotH + 16}
                fontSize={10}
                textAnchor="middle"
                fill="var(--text-secondary)"
              >
                {lbl.slice(0, 7)}
              </text>
            ))}
          </>
        )}
      </svg>
    );
  };

  const types: { id: ChartType; icon: React.ReactNode; label: string }[] = [
    { id: 'bar', icon: <BarChart2 size={13} />, label: '막대' },
    { id: 'line', icon: <TrendingUp size={13} />, label: '꺾은선' },
    { id: 'area', icon: <Activity size={13} />, label: '영역' },
    { id: 'pie', icon: <PieChart size={13} />, label: '원형' },
  ];

  return (
    <div
      className="chart-overlay"
      style={{
        left: chart.x,
        top: chart.y,
        width: chart.width,
        height: chart.height,
      }}
    >
      <div className="chart-overlay-header" style={{ touchAction: 'none' }} onPointerDown={handleHeaderPointerDown}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {chart.title}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {types.map((t) => (
            <button
              key={t.id}
              className={`icon-btn ${chart.type === t.id ? 'active' : ''}`}
              style={{ width: 22, height: 22 }}
              title={`${t.label} 차트`}
              onClick={() => onUpdate({ type: t.id })}
            >
              {t.icon}
            </button>
          ))}
          <button
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            title="차트 삭제"
            onClick={onDelete}
          >
            <Trash2 size={13} color="var(--accent-red)" />
          </button>
        </div>
      </div>
      <div className="chart-overlay-body">{renderSVG()}</div>
    </div>
  );
};
