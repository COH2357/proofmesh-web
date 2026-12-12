/* Section 3 — Invite code redemption (`#invite`, `?code=...`, `#invite?code=...`).
 *
 * Calls `POST /api/invites/redeem` (201) and presents the one-time token in a
 * prominent security card with copy + immediate session connection (when not
 * superseded by an active GitHub OAuth session).
 */

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { errorMessage } from '@/api/client';
import { commands } from '@/api/endpoints';
import type { RedeemResponse } from '@/api/types';
import { CopyButton } from '@/components/CopyButton';
import { Badge, useToast } from '@/components/ui';
import { useSession } from '@/core/session';
import {
  MEMBER_ID_ERROR,
  MEMBER_ID_HINT,
  buildRedeemRoles,
  isValidMemberId,
  parseInviteLocation,
  type InviteScope,
  type RedeemRoleKey,
  type RedeemRoleSelection,
} from './invite';

const ROLE_OPTIONS: Array<{ key: RedeemRoleKey; label: string; desc: string }> = [
  { key: 'prover', label: 'Prover', desc: '认领证明节点、提交 Lean 证明草稿与最终证明' },
  { key: 'planner', label: 'Planner', desc: '创建与拆分证明任务、指导节点并审批重拆提案' },
  { key: 'verifier', label: 'Verifier', desc: '接入远程验证算力节点（需邀请支持）' },
  { key: 'researcher', label: 'Researcher', desc: '参与协同探索工单（兑换时自动映射 Prover 权限）' },
];

