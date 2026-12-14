import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Mic, Type, Square, Trash2, Lock, Check, ArrowRight, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { FeedbackLink, User } from '../types';
import AudioPlayer from '../components/AudioPlayer';
import Avatar from '../components/Avatar';

const MAX_CHARS = 500;
const MAX_SECONDS = 30;

const pickMimeType = (): string | undefined => {
  if (typeof MediaRecorder === 'undefined') return undefined;
  // Safari records mp4, Chrome/Firefox record webm.
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
};

const PublicSubmission: React.FC = () => {
  const { username, linkId, slug } = useParams<{ username?: string; linkId?: string; slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [link, setLink] = useState<FeedbackLink | null>(null);
  const [recipient, setRecipient] = useState<User | null>(null);
  const [content, setContent] = useState('');
  const [contentType, setContentType] = useState<'text' | 'audio'>('text');

  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const target = slug || linkId;
    if (!target) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const { link: l, recipient: r } = await api.public.getLinkInfo(username || target, linkId);
        if (isMounted) {
          setLink(l);
          setRecipient(r);
        }
      } catch {
        // handled by the "not found" state
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, [username, linkId, slug]);

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
  }, []);

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop();
    setIsRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(t => t.stop());
      };
      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => {
          if (prev + 1 >= MAX_SECONDS) {
            stopRecording();
            return MAX_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setError('Microphone access was blocked. Allow it in your browser settings, or send a text message instead.');
    }
  };

  const discardRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingTime(0);
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const canSend = contentType === 'text' ? content.trim().length > 0 : !!audioBlob;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link || !recipient || !canSend || isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      if (contentType === 'text') {
        await api.public.submitReflection(link.id, 'text', {
          content: content.trim(),
          recipientId: recipient.id,
          recipientUsername: recipient.username
        });
      } else if (audioBlob) {
        await api.public.submitReflection(link.id, 'audio', {
          audioBlob,
          audioBase64: await blobToBase64(audioBlob),
          recipientId: recipient.id,
          recipientUsername: recipient.username
        });
      }
      setSubmitted(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!link || !recipient) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center px-6 text-center">
        <h2 className="text-2xl font-bold mb-2">This link isn't working</h2>
        <p className="text-muted mb-6 max-w-sm">It may have been deleted or switched off by its owner. Ask them for a fresh link.</p>
        <Link to="/" className="btn btn-secondary">Go to MirrorMe</Link>
      </div>
    );
  }

  if (submitted) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4 pt-20 pb-10">
        <div className="w-full max-w-md text-center animate-fade-in">
          <div className="w-14 h-14 rounded-full bg-success-soft text-success flex items-center justify-center mx-auto mb-5">
            <Check className="w-7 h-7" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold mb-2">Sent</h2>
          <p className="text-muted mb-8">
            @{recipient.username} got your {contentType === 'text' ? 'message' : 'voice note'}. They can't see who sent it.
          </p>

          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                setSubmitted(false);
                setContent('');
                discardRecording();
              }}
              className="btn btn-secondary w-full"
            >
              Send another
            </button>
            <Link to="/register" className="btn btn-primary w-full">
              Get your own link
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const mm = Math.floor(recordingTime / 60);
  const ss = (recordingTime % 60).toString().padStart(2, '0');

  return (
    <main className="min-h-dvh flex justify-center px-4 pt-20 pb-10 sm:pt-24">
      <div className="w-full max-w-lg">
        {/* Recipient */}
        <div className="flex items-center gap-3 mb-5">
          <Avatar user={recipient} size={48} />
          <div className="min-w-0">
            <p className="font-semibold truncate">@{recipient.username}</p>
            <p className="text-sm text-muted truncate">{link.title}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card p-4 sm:p-6">
          <h1 className="text-xl sm:text-2xl font-bold leading-snug mb-5 break-words">{link.prompt}</h1>

          <div className="segmented mb-4" role="group" aria-label="Message type">
            <button type="button" aria-pressed={contentType === 'text'} onClick={() => setContentType('text')}>
              <Type className="w-4 h-4" /> Text
            </button>
            <button type="button" aria-pressed={contentType === 'audio'} onClick={() => setContentType('audio')}>
              <Mic className="w-4 h-4" /> Voice note
            </button>
          </div>

          {contentType === 'text' ? (
            <div>
              <textarea
                value={content}
                onChange={e => setContent(e.target.value.slice(0, MAX_CHARS))}
                placeholder="Write something honest..."
                rows={6}
                className="field resize-none leading-relaxed"
                disabled={isSubmitting}
                autoFocus
              />
              <div className={`mt-1.5 text-right text-xs tabular-nums ${content.length > MAX_CHARS - 50 ? 'text-warm' : 'text-subtle'}`}>
                {content.length}/{MAX_CHARS}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line-strong bg-ink min-h-[176px] flex flex-col items-center justify-center p-5">
              {audioUrl ? (
                <div className="w-full space-y-3">
                  <AudioPlayer src={audioUrl} />
                  <button type="button" onClick={discardRecording} className="btn btn-ghost btn-sm mx-auto flex">
                    <Trash2 className="w-4 h-4" /> Record again
                  </button>
                </div>
              ) : isRecording ? (
                <div className="flex flex-col items-center gap-3">
                  <p className="font-mono text-2xl tabular-nums text-danger">{mm}:{ss}</p>
                  <div className="w-40 h-1 rounded-full bg-line overflow-hidden">
                    <div className="h-full bg-danger transition-all" style={{ width: `${(recordingTime / MAX_SECONDS) * 100}%` }} />
                  </div>
                  <button type="button" onClick={stopRecording} className="btn btn-secondary mt-1">
                    <Square className="w-4 h-4 fill-current text-danger" /> Stop
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center">
                  <button
                    type="button"
                    onClick={startRecording}
                    className="w-16 h-16 rounded-full bg-accent-strong hover:bg-[#6a70f5] text-white flex items-center justify-center transition-colors"
                    aria-label="Start recording"
                  >
                    <Mic className="w-7 h-7" />
                  </button>
                  <p className="text-sm text-muted">Tap to record, up to {MAX_SECONDS} seconds</p>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-4 flex gap-2 p-3 rounded-xl bg-danger-soft text-danger text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={!canSend || isSubmitting || isRecording} className="btn btn-primary w-full mt-4 h-12">
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Sending...
              </>
            ) : (
              <>Send anonymously</>
            )}
          </button>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-subtle text-center">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            No account needed. Your name is never shared.
          </p>
        </form>
      </div>
    </main>
  );
};

export default PublicSubmission;
