/* Routes.
 *
 *   /                       landing page
 *   /monitor                cluster monitor
 *   /auth/github/account    account page (GitHub OAuth landing, `#welcome`); the
 *   /account                same page under a short alias
 *
 * Earlier console URLs (/live, /status, /#live…) lead to the monitor; any other
 * path, including the retired /join, /admin and #workbench links, lands home.
 */

import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SITE } from '@/config/site';
import { useSiteNotices } from '@/core/notices';
import { SessionProvider, useSession } from '@/core/session';
import { SiteHeader } from '@/components/SiteHeader';
import { ConfirmProvider, SiteNoticeBar, ToastProvider } from '@/components/ui';
import { AccountPage } from '@/pages/AccountPage';
import { HomePage } from '@/pages/HomePage';
import { MonitorPage } from '@/pages/MonitorPage';

function Layout() {
  const notices = useSiteNotices();
  return (
    <div className="shell">
      <a className="skip-link" href="#content">
        跳到正文
      </a>
      <SiteHeader />
      <SiteNoticeBar notices={notices} />
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

function SiteFooter() {
  const { bootstrap } = useSession();
  return (
    <footer className="site-footer">
      <span>ProofMesh{bootstrap.version ? ` · Host v${bootstrap.version}` : ''}</span>
      <a href={SITE.repository} target="_blank" rel="noreferrer">
        GitHub
      </a>
    </footer>
  );
}

/** `/#live…` bookmarks from the previous console open the monitor. */
function Home() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const legacyLive = /^#live(\/|$)/.test(hash);
  useEffect(() => {
    if (legacyLive) navigate('/monitor', { replace: true });
  }, [legacyLive, navigate]);
  return legacyLive ? null : <HomePage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <ToastProvider>
          <ConfirmProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="monitor" element={<MonitorPage />} />
                <Route path="auth/github/account" element={<AccountPage />} />
                <Route path="account" element={<AccountPage />} />
                <Route path="live" element={<Navigate to="/monitor" replace />} />
                <Route path="status" element={<Navigate to="/monitor" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </ConfirmProvider>
        </ToastProvider>
      </SessionProvider>
    </BrowserRouter>
  );
}
