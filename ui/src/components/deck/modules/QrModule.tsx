import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { IconCopy, IconGlobe, IconTrash } from '../../icons/HardwareIcons';
import type { ClipboardEntry, ClipboardImageEvent } from '../../../types/dashboard';
import { isWebViewHost, sendToHost } from '../../../bridge/hostBridge';

interface QrModuleProps {
  clipboardImage: ClipboardImageEvent | null;
  clipboardHistory: ClipboardEntry[];
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

async function decodeQrFromImageUrl(src: string): Promise<string | null> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image'));
    el.src = src;
  });

  const tryDecode = (w: number, h: number): string | null => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const result = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
    return result?.data ?? null;
  };

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return null;

  // Attempt native resolution first (capped at 1600px for speed), then a downscaled pass for huge 4K snips.
  const firstScale = Math.min(1, 1600 / Math.max(w, h));
  const hit1 = tryDecode(Math.max(1, Math.round(w * firstScale)), Math.max(1, Math.round(h * firstScale)));
  if (hit1) return hit1;

  if (Math.max(w, h) > 800) {
    const secondScale = 720 / Math.max(w, h);
    const hit2 = tryDecode(Math.max(1, Math.round(w * secondScale)), Math.max(1, Math.round(h * secondScale)));
    if (hit2) return hit2;
  }

  return null;
}

