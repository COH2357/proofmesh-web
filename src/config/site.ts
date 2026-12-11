/* Site copy and community contacts.
 *
 * Deployment-facing text lives here so it can be changed without touching the
 * components.
 */

export interface CommunityConfig {
  /** Official QQ group. Source: ProofMesh-org/ProofMesh README「联系我们与支持」. */
  qqGroup: string;
  /**
   * Same-origin path of the group QR image, e.g. '/community/qq-group.png'
   * (the deployment CSP only allows `img-src 'self' data:`). `null` renders a
   * visible placeholder until an official QR code is published.
   */
  qrImage: string | null;
}

export const SITE = {
  name: 'ProofMesh',
  tagline: '把大定理拆成可验证的小引理，汇聚社区 AI 算力并行求解的 Lean 4 协作证明网络。',
  /**
   * Installer origin used when the Host does not advertise one (bootstrap
   * `installer_origin`). Matches the install commands in the
   * ProofMesh-org/proofmesh-client README.
   */
  fallbackInstallerOrigin: 'https://proofmesh.goldbach.tech',
  repository: 'https://github.com/ProofMesh-org/ProofMesh',
  community: {
    qqGroup: '839963861',
    qrImage: null,
  } satisfies CommunityConfig as CommunityConfig,
} as const;
