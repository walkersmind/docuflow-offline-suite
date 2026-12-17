import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Workbook } from './types/sheet';
import { PdfDocumentRecord, RichDocument } from './types/suite';
import {
  deleteDoc,
  deletePdf,
  deleteWorkbook,
  listDocs,
  listPdfs,
  listWorkbooks,
  saveDoc,
  savePdf,
  saveWorkbook,
} from './storage/idb';
import {
  createBlankWorkbook,
  createBudgetTemplate,
  createProjectTemplate,
  createSalesTemplate,
  uid,
} from './storage/templates';
import {
  createBlankDoc,
  createMeetingNotesDoc,
  createReportDoc,
  createSamplePdfRecord,
} from './storage/docTemplates';
import { importFileToWorkbook } from './storage/io';
import { HomeHub } from './components/HomeHub';
import { WorkbookEditor } from './components/WorkbookEditor';
import { PdfEditor } from './components/PdfEditor';
import { DocEditor } from './components/DocEditor';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type ActiveView =
  | { kind: 'home' }
  | { kind: 'sheet'; id: string }
  | { kind: 'pdf'; id: string }
  | { kind: 'doc'; id: string };

export const App: React.FC = () => {
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [pdfs, setPdfs] = useState<PdfDocumentRecord[]>([]);
  const [docs, setDocs] = useState<RichDocument[]>([]);
  const [activeView, setActiveView] = useState<ActiveView>({ kind: 'home' });

  const [loaded, setLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('docuflow_theme') === 'dark';
  });
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('docuflow_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
    };
  }, []);

  // Load all 3 offline stores on boot; seed 1 sample of each on first launch
  useEffect(() => {
    (async () => {
      let [wbs, pds, dcs] = await Promise.all([listWorkbooks(), listPdfs(), listDocs()]);
      if (wbs.length === 0 && pds.length === 0 && dcs.length === 0) {
        const sampleSheet = createBudgetTemplate();
        const sampleDoc = createMeetingNotesDoc();
        const samplePdf = await createSamplePdfRecord();
        await Promise.all([saveWorkbook(sampleSheet), saveDoc(sampleDoc), savePdf(samplePdf)]);
        wbs = [sampleSheet];
        dcs = [sampleDoc];
        pds = [samplePdf];
      }
      setWorkbooks(wbs);
      setPdfs(pds);
      setDocs(dcs);
      setLoaded(true);
    })();
  }, []);

  const scheduleSave = useCallback((fn: () => Promise<void>) => {
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await fn();
      setSaveState('saved');
    }, 260);
  }, []);

  const handleChangeWorkbook = useCallback(
    (next: Workbook) => {
      const stamped = { ...next, updatedAt: Date.now() };
      setWorkbooks((prev) =>
        [stamped, ...prev.filter((w) => w.id !== stamped.id)].sort((a, b) => b.updatedAt - a.updatedAt)
      );
      scheduleSave(() => saveWorkbook(stamped));
    },
    [scheduleSave]
  );

  const handleChangePdf = useCallback(
    (next: PdfDocumentRecord) => {
      const stamped = { ...next, updatedAt: Date.now() };
      setPdfs((prev) =>
        [stamped, ...prev.filter((p) => p.id !== stamped.id)].sort((a, b) => b.updatedAt - a.updatedAt)
      );
      scheduleSave(() => savePdf(stamped));
    },
    [scheduleSave]
  );

  const handleChangeDoc = useCallback(
    (next: RichDocument) => {
      const stamped = { ...next, updatedAt: Date.now() };
      setDocs((prev) =>
        [stamped, ...prev.filter((d) => d.id !== stamped.id)].sort((a, b) => b.updatedAt - a.updatedAt)
      );
      scheduleSave(() => saveDoc(stamped));
    },
    [scheduleSave]
  );

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  };

  // Creators
  const openNewSheet = async (wb: Workbook) => {
    await saveWorkbook(wb);
    setWorkbooks((prev) => [wb, ...prev]);
    setActiveView({ kind: 'sheet', id: wb.id });
  };

  const openNewDoc = async (doc: RichDocument) => {
    await saveDoc(doc);
    setDocs((prev) => [doc, ...prev]);
    setActiveView({ kind: 'doc', id: doc.id });
  };

  const openNewPdf = async (pdf: PdfDocumentRecord) => {
    await savePdf(pdf);
    setPdfs((prev) => [pdf, ...prev]);
    setActiveView({ kind: 'pdf', id: pdf.id });
  };

  const handleCreatePdfFromImages = async (files: FileList) => {
    try {
      const doc = await PDFDocument.create();
      for (const file of Array.from(files)) {
        const buf = await file.arrayBuffer();
        const isPng = file.type.includes('png') || file.name.toLowerCase().endsWith('.png');
        const img = isPng ? await doc.embedPng(buf) : await doc.embedJpg(buf);
        const { width, height } = img.scale(1);
        const maxW = 595;
        const ratio = width > maxW ? maxW / width : 1;
        const page = doc.addPage([width * ratio, height * ratio]);
        page.drawImage(img, { x: 0, y: 0, width: width * ratio, height: height * ratio });
      }
      const bytes = await doc.save();
      const now = Date.now();
      await openNewPdf({
        id: uid('pdf'),
        title: `이미지_문서_${new Date().toISOString().slice(0, 10)}.pdf`,
        data: new Uint8Array(bytes),
        pageCount: doc.getPageCount(),
        createdAt: now,
        updatedAt: now,
        strokes: [],
        textNotes: [],
        stamps: [],
      });
    } catch {
      alert('이미지를 PDF로 변환하는 중 오류가 발생했습니다. (JPG/PNG 지원)');
    }
  };

  // Universal file importer (routes to Sheet, PDF, or Doc automatically!)
  const handleImportAnyFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    try {
      if (ext === 'pdf') {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let pageCount = 1;
        try {
          const parsed = await PDFDocument.load(bytes, { ignoreEncryption: true });
          pageCount = parsed.getPageCount();
        } catch {
          // Fallback: let PDF.js determine page count on load inside PdfEditor
          pageCount = 1;
        }
        const now = Date.now();
        await openNewPdf({
          id: uid('pdf'),
          title: file.name,
          data: bytes,
          pageCount,
          createdAt: now,
          updatedAt: now,
          strokes: [],
          textNotes: [],
          stamps: [],
        });
        return;
      }

      if (ext === 'txt' || ext === 'md' || ext === 'html') {
        const text = await file.text();
        const html =
          ext === 'html'
            ? text
            : text
                .split('\n')
                .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;') || '<br/>'}</p>`)
                .join('');
        const now = Date.now();
        await openNewDoc({
          id: uid('doc'),
          title: file.name.replace(/\.[^.]+$/, ''),
          contentHtml: html,
          createdAt: now,
          updatedAt: now,
        });
        return;
      }

      const wb = await importFileToWorkbook(file);
      await openNewSheet(wb);
    } catch (err) {
      alert(`파일을 열지 못했습니다: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteItem = async (kind: 'sheet' | 'pdf' | 'doc', id: string) => {
    if (kind === 'sheet') {
      await deleteWorkbook(id);
      setWorkbooks((prev) => prev.filter((w) => w.id !== id));
    } else if (kind === 'pdf') {
      await deletePdf(id);
      setPdfs((prev) => prev.filter((p) => p.id !== id));
    } else {
      await deleteDoc(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
    }
    if (activeView.kind === kind && activeView.id === id) {
      setActiveView({ kind: 'home' });
    }
  };

  const handleToggleStar = async (kind: 'sheet' | 'pdf' | 'doc', id: string) => {
    if (kind === 'sheet') {
      const t = workbooks.find((w) => w.id === id);
      if (t) handleChangeWorkbook({ ...t, starred: !t.starred });
    } else if (kind === 'pdf') {
      const t = pdfs.find((p) => p.id === id);
      if (t) handleChangePdf({ ...t, starred: !t.starred });
    } else {
      const t = docs.find((d) => d.id === id);
      if (t) handleChangeDoc({ ...t, starred: !t.starred });
    }
  };

  if (!loaded) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
        }}
      >
        DocuFlow 오프라인 스토리지 불러오는 중...
      </div>
    );
  }

  if (activeView.kind === 'sheet') {
    const wb = workbooks.find((w) => w.id === activeView.id);
    if (wb) {
      return (
        <WorkbookEditor
          workbook={wb}
          isOnline={isOnline}
          saveState={saveState}
          darkMode={darkMode}
          canInstallPWA={Boolean(installPrompt)}
          onToggleDark={() => setDarkMode((d) => !d)}
          onInstallPWA={handleInstallPWA}
          onChangeWorkbook={handleChangeWorkbook}
          onBackHome={() => setActiveView({ kind: 'home' })}
          onImportFile={handleImportAnyFile}
        />
      );
    }
  }

  if (activeView.kind === 'pdf') {
    const pdf = pdfs.find((p) => p.id === activeView.id);
    if (pdf) {
      return (
        <PdfEditor
          pdf={pdf}
          isOnline={isOnline}
          saveState={saveState}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onChangePdf={handleChangePdf}
          onBackHome={() => setActiveView({ kind: 'home' })}
        />
      );
    }
  }

  if (activeView.kind === 'doc') {
    const doc = docs.find((d) => d.id === activeView.id);
    if (doc) {
      return (
        <DocEditor
          doc={doc}
          isOnline={isOnline}
          saveState={saveState}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onChangeDoc={handleChangeDoc}
          onBackHome={() => setActiveView({ kind: 'home' })}
        />
      );
    }
  }

  return (
    <HomeHub
      workbooks={workbooks}
      pdfs={pdfs}
      docs={docs}
      isOnline={isOnline}
      darkMode={darkMode}
      canInstallPWA={Boolean(installPrompt)}
      onToggleDark={() => setDarkMode((d) => !d)}
      onInstallPWA={handleInstallPWA}
      onOpenWorkbook={(wb) => setActiveView({ kind: 'sheet', id: wb.id })}
      onOpenPdf={(pdf) => setActiveView({ kind: 'pdf', id: pdf.id })}
      onOpenDoc={(doc) => setActiveView({ kind: 'doc', id: doc.id })}
      onCreateBlankSheet={() => openNewSheet(createBlankWorkbook())}
      onCreateSheetTemplate={(k) =>
        openNewSheet(
          k === 'budget'
            ? createBudgetTemplate()
            : k === 'sales'
            ? createSalesTemplate()
            : createProjectTemplate()
        )
      }
      onCreateBlankDoc={() => openNewDoc(createBlankDoc())}
      onCreateDocTemplate={(k) =>
        openNewDoc(k === 'meeting' ? createMeetingNotesDoc() : createReportDoc())
      }
      onCreateSamplePdf={async () => openNewPdf(await createSamplePdfRecord())}
      onCreatePdfFromImages={handleCreatePdfFromImages}
      onDeleteItem={handleDeleteItem}
      onDuplicateWorkbook={async (wb) => {
        const now = Date.now();
        const copy: Workbook = {
          ...JSON.parse(JSON.stringify(wb)),
          id: uid('wb'),
          title: `${wb.title} 사본`,
          createdAt: now,
          updatedAt: now,
        };
        await saveWorkbook(copy);
        setWorkbooks((prev) => [copy, ...prev]);
      }}
      onToggleStar={handleToggleStar}
      onImportAnyFile={handleImportAnyFile}
    />
  );
};

export default App;
