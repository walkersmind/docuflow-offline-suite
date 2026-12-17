export interface RichDocument {
  id: string;
  title: string;
  contentHtml: string;
  starred?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface PdfAnnotationStroke {
  id: string;
  pageIndex: number;
  tool: 'pen' | 'highlight';
  color: string;
  lineWidth: number;
  /** Normalized 0..1 coordinates relative to page width/height */
  points: { x: number; y: number }[];
}

export interface PdfTextAnnotation {
  id: string;
  pageIndex: number;
  /** Normalized 0..1 */
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
}

export interface PdfImageStamp {
  id: string;
  pageIndex: number;
  /** Normalized 0..1 */
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string; // PNG signature or stamp
}

export interface PdfDocumentRecord {
  id: string;
  title: string;
  /** Raw PDF bytes stored in IndexedDB */
  data: Uint8Array;
  pageCount: number;
  starred?: boolean;
  createdAt: number;
  updatedAt: number;
  strokes: PdfAnnotationStroke[];
  textNotes: PdfTextAnnotation[];
  stamps: PdfImageStamp[];
}
