import { useState } from 'react';
import './welcome.css';

const SEEN_KEY = 'proofmesh_welcome_seen';
export function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // The banner can still be dismissed for this visit if storage is disabled.
  }
}

// Keep in-memory form state (especially a one-time invite) in its original tab.
export function WelcomeLink({ banner = false }: { banner?: boolean }) {
  return (
    <a
      className={banner ? undefined : 'welcome-help'}
      href="/welcome"
      target="_blank"
      rel="noreferrer"
      title="在新标签页打开新手指南，保留当前页面"
      aria-label={banner ? undefined : '帮助：新手指南'}
    >
      {banner ? '查看新手指南' : '帮助'} <span aria-hidden="true">↗</span>
    </a>
  );
}

export function WelcomeBanner() {
  const [visible, setVisible] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });

  if (!visible) return null;
  return (
    <aside className="welcome-banner" aria-label="首次使用提示">
      <span>第一次使用 ProofMesh？</span>
      <WelcomeLink banner />
      <button
        type="button"
        aria-label="关闭新手指南提示"
        onClick={() => {
          markSeen();
          setVisible(false);
        }}
      >
        ×
      </button>
    </aside>
  );
}
