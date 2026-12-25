import React, { useEffect, useState } from 'react';
import { IconCopy, IconPlus, IconTrash } from '../../icons/HardwareIcons';
import type { ClipboardEntry, SnippetItem } from '../../../types/dashboard';
import { sendToHost } from '../../../bridge/hostBridge';

interface ClipboardModuleProps {
  history: ClipboardEntry[];
  snippets: SnippetItem[];
  onSnippetsChange: (next: SnippetItem[]) => void;
}

export const ClipboardModule: React.FC<ClipboardModuleProps> = ({
  history,
  snippets,
  onSnippetsChange,
}) => {
  const [label, setLabel] = useState('');
  const [text, setText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    sendToHost('clipboard:getHistory');
  }, []);

  const copyText = (id: string, value: string) => {
    sendToHost('clipboard:copy', { text: value });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1000);
  };

  const addSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !text.trim()) return;
    onSnippetsChange([
      { id: `snp-${Date.now()}`, label: label.trim(), text: text.trim() },
      ...snippets,
    ]);
    setLabel('');
    setText('');
  };

  return (
    <div className="mod-split">
      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span className="led-pip on" />
            <span>09A //</span>
            <strong>CLIPBOARD HISTORY ({history.length})</strong>
          </span>
          {history.length > 0 && (
            <button type="button" className="bezel-chip" style={{ height: 22 }} onClick={() => sendToHost('clipboard:clearHistory')}>
              CLEAR
            </button>
          )}
        </div>
        <div className="todo-scroll">
          {history.length === 0 ? (
            <span className="silkscreen" style={{ paddingTop: 10 }}>COPY TEXT ANYWHERE TO CAPTURE</span>
          ) : (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                className="clip-row"
                onClick={() => copyText(item.id, item.text)}
                title="Click to copy"
              >
                <span className="clip-text">{item.text}</span>
                <span className="mono" style={{ fontSize: 10, color: copiedId === item.id ? 'var(--led-ok)' : 'var(--ink-silk)', flexShrink: 0 }}>
                  {copiedId === item.id ? 'COPIED' : item.timestamp}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span>09B //</span>
            <strong>PINNED SNIPPETS ({snippets.length})</strong>
          </span>
        </div>
        <form onSubmit={addSnippet} style={{ display: 'grid', gridTemplateColumns: '110px 1fr auto', gap: 6 }}>
          <input className="hw-input" placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className="hw-input" placeholder="Text to save..." value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="keycap" style={{ height: 32 }}>
            <IconPlus size={13} />
          </button>
        </form>
        <div className="todo-scroll">
          {snippets.map((snp) => (
            <div key={snp.id} className="todo-row">
              <button
                type="button"
                className="bezel-chip"
                style={{ height: 22 }}
                onClick={() => copyText(snp.id, snp.text)}
                title="Copy snippet"
              >
                <IconCopy size={11} />
                <span>{copiedId === snp.id ? 'OK' : snp.label}</span>
              </button>
              <span className="clip-text" style={{ flex: 1, fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                {snp.text}
              </span>
              <button
                type="button"
                className="macro-del"
                style={{ position: 'static' }}
                onClick={() => onSnippetsChange(snippets.filter((x) => x.id !== snp.id))}
              >
                <IconTrash size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
