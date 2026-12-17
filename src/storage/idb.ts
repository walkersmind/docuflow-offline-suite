import { Workbook } from '../types/sheet';
import { PdfDocumentRecord, RichDocument } from '../types/suite';

const DB_NAME = 'docuflow_offline_suite_db';
const DB_VERSION = 2;

const STORE_SHEETS = 'workbooks';
const STORE_DOCS = 'docs';
const STORE_PDFS = 'pdfs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of [STORE_SHEETS, STORE_DOCS, STORE_PDFS]) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function listStore<T extends { updatedAt: number }>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => {
        resolve((req.result as T[]).sort((a, b) => b.updatedAt - a.updatedAt));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putStore<T extends { id: string; updatedAt: number }>(
  storeName: string,
  item: T
): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put({ ...item, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Workbooks (Sheets)
export const listWorkbooks = () => listStore<Workbook>(STORE_SHEETS);
export const saveWorkbook = (wb: Workbook) => putStore<Workbook>(STORE_SHEETS, wb);
export const deleteWorkbook = (id: string) => deleteFromStore(STORE_SHEETS, id);

// Rich Documents (Docs)
export const listDocs = () => listStore<RichDocument>(STORE_DOCS);
export const saveDoc = (doc: RichDocument) => putStore<RichDocument>(STORE_DOCS, doc);
export const deleteDoc = (id: string) => deleteFromStore(STORE_DOCS, id);

// PDFs
export const listPdfs = () => listStore<PdfDocumentRecord>(STORE_PDFS);
export const savePdf = (pdf: PdfDocumentRecord) => putStore<PdfDocumentRecord>(STORE_PDFS, pdf);
export const deletePdf = (id: string) => deleteFromStore(STORE_PDFS, id);
