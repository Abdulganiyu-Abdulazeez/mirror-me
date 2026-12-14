import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toPng, getFontEmbedCSS } from 'html-to-image';
import { Download, Share2, X, Copy, Check, AudioLines } from 'lucide-react';
import { Message, User, FeedbackLink } from '../types';

interface StoryCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  message: Message | null;
  user: User;
  links: FeedbackLink[];
}

type Style = 'ink' | 'paper' | 'accent';
type Format = 'story' | 'square';

const STYLES: Record<Style, { label: string; bg: string; fg: string; muted: string; mark: string; rule: string }> = {
  ink: { label: 'Ink', bg: '#0f0f12', fg: '#eeede8', muted: '#8c8a94', mark: '#8b90ff', rule: '#2b2b33' },
  paper: { label: 'Paper', bg: '#f3f1ea', fg: '#16161a', muted: '#6e6c76', mark: '#5b61f0', rule: '#dcd8cc' },
  accent: { label: 'Indigo', bg: '#5b61f0', fg: '#ffffff', muted: '#d4d6ff', mark: '#ffffff', rule: 'rgba(255,255,255,0.25)' }
};

// The card is laid out at this size, previewed scaled-down, and exported at 3x (1080px wide).
const CARD_W = 360;
const CARD_H: Record<Format, number> = { story: 640, square: 360 };

// Embedding web fonts is the slow part of export; do it once and reuse.
let fontCssPromise: Promise<string> | null = null;
const loadFontCss = (node: HTMLElement) => {
  if (!fontCssPromise) {
    fontCssPromise = getFontEmbedCSS(node).catch(() => {
      fontCssPromise = null;
      return '';
    });
  }
  return fontCssPromise;
};

const fontSizeFor = (text: string, format: Format) => {
  const n = text.length;
  const base = n < 60 ? 30 : n < 140 ? 24 : n < 260 ? 19 : 16;
  return format === 'square' ? Math.round(base * 0.82) : base;
};

