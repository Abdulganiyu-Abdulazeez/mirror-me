import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Copy, Check, Plus, Trash2, Wand2, Mic, ExternalLink, Download, Share2, Sparkles, RefreshCw, X, Megaphone, Inbox, Link2 } from 'lucide-react';
import { User, FeedbackLink, Message, Broadcast } from '../types';
import { api } from '../services/api';
import { aiService } from '../services/gemini';
import StoryCardModal from '../components/StoryCardModal';
import AudioPlayer from '../components/AudioPlayer';

const POLL_MS = 15000;
const LINK_TYPES = ['general', 'advice', 'confession', 'first-impression'] as const;

const timeAgo = (ts: number) => {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const Dashboard: React.FC<{ user: User }> = ({ user }) => {
  const [links, setLinks] = useState<FeedbackLink[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(() => JSON.parse(localStorage.getItem('mm_dismissed_broadcasts') || '[]'));
  const [selectedLinkId, setSelectedLinkId] = useState<string>('all');
  const [mobileTab, setMobileTab] = useState<'inbox' | 'links'>('inbox');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // "New" tracking: anything newer than the last time the owner looked.
  const seenKey = `mm_last_seen_${user.id}`;
  const [lastSeen] = useState<number>(() => Number(localStorage.getItem(seenKey) || 0));
  useEffect(() => {
    const mark = () => localStorage.setItem(seenKey, String(Date.now()));
    window.addEventListener('beforeunload', mark);
    return () => { mark(); window.removeEventListener('beforeunload', mark); };
  }, [seenKey]);

  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkPrompt, setNewLinkPrompt] = useState('');
  const [newLinkType, setNewLinkType] = useState<FeedbackLink['type']>('general');
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([]);
  const [isGeneratingPrompts, setIsGeneratingPrompts] = useState(false);
  const [creating, setCreating] = useState(false);

  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [downloadMsg, setDownloadMsg] = useState<Message | null>(null);

  const messageIds = useRef<Set<string>>(new Set());
  const loadedOnce = useRef(false);
  const closeDownload = useCallback(() => setDownloadMsg(null), []);

  const showToast = (t: string) => {
    setToast(t);
    window.setTimeout(() => setToast(null), 2500);
  };

  const loadMessages = useCallback(async (silent = true) => {
    if (!silent) setRefreshing(true);
    try {
      const fetched = await api.messages.getMessages(user.id);
      const fresh = fetched.filter(m => !messageIds.current.has(m.id));
      if (loadedOnce.current && fresh.length > 0) {
        showToast(fresh.length === 1 ? 'New message received' : `${fresh.length} new messages`);
      }
      messageIds.current = new Set(fetched.map(m => m.id));
      loadedOnce.current = true;
      setMessages(fetched);
    } catch (err) {
      console.warn('Message refresh failed:', err);
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [user.id]);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const [fetchedLinks, fetchedBroadcasts] = await Promise.all([
          api.links.getLinks(user.id),
          api.broadcasts.getActive().catch(() => [])
        ]);
        if (isMounted) {
          setLinks(fetchedLinks);
          setBroadcasts(fetchedBroadcasts);
        }
        await loadMessages();
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, [user.id, loadMessages]);

  // Live inbox: poll while visible and refresh as soon as the tab comes back.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadMessages();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && loadMessages();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [loadMessages]);

  const shareUrlFor = (id: string) =>
    `${window.location.origin}${window.location.pathname.replace(/\/$/, '')}/#/u/${user.username}/${id}`;

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await api.links.createLink(
        newLinkTitle.trim() || 'Untitled link',
        newLinkPrompt.trim() || "Tell me something you've been meaning to say",
        newLinkType
      );
      setLinks(prev => [created, ...prev.filter(l => l.id !== created.id)]);
      setNewLinkTitle('');
      setNewLinkPrompt('');
      setSuggestedPrompts([]);
      setIsCreatingLink(false);
      setMobileTab('links');
      showToast('Link created');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create link');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(shareUrlFor(id));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      window.prompt('Copy your link:', shareUrlFor(id));
    }
  };

  const handleShareLink = async (link: FeedbackLink) => {
    const url = shareUrlFor(link.id);
    if (navigator.share) {
      try { await navigator.share({ title: link.title, text: link.prompt, url }); } catch { /* cancelled */ }
    } else {
      handleCopy(link.id);
    }
  };

  const handleDeleteLink = async (id: string) => {
    if (!window.confirm('Delete this link? People with it will no longer be able to send messages.')) return;
    try {
      await api.links.deleteLink(id);
      setLinks(prev => prev.filter(l => l.id !== id));
      if (selectedLinkId === id) setSelectedLinkId('all');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete link');
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!window.confirm('Delete this message? This cannot be undone.')) return;
    try {
      await api.messages.deleteMessage(id);
      messageIds.current.delete(id);
      setMessages(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete message');
    }
  };

  const handleSuggestPrompts = async () => {
    setIsGeneratingPrompts(true);
    try {
      setSuggestedPrompts(await aiService.generatePrompts(newLinkType || 'honest opinions'));
    } catch {
      setSuggestedPrompts([
        "What's one thing you've never said to my face?",
        "What's my biggest strength and my biggest flaw?",
        'What was your honest first impression of me?'
      ]);
    } finally {
      setIsGeneratingPrompts(false);
    }
  };

  const filteredMessages = selectedLinkId === 'all' ? messages : messages.filter(m => m.linkId === selectedLinkId);
  const selectedLink = links.find(l => l.id === selectedLinkId);
  const newCount = messages.filter(m => m.createdAt > lastSeen).length;

  const handleAnalyze = async () => {
    const textMessages = filteredMessages.filter(m => m.contentType === 'text');
    if (textMessages.length === 0) return;
    setIsAnalyzing(true);
    setAiSummary(await aiService.analyzeMessages(textMessages));
    setIsAnalyzing(false);
  };

  const visibleBroadcasts = broadcasts.filter(b => !dismissed.includes(b.id));
  const dismissBroadcast = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    localStorage.setItem('mm_dismissed_broadcasts', JSON.stringify(next));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 pb-16">
      <header className="flex items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold truncate">Hi, {user.username}</h1>
          <p className="text-sm text-muted mt-1">
            {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            {newCount > 0 && <span className="text-warm"> · {newCount} new</span>}
          </p>
        </div>
        <button
          onClick={() => { setIsCreatingLink(true); setSuggestedPrompts([]); }}
          className="btn btn-primary shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">New link</span>
          <span className="sm:hidden">New</span>
        </button>
      </header>

      {visibleBroadcasts.length > 0 && (
        <div className="space-y-2 mb-6">
          {visibleBroadcasts.map(b => (
            <div key={b.id} className="flex gap-3 p-3 sm:p-4 rounded-xl bg-warm-soft border border-warm/20">
              <Megaphone className="w-4 h-4 text-warm shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{b.title}</p>
                <p className="text-sm text-muted mt-0.5 break-words">{b.message}</p>
              </div>
              <button onClick={() => dismissBroadcast(b.id)} className="icon-btn -m-1.5" aria-label="Dismiss">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Mobile tabs */}
      <div className="segmented lg:hidden mb-5">
        <button aria-pressed={mobileTab === 'inbox'} onClick={() => setMobileTab('inbox')}>
          <Inbox className="w-4 h-4" /> Inbox
        </button>
        <button aria-pressed={mobileTab === 'links'} onClick={() => setMobileTab('links')}>
          <Link2 className="w-4 h-4" /> Links ({links.length})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 lg:gap-8 items-start">
        {/* Links */}
        <aside className={`${mobileTab === 'links' ? 'block' : 'hidden'} lg:block lg:sticky lg:top-20 space-y-3`}>
          <div className="hidden lg:flex items-center justify-between h-9">
            <h2 className="text-sm font-semibold text-muted font-sans tracking-normal">Your links</h2>
          </div>

          {loading ? (
            <div className="card h-32 animate-pulse" />
          ) : links.length === 0 ? (
            <div className="card p-6 text-center">
              <p className="text-sm text-muted mb-4">Create a link, share it, and people can message you anonymously. They don't need an account.</p>
              <button onClick={() => setIsCreatingLink(true)} className="btn btn-secondary btn-sm">
                <Plus className="w-4 h-4" /> Create your first link
              </button>
            </div>
          ) : (
            links.map(link => {
              const count = messages.filter(m => m.linkId === link.id).length;
              const isSelected = selectedLinkId === link.id;
              return (
                <div key={link.id} className={`card p-4 transition-colors ${isSelected ? 'border-accent' : ''}`}>
                  <button
                    onClick={() => {
                      setSelectedLinkId(isSelected ? 'all' : link.id);
                      setMobileTab('inbox');
                    }}
                    className="block w-full text-left"
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="chip capitalize">{(link.type || 'general').replace('-', ' ')}</span>
                      <span className="text-xs text-subtle">{count} {count === 1 ? 'message' : 'messages'}</span>
                    </div>
                    <p className="font-semibold break-words">{link.title}</p>
                    <p className="text-sm text-muted mt-0.5 line-clamp-2 break-words">{link.prompt}</p>
                  </button>

                  <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-line">
                    <button onClick={() => handleCopy(link.id)} className="btn btn-secondary btn-sm flex-1">
                      {copiedId === link.id ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                      {copiedId === link.id ? 'Copied' : 'Copy link'}
                    </button>
                    <button onClick={() => handleShareLink(link)} className="icon-btn" title="Share" aria-label="Share link">
                      <Share2 className="w-4 h-4" />
                    </button>
                    <a href={shareUrlFor(link.id)} target="_blank" rel="noreferrer" className="icon-btn" title="Open as a visitor" aria-label="Open link">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button onClick={() => handleDeleteLink(link.id)} className="icon-btn hover:!text-danger" title="Delete link" aria-label="Delete link">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </aside>

        {/* Inbox */}
        <section className={`${mobileTab === 'inbox' ? 'block' : 'hidden'} lg:block min-w-0`}>
          <div className="flex items-center justify-between gap-3 mb-3 min-h-9">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-semibold text-muted font-sans tracking-normal shrink-0">Inbox</h2>
              {selectedLink && (
                <button onClick={() => setSelectedLinkId('all')} className="chip max-w-[180px] hover:text-fg">
                  <span className="truncate">{selectedLink.title}</span>
                  <X className="w-3 h-3 shrink-0" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {filteredMessages.some(m => m.contentType === 'text') && (
                <button onClick={handleAnalyze} disabled={isAnalyzing} className="btn btn-ghost btn-sm">
                  <Sparkles className="w-4 h-4" />
                  <span className="hidden sm:inline">{isAnalyzing ? 'Summarizing...' : 'Summarize'}</span>
                </button>
              )}
              <button onClick={() => loadMessages(false)} className="icon-btn" title="Refresh" aria-label="Refresh inbox">
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {aiSummary && (
            <div className="card p-4 mb-4 animate-fade-in">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-accent" /> Summary</p>
                <button onClick={() => setAiSummary(null)} className="icon-btn -m-1.5" aria-label="Dismiss summary"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap">{aiSummary}</p>
            </div>
          )}

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map(i => <div key={i} className="card h-36 animate-pulse" />)}
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="card p-8 sm:p-12 text-center">
              <Inbox className="w-8 h-8 text-subtle mx-auto mb-3" />
              <p className="font-semibold mb-1">No messages yet</p>
              <p className="text-sm text-muted max-w-xs mx-auto">
                Share a link on WhatsApp, Instagram or Snapchat. New messages show up here automatically.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredMessages.map(msg => {
                const msgLink = links.find(l => l.id === msg.linkId);
                const isNew = msg.createdAt > lastSeen;
                return (
                  <article key={msg.id} className={`card p-4 flex flex-col min-w-0 ${isNew ? 'border-warm/40' : ''}`}>
                    <div className="flex items-center gap-2 mb-2.5 text-xs text-subtle min-w-0">
                      {isNew && <span className="w-1.5 h-1.5 rounded-full bg-warm shrink-0" aria-label="New" />}
                      <span className="truncate">{msgLink?.title || 'Message'}</span>
                      <span className="shrink-0">· {timeAgo(msg.createdAt)}</span>
                    </div>

                    <div className="flex-1">
                      {msg.contentType === 'text' ? (
                        <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-sm text-muted flex items-center gap-1.5"><Mic className="w-4 h-4" /> Voice note</p>
                          <AudioPlayer src={msg.audioContent} />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1 mt-3 pt-3 border-t border-line">
                      <button onClick={() => setDownloadMsg(msg)} className="btn btn-ghost btn-sm">
                        <Download className="w-4 h-4" /> Download
                      </button>
                      <button onClick={() => handleDeleteMessage(msg.id)} className="icon-btn hover:!text-danger" title="Delete" aria-label="Delete message">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create link sheet */}
      {isCreatingLink && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-6">
          <div className="absolute inset-0 bg-black/70" onClick={() => setIsCreatingLink(false)} />
          <form
            onSubmit={handleCreateLink}
            className="relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-surface border border-line rounded-t-2xl sm:rounded-2xl animate-fade-in"
          >
            <header className="sticky top-0 bg-surface flex items-center justify-between px-4 sm:px-6 h-14 border-b border-line">
              <h3 className="font-semibold font-sans tracking-normal">New link</h3>
              <button type="button" onClick={() => setIsCreatingLink(false)} className="icon-btn" aria-label="Close"><X className="w-5 h-5" /></button>
            </header>

            <div className="p-4 sm:p-6 space-y-5">
              <div>
                <span className="label">Type</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LINK_TYPES.map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setNewLinkType(type)}
                      aria-pressed={newLinkType === type}
                      className={`h-10 rounded-lg border text-sm font-medium capitalize transition-colors ${
                        newLinkType === type ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'
                      }`}
                    >
                      {type.replace('-', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label" htmlFor="link-title">Title (only you see this)</label>
                <input id="link-title" type="text" value={newLinkTitle} onChange={e => setNewLinkTitle(e.target.value)} placeholder="e.g. Class of 2026" className="field" required maxLength={60} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label !mb-0" htmlFor="link-prompt">Question people will answer</label>
                  <button type="button" onClick={handleSuggestPrompts} disabled={isGeneratingPrompts} className="text-xs font-medium text-accent hover:underline flex items-center gap-1 disabled:opacity-50">
                    <Wand2 className="w-3.5 h-3.5" />
                    {isGeneratingPrompts ? 'Thinking...' : 'Suggest'}
                  </button>
                </div>
                <textarea id="link-prompt" value={newLinkPrompt} onChange={e => setNewLinkPrompt(e.target.value)} placeholder="What's one thing you've always wanted to tell me?" rows={3} className="field resize-none" required maxLength={200} />
              </div>

              {suggestedPrompts.length > 0 && (
                <div className="space-y-1.5">
                  {suggestedPrompts.map((p, idx) => (
                    <button key={idx} type="button" onClick={() => setNewLinkPrompt(p)} className="block w-full text-left text-sm px-3 py-2 rounded-lg border border-line text-muted hover:text-fg hover:border-line-strong">
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <footer className="sticky bottom-0 bg-surface flex gap-2 p-4 sm:px-6 border-t border-line">
              <button type="button" onClick={() => setIsCreatingLink(false)} className="btn btn-secondary flex-1">Cancel</button>
              <button type="submit" disabled={creating} className="btn btn-primary flex-1">{creating ? 'Creating...' : 'Create link'}</button>
            </footer>
          </form>
        </div>
      )}

      <StoryCardModal
        isOpen={!!downloadMsg}
        onClose={closeDownload}
        message={downloadMsg}
        user={user}
        links={links}
      />

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-xl bg-raised border border-line-strong text-sm font-medium shadow-lg animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
