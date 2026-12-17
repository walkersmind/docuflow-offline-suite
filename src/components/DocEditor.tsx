import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileEdit,
  Star,
  Download,
  Printer,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Table,
  ImagePlus,
  Link2,
  Minus,
  RemoveFormatting,
  Moon,
  Sun,
  Check,
  WifiOff,
  PanelLeft,
  Search,
  X,
} from 'lucide-react';
import { RichDocument } from '../types/suite';

interface DocEditorProps {
  doc: RichDocument;
  isOnline: boolean;
  saveState: 'saved' | 'saving';
  darkMode: boolean;
  onToggleDark: () => void;
  onChangeDoc: (next: RichDocument) => void;
  onBackHome: () => void;
}

export const DocEditor: React.FC<DocEditorProps> = ({
  doc,
  isOnline,
  saveState,
  darkMode,
  onToggleDark,
  onChangeDoc,
  onBackHome,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [showOutline, setShowOutline] = useState(() => window.innerWidth > 960);
  const [zoom, setZoom] = useState(100);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 2200);
  };

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== doc.contentHtml) {
      editorRef.current.innerHTML = doc.contentHtml;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  // Cmd/Ctrl+F opens in-doc Find & Replace
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowFind(true);
      } else if (e.key === 'Escape' && showFind) {
        setShowFind(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showFind]);

  const syncContent = () => {
    if (!editorRef.current) return;
    onChangeDoc({ ...doc, contentHtml: editorRef.current.innerHTML });
  };

  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    syncContent();
  };

  const insertChecklist = () => {
    exec(
      'insertHTML',
      '<div style="display:flex;align-items:center;gap:8px;margin:4px 0;"><input type="checkbox" style="width:15px;height:15px;accent-color:#1a73e8;" /><span>할 일 항목</span></div><p><br/></p>'
    );
  };

  const insertTable = () => {
    const html = `
      <table>
        <thead>
          <tr>
            <th>항목 1</th>
            <th>항목 2</th>
            <th>비고</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>내용</td>
            <td>내용</td>
            <td></td>
          </tr>
          <tr>
            <td>내용</td>
            <td>내용</td>
            <td></td>
          </tr>
        </tbody>
      </table><p><br/></p>
    `;
    exec('insertHTML', html);
  };

  const handleInsertImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        exec(
          'insertHTML',
          `<img src="${reader.result}" style="max-width:100%; border-radius:6px; margin:8px 0;" /><p><br/></p>`
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleInsertLink = () => {
    const url = prompt('연결할 URL을 입력하세요:', 'https://');
    if (url && url.trim()) {
      exec('createLink', /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`);
    }
  };

  const handleReplaceAll = () => {
    if (!findQuery || !editorRef.current) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
    let count = 0;
    let node: Node | null;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && regex.test(node.nodeValue)) {
        const matches = node.nodeValue.match(regex);
        count += matches ? matches.length : 0;
        node.nodeValue = node.nodeValue.replace(regex, replaceText);
      }
    }
    syncContent();
    showToast(count > 0 ? `${count}곳을 변경했습니다.` : '일치하는 텍스트가 없습니다.');
  };

  // Document Outline (H1 / H2 / H3)
  const outlineItems = useMemo(() => {
    const tmp = document.createElement('div');
    tmp.innerHTML = doc.contentHtml;
    const headings: { level: number; text: string; idx: number }[] = [];
    tmp.querySelectorAll('h1, h2, h3').forEach((el, idx) => {
      const text = (el.textContent || '').trim();
      if (text) {
        headings.push({ level: Number(el.tagName[1]), text, idx });
      }
    });
    return headings;
  }, [doc.contentHtml]);

  const jumpToHeading = (idx: number) => {
    const list = editorRef.current?.querySelectorAll('h1, h2, h3');
    const target = list?.[idx];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const stats = useMemo(() => {
    const tmp = document.createElement('div');
    tmp.innerHTML = doc.contentHtml;
    const text = tmp.innerText || tmp.textContent || '';
    const charsWithSpace = text.length;
    const charsNoSpace = text.replace(/\s+/g, '').length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return { charsWithSpace, charsNoSpace, words };
  }, [doc.contentHtml]);

  const downloadFile = (content: string, mime: string, ext: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.title}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${doc.title}.${ext} 저장됨`);
  };

  const exportWordDoc = () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>${doc.title}</title>
      <style>body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;line-height:1.6;}table{border-collapse:collapse;width:100%;}td,th{border:1px solid #ccc;padding:6px;}</style>
      </head><body>${doc.contentHtml}</body></html>
    `;
    downloadFile('\uFEFF' + html, 'application/msword;charset=utf-8', 'doc');
  };

  const exportMarkdown = () => {
    const tmp = document.createElement('div');
    tmp.innerHTML = doc.contentHtml;
    const lines: string[] = [];
    tmp.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent?.trim();
        if (t) lines.push(t);
        return;
      }
      const el = node as HTMLElement;
      const tag = el.tagName?.toLowerCase();
      const text = el.innerText?.trim() || '';
      if (!text && tag !== 'hr') return;
      if (tag === 'h1') lines.push(`# ${text}\n`);
      else if (tag === 'h2') lines.push(`## ${text}\n`);
      else if (tag === 'h3') lines.push(`### ${text}\n`);
      else if (tag === 'blockquote') lines.push(`> ${text}\n`);
      else if (tag === 'hr') lines.push(`---\n`);
      else if (tag === 'ul') {
        el.querySelectorAll('li').forEach((li) => lines.push(`- ${li.innerText.trim()}`));
        lines.push('');
      } else if (tag === 'ol') {
        el.querySelectorAll('li').forEach((li, i) => lines.push(`${i + 1}. ${li.innerText.trim()}`));
        lines.push('');
      } else {
        lines.push(`${text}\n`);
      }
    });
    downloadFile(lines.join('\n').trim() + '\n', 'text/markdown;charset=utf-8', 'md');
  };

  const exportPlainText = () => {
    const tmp = document.createElement('div');
    tmp.innerHTML = doc.contentHtml;
    downloadFile(tmp.innerText || '', 'text/plain;charset=utf-8', 'txt');
  };

  return (
    <div className="editor-shell">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleInsertImage(f);
          e.target.value = '';
        }}
      />

      {/* TOP BAR */}
      <header className="top-bar">
        <div className="top-bar-left">
          <button className="logo-btn" onClick={onBackHome} title="DocuFlow 홈으로">
            <FileEdit size={25} color="#1A73E8" />
          </button>
          <div className="title-menu-col">
            <div className="title-row">
              <input
                className="doc-title-input"
                value={doc.title}
                onChange={(e) => onChangeDoc({ ...doc, title: e.target.value })}
              />
              <button
                className="icon-btn"
                onClick={() => onChangeDoc({ ...doc, starred: !doc.starred })}
                title="중요 표시"
              >
                <Star
                  size={15}
                  color={doc.starred ? '#f9ab00' : 'var(--text-muted)'}
                  fill={doc.starred ? '#f9ab00' : 'none'}
                />
              </button>
              <span className={`save-badge ${isOnline ? 'saved' : 'offline'}`}>
                {isOnline ? <Check size={12} /> : <WifiOff size={12} />}
                <span>{saveState === 'saving' ? '저장 중...' : '오프라인 저장됨'}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="top-bar-right" style={{ position: 'relative' }}>
          <button
            className="btn-primary"
            style={{ background: '#1A73E8' }}
            onClick={() => setExportMenuOpen((v) => !v)}
          >
            <Download size={14} />
            내보내기
          </button>
          {exportMenuOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 95 }} onClick={() => setExportMenuOpen(false)} />
              <div className="dropdown-menu" style={{ right: 12, top: 46 }}>
                <button className="dropdown-item" onClick={() => { setExportMenuOpen(false); exportWordDoc(); }}>
                  Word 문서 (.doc)
                </button>
                <button className="dropdown-item" onClick={() => { setExportMenuOpen(false); exportMarkdown(); }}>
                  Markdown (.md)
                </button>
                <button className="dropdown-item" onClick={() => { setExportMenuOpen(false); downloadFile(doc.contentHtml, 'text/html;charset=utf-8', 'html'); }}>
                  웹 문서 (.html)
                </button>
                <button className="dropdown-item" onClick={() => { setExportMenuOpen(false); exportPlainText(); }}>
                  일반 텍스트 (.txt)
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setExportMenuOpen(false); window.print(); }}>
                  PDF로 인쇄 / 저장
                </button>
              </div>
            </>
          )}
          <button className="icon-btn" onClick={() => window.print()} title="인쇄 / PDF 저장">
            <Printer size={16} />
          </button>
          <button className="icon-btn" onClick={onToggleDark} title="다크 모드">
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* DOC FORMATTING TOOLBAR */}
      <div className="toolbar-wrap">
        <button
          className={`icon-btn ${showOutline ? 'active' : ''}`}
          onClick={() => setShowOutline((s) => !s)}
          title="문서 개요(목차) 토글"
        >
          <PanelLeft size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('undo')} title="실행 취소">
          <Undo2 size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('redo')} title="다시 실행">
          <Redo2 size={15} />
        </button>

        <div className="toolbar-divider" />

        <select
          className="toolbar-select"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          title="확대/축소"
        >
          {[75, 90, 100, 115, 125, 150].map((z) => (
            <option key={z} value={z}>{z}%</option>
          ))}
        </select>

        <select
          className="toolbar-select"
          defaultValue="p"
          onChange={(e) => exec('formatBlock', e.target.value)}
          title="문단 스타일"
        >
          <option value="p">본문</option>
          <option value="h1">제목 1</option>
          <option value="h2">제목 2</option>
          <option value="h3">제목 3</option>
        </select>

        <select
          className="toolbar-select"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) exec('fontName', e.target.value);
          }}
          title="글꼴"
          style={{ maxWidth: 94 }}
        >
          <option value="">기본 글꼴</option>
          <option value="'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif">고딕</option>
          <option value="Georgia, 'Times New Roman', serif">명조/Serif</option>
          <option value="ui-monospace, Menlo, Consolas, monospace">고정폭</option>
        </select>

        <select
          className="toolbar-select"
          defaultValue="3"
          onChange={(e) => exec('fontSize', e.target.value)}
          title="글자 크기"
        >
          <option value="2">작게</option>
          <option value="3">보통</option>
          <option value="4">조금 크게</option>
          <option value="5">크게</option>
          <option value="6">아주 크게</option>
        </select>

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={() => exec('bold')} title="굵게 (⌘B)">
          <Bold size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('italic')} title="기울임 (⌘I)">
          <Italic size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('underline')} title="밑줄 (⌘U)">
          <Underline size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('strikeThrough')} title="취소선">
          <Strikethrough size={15} />
        </button>

        <input
          type="color"
          defaultValue="#1f1f1f"
          title="텍스트 색상"
          onChange={(e) => exec('foreColor', e.target.value)}
          style={{ width: 24, height: 24, border: 'none', background: 'transparent', cursor: 'pointer' }}
        />
        <input
          type="color"
          defaultValue="#fff59d"
          title="형광펜 배경색"
          onChange={(e) => exec('hiliteColor', e.target.value)}
          style={{ width: 24, height: 24, border: 'none', background: 'transparent', cursor: 'pointer' }}
        />

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={() => exec('justifyLeft')} title="왼쪽 정렬">
          <AlignLeft size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('justifyCenter')} title="가운데 정렬">
          <AlignCenter size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('justifyRight')} title="오른쪽 정렬">
          <AlignRight size={15} />
        </button>

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={insertChecklist} title="체크리스트 삽입">
          <ListTodo size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('insertUnorderedList')} title="글머리 기호">
          <List size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('insertOrderedList')} title="번호 매기기">
          <ListOrdered size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('formatBlock', 'blockquote')} title="인용구">
          <Quote size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('insertHorizontalRule')} title="구분선 삽입">
          <Minus size={15} />
        </button>

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={insertTable} title="표 삽입">
          <Table size={15} />
        </button>
        <button className="icon-btn" onClick={() => imageInputRef.current?.click()} title="이미지 삽입">
          <ImagePlus size={15} />
        </button>
        <button className="icon-btn" onClick={handleInsertLink} title="링크 삽입">
          <Link2 size={15} />
        </button>
        <button className="icon-btn" onClick={() => exec('removeFormat')} title="서식 지우기">
          <RemoveFormatting size={15} />
        </button>
        <button
          className={`icon-btn ${showFind ? 'active' : ''}`}
          onClick={() => setShowFind((s) => !s)}
          title="찾기 및 바꾸기 (⌘F)"
        >
          <Search size={15} />
        </button>
      </div>

      {/* FIND & REPLACE BAR */}
      {showFind && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 14px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-ui)',
            flexWrap: 'wrap',
          }}
        >
          <input
            className="form-input"
            style={{ height: 28, width: 170 }}
            autoFocus
            placeholder="찾을 내용..."
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
          />
          <input
            className="form-input"
            style={{ height: 28, width: 170 }}
            placeholder="바꿀 내용..."
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
          />
          <button className="btn-primary" style={{ padding: '4px 12px', background: '#1A73E8' }} onClick={handleReplaceAll}>
            모두 바꾸기
          </button>
          <button className="icon-btn" onClick={() => setShowFind(false)} title="닫기">
            <X size={15} />
          </button>
        </div>
      )}

      {/* MAIN DOCS WORKSPACE (OUTLINE + A4 PAGE) */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {showOutline && (
          <aside
            style={{
              width: 210,
              background: 'var(--bg-header)',
              borderRight: '1px solid var(--border-ui)',
              padding: 14,
              overflowY: 'auto',
              flexShrink: 0,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
              문서 개요
            </div>
            {outlineItems.length === 0 ? (
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                제목 1~3 스타일을 사용하면 자동으로 목차가 표시됩니다.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {outlineItems.map((item) => (
                  <button
                    key={item.idx}
                    onClick={() => jumpToHeading(item.idx)}
                    style={{
                      textAlign: 'left',
                      padding: '5px 8px',
                      paddingLeft: item.level === 1 ? 8 : item.level === 2 ? 18 : 28,
                      borderRadius: 6,
                      fontSize: item.level === 1 ? 12.5 : 12,
                      fontWeight: item.level === 1 ? 600 : 400,
                      color: 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    className="dropdown-item"
                  >
                    {item.text}
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}

        <div className="doc-viewport">
          <div
            ref={editorRef}
            className="doc-page"
            style={{
              transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
              transformOrigin: 'top center',
            }}
            contentEditable
            suppressContentEditableWarning
            onInput={syncContent}
            spellCheck={false}
          />
        </div>
      </div>

      {/* BOTTOM WORD COUNT BAR */}
      <footer className="bottom-bar">
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          DocuFlow Docs · 오프라인 문서 편집기
        </span>
        <div className="status-stats" style={{ display: 'flex' }}>
          <span>단어 <strong>{stats.words}</strong></span>
          <span>공백 포함 <strong>{stats.charsWithSpace}자</strong></span>
          <span>공백 제외 <strong>{stats.charsNoSpace}자</strong></span>
        </div>
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
