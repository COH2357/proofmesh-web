/* Section 2 — Pure Verifier node onboarding.
 *
 * Aligned with proofmesh-client#27, proofmesh-daemon#8, and proofmesh-web#76:
 * pure Verifier nodes enroll via `proofmesh-client worker enroll`, write a 0600
 * `deploy/verifier/.env` with `--admission`, and launch via Docker Compose —
 * never instructing pure Verifier operators to run the legacy `install.sh` script.
 */

import { useId } from 'react';
import { CopyButton } from '@/components/CopyButton';
import { Badge } from '@/components/ui';
import { SITE } from '@/config/site';
import { useSession } from '@/core/session';
import {
  VERIFIER_CHMOD_COMMAND,
  VERIFIER_COMPOSE_COMMAND,
  VERIFIER_ENV_PATH,
  safeInstallerOrigin,
  verifierEnrollCommand,
  verifierEnvTemplate,
} from './install';

export function VerifierEnrollSection() {
  const { bootstrap } = useSession();
  const baseId = useId();

  const origin =
    safeInstallerOrigin(bootstrap.installer_origin) ??
    safeInstallerOrigin(SITE.fallbackInstallerOrigin) ??
    SITE.fallbackInstallerOrigin;

  const enrollCmd = verifierEnrollCommand(origin);
  const envContent = verifierEnvTemplate(origin);

  return (
    <section id="verifier" className="card join-section" aria-labelledby={`${baseId}-title`} tabIndex={-1}>
      <div className="card-head">
        <div>
          <h2 id={`${baseId}-title`}>Verifier 节点接入</h2>
          <p className="section-intro">
            为集群贡献 Lean 4 容器化编译与验证算力。通过独立节点注册流程签发专用凭据并由 Docker Compose 托管运行。
          </p>
        </div>
        <Badge tone="skin">Docker · 独立注册</Badge>
      </div>

      <p className="verifier-callout" role="note">
        <strong>纯 Verifier 节点无需运行旧版 install.sh 脚本。</strong>
        请直接通过 <code className="code-inline">proofmesh-client worker enroll</code> 完成节点注册，再使用{' '}
        <code className="code-inline">{VERIFIER_ENV_PATH}</code> 与 Docker Compose 启动容器。
      </p>

      <ol className="step-list">
        <li className="step-item">
          <div className="step-header">
            <h3 className="step-title">
              <span className="step-num" aria-hidden="true">
                1
              </span>
              注册 Verifier 节点并签发 Worker 令牌
            </h3>
            <span className="card-meta">角色：draft_verifier</span>
          </div>
          <div className="command">
            <span className="prompt" aria-hidden="true">
              $
            </span>
            <code>{enrollCmd}</code>
            <CopyButton text={enrollCmd} label="Verifier 注册命令" />
          </div>
          <p className="hint">
            该命令通过客户端签发专属 <code className="code-inline">draft_verifier</code> 令牌并写入{' '}
            <code className="code-inline">token.txt</code>。如需参与公共共享验证池，请联系管理员授予可信算力权限。
          </p>
        </li>

        <li className="step-item">
          <div className="step-header">
            <h3 className="step-title">
              <span className="step-num" aria-hidden="true">
                2
              </span>
              写入 <code className="code-inline">{VERIFIER_ENV_PATH}</code> 并限制权限为 0600
            </h3>
            <Badge tone="pit">权限 0600</Badge>
          </div>
          <div className="code-block">
            <pre>
              <code>{envContent}</code>
            </pre>
            <CopyButton text={envContent} label="Verifier 环境变量配置" />
          </div>
          <div className="command">
            <span className="prompt" aria-hidden="true">
              $
            </span>
            <code>{VERIFIER_CHMOD_COMMAND}</code>
            <CopyButton text={VERIFIER_CHMOD_COMMAND} label="修改权限命令" />
          </div>
          <p className="hint">
            先从{' '}
            <a href="https://github.com/ProofMesh-org/proofmesh-client/tree/main/deploy/verifier" target="_blank" rel="noreferrer">
              deploy/verifier
            </a>{' '}
            下载 compose.yml 和 .env.example，复制 .env.example 为 .env。将 <code className="code-inline">token.txt</code> 中的令牌填入{' '}
            <code className="code-inline">PROOFMESH_TOKEN</code>；保持{' '}
            <code className="code-inline">PROOFMESH_WORKER_FLAGS=--admission</code> 以启用节点自检准入，并将文件权限设为{' '}
            <code className="code-inline">0600</code> 防止凭据泄露。
          </p>
        </li>

        <li className="step-item">
          <div className="step-header">
            <h3 className="step-title">
              <span className="step-num" aria-hidden="true">
                3
              </span>
              启动 Verifier 容器并确认运行状态
            </h3>
            <span className="card-meta">deploy/verifier</span>
          </div>
          <div className="command">
            <span className="prompt" aria-hidden="true">
              $
            </span>
            <code>{VERIFIER_COMPOSE_COMMAND}</code>
            <CopyButton text={VERIFIER_COMPOSE_COMMAND} label="Docker Compose 启动命令" />
          </div>
          <p className="hint">
            在 <code className="code-inline">deploy/verifier</code> 目录下执行启动命令，确认容器健康后即可在「集群监控 → 模型与调度」查看脱敏运行摘要。
          </p>
        </li>
      </ol>
    </section>
  );
}
