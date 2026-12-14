import React, { useState, useEffect } from 'react';
import { Users, MessageSquare, Radio, Sparkles, Trash2, Send, Mic, RefreshCw, X } from 'lucide-react';
import { api } from '../services/api';
import { StorageService } from '../services/storage';
import { aiService } from '../services/gemini';
import { Message, User, Broadcast } from '../types';
import AudioPlayer from '../components/AudioPlayer';
import Avatar from '../components/Avatar';

const Admin: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'broadcasts' | 'reflections'>('users');
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [activityFilter, setActivityFilter] = useState<'all' | '1d' | '7d' | '30d'>('all');
  
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalMessages: 0,
    voiceNotes: 0,
    activeLinks: 0
  });

  const [loading, setLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<string>('all');

  // Broadcast creation form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [isPublishingBroadcast, setIsPublishingBroadcast] = useState(false);

  // Moderation state
  const [moderatingUserId, setModeratingUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [statsData, logsData, usersData, broadcastsData] = await Promise.all([
        api.admin.getStats(),
        api.admin.getLogs(),
        api.admin.getUsers(activityFilter),
        api.admin.getBroadcasts()
      ]);
      setStats(statsData);
      setMessages(logsData);
      setUsers(usersData);
      setBroadcasts(broadcastsData);
    } catch (err) {
      console.warn('Failed to load live admin data, falling back to local storage:', err);
      const localMessages = StorageService.getMessages();
      const localUsers = StorageService.getUsers();
      const localLinks = StorageService.getLinks();
      setMessages(localMessages);
      setUsers(localUsers);
      setStats({
        totalUsers: localUsers.length,
        totalMessages: localMessages.length,
        voiceNotes: localMessages.filter(m => m.contentType === 'audio').length,
        activeLinks: localLinks.length
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [activityFilter]);

  const handleToggleUserActive = async (userId: string, currentStatus: boolean) => {
    try {
      setModeratingUserId(userId);
      const newStatus = await api.admin.toggleUserActive(userId, currentStatus);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, isActive: newStatus } : u));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update user status';
      alert(msg);
    } finally {
      setModeratingUserId(null);
    }
  };

  const handlePublishBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;

    try {
      setIsPublishingBroadcast(true);
      const created = await api.admin.createBroadcast(broadcastTitle.trim(), broadcastMessage.trim());
      setBroadcasts(prev => [created, ...prev]);
      setBroadcastTitle('');
      setBroadcastMessage('');
      setNotice('Announcement published. Users will see it on their inbox.');
      window.setTimeout(() => setNotice(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to publish broadcast';
      alert(msg);
    } finally {
      setIsPublishingBroadcast(false);
    }
  };

  const handleDeleteBroadcast = async (id: string) => {
    if (!window.confirm('Delete this broadcast announcement?')) return;
    try {
      await api.admin.deleteBroadcast(id);
      setBroadcasts(prev => prev.filter(b => b.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete broadcast';
      alert(msg);
    }
  };

  const filteredMessages = selectedUser === 'all' 
    ? messages 
    : messages.filter(m => m.userId === selectedUser);

  const handleAnalyze = async () => {
    if (filteredMessages.length === 0) return;
    setIsAnalyzing(true);
    const textMessages = filteredMessages.filter(m => m.contentType === 'text');
    const summary = await aiService.analyzeMessages(textMessages);
    setAiSummary(summary);
    setIsAnalyzing(false);
  };

  const lastActive = (u: User) =>
    u.lastActiveAt
      ? new Date(u.lastActiveAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '—';

  const tabs = [
    { id: 'users' as const, label: 'Users', count: users.length, icon: Users },
    { id: 'broadcasts' as const, label: 'Announcements', count: broadcasts.length, icon: Radio },
    { id: 'reflections' as const, label: 'Messages', count: messages.length, icon: MessageSquare }
  ];

  const ModerateButton: React.FC<{ u: User; isActive: boolean }> = ({ u, isActive }) =>
    u.email.toLowerCase() === 'haypexdev@gmail.com' ? (
      <span className="text-xs text-subtle">Owner</span>
    ) : (
      <button
        onClick={() => handleToggleUserActive(u.id, isActive)}
        disabled={moderatingUserId === u.id}
        className={`btn btn-sm ${isActive ? 'btn-danger' : 'btn-secondary'}`}
      >
        {moderatingUserId === u.id ? 'Saving...' : isActive ? 'Suspend' : 'Reactivate'}
      </button>
    );

  const StatusDot: React.FC<{ isActive: boolean }> = ({ isActive }) => (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${isActive ? 'text-success' : 'text-danger'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-success' : 'bg-danger'}`} />
      {isActive ? 'Active' : 'Suspended'}
    </span>
  );

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 pb-16">
      <header className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Admin</h1>
          <p className="text-sm text-muted mt-1">Users, announcements and platform activity.</p>
        </div>
        <button onClick={fetchAdminData} className="icon-btn" title="Refresh" aria-label="Refresh">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-line border border-line rounded-2xl overflow-hidden mb-8">
        <StatCard title="Users" value={stats.totalUsers || users.length} />
        <StatCard title="Messages" value={stats.totalMessages || messages.length} />
        <StatCard title="Voice notes" value={stats.voiceNotes || messages.filter(m => m.contentType === 'audio').length} />
        <StatCard title="Active links" value={stats.activeLinks} />
      </div>

      <div className="flex gap-1 border-b border-line mb-6 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {tabs.map(({ id, label, count, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 h-11 px-3 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${
              activeTab === id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
            <span className="text-xs text-subtle tabular-nums">{count}</span>
          </button>
        ))}
      </div>

      {notice && <div className="mb-5 p-3 rounded-xl bg-success-soft text-success text-sm">{notice}</div>}

      {loading ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="card h-16 animate-pulse" />)}</div>
      ) : (
        <>
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="segmented sm:max-w-sm" role="group" aria-label="Filter by last activity">
                {(['all', '1d', '7d', '30d'] as const).map(f => (
                  <button key={f} aria-pressed={activityFilter === f} onClick={() => setActivityFilter(f)}>
                    {f === 'all' ? 'All' : f === '1d' ? '24h' : f}
                  </button>
                ))}
              </div>

              {users.length === 0 ? (
                <div className="card p-10 text-center text-sm text-muted">No users active in this period.</div>
              ) : (
                <>
                  {/* Mobile: cards */}
                  <div className="md:hidden space-y-2">
                    {users.map(u => {
                      const isActive = u.isActive !== false;
                      return (
                        <div key={u.id} className="card p-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar user={u} size={40} />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">
                                @{u.username}
                                {u.role === 'admin' && <span className="chip ml-2 !text-accent">admin</span>}
                              </p>
                              <p className="text-xs text-muted truncate">{u.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-3 mt-3 pt-3 border-t border-line">
                            <div className="flex flex-col gap-0.5">
                              <StatusDot isActive={isActive} />
                              <span className="text-xs text-subtle">Last seen {lastActive(u)}</span>
                            </div>
                            <ModerateButton u={u} isActive={isActive} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop: table */}
                  <div className="hidden md:block card overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-subtle border-b border-line">
                          <th className="font-medium py-3 px-4">User</th>
                          <th className="font-medium py-3 px-4">Role</th>
                          <th className="font-medium py-3 px-4">Status</th>
                          <th className="font-medium py-3 px-4">Last active</th>
                          <th className="py-3 px-4" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {users.map(u => {
                          const isActive = u.isActive !== false;
                          return (
                            <tr key={u.id} className="hover:bg-raised/50">
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3 min-w-0">
                                  <Avatar user={u} size={34} />
                                  <div className="min-w-0">
                                    <p className="font-medium truncate">@{u.username}</p>
                                    <p className="text-xs text-muted truncate max-w-[260px]">{u.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 capitalize text-muted">{u.role || 'user'}</td>
                              <td className="py-3 px-4"><StatusDot isActive={isActive} /></td>
                              <td className="py-3 px-4 text-muted tabular-nums">{lastActive(u)}</td>
                              <td className="py-3 px-4 text-right"><ModerateButton u={u} isActive={isActive} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'broadcasts' && (
            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
              <form onSubmit={handlePublishBroadcast} className="card p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
                <div>
                  <h2 className="font-semibold font-sans tracking-normal">New announcement</h2>
                  <p className="text-xs text-muted mt-0.5">Shows at the top of every user's inbox.</p>
                </div>
                <div>
                  <label className="label" htmlFor="bc-title">Title</label>
                  <input id="bc-title" type="text" value={broadcastTitle} onChange={e => setBroadcastTitle(e.target.value)} placeholder="Scheduled maintenance" className="field" required />
                </div>
                <div>
                  <label className="label" htmlFor="bc-msg">Message</label>
                  <textarea id="bc-msg" rows={4} value={broadcastMessage} onChange={e => setBroadcastMessage(e.target.value)} className="field resize-none" required />
                </div>
                <button type="submit" disabled={isPublishingBroadcast} className="btn btn-primary w-full">
                  <Send className="w-4 h-4" />
                  {isPublishingBroadcast ? 'Publishing...' : 'Publish'}
                </button>
              </form>

              <div className="space-y-2">
                {broadcasts.length === 0 ? (
                  <div className="card p-10 text-center text-sm text-muted">No announcements yet.</div>
                ) : (
                  broadcasts.map(b => (
                    <div key={b.id} className="card p-4 flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-subtle mb-1">
                          {new Date(b.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="font-semibold break-words">{b.title}</p>
                        <p className="text-sm text-muted mt-0.5 whitespace-pre-wrap break-words">{b.message}</p>
                      </div>
                      <button onClick={() => handleDeleteBroadcast(b.id)} className="icon-btn hover:!text-danger" title="Delete" aria-label="Delete announcement">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'reflections' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <select value={selectedUser} onChange={e => setSelectedUser(e.target.value)} className="field sm:max-w-xs">
                  <option value="all">All users</option>
                  {users.map(u => <option key={u.id} value={u.id}>@{u.username}</option>)}
                </select>
                <button onClick={handleAnalyze} disabled={isAnalyzing || filteredMessages.length === 0} className="btn btn-secondary">
                  <Sparkles className="w-4 h-4" />
                  {isAnalyzing ? 'Summarizing...' : 'Summarize'}
                </button>
              </div>

              {aiSummary && (
                <div className="card p-4 animate-fade-in">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-accent" /> Summary</p>
                    <button onClick={() => setAiSummary(null)} className="icon-btn -m-1.5" aria-label="Dismiss"><X className="w-4 h-4" /></button>
                  </div>
                  <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap">{aiSummary}</p>
                </div>
              )}

              {filteredMessages.length === 0 ? (
                <div className="card p-10 text-center text-sm text-muted">No messages for this filter.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredMessages.map(msg => (
                    <div key={msg.id} className="card p-4 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-xs text-subtle mb-2">
                        <span className="truncate">To @{msg.recipientUsername || 'user'}</span>
                        <span className="shrink-0">{new Date(msg.createdAt).toLocaleDateString()}</span>
                      </div>
                      {msg.contentType === 'text' ? (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs text-muted flex items-center gap-1.5"><Mic className="w-3.5 h-3.5" /> Voice note</p>
                          <AudioPlayer src={msg.audioContent} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
};

const StatCard: React.FC<{ title: string; value: number }> = ({ title, value }) => (
  <div className="bg-surface p-4 sm:p-5">
    <p className="text-xs text-muted mb-1">{title}</p>
    <p className="text-2xl sm:text-3xl font-display font-bold tabular-nums">{value.toLocaleString()}</p>
  </div>
);

export default Admin;
