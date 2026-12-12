/* Section 1 — One-click quick-start wizard + client artifact manifest. */

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { paths, reads } from '@/api/endpoints';
import type { ClientBundleManifest } from '@/api/types';
import { CopyButton } from '@/components/CopyButton';
import { Badge } from '@/components/ui';
import { SITE } from '@/config/site';
import { formatInteger } from '@/core/format';
import { useQuery } from '@/core/hooks';
import { useSession } from '@/core/session';
import {
  PLATFORMS,
  detectPlatform,
  extractBundleInfo,
  installCommand,
  safeInstallerOrigin,
  type Platform,
} from './install';

function formatArchiveSize(bytes: number | null): string | null {
  if (bytes === null) return null;
  if (bytes >= 1024 * 1024) return `${Number((bytes / (1024 * 1024)).toFixed(2))} MiB`;
  if (bytes >= 1024) return `${Number((bytes / 1024).toFixed(1))} KiB`;
  return `${formatInteger(bytes)} B`;
}

export function QuickStartSection() {
  const { bootstrap, bootstrapReady, client } = useSession();
  const [platform, setPlatform] = useState<Platform>(detectPlatform);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();

  const bundleQuery = useQuery<ClientBundleManifest>({
    key: 'join-client-bundle',
    fetcher: (signal) => reads.clientBundle(client, signal),
  });

  const origin =
    safeInstallerOrigin(bootstrap.installer_origin) ?? safeInstallerOrigin(SITE.fallbackInstallerOrigin);
  const command = bootstrapReady && origin ? installCommand(platform, origin) : null;
  const current = PLATFORMS.find((item) => item.id === platform) ?? PLATFORMS[0];
  const bundle = extractBundleInfo(bundleQuery.data);
  const sizeText = formatArchiveSize(bundle.sizeBytes);

  const archiveUrl = origin ? `${origin}${paths.clientArchive()}` : paths.clientArchive();
  const digestUrl = origin ? `${origin}${paths.clientArchiveDigest()}` : paths.clientArchiveDigest();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = PLATFORMS.findIndex((item) => item.id === platform);
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % PLATFORMS.length;
        break;
      case 'ArrowLeft':
        next = (index - 1 + PLATFORMS.length) % PLATFORMS.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = PLATFORMS.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setPlatform(PLATFORMS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section
      id="quick-start"
      className="card join-section"
      aria-labelledby={`${baseId}-title`}
      tabIndex={-1}
    >
      <div className="card-head">
        <div>
          <h2 id={`${baseId}-title`}>一键接入向导</h2>
          <p className="section-intro">
            适用于 Prover / Planner / Researcher 成员。运行后自动校验客户端完整性并启动配置向导。
          </p>
        </div>
        <span className="card-meta">Python 3.11+</span>
      </div>

      <div className="tabs" role="tablist" aria-label="操作系统" onKeyDown={onKeyDown}>
        {PLATFORMS.map((item, index) => (
          <button
            key={item.id}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${item.id}`}
            aria-selected={item.id === platform}
            aria-controls={`${baseId}-panel`}
            tabIndex={item.id === platform ? 0 : -1}
            onClick={() => setPlatform(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        className="tab-panel"
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${platform}`}
      >
        <div className="command">
          <span className="prompt" aria-hidden="true">
            {platform === 'windows' ? 'PS>' : '$'}
          </span>
          {command ? (
            <>
              <code>{command}</code>
              <CopyButton text={command} label="安装命令" />
            </>
          ) : (
            <span className="skeleton-line" role="status">
              <span className="sr-only">正在读取安装地址</span>
            </span>
          )}
        </div>
      </div>

      <p className="hint" style={{ marginTop: 14 }}>
        {current.hint}安装器会先校验客户端制品的 SHA-256，再引导完成 GitHub 设备授权并按角色注册 Agent 客户端。
      </p>

      <div className="artifact-grid" aria-label="客户端制品状态与校验">
        <div className="cluster">
          <span className="field-label">客户端制品清单</span>
          {bundleQuery.loading && !bundleQuery.data ? (
            <Badge tone="muted">读取中…</Badge>
          ) : bundleQuery.data ? (
            <Badge tone="flesh">
              {bundle.version ? `v${bundle.version}` : '已托管'}
            </Badge>
          ) : (
            <Badge tone="muted">当前 Host 未托管制品清单</Badge>
          )}
          {sizeText ? <span className="card-meta">{sizeText}</span> : null}
        </div>

        {bundle.sha256 ? (
          <div className="artifact-row">
            <div className="artifact-info">
              <span className="artifact-label">SHA-256 摘要</span>
              <span className="artifact-value">{bundle.sha256}</span>
            </div>
            <div className="artifact-actions">
              <CopyButton text={bundle.sha256} label="SHA-256 摘要" />
            </div>
          </div>
        ) : null}

        <div className="artifact-row">
          <div className="artifact-info">
            <span className="artifact-label">客户端归档下载</span>
            <span className="artifact-value">{archiveUrl}</span>
          </div>
          <div className="artifact-actions">
            <a className="button button-small button-quiet" href={archiveUrl}>
              下载归档
            </a>
            <CopyButton text={archiveUrl} label="客户端归档地址" />
          </div>
        </div>

        <div className="artifact-row">
          <div className="artifact-info">
            <span className="artifact-label">SHA-256 校验文件</span>
            <span className="artifact-value">{digestUrl}</span>
          </div>
          <div className="artifact-actions">
            <a className="button button-small button-quiet" href={digestUrl}>
              查看校验文件
            </a>
            <CopyButton text={digestUrl} label="校验文件地址" />
          </div>
        </div>
      </div>
    </section>
  );
}
