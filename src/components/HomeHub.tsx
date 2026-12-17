import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FileEdit,
  Plus,
  Search,
  Star,
  Trash2,
  Copy,
  Upload,
  Moon,
  Sun,
  Wifi,
  WifiOff,
  BarChart3,
  Wallet,
  CalendarCheck,
  Smartphone,
  ImagePlus,
  BookOpen,
  X,
  Layers,
} from 'lucide-react';
import { Workbook } from '../types/sheet';
import { PdfDocumentRecord, RichDocument } from '../types/suite';

type FilterTab = 'all' | 'sheet' | 'pdf' | 'doc' | 'starred';

interface HomeHubProps {
  workbooks: Workbook[];
  pdfs: PdfDocumentRecord[];
  docs: RichDocument[];
  isOnline: boolean;
  darkMode: boolean;
  canInstallPWA: boolean;
  onToggleDark: () => void;
  onInstallPWA: () => void;
  onOpenWorkbook: (wb: Workbook) => void;
  onOpenPdf: (pdf: PdfDocumentRecord) => void;
  onOpenDoc: (doc: RichDocument) => void;
  onCreateBlankSheet: () => void;
  onCreateSheetTemplate: (kind: 'budget' | 'sales' | 'project') => void;
  onCreateBlankDoc: () => void;
  onCreateDocTemplate: (kind: 'meeting' | 'report') => void;
  onCreateSamplePdf: () => void;
  onCreatePdfFromImages: (files: FileList) => void;
  onDeleteItem: (kind: 'sheet' | 'pdf' | 'doc', id: string) => void;
  onDuplicateWorkbook: (wb: Workbook) => void;
  onToggleStar: (kind: 'sheet' | 'pdf' | 'doc', id: string) => void;
  onImportAnyFile: (file: File) => void;
}

