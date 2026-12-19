export const PDF_IMPORT_LIMIT_BYTES = 15 * 1024 * 1024;
export const PDF_IMPORT_MAX_PAGES = 100;
export interface PdfImportResult { text: string; pageCount: number; scannedPages: number[]; warnings: string[]; }
export async function extractPdf(file: File): Promise<PdfImportResult> {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) throw new Error('Choose a PDF document.');
  if (file.size > PDF_IMPORT_LIMIT_BYTES) throw new Error('PDFs must be 15 MB or smaller.');
  const { data, error } = await (await import('@/lib/api')).requireApi().functions.invoke('process-document', { body: (() => { const form = new FormData(); form.append('file', file, file.name); return form; })() });
  if (error) {
    const detail = error.message || 'The PDF conversion request failed.';
    const errorName = (error as { name?: string }).name || '';
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 404 || status === 503 || /FunctionsFetchError|FunctionsRelayError|Failed to fetch|NetworkError/i.test(`${errorName} ${detail}`)) {
      throw new Error('BLACK could not reach the PDF processing service. Start the BLACK Rust API and confirm that `POST /v1/documents/extract` is available at the configured API URL.');
    }
    throw new Error(detail);
  }
  if (!data || typeof data.text !== 'string') throw new Error('The PDF processor returned an invalid response.');
  return data as PdfImportResult;
}
