import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, X, AlertCircle, ArrowLeft, Trash2, Loader2 } from 'lucide-react';
import { User } from '../types';
import { api } from '../services/api';

interface ProfileProps {
  user: User;
  setUser: (user: User) => void;
}

const Profile: React.FC<ProfileProps> = ({ user, setUser }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState(user.username);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.avatarUrl || null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarRemoved, setAvatarRemoved] = useState(false);

  // Username validation & availability
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'current' | 'available' | 'taken' | 'invalid'>('current');
  const [usernameMessage, setUsernameMessage] = useState<string>('');

  // Save states
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync state if user prop changes
  useEffect(() => {
    setUsername(user.username);
    setAvatarPreview(user.avatarUrl || null);
  }, [user]);

  // Debounced username availability check
  useEffect(() => {
    const clean = username.trim().toLowerCase();

    if (!clean || clean.length < 3) {
      setUsernameStatus('invalid');
      setUsernameMessage('Username must be at least 3 characters.');
      return;
    }

    if (clean === user.username.toLowerCase()) {
      setUsernameStatus('current');
      setUsernameMessage('Your current handle.');
      return;
    }

    // Only allow alphanumeric and underscore
    if (!/^[a-z0-9_]+$/.test(clean)) {
      setUsernameStatus('invalid');
      setUsernameMessage('Only letters, numbers, and underscores allowed.');
      return;
    }

    setIsCheckingUsername(true);
    setUsernameStatus('invalid');
    setUsernameMessage('Checking availability...');

    const timer = setTimeout(async () => {
      try {
        const available = await api.profile.checkUsername(clean, user.id);
        if (available) {
          setUsernameStatus('available');
          setUsernameMessage(`@${clean} is available!`);
        } else {
          setUsernameStatus('taken');
          setUsernameMessage(`@${clean} is already taken by another user.`);
        }
      } catch (err) {
        setUsernameStatus('available');
        setUsernameMessage('Available');
      } finally {
        setIsCheckingUsername(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [username, user.id, user.username]);

  // Handle Photo Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image size exceeds 5MB limit.');
      return;
    }

    setAvatarFile(file);
    setAvatarRemoved(false);

    const reader = new FileReader();
    reader.onload = () => {
      setAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Remove Photo
  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
    setAvatarRemoved(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Handle Form Submit
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3) {
      setErrorMessage('Username must be at least 3 characters.');
      return;
    }

    if (usernameStatus === 'taken' || usernameStatus === 'invalid') {
      setErrorMessage(usernameMessage || 'Please choose an available username.');
      return;
    }

    setIsSaving(true);

    try {
      let finalAvatarUrl = avatarPreview;

      // If user uploaded a new photo file, upload it
      if (avatarFile) {
        finalAvatarUrl = await api.profile.uploadAvatar(avatarFile, user.id);
      } else if (avatarRemoved) {
        finalAvatarUrl = '';
      }

      const updatedUser = await api.profile.updateProfile(user.id, {
        username: cleanUsername,
        avatarUrl: finalAvatarUrl || undefined
      });

      setUser(updatedUser);
      setIsSaving(false);
      setSaveSuccess(true);

      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      setIsSaving(false);
      setErrorMessage(err.message || 'Failed to update profile. Please try again.');
    }
  };

  const statusColor =
    usernameStatus === 'available' ? 'text-success' : usernameStatus === 'taken' ? 'text-danger' : 'text-subtle';

  return (
    <main className="max-w-xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 pb-16">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg mb-6">
        <ArrowLeft className="w-4 h-4" /> Inbox
      </Link>

      <h1 className="text-2xl sm:text-3xl font-bold mb-1">Profile</h1>
      <p className="text-muted mb-8">People see your photo and username when they open your link.</p>

      {saveSuccess && (
        <div className="mb-5 p-3 rounded-xl bg-success-soft text-success text-sm flex items-center gap-2 animate-fade-in">
          <Check className="w-4 h-4 shrink-0" /> Saved. Your links now show these details.
        </div>
      )}
      {errorMessage && (
        <div className="mb-5 p-3 rounded-xl bg-danger-soft text-danger text-sm flex items-center gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0" /> {errorMessage}
        </div>
      )}

      <form onSubmit={handleSave} className="card divide-y divide-line">
        {/* Photo */}
        <div className="p-4 sm:p-6 flex items-center gap-4 sm:gap-5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="relative w-20 h-20 rounded-full overflow-hidden bg-accent-soft shrink-0 group"
            aria-label="Change photo"
          >
            {avatarPreview ? (
              <img src={avatarPreview} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="w-full h-full flex items-center justify-center text-3xl font-semibold text-accent uppercase">
                {username[0] || user.username[0] || 'U'}
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0 h-7 bg-black/60 flex items-center justify-center">
              <Camera className="w-4 h-4 text-white" />
            </span>
          </button>
          <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={handleFileChange} />
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-secondary btn-sm">Upload photo</button>
              {avatarPreview && (
                <button type="button" onClick={handleRemoveAvatar} className="btn btn-ghost btn-sm">
                  <Trash2 className="w-4 h-4" /> Remove
                </button>
              )}
            </div>
            <p className="text-xs text-subtle mt-2">JPG, PNG or WebP, up to 5MB.</p>
          </div>
        </div>

        {/* Username */}
        <div className="p-4 sm:p-6">
          <label className="label" htmlFor="profile-username">Username</label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle select-none">@</span>
            <input
              id="profile-username"
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              maxLength={25}
              autoCapitalize="none"
              className="field pl-8 pr-10"
              required
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              {isCheckingUsername ? (
                <Loader2 className="w-4 h-4 text-muted animate-spin" />
              ) : usernameStatus === 'available' ? (
                <Check className="w-4 h-4 text-success" />
              ) : usernameStatus === 'taken' ? (
                <X className="w-4 h-4 text-danger" />
              ) : null}
            </span>
          </div>
          <p className={`text-xs mt-1.5 ${statusColor}`}>{usernameMessage}</p>
        </div>

        {/* Account */}
        <div className="p-4 sm:p-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <span className="text-muted">Email</span>
          <span className="truncate text-right sm:text-left">{user.email || 'Not set'}</span>
          <span className="text-muted">Account</span>
          <span className="text-right sm:text-left">{user.role === 'admin' ? 'Administrator' : 'Member'}</span>
        </div>

        <div className="p-4 sm:p-6 flex gap-2 sm:justify-end">
          <Link to="/dashboard" className="btn btn-secondary flex-1 sm:flex-none">Cancel</Link>
          <button
            type="submit"
            disabled={isSaving || isCheckingUsername || usernameStatus === 'taken' || usernameStatus === 'invalid'}
            className="btn btn-primary flex-1 sm:flex-none"
          >
            {isSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : 'Save changes'}
          </button>
        </div>
      </form>
    </main>
  );
};

export default Profile;