export const HomeHub: React.FC<HomeHubProps> = ({
  workbooks,
  pdfs,
  docs,
  isOnline,
  darkMode,
  canInstallPWA,
  onToggleDark,
  onInstallPWA,
  onOpenWorkbook,
  onOpenPdf,
  onOpenDoc,
  onCreateBlankSheet,
  onCreateSheetTemplate,
  onCreateBlankDoc,
  onCreateDocTemplate,
  onCreateSamplePdf,
  onCreatePdfFromImages,
  onDeleteItem,
  onDuplicateWorkbook,
  onToggleStar,
  onImportAnyFile,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<FilterTab>('all');
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const anyFileInputRef = useRef<HTMLInputElement>(null);
  const imgToPdfInputRef = useRef<HTMLInputElement>(null);

  const unifiedItems = useMemo(() => {
    const items: {
      kind: 'sheet' | 'pdf' | 'doc';
      id: string;
      title: string;
      starred?: boolean;
      updatedAt: number;
      subtitle: string;
      raw: Workbook | PdfDocumentRecord | RichDocument;
    }[] = [
      ...workbooks.map((w) => ({
        kind: 'sheet' as const,
        id: w.id,
        title: w.title,
        starred: w.starred,
        updatedAt: w.updatedAt,
        subtitle: `시트 ${w.sheets.length}개`,
        raw: w,
      })),
      ...pdfs.map((p) => ({
        kind: 'pdf' as const,
        id: p.id,
        title: p.title,
        starred: p.starred,
        updatedAt: p.updatedAt,
        subtitle: `${p.pageCount}페이지 · 주석 ${p.strokes.length + p.textNotes.length + p.stamps.length}개`,
        raw: p,
      })),
      ...docs.map((d) => ({
        kind: 'doc' as const,
        id: d.id,
        title: d.title,
        starred: d.starred,
        updatedAt: d.updatedAt,
        subtitle: '리치 문서',
        raw: d,
      })),
    ];

    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (tab === 'starred' && !item.starred) return false;
        if (tab !== 'all' && tab !== 'starred' && item.kind !== tab) return false;
        if (q && !item.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [workbooks, pdfs, docs, query, tab]);

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <div className="home-container">
      <input
        ref={anyFileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.pdf,.txt,.md,.html,.json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportAnyFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={imgToPdfInputRef}
        type="file"
        accept="image/png,image/jpeg"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onCreatePdfFromImages(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <header className="home-header">
        <div className="home-brand">
          <Layers size={26} color="#0F9D58" />
          <span>DocuFlow</span>
          <span className="home-brand-badge">3-in-1 오프라인</span>
        </div>

        <div className="home-search">
          <Search size={16} color="var(--text-secondary)" />
          <input
            type="text"
            placeholder="스프레드시트, PDF, 문서 검색..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="home-header-actions">
          <span className={`save-badge ${isOnline ? 'saved' : 'offline'}`}>
            {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            <span>{isOnline ? '로컬 저장 준비됨' : '오프라인 모드'}</span>
          </span>

          <button
            className="btn-primary"
            onClick={() => (canInstallPWA ? onInstallPWA() : setShowInstallGuide(true))}
          >
            <Smartphone size={14} />
            앱 설치
          </button>

          <button
            className="btn-secondary"
            onClick={() => anyFileInputRef.current?.click()}
            title="Excel, CSV, PDF, TXT, MD, JSON 열기"
          >
            <Upload size={14} />
            파일 열기
          </button>

          <button className="icon-btn" onClick={onToggleDark} title="다크 모드">
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* QUICK START & TEMPLATES */}
      <section className="home-templates-band">
        <div className="home-inner">
          <div className="home-section-title">
            <span>새 문서 시작하기 (Sheets · PDF · Docs)</span>
          </div>
          <div className="template-grid">
            <button className="template-card" onClick={onCreateBlankSheet}>
              <div className="template-preview" style={{ background: 'var(--accent-green-soft)' }}>
                <FileSpreadsheet size={34} color="#0F9D58" />
              </div>
              <div className="template-meta">
                <div className="template-title">새 스프레드시트</div>
                <div className="template-desc">수식 · 차트 · 필터 · Excel</div>
              </div>
            </button>

            <button className="template-card" onClick={() => anyFileInputRef.current?.click()}>
              <div className="template-preview" style={{ background: 'rgba(217, 48, 37, 0.12)' }}>
                <FileText size={34} color="#D93025" />
              </div>
              <div className="template-meta">
                <div className="template-title">PDF 열기 / 편집</div>
                <div className="template-desc">주석 · 전자서명 · 병합/분할</div>
              </div>
            </button>

            <button className="template-card" onClick={onCreateBlankDoc}>
              <div className="template-preview" style={{ background: 'var(--accent-blue-soft)' }}>
                <FileEdit size={34} color="#1A73E8" />
              </div>
              <div className="template-meta">
                <div className="template-title">새 문서 (Docs)</div>
                <div className="template-desc">리치 텍스트 · 표 · Word 저장</div>
              </div>
            </button>

            <button className="template-card" onClick={() => imgToPdfInputRef.current?.click()}>
              <div className="template-preview" style={{ background: 'rgba(249, 171, 0, 0.14)' }}>
                <ImagePlus size={34} color="#b06000" />
              </div>
              <div className="template-meta">
                <div className="template-title">이미지 → PDF 변환</div>
                <div className="template-desc">사진/스캔을 PDF로 묶기</div>
              </div>
            </button>

            <button className="template-card" onClick={() => onCreateSheetTemplate('budget')}>
              <div className="template-preview">
                <Wallet size={30} color="#0F9D58" />
              </div>
              <div className="template-meta">
                <div className="template-title">월간 가계부 (시트)</div>
                <div className="template-desc">SUM · IF · 차트 템플릿</div>
              </div>
            </button>

            <button className="template-card" onClick={() => onCreateSheetTemplate('sales')}>
              <div className="template-preview">
                <BarChart3 size={30} color="#1A73E8" />
              </div>
              <div className="template-meta">
                <div className="template-title">매출 대시보드 (시트)</div>
                <div className="template-desc">분기 집계 · 추이 그래프</div>
              </div>
            </button>

            <button className="template-card" onClick={() => onCreateDocTemplate('meeting')}>
              <div className="template-preview">
                <BookOpen size={30} color="#1A73E8" />
              </div>
              <div className="template-meta">
                <div className="template-title">주간 회의록 (문서)</div>
                <div className="template-desc">안건 · 액션 아이템 표</div>
              </div>
            </button>

            <button className="template-card" onClick={onCreateSamplePdf}>
              <div className="template-preview">
                <CalendarCheck size={30} color="#D93025" />
              </div>
              <div className="template-meta">
                <div className="template-title">샘플 계약서 (PDF)</div>
                <div className="template-desc">서명/주석 바로 체험하기</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* UNIFIED RECENT OFFLINE FILES */}
      <section className="home-files-section">
        <div className="home-inner">
          <div className="home-section-title" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="suite-filter-pills">
              {([
                ['all', `전체 (${workbooks.length + pdfs.length + docs.length})`],
                ['sheet', `스프레드시트 (${workbooks.length})`],
                ['pdf', `PDF (${pdfs.length})`],
                ['doc', `문서 (${docs.length})`],
                ['starred', '★ 중요'],
              ] as [FilterTab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  className={`suite-pill ${tab === id ? 'active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {unifiedItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary)' }}>
              <Plus size={36} style={{ opacity: 0.35, marginBottom: 8 }} />
              <p>표시할 오프라인 문서가 없습니다. 위에서 새 문서를 만들어 보세요.</p>
            </div>
          ) : (
            <div className="file-grid">
              {unifiedItems.map((item) => (
                <div
                  key={`${item.kind}_${item.id}`}
                  className="file-card"
                  onClick={() => {
                    if (item.kind === 'sheet') onOpenWorkbook(item.raw as Workbook);
                    else if (item.kind === 'pdf') onOpenPdf(item.raw as PdfDocumentRecord);
                    else onOpenDoc(item.raw as RichDocument);
                  }}
                >
                  <div className="file-card-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      {item.kind === 'sheet' && <FileSpreadsheet size={20} color="#0F9D58" style={{ flexShrink: 0 }} />}
                      {item.kind === 'pdf' && <FileText size={20} color="#D93025" style={{ flexShrink: 0 }} />}
                      {item.kind === 'doc' && <FileEdit size={20} color="#1A73E8" style={{ flexShrink: 0 }} />}
                      <div className="file-card-title">{item.title}</div>
                    </div>
                    <button
                      className="icon-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStar(item.kind, item.id);
                      }}
                      title="중요 표시"
                    >
                      <Star
                        size={15}
                        color={item.starred ? '#f9ab00' : 'var(--text-muted)'}
                        fill={item.starred ? '#f9ab00' : 'none'}
                      />
                    </button>
                  </div>

                  <div className="file-card-meta">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`type-badge ${item.kind}`}>
                        {item.kind === 'sheet' ? 'SHEET' : item.kind === 'pdf' ? 'PDF' : 'DOCS'}
                      </span>
                      <span>{item.subtitle}</span>
                    </div>
                    <div className="file-card-actions" onClick={(e) => e.stopPropagation()}>
                      {item.kind === 'sheet' && (
                        <button
                          className="icon-btn"
                          title="복제"
                          onClick={() => onDuplicateWorkbook(item.raw as Workbook)}
                        >
                          <Copy size={14} />
                        </button>
                      )}
                      <button
                        className="icon-btn"
                        title="삭제"
                        onClick={() => {
                          if (confirm(`"${item.title}" 문서를 삭제하시겠습니까?`)) {
                            onDeleteItem(item.kind, item.id);
                          }
                        }}
                      >
                        <Trash2 size={14} color="var(--accent-red)" />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    수정: {formatDate(item.updatedAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CROSS-DEVICE PWA INSTALL GUIDE MODAL */}
      {showInstallGuide && (
        <div className="modal-backdrop" onClick={() => setShowInstallGuide(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>모든 기기에서 오프라인 앱으로 설치하기</span>
              <button className="icon-btn" onClick={() => setShowInstallGuide(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ fontSize: 13, lineHeight: 1.6 }}>
              <div>
                <strong>iPhone / iPad (Safari)</strong>
                <p style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                  하단 <strong>공유 버튼(□↑)</strong> → <strong>홈 화면에 추가</strong>를 누르면 일반 앱처럼 전체 화면 + 오프라인으로 실행됩니다.
                </p>
              </div>
              <div>
                <strong>Android (Chrome / 삼성 인터넷)</strong>
                <p style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                  우측 상단 <strong>메뉴(⋮)</strong> → <strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong>를 선택하세요.
                </p>
              </div>
              <div>
                <strong>PC (macOS / Windows · Chrome / Edge)</strong>
                <p style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                  주소창 오른쪽의 <strong>앱 설치 아이콘(⊕)</strong>을 클릭하면 독립 데스크톱 앱으로 설치됩니다.
                </p>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-primary" onClick={() => setShowInstallGuide(false)}>
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