export const QrModule: React.FC<QrModuleProps> = ({ clipboardImage, clipboardHistory }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState<string>('CTRL+V PASTE IMAGE, DROP, OR OPEN FILE');
  const [history, setHistory] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const [genText, setGenText] = useState<string>('https://github.com/SurakTH/AuxBay');
  const [genDataUrl, setGenDataUrl] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastSeqRef = useRef<number>(0);

  const processDataUrl = useCallback(async (dataUrl: string) => {
    setPreviewUrl(dataUrl);
    try {
      const value = await decodeQrFromImageUrl(dataUrl);
      if (value) {
        setDecoded(value);
        setStatus('ok');
        setStatusMsg('QR DECODED');
        setHistory((prev) => [value, ...prev.filter((x) => x !== value)].slice(0, 5));
      } else {
        setDecoded('');
        setStatus('error');
        setStatusMsg('NO QR CODE DETECTED IN IMAGE');
      }
    } catch {
      setDecoded('');
      setStatus('error');
      setStatusMsg('COULD NOT READ IMAGE');
    }
  }, []);

  const processBlob = useCallback(
    (blob: Blob) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          void processDataUrl(reader.result);
        }
      };
      reader.readAsDataURL(blob);
    },
    [processDataUrl],
  );

  // Receive image from native Windows clipboard bridge
  useEffect(() => {
    if (!clipboardImage || clipboardImage.seq === lastSeqRef.current) return;
    lastSeqRef.current = clipboardImage.seq;
    if (clipboardImage.hasImage && clipboardImage.dataUrl) {
      void processDataUrl(clipboardImage.dataUrl);
    } else {
      setStatus('error');
      setStatusMsg((clipboardImage.error || 'NO IMAGE IN CLIPBOARD').toUpperCase());
    }
  }, [clipboardImage, processDataUrl]);

  // Global Ctrl+V paste handler while 12 QR tab is mounted
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            processBlob(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [processBlob]);

  // Live QR Generator
  useEffect(() => {
    const trimmed = genText.trim();
    if (!trimmed) {
      setGenDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(trimmed, {
      width: 180,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#050607', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setGenDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setGenDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [genText]);

  const handlePasteButton = async () => {
    if (isWebViewHost()) {
      sendToHost('clipboard:readImage');
      return;
    }
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            processBlob(blob);
            return;
          }
        }
      }
      setStatus('error');
      setStatusMsg('NO IMAGE IN CLIPBOARD — PRESS CTRL+V OR OPEN FILE');
    } catch {
      setStatus('error');
      setStatusMsg('PRESS CTRL+V OR CLICK OPEN FILE');
    }
  };

  const handleCopyText = (text: string) => {
    if (!text) return;
    sendToHost('clipboard:copy', { text });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  };

  const handlePasteGenText = async () => {
    if (clipboardHistory.length > 0 && clipboardHistory[0].text) {
      setGenText(clipboardHistory[0].text);
      return;
    }
    try {
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) setGenText(text);
      }
    } catch {
      // Ignore browser permission rejection
    }
  };

  return (
    <div className="mod-split qr-split">
      {/* 12A // QR DECODER */}
      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span className={`led-pip${status === 'ok' ? ' ok' : status === 'error' ? ' warn' : ' on'}`} />
            <span>12A //</span>
            <strong>QR DECODER</strong>
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="keycap active"
              style={{ height: 24, fontSize: 10, padding: '0 8px' }}
              onClick={handlePasteButton}
              title="Read screenshot/image from Windows Clipboard (Win+Shift+S)"
            >
              PASTE IMG
            </button>
            <button
              type="button"
              className="keycap"
              style={{ height: 24, fontSize: 10, padding: '0 8px' }}
              onClick={() => fileInputRef.current?.click()}
            >
              OPEN FILE
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processBlob(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div
          className={`oled-well qr-drop-zone${dragOver ? ' drag-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file && file.type.startsWith('image/')) {
              processBlob(file);
            }
          }}
        >
          <div className="qr-decode-body">
            <div className="qr-thumb-box" onClick={() => fileInputRef.current?.click()} title="Click to choose QR image">
              {previewUrl ? (
                <img src={previewUrl} alt="QR preview" />
              ) : (
                <span className="silkscreen" style={{ fontSize: 9, textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.4 }}>
                  CTRL+V
                  <br />
                  OR DROP
                </span>
              )}
            </div>

            <div className="qr-result-col">
              <div className="silkscreen" style={{ fontSize: 9, color: status === 'ok' ? 'var(--led-ok)' : status === 'error' ? 'var(--led-warn)' : 'var(--ink-silk)' }}>
                {statusMsg}
              </div>

              <div className="qr-decoded-box mono">
                {decoded || 'Paste a screenshot (Win+Shift+S -> Ctrl+V) or select an image to decode offline.'}
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="keycap"
                  style={{ height: 26, fontSize: 10 }}
                  disabled={!decoded}
                  onClick={() => handleCopyText(decoded)}
                >
                  <IconCopy size={11} />
                  <span>COPY</span>
                </button>
                {decoded && isHttpUrl(decoded) && (
                  <button
                    type="button"
                    className="keycap active"
                    style={{ height: 26, fontSize: 10 }}
                    onClick={() => sendToHost('launcher:open', { target: decoded.trim() })}
                  >
                    <IconGlobe size={12} />
                    <span>OPEN URL</span>
                  </button>
                )}
                {decoded && (
                  <button
                    type="button"
                    className="keycap"
                    style={{ height: 26, fontSize: 10 }}
                    onClick={() => setGenText(decoded)}
                    title="Send decoded text to QR Generator"
                  >
                    TO GEN →
                  </button>
                )}
              </div>
            </div>
          </div>

          {history.length > 0 && (
            <div className="qr-history-strip">
              <span className="silkscreen" style={{ fontSize: 8.5 }}>RECENT</span>
              <div className="qr-history-pills">
                {history.map((item, i) => (
                  <button
                    key={`${i}-${item.slice(0, 12)}`}
                    type="button"
                    className="bezel-chip"
                    style={{ height: 20, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    title={`Click to copy: ${item}`}
                    onClick={() => {
                      setDecoded(item);
                      setStatus('ok');
                      setStatusMsg('COPIED FROM HISTORY');
                      handleCopyText(item);
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 12B // QR GENERATOR */}
      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span>12B //</span>
            <strong>QR GENERATOR (SCAN TO PHONE)</strong>
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="bezel-chip"
              style={{ height: 22 }}
              onClick={handlePasteGenText}
              title="Paste latest clipboard text"
            >
              PASTE TEXT
            </button>
            <button
              type="button"
              className="bezel-chip"
              style={{ height: 22 }}
              onClick={() => setGenText('')}
              title="Clear text"
            >
              <IconTrash size={11} />
            </button>
          </div>
        </div>

        <div className="oled-well qr-gen-well">
          <div className="qr-gen-left">
            <textarea
              className="hw-textarea"
              style={{ minHeight: 72, fontSize: 11.5 }}
              placeholder="Type or paste a URL / text to generate a QR code for your phone..."
              value={genText}
              onChange={(e) => setGenText(e.target.value)}
            />
            <div className="silkscreen" style={{ fontSize: 9, justifyContent: 'space-between' }}>
              <span>{genText.trim().length} CHARS</span>
              <span>OFFLINE · ISO-18004</span>
            </div>
          </div>

          <div className="qr-gen-plate">
            {genDataUrl ? (
              <img src={genDataUrl} alt="Generated QR Code" />
            ) : (
              <span className="silkscreen" style={{ fontSize: 9, color: '#555' }}>
                EMPTY
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