export function InviteRedeemSection() {
  const { bootstrap, client, setToken, token: activeToken } = useSession();
  const toast = useToast();
  const location = useLocation();
  const sectionRef = useRef<HTMLElement>(null);
  const baseId = useId();

  const [code, setCode] = useState('');
  const [scope, setScope] = useState<InviteScope | null>(null);
  const [highlighted, setHighlighted] = useState(false);
  const [memberId, setMemberId] = useState('');
  const [roles, setRoles] = useState<RedeemRoleSelection>({
    prover: true,
    planner: false,
    verifier: false,
    researcher: false,
  });
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [redeemed, setRedeemed] = useState<RedeemResponse | null>(null);

  useEffect(() => {
    const parsed = parseInviteLocation(location.search, location.hash);
    if (parsed.code) {
      setCode(parsed.code);
    }
    if (parsed.scope === 'planner') {
      setScope('planner');
      setRoles((current) => ({ ...current, planner: true }));
    } else if (parsed.scope === 'prover') {
      setScope('prover');
      setRoles((current) => ({ ...current, planner: false }));
    }
    if (parsed.shouldFocus) {
      setHighlighted(true);
      const element = sectionRef.current;
      if (element) {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        element.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
    }
  }, [location.search, location.hash]);

  const toggleRole = (key: RedeemRoleKey) => {
    setRoles((current) => ({ ...current, [key]: !current[key] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldError('');
    setSubmitError('');

    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setSubmitError('请输入邀请码');
      return;
    }

    const trimmedMember = memberId.trim();
    if (!isValidMemberId(trimmedMember)) {
      setFieldError(MEMBER_ID_ERROR);
      return;
    }

    const pickedRoles = buildRedeemRoles(roles, scope);
    if (!pickedRoles.length) {
      setSubmitError('请至少选择一个角色');
      return;
    }

    setBusy(true);
    try {
      const result = await commands.redeemInvite(client, {
        code: trimmedCode,
        member_id: trimmedMember,
        roles: pickedRoles,
      });
      setRedeemed(result);
      setCode('');
      toast.show('个人令牌已领取，请妥善保存', { tone: 'success' });
    } catch (error) {
      setSubmitError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const githubSignedIn = Boolean(bootstrap.github_username);
  const tokenAlreadyConnected = Boolean(redeemed && activeToken === redeemed.token && !githubSignedIn);

  const handleConnectToken = () => {
    if (!redeemed || githubSignedIn) return;
    setToken(redeemed.token);
    toast.show(`已连接成员 ${redeemed.member_id} 的令牌`, { tone: 'success' });
  };

  return (
    <section
      id="invite"
      ref={sectionRef}
      className="card join-section"
      data-highlighted={highlighted ? 'true' : undefined}
      aria-labelledby={`${baseId}-title`}
      tabIndex={-1}
    >
      <div className="card-head">
        <div>
          <h2 id={`${baseId}-title`}>邀请码兑换</h2>
          <p className="section-intro">
            使用管理员发放的邀请码领取一次性个人成员令牌，用于客户端配置或本浏览器会话登录。
          </p>
        </div>
        {scope === 'planner' ? (
          <Badge tone="flesh">高级邀请 · 含 Planner</Badge>
        ) : scope === 'prover' ? (
          <Badge tone="skin">普通邀请</Badge>
        ) : (
          <span className="card-meta">#invite</span>
        )}
      </div>

      {githubSignedIn ? (
        <p className="notice" role="status">
          当前已登录 GitHub 账号 <strong className="mono-text">{bootstrap.github_username}</strong>。你也可以直接前往{' '}
          <Link to="/account">个人中心</Link> 使用邀请码完成账号绑定。
        </p>
      ) : null}

      <form className="stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor={`${baseId}-code`}>
              邀请码
            </label>
            <input
              id={`${baseId}-code`}
              type="text"
              className="input mono-text"
              placeholder="例如 pmi_…"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              required
            />
            <span className="field-hint">支持通过 URL 参数自动填充（?code=… 或 #invite?code=…）。</span>
          </div>

          <div className="field">
            <label className="field-label" htmlFor={`${baseId}-member`}>
              成员 ID（member_id）
            </label>
            <input
              id={`${baseId}-member`}
              type="text"
              className="input mono-text"
              placeholder="例如 alice、bob_1"
              value={memberId}
              onChange={(event) => {
                setMemberId(event.target.value);
                if (fieldError) setFieldError('');
              }}
              aria-invalid={fieldError ? 'true' : undefined}
              aria-describedby={fieldError ? `${baseId}-member-err` : `${baseId}-member-hint`}
              autoComplete="username"
              spellCheck={false}
              required
            />
            {fieldError ? (
              <span id={`${baseId}-member-err`} className="field-error" role="alert">
                {fieldError}
              </span>
            ) : (
              <span id={`${baseId}-member-hint`} className="field-hint">
                {MEMBER_ID_HINT}
              </span>
            )}
          </div>

          <fieldset className="field field-wide" style={{ border: 0, margin: 0, padding: 0 }}>
            <legend className="field-label" style={{ marginBottom: 8 }}>
              申请角色（可多选）
            </legend>
            <div className="role-grid">
              {ROLE_OPTIONS.map((option) => {
                const disabled = option.key === 'planner' && scope === 'prover';
                const checked = !disabled && roles[option.key];
                return (
                  <label
                    key={option.key}
                    className="role-option"
                    data-checked={checked ? 'true' : undefined}
                    data-disabled={disabled ? 'true' : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRole(option.key)}
                    />
                    <span className="role-option-body">
                      <span className="role-option-name">{option.label}</span>
                      <span className="role-option-desc">
                        {disabled ? '当前普通邀请链接不包含 Planner 权限' : option.desc}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {bootstrap.remote_verifier === false ? (
              <span className="field-hint">
                提示：当前 Host 运行在本地验证模式，普通成员通常无需勾选 Verifier 角色。
              </span>
            ) : null}
          </fieldset>
        </div>

        {submitError ? (
          <p className="field-error" role="alert">
            {submitError}
          </p>
        ) : null}

        <div className="actions">
          <button type="submit" className="button button-primary button-small" disabled={busy}>
            {busy ? '正在兑换…' : '兑换个人令牌'}
          </button>
        </div>
      </form>

      {redeemed ? (
        <div className="token-reveal" role="status" aria-labelledby={`${baseId}-token-title`}>
          <div className="token-reveal-head">
            <h3 id={`${baseId}-token-title`}>一次性个人令牌已签发</h3>
            <div className="badge-group">
              <Badge tone="flesh">{redeemed.member_id}</Badge>
              {(redeemed.roles ?? []).map((role) => (
                <Badge key={role} tone="skin">
                  {role}
                </Badge>
              ))}
              {redeemed.trusted_verifier ? <Badge tone="flesh">可信算力</Badge> : null}
            </div>
          </div>

          <p className="token-warning">
            此令牌仅展示一次，关闭或刷新页面后无法再次查看，请立即复制并妥善保存在本地凭据中。
          </p>
          {redeemed.notice ? <p className="hint">{redeemed.notice}</p> : null}

          <div className="command">
            <code aria-label="一次性个人令牌">{redeemed.token}</code>
            <CopyButton text={redeemed.token} label="个人令牌" />
          </div>

          <div className="token-actions">
            {githubSignedIn ? (
              <>
                <Link className="button button-primary button-small" to="/account">
                  前往个人中心绑定
                </Link>
                <span className="hint">
                  当前为 GitHub 登录态（{bootstrap.github_username}），GitHub 会话会优先覆盖本地令牌，请在个人中心绑定。
                </span>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="button button-primary button-small"
                  onClick={handleConnectToken}
                  disabled={tokenAlreadyConnected}
                >
                  {tokenAlreadyConnected ? '已连接当前会话' : '立即连接此令牌'}
                </button>
                <span className="hint">
                  连接后将在当前浏览器保存临时令牌，可直接查看完整监控、工作台与个人状态。
                </span>
              </>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
