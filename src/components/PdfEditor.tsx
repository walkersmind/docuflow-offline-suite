import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, degrees } from 'pdf-lib';
import {
  FileText,
  Star,
  Download,
  Printer,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  MousePointer2,
  PenTool,
  Highlighter,
  Type,
  Stamp,
  RotateCw,
  Trash2,
  FilePlus2,
  ImagePlus,
  Scissors,
  Undo2,
  Moon,
  Sun,
  Check,
  WifiOff,
  PanelLeft,
  X,
  Lock,
  Search,
  Maximize2,
} from 'lucide-react';
import {
  PdfAnnotationStroke,
  PdfDocumentRecord,
  PdfImageStamp,
  PdfTextAnnotation,
} from '../types/suite';
import { uid } from '../storage/templates';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Session-only in-memory password cache per PDF id (never persisted to disk)
const sessionPasswordCache = new Map<string, string>();

type PdfTool = 'view' | 'pen' | 'highlight' | 'text';

interface PdfEditorProps {
  pdf: PdfDocumentRecord;
  isOnline: boolean;
  saveState: 'saved' | 'saving';
  darkMode: boolean;
  onToggleDark: () => void;
  onChangePdf: (next: PdfDocumentRecord) => void;
  onBackHome: () => void;
}

/* ==================== LAZY-RENDERED PAGE THUMBNAIL ==================== */
const PdfPageThumbnail: React.FC<{
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  pageNumber: number;
  active: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onRotate: () => void;
  onDelete: () => void;
}> = React.memo(({ pdfDoc, pageNumber, active, canDelete, onSelect, onRotate, onDelete }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const renderedDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
        }
      },
      { rootMargin: '240px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !pdfDoc || !canvasRef.current) return;
    if (renderedDocRef.current === pdfDoc) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const baseVp = page.getViewport({ scale: 1 });
        const thumbW = 128;
        const scale = thumbW / baseVp.width;
        const vp = page.getViewport({ scale });

        const canvas = canvasRef.current;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(vp.width * dpr);
        canvas.height = Math.floor(vp.height * dpr);
        canvas.style.width = `${vp.width}px`;
        canvas.style.height = `${vp.height}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, canvas, viewport: vp });
        await renderTask.promise;
        if (!cancelled) renderedDocRef.current = pdfDoc;
      } catch {
        // Ignore cancelled thumbnail render
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [visible, pdfDoc, pageNumber]);

  return (
    <div
      ref={containerRef}
      onClick={onSelect}
      style={{
        padding: 8,
        borderRadius: 8,
        border: active ? '2px solid #D93025' : '1px solid var(--border-ui)',
        background: 'var(--bg-surface)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <div
        style={{
          width: 128,
          minHeight: 156,
          background: '#ffffff',
          border: '1px solid var(--border-grid)',
          borderRadius: 4,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <canvas ref={canvasRef} style={{ display: 'block', maxWidth: '100%' }} />
      </div>
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontWeight: active ? 700 : 500, fontSize: 11.5 }}>
          {pageNumber} 페이지
        </span>
        <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
          <button
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            title="회전"
            onClick={onRotate}
          >
            <RotateCw size={12} />
          </button>
          {canDelete && (
            <button
              className="icon-btn"
              style={{ width: 22, height: 22 }}
              title="삭제"
              onClick={onDelete}
            >
              <Trash2 size={12} color="var(--accent-red)" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export const PdfEditor: React.FC<PdfEditorProps> = ({
  pdf,
  isOnline,
  saveState,
  darkMode,
  onToggleDark,
  onChangePdf,
  onBackHome,
}) => {
  const [pdfDocProxy, setPdfDocProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [numPages, setNumPages] = useState(pdf.pageCount || 1);
  const [scale, setScale] = useState(1.2);
  const [tool, setTool] = useState<PdfTool>('view');
  const [penColor, setPenColor] = useState('#d93025');
  const [highlightColor, setHighlightColor] = useState('#fde047');
  const [showSidebar, setShowSidebar] = useState(() => window.innerWidth > 768);
  const [showSignModal, setShowSignModal] = useState(false);
  const [pageDims, setPageDims] = useState({ width: 595, height: 842 });
  const [toast, setToast] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // PDF text search state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [searchIdx, setSearchIdx] = useState(0);
  const [searching, setSearching] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);

  // In-app password modal state (prevents duplicate native prompt() calls!)
  const [passwordModal, setPasswordModal] = useState<{
    wrongPassword: boolean;
    resolve: (pw: string) => void;
  } | null>(null);
  const [passwordInput, setPasswordInput] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingStrokeRef = useRef<PdfAnnotationStroke | null>(null);
  const mergeInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 2500);
  }, []);

  useEffect(() => {
    setPageInput(String(pageNum));
  }, [pageNum]);

  // Load PDF bytes into PDF.js (guarded against React StrictMode double-invoke)
  useEffect(() => {
    let cancelled = false;
    const copy = new Uint8Array(pdf.data);
    const cachedPw = sessionPasswordCache.get(pdf.id);

    const loadingTask = pdfjsLib.getDocument({
      data: copy,
      password: cachedPw || undefined,
    });

    loadingTask.onPassword = (updatePassword: (pw: string) => void, reason: number) => {
      if (cancelled) return;
      if (reason === 2) {
        sessionPasswordCache.delete(pdf.id);
      }
      setPasswordInput('');
      setPasswordModal({
        wrongPassword: reason === 2,
        resolve: (pw: string) => {
          sessionPasswordCache.set(pdf.id, pw);
          setPasswordModal(null);
          updatePassword(pw);
        },
      });
    };

    (async () => {
      try {
        const doc = await loadingTask.promise;
        if (cancelled) return;
        setPasswordModal(null);
        setPdfDocProxy(doc);
        setNumPages(doc.numPages);
        setPageNum((p) => Math.min(Math.max(1, p), doc.numPages));
        if (pdf.pageCount !== doc.numPages) {
          onChangePdf({ ...pdf, pageCount: doc.numPages });
        }
      } catch (err) {
        if (cancelled) return;
        console.error('PDF load error:', err);
        showToast('PDF 파일을 열지 못했습니다. (비밀번호 또는 손상된 파일)');
      }
    })();

    return () => {
      cancelled = true;
      setPasswordModal(null);
      loadingTask.destroy().catch(() => {});
    };
    // Only reload when pdf.id or raw bytes change — NOT when annotations/pageCount change!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdf.id, pdf.data]);

  // Keyboard page navigation & Cmd/Ctrl+F search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowSearch(true);
        return;
      }
      if (e.key === 'Escape' && showSearch) {
        setShowSearch(false);
        return;
      }
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || passwordModal || showSignModal) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setPageNum((p) => Math.min(numPages, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setPageNum((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [numPages, passwordModal, showSignModal, showSearch]);

  const handleFitWidth = async () => {
    if (!pdfDocProxy || !viewportRef.current) return;
    const page = await pdfDocProxy.getPage(pageNum);
    const vp = page.getViewport({ scale: 1 });
    const availW = Math.max(280, viewportRef.current.clientWidth - 48);
    setScale(Math.max(0.5, Math.min(2.2, +(availW / vp.width).toFixed(2))));
  };

  const handleSearchPdf = async () => {
    if (!pdfDocProxy || !searchQuery.trim()) {
      setSearchMatches([]);
      return;
    }
    setSearching(true);
    const q = searchQuery.trim().toLowerCase();
    const matchedPages: number[] = [];
    for (let p = 1; p <= pdfDocProxy.numPages; p++) {
      const page = await pdfDocProxy.getPage(p);
      const tc = await page.getTextContent();
      const text = tc.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ')
        .toLowerCase();
      if (text.includes(q)) matchedPages.push(p);
    }
    setSearching(false);
    setSearchMatches(matchedPages);
    setSearchIdx(0);
    if (matchedPages.length > 0) {
      setPageNum(matchedPages[0]);
      showToast(`${matchedPages.length}개 페이지에서 검색 결과를 찾았습니다.`);
    } else {
      showToast('일치하는 텍스트를 찾지 못했습니다.');
    }
  };

  // Render current page to main canvas
  useEffect(() => {
    if (!pdfDocProxy || !canvasRef.current) return;
    let renderTask: pdfjsLib.RenderTask | null = null;
    let cancelled = false;

    (async () => {
      const page = await pdfDocProxy.getPage(pageNum);
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      setPageDims({ width: viewport.width, height: viewport.height });

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderTask = page.render({ canvasContext: ctx, canvas, viewport });
      try {
        await renderTask.promise;
      } catch {
        // Render cancelled on fast zoom/page switch
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDocProxy, pageNum, scale]);

  // Draw annotations onto overlay canvas
  const redrawOverlay = useCallback(
    (activeStroke?: PdfAnnotationStroke | null) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(pageDims.width * dpr);
      canvas.height = Math.floor(pageDims.height * dpr);
      canvas.style.width = `${pageDims.width}px`;
      canvas.style.height = `${pageDims.height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, pageDims.width, pageDims.height);

      const pageIdx = pageNum - 1;
      const strokes = pdf.strokes.filter((s) => s.pageIndex === pageIdx);
      if (activeStroke) strokes.push(activeStroke);

      for (const s of strokes) {
        if (s.points.length < 2) continue;
        ctx.save();
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.lineWidth * scale;
        ctx.globalAlpha = s.tool === 'highlight' ? 0.36 : 1;
        ctx.moveTo(s.points[0].x * pageDims.width, s.points[0].y * pageDims.height);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * pageDims.width, s.points[i].y * pageDims.height);
        }
        ctx.stroke();
        ctx.restore();
      }
    },
    [pageDims, pageNum, pdf.strokes, scale]
  );

  useEffect(() => {
    redrawOverlay();
  }, [redrawOverlay]);

  // Pointer drawing handlers (Mouse + Touch + Stylus)
  const getNormPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'view') return;
    e.preventDefault();
    const pt = getNormPos(e);

    if (tool === 'text') {
      const text = prompt('PDF에 추가할 텍스트를 입력하세요:');
      if (text && text.trim()) {
        const note: PdfTextAnnotation = {
          id: uid('ptxt'),
          pageIndex: pageNum - 1,
          x: pt.x,
          y: pt.y,
          text: text.trim(),
          color: penColor,
          fontSize: 15,
        };
        onChangePdf({ ...pdf, textNotes: [...pdf.textNotes, note] });
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    drawingStrokeRef.current = {
      id: uid('strk'),
      pageIndex: pageNum - 1,
      tool: tool === 'highlight' ? 'highlight' : 'pen',
      color: tool === 'highlight' ? highlightColor : penColor,
      lineWidth: tool === 'highlight' ? 16 : 2.8,
      points: [pt],
    };
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingStrokeRef.current) return;
    e.preventDefault();
    const pt = getNormPos(e);
    drawingStrokeRef.current.points.push(pt);
    redrawOverlay(drawingStrokeRef.current);
  };

  const handleOverlayPointerUp = () => {
    if (!drawingStrokeRef.current) return;
    const finished = drawingStrokeRef.current;
    drawingStrokeRef.current = null;
    if (finished.points.length >= 2) {
      onChangePdf({ ...pdf, strokes: [...pdf.strokes, finished] });
    }
  };

  const handleUndoAnnotation = () => {
    const pageIdx = pageNum - 1;
    const lastStrokeIdx = [...pdf.strokes].reverse().findIndex((s) => s.pageIndex === pageIdx);
    if (lastStrokeIdx !== -1) {
      const idx = pdf.strokes.length - 1 - lastStrokeIdx;
      onChangePdf({ ...pdf, strokes: pdf.strokes.filter((_, i) => i !== idx) });
      return;
    }
    const lastNoteIdx = [...pdf.textNotes].reverse().findIndex((n) => n.pageIndex === pageIdx);
    if (lastNoteIdx !== -1) {
      const idx = pdf.textNotes.length - 1 - lastNoteIdx;
      onChangePdf({ ...pdf, textNotes: pdf.textNotes.filter((_, i) => i !== idx) });
      return;
    }
    const lastStampIdx = [...pdf.stamps].reverse().findIndex((s) => s.pageIndex === pageIdx);
    if (lastStampIdx !== -1) {
      const idx = pdf.stamps.length - 1 - lastStampIdx;
      onChangePdf({ ...pdf, stamps: pdf.stamps.filter((_, i) => i !== idx) });
    }
  };

  const handleRotatePage = async (targetIdx = pageNum - 1) => {
    try {
      const doc = await PDFDocument.load(pdf.data, { ignoreEncryption: true });
      const page = doc.getPage(targetIdx);
      const cur = page.getRotation().angle;
      page.setRotation(degrees((cur + 90) % 360));
      const bytes = await doc.save();
      onChangePdf({ ...pdf, data: new Uint8Array(bytes) });
      showToast(`${targetIdx + 1}페이지를 90° 회전했습니다.`);
    } catch {
      showToast('보안 제한이 걸린 PDF는 회전할 수 없습니다.');
    }
  };

  const handleDeletePage = async (targetIdx = pageNum - 1) => {
    if (numPages <= 1) {
      showToast('최소 1페이지는 남겨야 합니다.');
      return;
    }
    if (!confirm(`${targetIdx + 1}페이지를 삭제하시겠습니까?`)) return;
    try {
      const doc = await PDFDocument.load(pdf.data, { ignoreEncryption: true });
      doc.removePage(targetIdx);
      const bytes = await doc.save();
      const remap = <T extends { pageIndex: number }>(arr: T[]) =>
        arr
          .filter((x) => x.pageIndex !== targetIdx)
          .map((x) => (x.pageIndex > targetIdx ? { ...x, pageIndex: x.pageIndex - 1 } : x));

      onChangePdf({
        ...pdf,
        data: new Uint8Array(bytes),
        pageCount: doc.getPageCount(),
        strokes: remap(pdf.strokes),
        textNotes: remap(pdf.textNotes),
        stamps: remap(pdf.stamps),
      });
      setPageNum((p) => Math.max(1, Math.min(p, doc.getPageCount())));
      showToast(`${targetIdx + 1}페이지를 삭제했습니다.`);
    } catch {
      showToast('보안 제한이 걸린 PDF는 페이지를 삭제할 수 없습니다.');
    }
  };

  const handleExtractPage = async () => {
    try {
      const src = await PDFDocument.load(pdf.data, { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const [copied] = await out.copyPages(src, [pageNum - 1]);
      out.addPage(copied);
      const bytes = await out.save();
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pdf.title.replace(/\.pdf$/i, '')}_p${pageNum}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`${pageNum}페이지를 별도 PDF로 추출했습니다.`);
    } catch {
      showToast('보안 제한이 걸린 PDF는 페이지를 추출할 수 없습니다.');
    }
  };

  const handleMergePdfFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const base = await PDFDocument.load(pdf.data, { ignoreEncryption: true });
      let added = 0;
      for (const file of Array.from(files)) {
        const buf = await file.arrayBuffer();
        const other = await PDFDocument.load(buf, { ignoreEncryption: true });
        const copied = await base.copyPages(other, other.getPageIndices());
        copied.forEach((p) => base.addPage(p));
        added += copied.length;
      }
      const bytes = await base.save();
      onChangePdf({
        ...pdf,
        data: new Uint8Array(bytes),
        pageCount: base.getPageCount(),
      });
      showToast(`PDF 병합 완료 (+${added}페이지 추가됨)`);
    } catch {
      showToast('PDF 병합 중 오류가 발생했습니다.');
    }
  };

  const handleAppendImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const doc = await PDFDocument.load(pdf.data, { ignoreEncryption: true });
      let added = 0;
      for (const file of Array.from(files)) {
        const buf = await file.arrayBuffer();
        const isPng = file.type.includes('png') || file.name.toLowerCase().endsWith('.png');
        const img = isPng ? await doc.embedPng(buf) : await doc.embedJpg(buf);
        const { width, height } = img.scale(1);
        const maxW = 595;
        const ratio = width > maxW ? maxW / width : 1;
        const pw = width * ratio;
        const ph = height * ratio;
        const page = doc.addPage([pw, ph]);
        page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
        added++;
      }
      const bytes = await doc.save();
      onChangePdf({
        ...pdf,
        data: new Uint8Array(bytes),
        pageCount: doc.getPageCount(),
      });
      setPageNum(doc.getPageCount());
      showToast(`이미지 ${added}장을 PDF 페이지로 추가했습니다.`);
    } catch {
      showToast('이미지 추가 실패 (JPG/PNG만 지원합니다)');
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const doc = await PDFDocument.load(pdf.data, { ignoreEncryption: true });
      const total = doc.getPageCount();

      for (let idx = 0; idx < total; idx++) {
        const pStrokes = pdf.strokes.filter((s) => s.pageIndex === idx);
        const pNotes = pdf.textNotes.filter((n) => n.pageIndex === idx);
        const pStamps = pdf.stamps.filter((s) => s.pageIndex === idx);
        if (pStrokes.length === 0 && pNotes.length === 0 && pStamps.length === 0) continue;

        const page = doc.getPage(idx);
        const { width, height } = page.getSize();

        if (pStrokes.length > 0 || pNotes.length > 0) {
          const c = document.createElement('canvas');
          const hi = 2;
          c.width = Math.round(width * hi);
          c.height = Math.round(height * hi);
          const ctx = c.getContext('2d')!;
          ctx.scale(hi, hi);

          for (const s of pStrokes) {
            if (s.points.length < 2) continue;
            ctx.save();
            ctx.beginPath();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = s.color;
            ctx.lineWidth = s.lineWidth;
            ctx.globalAlpha = s.tool === 'highlight' ? 0.36 : 1;
            ctx.moveTo(s.points[0].x * width, s.points[0].y * height);
            for (let i = 1; i < s.points.length; i++) {
              ctx.lineTo(s.points[i].x * width, s.points[i].y * height);
            }
            ctx.stroke();
            ctx.restore();
          }

          for (const n of pNotes) {
            ctx.save();
            ctx.fillStyle = n.color;
            ctx.font = `600 ${n.fontSize}px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
            ctx.fillText(n.text, n.x * width, n.y * height + n.fontSize);
            ctx.restore();
          }

          const pngUrl = c.toDataURL('image/png');
          const pngBytes = await fetch(pngUrl).then((r) => r.arrayBuffer());
          const pngImg = await doc.embedPng(pngBytes);
          page.drawImage(pngImg, { x: 0, y: 0, width, height });
        }

        for (const st of pStamps) {
          const pngBytes = await fetch(st.dataUrl).then((r) => r.arrayBuffer());
          const img = await doc.embedPng(pngBytes);
          const sw = st.width * width;
          const sh = st.height * height;
          page.drawImage(img, {
            x: st.x * width,
            y: height - st.y * height - sh,
            width: sw,
            height: sh,
          });
        }
      }

      const bytes = await doc.save();
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = pdf.title.endsWith('.pdf') ? pdf.title : `${pdf.title}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('편집된 PDF를 저장했습니다.');
    } catch (err) {
      console.error(err);
      showToast('PDF 저장 중 오류가 발생했습니다.');
    } finally {
      setExporting(false);
    }
  };

  const startDragStamp = (e: React.PointerEvent, stamp: PdfImageStamp) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = stamp.x;
    const origY = stamp.y;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / pageDims.width;
      const dy = (ev.clientY - startY) / pageDims.height;
      onChangePdf({
        ...pdf,
        stamps: pdf.stamps.map((s) =>
          s.id === stamp.id
            ? {
                ...s,
                x: Math.max(0, Math.min(1 - s.width, origX + dx)),
                y: Math.max(0, Math.min(1 - s.height, origY + dy)),
              }
            : s
        ),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const pageIdx = pageNum - 1;
  const pageNotes = pdf.textNotes.filter((n) => n.pageIndex === pageIdx);
  const pageStamps = pdf.stamps.filter((s) => s.pageIndex === pageIdx);

  return (
    <div className="editor-shell">
      <input
        ref={mergeInputRef}
        type="file"
        accept=".pdf"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          handleMergePdfFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          handleAppendImages(e.target.files);
          e.target.value = '';
        }}
      />

      {/* TOP BAR */}
      <header className="top-bar">
        <div className="top-bar-left">
          <button className="logo-btn" onClick={onBackHome} title="DocuFlow 홈으로">
            <FileText size={25} color="#D93025" />
          </button>
          <div className="title-menu-col">
            <div className="title-row">
              <input
                className="doc-title-input"
                value={pdf.title}
                onChange={(e) => onChangePdf({ ...pdf, title: e.target.value })}
              />
              <button
                className="icon-btn"
                onClick={() => onChangePdf({ ...pdf, starred: !pdf.starred })}
                title="중요 표시"
              >
                <Star
                  size={15}
                  color={pdf.starred ? '#f9ab00' : 'var(--text-muted)'}
                  fill={pdf.starred ? '#f9ab00' : 'none'}
                />
              </button>
              <span className={`save-badge ${isOnline ? 'saved' : 'offline'}`}>
                {isOnline ? <Check size={12} /> : <WifiOff size={12} />}
                <span>{saveState === 'saving' ? '저장 중...' : '오프라인 저장됨'}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="top-bar-right">
          <button
            className="btn-primary"
            style={{ background: '#D93025' }}
            disabled={exporting}
            onClick={handleExportPdf}
          >
            <Download size={14} />
            {exporting ? '생성 중...' : 'PDF 저장'}
          </button>
          <button className="icon-btn" onClick={() => window.print()} title="인쇄">
            <Printer size={16} />
          </button>
          <button className="icon-btn" onClick={onToggleDark} title="다크 모드">
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* PDF TOOLBAR */}
      <div className="toolbar-wrap">
        <button
          className={`icon-btn ${showSidebar ? 'active' : ''}`}
          onClick={() => setShowSidebar((s) => !s)}
          title="페이지 썸네일 토글"
        >
          <PanelLeft size={15} />
        </button>

        <div className="toolbar-divider" />

        {/* Page Nav + Direct Page Jump */}
        <button
          className="icon-btn"
          disabled={pageNum <= 1}
          onClick={() => setPageNum((p) => Math.max(1, p - 1))}
          title="이전 페이지 (←)"
        >
          <ChevronLeft size={15} />
        </button>
        <input
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const n = parseInt(pageInput, 10);
              if (!isNaN(n)) setPageNum(Math.max(1, Math.min(numPages, n)));
              (e.target as HTMLInputElement).blur();
            }
          }}
          onBlur={() => {
            const n = parseInt(pageInput, 10);
            if (!isNaN(n)) setPageNum(Math.max(1, Math.min(numPages, n)));
            else setPageInput(String(pageNum));
          }}
          title="페이지 번호 입력 후 Enter로 이동"
          style={{
            width: 44,
            height: 24,
            textAlign: 'center',
            fontSize: 12,
            border: '1px solid var(--border-ui)',
            borderRadius: 4,
            background: 'var(--bg-surface)',
          }}
        />
        <span style={{ fontSize: 12, padding: '0 4px', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
          / {numPages}
        </span>
        <button
          className="icon-btn"
          disabled={pageNum >= numPages}
          onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
          title="다음 페이지 (→)"
        >
          <ChevronRight size={15} />
        </button>

        <div className="toolbar-divider" />

        {/* Zoom */}
        <button className="icon-btn" onClick={() => setScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))} title="축소">
          <ZoomOut size={15} />
        </button>
        <span style={{ fontSize: 12, minWidth: 42, textAlign: 'center' }}>{Math.round(scale * 100)}%</span>
        <button className="icon-btn" onClick={() => setScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))} title="확대">
          <ZoomIn size={15} />
        </button>
        <button className="icon-btn" onClick={handleFitWidth} title="화면 너비에 맞추기">
          <Maximize2 size={14} />
        </button>
        <button
          className={`icon-btn ${showSearch ? 'active' : ''}`}
          onClick={() => setShowSearch((s) => !s)}
          title="PDF 텍스트 검색 (⌘F)"
        >
          <Search size={15} />
        </button>

        <div className="toolbar-divider" />

        {/* Editing Tools */}
        <button className={`icon-btn ${tool === 'view' ? 'active' : ''}`} onClick={() => setTool('view')} title="보기 / 이동">
          <MousePointer2 size={15} />
        </button>
        <button className={`icon-btn ${tool === 'pen' ? 'active' : ''}`} onClick={() => setTool('pen')} title="펜 주석 그리기">
          <PenTool size={15} />
        </button>
        <button className={`icon-btn ${tool === 'highlight' ? 'active' : ''}`} onClick={() => setTool('highlight')} title="형광펜">
          <Highlighter size={15} />
        </button>
        <button className={`icon-btn ${tool === 'text' ? 'active' : ''}`} onClick={() => setTool('text')} title="텍스트 주석 추가">
          <Type size={15} />
        </button>
        <button className="icon-btn" onClick={() => setShowSignModal(true)} title="전자서명 삽입">
          <Stamp size={15} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '0 4px' }}>
          {['#d93025', '#1a73e8', '#0f9d58', '#1f1f1f'].map((c) => (
            <button
              key={c}
              onClick={() => {
                setPenColor(c);
                if (tool === 'view') setTool('pen');
              }}
              style={{
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: c,
                border: penColor === c ? '2px solid var(--accent-blue)' : '1px solid var(--border-ui)',
              }}
              title="펜/텍스트 색상"
            />
          ))}
          <button
            onClick={() => {
              setHighlightColor('#fde047');
              setTool('highlight');
            }}
            style={{
              width: 16,
              height: 16,
              borderRadius: '50%',
              background: '#fde047',
              border: tool === 'highlight' ? '2px solid var(--accent-blue)' : '1px solid var(--border-ui)',
            }}
            title="노란 형광펜"
          />
        </div>

        <button className="icon-btn" onClick={handleUndoAnnotation} title="최근 주석 실행 취소">
          <Undo2 size={15} />
        </button>

        <div className="toolbar-divider" />

        <button className="icon-btn" onClick={() => handleRotatePage()} title="현재 페이지 90° 회전">
          <RotateCw size={15} />
        </button>
        <button className="icon-btn" onClick={handleExtractPage} title="현재 페이지 분할/추출">
          <Scissors size={15} />
        </button>
        <button className="icon-btn" onClick={() => mergeInputRef.current?.click()} title="다른 PDF 병합하기">
          <FilePlus2 size={15} />
        </button>
        <button className="icon-btn" onClick={() => imageInputRef.current?.click()} title="이미지(JPG/PNG)를 페이지로 추가">
          <ImagePlus size={15} />
        </button>
        <button className="icon-btn" onClick={() => handleDeletePage()} title="현재 페이지 삭제">
          <Trash2 size={15} color="var(--accent-red)" />
        </button>
      </div>

      {/* PDF TEXT SEARCH BAR */}
      {showSearch && (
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
            style={{ height: 28, width: 210 }}
            autoFocus
            placeholder="PDF 내 텍스트 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearchPdf();
            }}
          />
          <button
            className="btn-primary"
            style={{ padding: '4px 12px', background: '#D93025' }}
            disabled={searching}
            onClick={handleSearchPdf}
          >
            {searching ? '검색 중...' : '검색'}
          </button>
          {searchMatches.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
              <span>
                {searchIdx + 1} / {searchMatches.length}페이지 (p.{searchMatches[searchIdx]})
              </span>
              <button
                className="icon-btn"
                onClick={() => {
                  const next = (searchIdx - 1 + searchMatches.length) % searchMatches.length;
                  setSearchIdx(next);
                  setPageNum(searchMatches[next]);
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                className="icon-btn"
                onClick={() => {
                  const next = (searchIdx + 1) % searchMatches.length;
                  setSearchIdx(next);
                  setPageNum(searchMatches[next]);
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
          <button className="icon-btn" onClick={() => setShowSearch(false)} title="닫기">
            <X size={15} />
          </button>
        </div>
      )}

      {/* MAIN PDF WORKSPACE */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        {showSidebar && (
          <aside
            style={{
              width: 176,
              background: 'var(--bg-header)',
              borderRight: '1px solid var(--border-ui)',
              overflowY: 'auto',
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              flexShrink: 0,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
              페이지 썸네일 ({numPages})
            </div>
            {Array.from({ length: numPages }, (_, i) => (
              <PdfPageThumbnail
                key={i}
                pdfDoc={pdfDocProxy}
                pageNumber={i + 1}
                active={pageNum === i + 1}
                canDelete={numPages > 1}
                onSelect={() => setPageNum(i + 1)}
                onRotate={() => handleRotatePage(i)}
                onDelete={() => handleDeletePage(i)}
              />
            ))}
          </aside>
        )}

        <div
          ref={viewportRef}
          style={{
            flex: 1,
            overflow: 'auto',
            background: darkMode ? '#18191b' : '#e8eaed',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
            padding: 20,
          }}
        >
          <div
            style={{
              position: 'relative',
              background: '#ffffff',
              boxShadow: 'var(--shadow-lg)',
              width: pageDims.width,
              height: pageDims.height,
            }}
          >
            <canvas ref={canvasRef} style={{ display: 'block' }} />

            <canvas
              ref={overlayCanvasRef}
              style={{
                position: 'absolute',
                inset: 0,
                cursor: tool === 'view' ? 'default' : tool === 'text' ? 'text' : 'crosshair',
                touchAction: tool === 'view' ? 'auto' : 'none',
              }}
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={handleOverlayPointerUp}
            />

            {pageNotes.map((n) => (
              <div
                key={n.id}
                style={{
                  position: 'absolute',
                  left: `${n.x * 100}%`,
                  top: `${n.y * 100}%`,
                  color: n.color,
                  fontSize: n.fontSize * scale,
                  fontWeight: 600,
                  background: 'rgba(255,255,255,0.75)',
                  padding: '2px 5px',
                  borderRadius: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <span>{n.text}</span>
                <button
                  onClick={() =>
                    onChangePdf({
                      ...pdf,
                      textNotes: pdf.textNotes.filter((x) => x.id !== n.id),
                    })
                  }
                  style={{ fontSize: 10, color: '#666' }}
                  title="텍스트 삭제"
                >
                  ✕
                </button>
              </div>
            ))}

            {pageStamps.map((st) => (
              <div
                key={st.id}
                onPointerDown={(e) => startDragStamp(e, st)}
                style={{
                  position: 'absolute',
                  left: `${st.x * 100}%`,
                  top: `${st.y * 100}%`,
                  width: `${st.width * 100}%`,
                  height: `${st.height * 100}%`,
                  border: '1.5px dashed var(--accent-blue)',
                  cursor: 'move',
                  touchAction: 'none',
                }}
              >
                <img
                  src={st.dataUrl}
                  alt="전자서명"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }}
                />
                <button
                  onClick={() =>
                    onChangePdf({
                      ...pdf,
                      stamps: pdf.stamps.filter((x) => x.id !== st.id),
                    })
                  }
                  style={{
                    position: 'absolute',
                    top: -9,
                    right: -9,
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: '#d93025',
                    color: '#fff',
                    fontSize: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="서명 삭제"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* PASSWORD MODAL (SINGLE PROMPT, MASKED INPUT) */}
      {passwordModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 380 }}>
            <div className="modal-header">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Lock size={16} color="#D93025" />
                비밀번호 보호 PDF
              </span>
              <button className="icon-btn" onClick={onBackHome} title="홈으로 돌아가기">
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                passwordModal.resolve(passwordInput);
              }}
            >
              <div className="modal-body">
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {passwordModal.wrongPassword
                    ? '비밀번호가 올바르지 않습니다. 다시 입력해 주세요.'
                    : '이 PDF 문서를 열려면 비밀번호가 필요합니다.'}
                </p>
                <input
                  type="password"
                  className="form-input"
                  autoFocus
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="비밀번호 입력..."
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={onBackHome}>
                  취소
                </button>
                <button type="submit" className="btn-primary" style={{ background: '#D93025' }}>
                  잠금 해제
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Signature Pad Modal */}
      {showSignModal && (
        <SignatureModal
          onClose={() => setShowSignModal(false)}
          onSave={(dataUrl) => {
            const stamp: PdfImageStamp = {
              id: uid('sig'),
              pageIndex: pageNum - 1,
              x: 0.12,
              y: 0.52,
              width: 0.32,
              height: 0.11,
              dataUrl,
            };
            onChangePdf({ ...pdf, stamps: [...pdf.stamps, stamp] });
            setShowSignModal(false);
            showToast('전자서명을 삽입했습니다. 드래그하여 위치를 조절하세요.');
          }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

/* ==================== SIGNATURE PAD MODAL ==================== */
const SignatureModal: React.FC<{
  onClose: () => void;
  onSave: (dataUrl: string) => void;
}> = ({ onClose, onSave }) => {
  const padRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const clearPad = () => {
    const c = padRef.current;
    if (!c) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>전자서명 그리기</span>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            마우스, 손가락 또는 스타일러스로 아래 영역에 서명하세요.
          </p>
          <canvas
            ref={padRef}
            width={400}
            height={160}
            style={{
              width: '100%',
              height: 160,
              border: '1.5px dashed var(--border-header)',
              borderRadius: 8,
              background: '#ffffff',
              touchAction: 'none',
              cursor: 'crosshair',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drawingRef.current = true;
              const ctx = e.currentTarget.getContext('2d')!;
              const pt = getPt(e);
              ctx.strokeStyle = '#111827';
              ctx.lineWidth = 2.8;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(pt.x * (400 / e.currentTarget.clientWidth), pt.y * (160 / e.currentTarget.clientHeight));
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current) return;
              const ctx = e.currentTarget.getContext('2d')!;
              const pt = getPt(e);
              ctx.lineTo(pt.x * (400 / e.currentTarget.clientWidth), pt.y * (160 / e.currentTarget.clientHeight));
              ctx.stroke();
            }}
            onPointerUp={() => {
              drawingRef.current = false;
            }}
          />
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={clearPad}>지우기</button>
          <button
            className="btn-primary"
            onClick={() => {
              if (!padRef.current) return;
              onSave(padRef.current.toDataURL('image/png'));
            }}
          >
            서명 삽입
          </button>
        </div>
      </div>
    </div>
  );
};
