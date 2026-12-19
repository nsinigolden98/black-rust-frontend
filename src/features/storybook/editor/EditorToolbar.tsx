import {
  Bold,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';

const tools = [
  { label: 'Bold', command: 'bold', Icon: Bold },
  { label: 'Italic', command: 'italic', Icon: Italic },
  { label: 'Underline', command: 'underline', Icon: Underline },
  { label: 'Strike through', command: 'strikeThrough', Icon: Strikethrough },
  { label: 'Bulleted list', command: 'insertUnorderedList', Icon: List },
  { label: 'Numbered list', command: 'insertOrderedList', Icon: ListOrdered },
  { label: 'Undo', command: 'undo', Icon: Undo2 },
  { label: 'Redo', command: 'redo', Icon: Redo2 },
] as const;

interface EditorToolbarProps {
  onImage: () => void;
  onLink: () => void;
}

export function EditorToolbar({ onImage, onLink }: EditorToolbarProps) {
  return (
    <div className="black-editor-toolbar" role="toolbar" aria-label="Story formatting">
      {tools.map(({ label, command, Icon }) => (
        <button
          key={command}
          type="button"
          title={label}
          aria-label={label}
          onMouseDown={event => event.preventDefault()}
          onClick={() => document.execCommand(command)}
        >
          <Icon size={16} />
        </button>
      ))}
      <button
        type="button"
        title="Add link"
        aria-label="Add link"
        onMouseDown={event => event.preventDefault()}
        onClick={onLink}
      >
        <Link2 size={16} />
      </button>
      <button
        type="button"
        title="Insert image"
        aria-label="Insert image"
        onMouseDown={event => event.preventDefault()}
        onClick={onImage}
      >
        <ImagePlus size={16} />
      </button>
      <select
        aria-label="Text style"
        defaultValue="p"
        onMouseDown={event => event.stopPropagation()}
        onChange={event => document.execCommand('formatBlock', false, event.target.value)}
      >
        <option value="p">Paragraph</option>
        <option value="h2">Heading</option>
        <option value="h3">Subheading</option>
        <option value="blockquote">Quote</option>
      </select>
    </div>
  );
}
