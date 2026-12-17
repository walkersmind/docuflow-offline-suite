import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PdfDocumentRecord, RichDocument } from '../types/suite';
import { uid } from './templates';

export function createBlankDoc(title = '제목 없는 문서'): RichDocument {
  const now = Date.now();
  return {
    id: uid('doc'),
    title,
    contentHtml: '<h1>제목을 입력하세요</h1><p>여기에 자유롭게 문서를 작성해 보세요. 모든 내용은 오프라인 기기에 안전하게 자동 저장됩니다.</p>',
    starred: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function createMeetingNotesDoc(): RichDocument {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: uid('doc'),
    title: '주간 제품 회의록',
    starred: true,
    createdAt: now,
    updatedAt: now,
    contentHtml: `
      <h1>주간 제품 회의록</h1>
      <p><strong>일시:</strong> ${today} &nbsp;|&nbsp; <strong>참석자:</strong> 기획, 디자인, 개발팀</p>
      <hr/>
      <h2>1. 핵심 안건</h2>
      <ul>
        <li>DocuFlow 3-in-1 오프라인 종합 앱 필드 테스트 일정 확정</li>
        <li>스프레드시트 모바일 터치 제스처 및 체크박스 기능 점검</li>
        <li>PDF 전자서명 · 병합 · 분할 워크플로우 QA</li>
      </ul>
      <h2>2. 결정 사항</h2>
      <ol>
        <li>v1 배포는 <strong>웹 + PWA</strong>로 전 기기(PC · iOS · Android) 동시 지원</li>
        <li>모든 파일은 IndexedDB에 로컬 저장하고 Excel/PDF/Word 호환 내보내기 제공</li>
      </ol>
      <h2>3. 다음 액션 아이템</h2>
      <table>
        <thead>
          <tr>
            <th>담당자</th>
            <th>할 일</th>
            <th>마감일</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>김민수</td>
            <td>iOS Safari PWA 설치 테스트</td>
            <td>${today}</td>
          </tr>
          <tr>
            <td>이지은</td>
            <td>PDF 서명 및 병합 시나리오 검증</td>
            <td>${today}</td>
          </tr>
        </tbody>
      </table>
    `,
  };
}

export function createReportDoc(): RichDocument {
  const now = Date.now();
  return {
    id: uid('doc'),
    title: '프로젝트 기획 제안서',
    starred: false,
    createdAt: now,
    updatedAt: now,
    contentHtml: `
      <h1>프로젝트 기획 제안서</h1>
      <blockquote>본 문서는 오프라인 문서 편집기에서 작성되었으며, Word(.doc), HTML, Markdown 및 PDF 인쇄를 지원합니다.</blockquote>
      <h2>1. 프로젝트 배경</h2>
      <p>네트워크 연결이 불안정한 현장이나 보안이 중요한 환경에서도 문서·표·PDF를 즉시 열람하고 편집할 수 있는 통합 도구가 필요합니다.</p>
      <h2>2. 기대 효과</h2>
      <ul>
        <li>계정 로그인 없이 0.5초 만에 문서 작성 시작</li>
        <li>PC, 태블릿, 스마트폰 어디서나 동일한 작업 경험</li>
        <li>데이터가 외부 서버로 전송되지 않아 100% 프라이버시 보장</li>
      </ul>
    `,
  };
}

/**
 * Generates a real valid sample 2-page PDF offline using pdf-lib so users can immediately test PDF Viewer & Editor!
 */
export async function createSamplePdfRecord(): Promise<PdfDocumentRecord> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const page1 = pdfDoc.addPage([595, 842]);
  page1.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: rgb(0.06, 0.62, 0.35) });
  page1.drawText('DocuFlow Offline PDF Studio', {
    x: 48,
    y: 785,
    size: 24,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page1.drawText('Sample Agreement & Field Test Document (100% Offline Editable)', {
    x: 48,
    y: 760,
    size: 11,
    font,
    color: rgb(0.9, 0.98, 0.93),
  });

  const lines = [
    '1. Viewing & Zooming: Crisp offline rendering powered by PDF.js.',
    '2. Highlight & Pen: Draw annotations directly on any page with mouse or touch.',
    '3. Text Notes: Click anywhere with the Text tool to place custom notes.',
    '4. E-Signature: Draw your signature on the pad and stamp it onto the box below.',
    '5. Page Tools: Rotate, delete, merge multiple PDFs, or extract selected pages.',
    '6. Export: Click Save PDF to bake all edits and signatures into a real .pdf file.',
  ];
  let y = 680;
  for (const line of lines) {
    page1.drawText(line, { x: 48, y, size: 12.5, font, color: rgb(0.15, 0.15, 0.17) });
    y -= 28;
  }

  // Signature box
  page1.drawRectangle({
    x: 48,
    y: 320,
    width: 240,
    height: 90,
    borderColor: rgb(0.6, 0.65, 0.7),
    borderWidth: 1.5,
  });
  page1.drawText('Signature Area (Use Sign Tool)', {
    x: 60,
    y: 392,
    size: 10,
    font: bold,
    color: rgb(0.4, 0.45, 0.5),
  });

  const page2 = pdfDoc.addPage([595, 842]);
  page2.drawText('Page 2 - Appendix & Checklist', {
    x: 48,
    y: 780,
    size: 18,
    font: bold,
    color: rgb(0.1, 0.45, 0.9),
  });
  page2.drawText('Try rotating, deleting, or extracting this page from the left thumbnail panel!', {
    x: 48,
    y: 740,
    size: 12,
    font,
    color: rgb(0.25, 0.25, 0.28),
  });

  const bytes = await pdfDoc.save();
  const now = Date.now();
  return {
    id: uid('pdf'),
    title: 'DocuFlow 샘플 계약서.pdf',
    data: new Uint8Array(bytes),
    pageCount: 2,
    starred: true,
    createdAt: now,
    updatedAt: now,
    strokes: [],
    textNotes: [],
    stamps: [],
  };
}