export const StoryCardModal: React.FC<StoryCardModalProps> = ({ isOpen, onClose, message, user, links }) => {
  const [style, setStyle] = useState<Style>('ink');
  const [format, setFormat] = useState<Format>('story');
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState(0.8);
  const cardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // Warm the font cache as soon as the sheet opens so Download feels instant.
  useEffect(() => {
    if (!isOpen) return;
    const t = window.setTimeout(() => { if (cardRef.current) loadFontCss(cardRef.current); }, 50);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  // Fit the fixed-size card into whatever space the preview area has.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const w = stage.clientWidth;
      const maxH = Math.min(window.innerHeight * 0.5, 520);
      setScale(Math.min(1, w / CARD_W, maxH / CARD_H[format]));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [format, isOpen]);

  if (!isOpen || !message) return null;

  const link = links.find(l => l.id === message.linkId);
  const prompt = link?.prompt || '';
  const theme = STYLES[style];
  const isText = message.contentType === 'text';
  const text = message.content || '';
  const shareHost = window.location.host;
  const shareUrl = `${window.location.origin}${window.location.pathname}#/u/${user.username}/${message.linkId}`;
  const fileBase = `mirrorme-${user.username}-${message.id.slice(0, 8)}`;

  const renderPng = async () => {
    if (!cardRef.current) throw new Error('Card not ready');
    await document.fonts?.ready;
    const fontEmbedCSS = await loadFontCss(cardRef.current);
    return toPng(cardRef.current, { pixelRatio: 3, fontEmbedCSS: fontEmbedCSS || undefined });
  };

  const handleDownload = async () => {
    setBusy('download');
    setError(null);
    try {
      const dataUrl = await renderPng();
      const a = document.createElement('a');
      a.download = `${fileBase}.png`;
      a.href = dataUrl;
      a.click();
    } catch (err) {
      console.error('Card export failed:', err);
      setError("Couldn't create the image. Try again, or take a screenshot of the preview.");
    } finally {
      setBusy(null);
    }
  };

  const canShareFiles = typeof navigator !== 'undefined' && !!navigator.canShare;

  const handleShare = async () => {
    setBusy('share');
    setError(null);
    try {
      const blob = await (await fetch(await renderPng())).blob();
      const file = new File([blob], `${fileBase}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `Send me an anonymous message: ${shareUrl}` });
      } else {
        await handleDownload();
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setError("Sharing isn't available here. Use Download instead.");
      }
    } finally {
      setBusy(null);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn't copy to the clipboard.");
    }
  };

  const handleDownloadAudio = async () => {
    const src = message.audioContent;
    if (!src) return;
    try {
      const blob = await (await fetch(src)).blob();
      const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileBase}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(src, '_blank', 'noopener');
    }
  };

  const h = CARD_H[format];

  return (
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="Download response">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />

      <div className="relative w-full sm:max-w-3xl max-h-[92dvh] overflow-y-auto bg-surface border border-line rounded-t-2xl sm:rounded-2xl animate-fade-in">
        <header className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 h-14 bg-surface border-b border-line">
          <h3 className="font-semibold">Download response</h3>
          <button onClick={onClose} className="icon-btn" aria-label="Close"><X className="w-5 h-5" /></button>
        </header>

        <div className="grid sm:grid-cols-[1fr_260px] gap-5 sm:gap-6 p-4 sm:p-6">
          {/* Preview */}
          <div ref={stageRef} className="rounded-xl bg-ink border border-line flex items-center justify-center p-4 overflow-hidden min-w-0">
            <div style={{ width: CARD_W * scale, height: h * scale }}>
              <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: CARD_W, height: h }}>
                <div
                  ref={cardRef}
                  style={{
                    width: CARD_W,
                    height: h,
                    background: theme.bg,
                    color: theme.fg,
                    fontFamily: "'Inter', system-ui, sans-serif",
                    padding: format === 'story' ? 32 : 26,
                    display: 'flex',
                    flexDirection: 'column',
                    boxSizing: 'border-box'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: theme.muted }}>
                    <span style={{ fontFamily: "'Bricolage Grotesque', sans-serif", fontWeight: 700, color: theme.fg, fontSize: 14 }}>MirrorMe</span>
                    <span>Anonymous message</span>
                  </div>

                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 0 }}>
                    {prompt && (
                      <p style={{ fontSize: 13, lineHeight: 1.45, color: theme.muted, margin: '0 0 14px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {prompt}
                      </p>
                    )}
                    <div style={{ fontFamily: "'Bricolage Grotesque', sans-serif", fontSize: 56, lineHeight: 0.6, color: theme.mark, fontWeight: 700, height: 26 }}>“</div>
                    {isText ? (
                      <p
                        style={{
                          fontFamily: "'Bricolage Grotesque', sans-serif",
                          fontWeight: 500,
                          fontSize: fontSizeFor(text, format),
                          lineHeight: 1.28,
                          letterSpacing: '-0.01em',
                          margin: 0,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          overflow: 'hidden'
                        }}
                      >
                        {text}
                      </p>
                    ) : (
                      <div>
                        <p style={{ fontFamily: "'Bricolage Grotesque', sans-serif", fontWeight: 500, fontSize: 26, margin: '0 0 16px' }}>
                          Someone sent me a voice note.
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 3, height: 36 }}>
                          {[30, 55, 40, 80, 60, 95, 50, 70, 35, 85, 65, 45, 75, 40, 90, 55, 30, 60, 45, 25].map((v, i) => (
                            <span key={i} style={{ width: 4, height: `${v}%`, borderRadius: 2, background: theme.mark, opacity: 0.85 }} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ borderTop: `1px solid ${theme.rule}`, paddingTop: 14, fontSize: 12 }}>
                    <p style={{ margin: '0 0 3px', color: theme.fg, fontWeight: 600 }}>Send me one too, @{user.username}</p>
                    <p style={{ margin: 0, color: theme.muted, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, wordBreak: 'break-all' }}>
                      {shareHost}/#/u/{user.username}/{message.linkId}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5">
            <div>
              <span className="label">Style</span>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(STYLES) as Style[]).map(s => (
                  <button
                    key={s}
                    onClick={() => setStyle(s)}
                    aria-pressed={style === s}
                    className={`h-16 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                      style === s ? 'border-accent text-fg' : 'border-line text-muted hover:border-line-strong'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-md border border-line-strong" style={{ background: STYLES[s].bg }} />
                    {STYLES[s].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="label">Size</span>
              <div className="segmented">
                <button aria-pressed={format === 'story'} onClick={() => setFormat('story')}>Story 9:16</button>
                <button aria-pressed={format === 'square'} onClick={() => setFormat('square')}>Post 1:1</button>
              </div>
            </div>

            {error && <p className="text-sm text-danger">{error}</p>}

            <div className="space-y-2 pt-1">
              <button onClick={handleDownload} disabled={busy !== null} className="btn btn-primary w-full">
                {busy === 'download' ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
                Download image
              </button>
              {canShareFiles && (
                <button onClick={handleShare} disabled={busy !== null} className="btn btn-secondary w-full">
                  <Share2 className="w-4 h-4" /> Share
                </button>
              )}
              {isText ? (
                <button onClick={handleCopyText} className="btn btn-ghost w-full">
                  {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy text'}
                </button>
              ) : (
                <button onClick={handleDownloadAudio} className="btn btn-ghost w-full">
                  <AudioLines className="w-4 h-4" /> Download audio file
                </button>
              )}
            </div>
            <p className="text-xs text-subtle">Images are saved at 1080px wide, ready for Instagram, WhatsApp or Snapchat.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoryCardModal;
