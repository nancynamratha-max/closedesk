import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { AuthLandingPage } from './pages/AuthLandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { EditorPage } from './pages/EditorPage';
import { PublicProposalPage } from './pages/PublicProposalPage';
import type { UserAccount } from './types';

export function App() {
  const [path, setPath] = useState(() => window.location.pathname);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    setPath(to.split('?')[0]);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setCheckingAuth(false));
  }, []);

  async function handleLogout() {
    await api.logout();
    setUser(null);
    navigate('/');
  }

  // Public client proposal route — works without authentication!
  const publicMatch = path.match(/^\/p\/([^/]+)\/?$/);
  if (publicMatch) {
    return <PublicProposalPage slug={decodeURIComponent(publicMatch[1])} />;
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading CloseDesk...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthLandingPage
        onAuthenticated={(loggedIn) => {
          setUser(loggedIn);
          navigate('/dashboard');
        }}
        navigate={navigate}
      />
    );
  }

  const editMatch = path.match(/^\/proposals\/([^/]+)\/edit\/?$/);
  if (editMatch) {
    return <EditorPage proposalId={decodeURIComponent(editMatch[1])} navigate={navigate} />;
  }

  return (
    <DashboardPage
      user={user}
      onUserUpdated={setUser}
      onLogout={handleLogout}
      navigate={navigate}
    />
  );
}

export default App;
