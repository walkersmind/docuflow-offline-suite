import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { ConditionalOperator, ConditionalRule, NormalizedRange } from '../types/sheet';
import { rangeToA1 } from '../engine/cellRef';

/* ==================== FIND & REPLACE MODAL ==================== */
export const FindReplaceModal: React.FC<{
  onClose: () => void;
  onFindNext: (query: string, matchCase: boolean) => number;
  onReplaceAll: (query: string, replacement: string, matchCase: boolean) => number;
}> = ({ onClose, onFindNext, onReplaceAll }) => {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [status, setStatus] = useState('');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>찾기 및 바꾸기</span>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <div className="form-field">
            <label>찾을 내용</label>
            <input
              className="form-input"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="검색할 텍스트 또는 숫자..."
            />
          </div>
          <div className="form-field">
            <label>바꿀 내용</label>
            <input
              className="form-input"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="새 텍스트..."
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={matchCase}
              onChange={(e) => setMatchCase(e.target.checked)}
            />
            대소문자 구분
          </label>
          {status && <div style={{ fontSize: 12, color: 'var(--accent-green)' }}>{status}</div>}
        </div>
        <div className="modal-footer">
          <button
            className="btn-secondary"
            onClick={() => {
              const count = onFindNext(query, matchCase);
              setStatus(count > 0 ? `${count}개 일치 항목 중 다음으로 이동` : '일치하는 셀이 없습니다.');
            }}
          >
            다음 찾기
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              const count = onReplaceAll(query, replacement, matchCase);
              setStatus(`${count}개 셀을 변경했습니다.`);
            }}
          >
            모두 바꾸기
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== CONDITIONAL FORMATTING MODAL ==================== */
export const ConditionalModal: React.FC<{
  range: NormalizedRange;
  rules: ConditionalRule[];
  onClose: () => void;
  onAddRule: (rule: Omit<ConditionalRule, 'id'>) => void;
  onDeleteRule: (id: string) => void;
}> = ({ range, rules, onClose, onAddRule, onDeleteRule }) => {
  const [operator, setOperator] = useState<ConditionalOperator>('gt');
  const [value1, setValue1] = useState('0');
  const [value2, setValue2] = useState('100');
  const [preset, setPreset] = useState<'green' | 'red' | 'blue' | 'yellow'>('green');

  const presets = {
    green: { bg: '#e6f4ea', text: '#137333' },
    red: { bg: '#fce8e6', text: '#c5221f' },
    blue: { bg: '#e8f0fe', text: '#1967d2' },
    yellow: { bg: '#fef7e0', text: '#b06000' },
  };

  const opLabel: Record<ConditionalOperator, string> = {
    gt: '보다 큼 (>)',
    lt: '보다 작음 (<)',
    eq: '같음 (=)',
    between: '사이 값',
    contains: '텍스트 포함',
    empty: '비어 있음',
    notEmpty: '비어 있지 않음',
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>조건부 서식 ({rangeToA1(range)})</span>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <div className="form-field">
            <label>조건</label>
            <select
              className="form-input"
              value={operator}
              onChange={(e) => setOperator(e.target.value as ConditionalOperator)}
            >
              {Object.entries(opLabel).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {operator !== 'empty' && operator !== 'notEmpty' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <div className="form-field" style={{ flex: 1 }}>
                <label>값</label>
                <input className="form-input" value={value1} onChange={(e) => setValue1(e.target.value)} />
              </div>
              {operator === 'between' && (
                <div className="form-field" style={{ flex: 1 }}>
                  <label>최대값</label>
                  <input className="form-input" value={value2} onChange={(e) => setValue2(e.target.value)} />
                </div>
              )}
            </div>
          )}

          <div className="form-field">
            <label>강조 스타일</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['green', 'red', 'blue', 'yellow'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPreset(p)}
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    borderRadius: 6,
                    background: presets[p].bg,
                    color: presets[p].text,
                    fontWeight: 700,
                    border: preset === p ? '2px solid var(--accent-blue)' : '1px solid var(--border-ui)',
                  }}
                >
                  Aa
                </button>
              ))}
            </div>
          </div>

          {rules.length > 0 && (
            <div className="form-field" style={{ marginTop: 6 }}>
              <label>적용된 규칙 ({rules.length})</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {rules.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: 6,
                      background: r.backgroundColor,
                      color: r.textColor,
                      fontSize: 12,
                    }}
                  >
                    <span>
                      {rangeToA1(r.range)} · {opLabel[r.operator]} {r.value1}
                    </span>
                    <button className="icon-btn" onClick={() => onDeleteRule(r.id)}>
                      <Trash2 size={13} color={r.textColor} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>닫기</button>
          <button
            className="btn-primary"
            onClick={() => {
              onAddRule({
                range,
                operator,
                value1,
                value2: operator === 'between' ? value2 : undefined,
                backgroundColor: presets[preset].bg,
                textColor: presets[preset].text,
                bold: true,
              });
            }}
          >
            규칙 추가
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== DATA VALIDATION MODAL ==================== */
export const ValidationModal: React.FC<{
  range: NormalizedRange;
  initialOptions: string[];
  onClose: () => void;
  onSave: (options: string[] | null) => void;
}> = ({ range, initialOptions, onClose, onSave }) => {
  const [text, setText] = useState(initialOptions.join(', '));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>데이터 확인 · 드롭다운 ({rangeToA1(range)})</span>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <div className="form-field">
            <label>항목 목록 (쉼표로 구분)</label>
            <input
              className="form-input"
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="예: 완료, 진행 중, 대기, 보류"
            />
          </div>
        </div>
        <div className="modal-footer">
          <button
            className="btn-secondary"
            onClick={() => {
              onSave(null);
              onClose();
            }}
          >
            규칙 삭제
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              const opts = text
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              onSave(opts.length ? opts : null);
              onClose();
            }}
          >
            적용
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== CELL NOTE MODAL ==================== */
export const NoteModal: React.FC<{
  initialNote: string;
  address: string;
  onClose: () => void;
  onSave: (note: string) => void;
}> = ({ initialNote, address, onClose, onSave }) => {
  const [note, setNote] = useState(initialNote);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>셀 메모 ({address})</span>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <textarea
            className="form-input"
            style={{ height: 110, padding: 10, resize: 'vertical' }}
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="이 셀에 남길 메모를 입력하세요..."
          />
        </div>
        <div className="modal-footer">
          <button
            className="btn-secondary"
            onClick={() => {
              onSave('');
              onClose();
            }}
          >
            메모 삭제
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              onSave(note.trim());
              onClose();
            }}
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== KEYBOARD SHORTCUTS MODAL ==================== */
export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const rows = [
    ['Cmd / Ctrl + Z', '실행 취소'],
    ['Cmd / Ctrl + Y (또는 Shift+Z)', '다시 실행'],
    ['Cmd / Ctrl + C / X / V', '복사 / 잘라내기 / 붙여넣기'],
    ['Cmd / Ctrl + Shift + V', '값만 붙여넣기'],
    ['Cmd / Ctrl + B / I / U', '굵게 / 기울임 / 밑줄'],
    ['Cmd / Ctrl + F / H', '찾기 및 바꾸기'],
    ['F2 또는 더블클릭', '셀 편집 시작'],
    ['Enter / Tab', '편집 완료 후 아래/오른쪽 이동'],
    ['Delete / Backspace', '선택 범위 내용 지우기'],
    ['Shift + 방향키 / 클릭', '선택 범위 확장'],
    ['우하단 파란 점 드래그', '자동 채우기 (수식/연속 숫자)'],
  ];
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>단축키 안내</span>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          {rows.map(([k, v]) => (
            <div
              key={k}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '6px 0',
                borderBottom: '1px solid var(--border-grid)',
                fontSize: 12.5,
              }}
            >
              <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-green)', fontWeight: 600 }}>
                {k}
              </code>
              <span>{v}</span>
            </div>
          ))}
        </div>
        <div className="modal-footer">
          <button className="btn-primary" onClick={onClose}>확인</button>
        </div>
      </div>
    </div>
  );
};
