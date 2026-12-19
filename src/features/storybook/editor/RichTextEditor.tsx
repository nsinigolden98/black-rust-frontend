import { useRef } from 'react';
import { EditorToolbar } from './EditorToolbar';
import { sanitizeEditorHtml } from './EditorExtensions';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  onImage?: (file: File) => Promise<{ url: string; path: string } | void>;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Begin your chapter…',
  onImage,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef<Range | null>(null);

  function rememberSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount) {
      selectionRef.current = selection.getRangeAt(0).cloneRange();
    }
  }

  function insertLink() {
    rememberSelection();
    const url = window.prompt('Enter the link URL');
    if (!url) return;

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      window.alert('Enter a valid URL.');
      return;
    }

    if (!['https:', 'mailto:'].includes(parsed.protocol)) {
      window.alert('Only secure web links and email links are supported.');
      return;
    }

    editorRef.current?.focus();
    if (selectionRef.current) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(selectionRef.current);
    }

    document.execCommand('createLink', false, parsed.href);
    rememberSelection();
    if (editorRef.current) {
      onChange(sanitizeEditorHtml(editorRef.current.innerHTML));
    }
  }

  async function insertImage(file?: File) {
    if (!file || !onImage) return;
    rememberSelection();
    const imageResult = await onImage(file);
    if (!imageResult || !editorRef.current) return;

    editorRef.current.focus();
    const selection = window.getSelection();
    if (selection && selectionRef.current) {
      selection.removeAllRanges();
      selection.addRange(selectionRef.current);
    }

    const image = document.createElement('img');
    image.src = imageResult.url;
    image.dataset.storagePath = imageResult.path;
    image.alt = 'Chapter illustration';
    image.style.maxWidth = '100%';

    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (range && editorRef.current.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      range.insertNode(image);
      range.setStartAfter(image);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    } else {
      editorRef.current.append(image);
    }

    onChange(sanitizeEditorHtml(editorRef.current.innerHTML));
  }

  return (
    <section className="black-rich-editor">
      <EditorToolbar
        onLink={insertLink}
        onImage={() => imageRef.current?.click()}
      />
      <div
        ref={editorRef}
        className="black-editor-canvas"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Chapter content"
        data-placeholder={placeholder}
        onInput={event => onChange(sanitizeEditorHtml(event.currentTarget.innerHTML))}
        onBlur={rememberSelection}
        dangerouslySetInnerHTML={{ __html: sanitizeEditorHtml(value) }}
      />
      <input
        ref={imageRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        hidden
        onChange={event => {
          void insertImage(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </section>
  );
}
