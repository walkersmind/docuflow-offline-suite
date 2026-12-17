import React, { useState } from 'react';
import {
  Undo2,
  Redo2,
  Printer,
  PaintRoller,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  WrapText,
  Merge,
  Grid,
  BarChart3,
  Filter,
  Sparkles,
  MessageSquarePlus,
  ListChecks,
  Baseline,
  PaintBucket,
  Percent,
  CheckSquare,
  Link2,
  Sigma,
} from 'lucide-react';
import { BorderConfig, CellStyle, NumberFormatType } from '../types/sheet';

const COLOR_PALETTE = [
  '#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#ffffff',
  '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff',
  '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3',
  '#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8',
  '#0f9d58', '#137333', '#1a73e8', '#1967d2', '#d93025', '#f9ab00', '#9334e6', '#e6f4ea',
];

interface ToolbarProps {
  activeStyle?: CellStyle;
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  formatPainterActive: boolean;
  hasFilter: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onPrint: () => void;
  onToggleFormatPainter: () => void;
  onZoomChange: (z: number) => void;
  onStyleChange: (patch: Partial<CellStyle>) => void;
  onBorderChange: (borders: BorderConfig | undefined) => void;
  onToggleMerge: () => void;
  onInsertChart: () => void;
  onToggleFilter: () => void;
  onOpenConditional: () => void;
  onOpenValidation: () => void;
  onOpenNote: () => void;
  onAdjustDecimals: (delta: number) => void;
  onAutoSum: () => void;
  onToggleCheckbox: () => void;
  onInsertLink: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeStyle,
  canUndo,
  canRedo,
  zoom,
  formatPainterActive,
  hasFilter,
  onUndo,
  onRedo,
  onPrint,
  onToggleFormatPainter,
  onZoomChange,
  onStyleChange,
  onBorderChange,
  onToggleMerge,
  onInsertChart,
  onToggleFilter,
  onOpenConditional,
  onOpenValidation,
  onOpenNote,
  onAdjustDecimals,
  onAutoSum,
  onToggleCheckbox,
  onInsertLink,
}) => {
  const [popover, setPopover] = useState<{
    type: 'textColor' | 'fillColor' | 'borders';
    x: number;
    y: number;
  } | null>(null);

  const openPop = (e: React.MouseEvent, type: 'textColor' | 'fillColor' | 'borders') => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPopover((prev) =>
      prev?.type === type
        ? null
        : { type, x: Math.min(window.innerWidth - 235, rect.left), y: rect.bottom + 6 }
    );
  };

  return (
    <>
      <div className="toolbar-wrap">
        <button className="icon-btn" onClick={onUndo} disabled={!canUndo} title="실행 취소 (Ctrl/Cmd+Z)">
          <Undo2 size={15} />
        </button>
        <button className="icon-btn" onClick={onRedo} disabled={!canRedo} title="다시 실행 (Ctrl/Cmd+Y)">
          <Redo2 size={15} />
        </button>
        <button className="icon-btn" onClick={onPrint} title="인쇄 (Ctrl/Cmd+P)">
          <Printer size={15} />
        </button>
        <button
          className={`icon-btn ${formatPainterActive ? 'active' : ''}`}
          onClick={onToggleFormatPainter}
          title="서식 복사"
        >
          <PaintRoller size={15} />
        </button>

        <div className="toolbar-divider" />

        <select
          className="toolbar-select"
          value={zoom}
          onChange={(e) => onZoomChange(Number(e.target.value))}
          title="확대/축소"
        >
          {[50, 75, 90, 100, 125, 150].map((z) => (
            <option key={z} value={z}>
              {z}%
            </option>
          ))}
        </select>

        <div className="toolbar-divider" />

        <button
          className={`icon-btn ${activeStyle?.numberFormat === 'currency_krw' ? 'active' : ''}`}
          onClick={() => onStyleChange({ numberFormat: 'currency_krw' })}
          title="원화 통화 서식 (₩)"
          style={{ fontWeight: 600, fontSize: 13 }}
        >
          ₩
        </button>
        <button
          className={`icon-btn ${activeStyle?.numberFormat === 'percent' ? 'active' : ''}`}
          onClick={() => onStyleChange({ numberFormat: 'percent' })}
          title="백분율 서식 (%)"
        >
          <Percent size={14} />
        </button>
        <button
          className="icon-btn"
          onClick={() => onAdjustDecimals(-1)}
          title="소수 자릿수 줄이기"
          style={{ fontSize: 11, fontWeight: 600 }}
        >
          .0
        </button>
        <button
          className="icon-btn"
          onClick={() => onAdjustDecimals(1)}
          title="소수 자릿수 늘리기"
          style={{ fontSize: 11, fontWeight: 600 }}
        >
          .00
        </button>

        <select
          className="toolbar-select"
          value={activeStyle?.numberFormat || 'auto'}
          onChange={(e) => onStyleChange({ numberFormat: e.target.value as NumberFormatType })}
          title="숫자 서식"
        >
          <option value="auto">자동</option>
          <option value="plain">일반 텍스트</option>
          <option value="comma">천 단위 (1,000)</option>
          <option value="number">숫자 (1,000.00)</option>
          <option value="currency_krw">통화 (₩)</option>
          <option value="currency_usd">통화 ($)</option>
          <option value="percent">백분율 (%)</option>
          <option value="date">날짜</option>
        </select>

        <div className="toolbar-divider" />

        <select
          className="toolbar-select"
          value={activeStyle?.fontFamily || ''}
          onChange={(e) => onStyleChange({ fontFamily: e.target.value || undefined })}
          title="글꼴"
          style={{ maxWidth: 100 }}
        >
          <option value="">기본 글꼴</option>
          <option value="'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif">고딕</option>
          <option value="Georgia, 'Times New Roman', serif">명조/Serif</option>
          <option value="ui-monospace, Menlo, Consolas, monospace">고정폭 (Mono)</option>
        </select>

        <select
          className="toolbar-select"
          value={activeStyle?.fontSize || 13}
          onChange={(e) => onStyleChange({ fontSize: Number(e.target.value) })}
          title="글꼴 크기"
        >
          {[10, 11, 12, 13, 14, 16, 18, 20, 24, 28].map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </select>

        <div className="toolbar-divider" />

        <button
          className={`icon-btn ${activeStyle?.bold ? 'active' : ''}`}
          onClick={() => onStyleChange({ bold: !activeStyle?.bold })}
          title="굵게 (Ctrl/Cmd+B)"
        >
          <Bold size={15} />
        </button>
        <button
          className={`icon-btn ${activeStyle?.italic ? 'active' : ''}`}
          onClick={() => onStyleChange({ italic: !activeStyle?.italic })}
          title="기울임꼴 (Ctrl/Cmd+I)"
        >
          <Italic size={15} />
        </button>
        <button
          className={`icon-btn ${activeStyle?.underline ? 'active' : ''}`}
          onClick={() => onStyleChange({ underline: !activeStyle?.underline })}
          title="밑줄 (Ctrl/Cmd+U)"
        >
          <Underline size={15} />
        </button>
        <button
          className={`icon-btn ${activeStyle?.strikethrough ? 'active' : ''}`}
          onClick={() => onStyleChange({ strikethrough: !activeStyle?.strikethrough })}
          title="취소선"
        >
          <Strikethrough size={15} />
        </button>

        <button
          className="icon-btn"
          onClick={(e) => openPop(e, 'textColor')}
          title="텍스트 색상"
          style={{ borderBottom: `3px solid ${activeStyle?.color || 'var(--text-primary)'}` }}
        >
          <Baseline size={14} />
        </button>
        <button
          className="icon-btn"
          onClick={(e) => openPop(e, 'fillColor')}
          title="채우기 색상"
          style={{
            borderBottom: `3px solid ${activeStyle?.backgroundColor || 'transparent'}`,
          }}
        >
          <PaintBucket size={14} />
        </button>

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={(e) => openPop(e, 'borders')} title="테두리">
          <Grid size={15} />
        </button>
        <button className="icon-btn" onClick={onToggleMerge} title="셀 병합 / 병합 해제">
          <Merge size={15} />
        </button>

        <div className="toolbar-divider" />

        <button
          className={`icon-btn ${activeStyle?.align === 'left' ? 'active' : ''}`}
          onClick={() => onStyleChange({ align: 'left' })}
          title="왼쪽 맞춤"
        >
          <AlignLeft size={15} />
        </button>
        <button
          className={`icon-btn ${activeStyle?.align === 'center' ? 'active' : ''}`}
          onClick={() => onStyleChange({ align: 'center' })}
          title="가운데 맞춤"
        >
          <AlignCenter size={15} />
        </button>
        <button
          className={`icon-btn ${activeStyle?.align === 'right' ? 'active' : ''}`}
          onClick={() => onStyleChange({ align: 'right' })}
          title="오른쪽 맞춤"
        >
          <AlignRight size={15} />
        </button>
        <button
          className={`icon-btn ${activeStyle?.wrap === 'wrap' ? 'active' : ''}`}
          onClick={() =>
            onStyleChange({ wrap: activeStyle?.wrap === 'wrap' ? 'overflow' : 'wrap' })
          }
          title="텍스트 줄바꿈"
        >
          <WrapText size={15} />
        </button>

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={onAutoSum} title="자동 합계 (Σ SUM)">
          <Sigma size={15} />
        </button>
        <button className="icon-btn" onClick={onToggleCheckbox} title="체크박스 삽입 / 해제">
          <CheckSquare size={15} />
        </button>
        <button className="icon-btn" onClick={onInsertLink} title="하이퍼링크 삽입 (⌘K)">
          <Link2 size={15} />
        </button>
        <button className="icon-btn" onClick={onInsertChart} title="선택 범위로 차트 삽입">
          <BarChart3 size={15} />
        </button>
        <button
          className={`icon-btn ${hasFilter ? 'active' : ''}`}
          onClick={onToggleFilter}
          title="필터 만들기 / 해제"
        >
          <Filter size={15} />
        </button>
        <button className="icon-btn" onClick={onOpenConditional} title="조건부 서식">
          <Sparkles size={15} />
        </button>
        <button className="icon-btn" onClick={onOpenValidation} title="데이터 확인 (드롭다운)">
          <ListChecks size={15} />
        </button>
        <button className="icon-btn" onClick={onOpenNote} title="메모 삽입">
          <MessageSquarePlus size={15} />
        </button>
      </div>

      {/* Color / Border Popover */}
      {popover && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 105 }}
            onClick={() => setPopover(null)}
          />
          <div className="color-palette-popover" style={{ left: popover.x, top: popover.y }}>
            {popover.type === 'borders' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>테두리 스타일</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      onBorderChange({ top: true, right: true, bottom: true, left: true });
                      setPopover(null);
                    }}
                  >
                    모든 테두리
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      onBorderChange({ bottom: true });
                      setPopover(null);
                    }}
                  >
                    아래쪽 테두리
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      onBorderChange({ top: true, bottom: true });
                      setPopover(null);
                    }}
                  >
                    위/아래 테두리
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      onBorderChange(undefined);
                      setPopover(null);
                    }}
                  >
                    테두리 지우기
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    {popover.type === 'textColor' ? '텍스트 색상' : '채우기 색상'}
                  </span>
                  <button
                    style={{ fontSize: 11, color: 'var(--accent-blue)' }}
                    onClick={() => {
                      onStyleChange(
                        popover.type === 'textColor'
                          ? { color: undefined }
                          : { backgroundColor: undefined }
                      );
                      setPopover(null);
                    }}
                  >
                    초기화
                  </button>
                </div>
                <div className="color-swatch-grid">
                  {COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      className="color-swatch"
                      style={{ background: hex }}
                      title={hex}
                      onClick={() => {
                        onStyleChange(
                          popover.type === 'textColor' ? { color: hex } : { backgroundColor: hex }
                        );
                        setPopover(null);
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
};
