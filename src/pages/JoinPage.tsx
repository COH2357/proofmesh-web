/* Join page (`/join` and `/join/form`):
 *   1. One-click onboarding wizard & client artifact verification
 *   2. Pure Verifier node enrollment (`proofmesh-client worker enroll` + Docker Compose)
 *   3. Invite code redemption (`#invite`, `?code=...`, `#invite?code=...`)
 *   4. Official QQ community & static feedback / help entries
 */

import { useEffect } from 'react';
import { CommunityHelpSection } from '@/features/join/CommunityHelpSection';
import { InviteRedeemSection } from '@/features/join/InviteRedeemSection';
import { QuickStartSection } from '@/features/join/QuickStartSection';
import { VerifierEnrollSection } from '@/features/join/VerifierEnrollSection';
import '@/styles/monitor-join.css';

export function JoinPage() {
  useEffect(() => {
    document.title = '接入指南 · ProofMesh';
  }, []);

  return (
    <div className="join-page">
      <div className="page-head">
        <div>
          <h1>接入指南</h1>
          <p className="section-intro">
            选择适合你角色的接入方式：一键安装客户端、注册容器化 Verifier 算力节点，或兑换邀请码。
          </p>
        </div>
        <nav className="join-nav-pills" aria-label="接入分区导航">
          <a href="#quick-start">一键接入</a>
          <a href="#verifier">Verifier 节点</a>
          <a href="#invite">邀请码兑换</a>
          <a href="#community">社群与帮助</a>
        </nav>
      </div>

      <QuickStartSection />
      <VerifierEnrollSection />
      <InviteRedeemSection />
      <CommunityHelpSection />
    </div>
  );
}
