import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { User } from './types';
import { StorageService } from './services/storage';

// Pages
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import PublicSubmission from './pages/PublicSubmission';
import Admin from './pages/Admin';
import Workflow from './pages/Workflow';
import Profile from './pages/Profile';

import { api, ensureFreshToken } from './services/api';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleAuthInit = async () => {
      // Supabase OAuth redirect: #access_token=...&refresh_token=...
      const fullHash = window.location.hash || '';
      if (fullHash.includes('access_token=')) {
        const tokenPart = fullHash.substring(fullHash.indexOf('access_token='));
        const params = new URLSearchParams(tokenPart);
        const token = params.get('access_token');
        if (token) {
          const oauthUser = await api.auth.handleOAuthToken(token, params.get('refresh_token'));
          if (oauthUser) {
            setUser(oauthUser);
            if (window.history.replaceState) {
              window.history.replaceState(null, '', `${window.location.pathname}#/dashboard`);
            }
            window.location.hash = '#/dashboard';
            setLoading(false);
            return;
          }
        }
      }

      const savedUser = StorageService.getCurrentUser();
      if (savedUser) {
        await ensureFreshToken();
        setUser(savedUser);
      }
      setLoading(false);
    };

    handleAuthInit();
  }, []);

  // Keep the session alive so signed-in owners keep receiving new reviews.
  useEffect(() => {
    if (!user) return;
    const id = window.setInterval(() => { ensureFreshToken(); }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-ink flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const home = user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/';

  return (
    <Router>
      <div className="min-h-dvh bg-ink text-fg">
        <Navbar user={user} setUser={setUser} />

        <Routes>
          <Route path="/" element={user ? <Navigate to={home} replace /> : <Home />} />
          <Route path="/workflow" element={<Workflow />} />
          <Route path="/login" element={!user ? <Auth mode="login" setUser={setUser} /> : <Navigate to={home} replace />} />
          <Route path="/register" element={!user ? <Auth mode="register" setUser={setUser} /> : <Navigate to={home} replace />} />
          <Route path="/dashboard" element={user ? <Dashboard user={user} /> : <Navigate to="/login" replace />} />
          <Route path="/profile" element={user ? <Profile user={user} setUser={setUser} /> : <Navigate to="/login" replace />} />
          <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to={user ? '/dashboard' : '/login'} replace />} />
          <Route path="/admin/workspace" element={user?.role === 'admin' ? <Admin /> : <Navigate to={user ? '/dashboard' : '/login'} replace />} />

          {/* Public routes: anyone can open these and send a review, no account needed */}
          <Route path="/u/:username/:linkId" element={<PublicSubmission />} />
          <Route path="/u/:slug" element={<PublicSubmission />} />

          <Route path="*" element={<Navigate to={home} replace />} />
        </Routes>
      </div>
    </Router>
  );
};

export default App;
