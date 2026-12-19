import { useRef, useState } from 'react';
import { AlertTriangle, FileUp, LoaderCircle } from 'lucide-react';
import { extractPdf, PDF_IMPORT_LIMIT_BYTES, type PdfImportResult } from './PdfExtractor';

interface PdfImporterProps {
  onImported: (result: PdfImportResult, filename: string) => void;
}

export function PdfImporter({ onImported }: PdfImporterProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function choose(file?: File) {
    if (!file) return;
    setBusy(true);
    setError('');

    try {
      const result = await extractPdf(file);
      onImported(result, file.name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to convert this PDF.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="black-pdf-import">
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={event => {
          void choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      <button
        type="button"
        className="black-import-drop"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? <LoaderCircle className="spin" /> : <FileUp />}
        <b>{busy ? 'Converting your document…' : 'Import a PDF workbook'}</b>
        <span>Up to 15 MB · 100 pages · editable text extraction</span>
      </button>

      {error && <p className="inline-error" role="alert">{error}</p>}
      <p className="black-import-note">
        <AlertTriangle size={14} />
        Scanned pages may need OCR and manual correction before publication.
      </p>
      <small>Maximum file size: {Math.round(PDF_IMPORT_LIMIT_BYTES / 1024 / 1024)} MB.</small>
    </section>
  );
}
