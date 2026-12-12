import { useEffect, useId, useState, type FormEvent } from 'react';
import { errorMessage } from '@/api/client';
import { commands } from '@/api/endpoints';
import type { GithubAccount } from '@/api/types';
import { useSession } from '@/core/session';
import { useToast } from '@/components/ui';
import {
  clearGithubInvite,
  isValidMemberId,
  MEMBER_ID_ERROR,
  MEMBER_ID_HINT,
  readGithubInvite,
} from '@/features/join/invite';
import { sanitizeSecretError } from './format';

const INVITE_ROLES: Array<{ id: string; label: string }> = [
  { id: 'prover', label: 'prover（证明者）' },
  { id: 'planner', label: 'planner（规划者）' },
  { id: 'verifier', label: 'verifier（验证者）' },
];

export interface BindingSectionProps {
  account: GithubAccount;
  onAccountUpdated: (account: GithubAccount) => void;
  onRefresh: () => void;
}

export function BindingSection({ account, onAccountUpdated, onRefresh }: BindingSectionProps) {
  const unbound = !account.member_id && !account.pending;

  useEffect(() => {
    if (!unbound) clearGithubInvite();
  }, [unbound]);

  if (unbound) {
    return (
      <div className="split" aria-label="成员身份绑定">
        <section className="card account-onboarding-card" aria-label="凭邀请码加入">
          <h2>凭邀请码加入</h2>
          <p className="hint">
            新成员可使用管理员签发的团队邀请码直接创建成员身份并绑定当前 GitHub 账号。
          </p>
          <InviteJoinForm onAccountUpdated={onAccountUpdated} onRefresh={onRefresh} />
        </section>

        <section className="card account-onboarding-card" aria-label="绑定旧成员令牌">
          <h2>绑定旧成员令牌</h2>
          <p className="hint">
            已有旧式具名成员令牌的老成员，可在此提交令牌申请与当前 GitHub 账号绑定；令牌仅用于本次校验，不会被保存在浏览器中。
          </p>
          <LegacyTokenBindForm onAccountUpdated={onAccountUpdated} onRefresh={onRefresh} />
        </section>
      </div>
    );
  }

  const summaryTitle = account.pending ? '改用其他旧成员令牌重新申请' : '绑定或迁移旧成员令牌';
  const description = account.pending
    ? `当前已有待审批绑定（${account.pending}）。如需更换，可重新输入旧成员令牌提交；令牌仅用于本次校验，不会写入本地存储。`
    : '面向需要迁移旧式具名成员令牌的老成员：提交旧令牌后将由 Host 核验并进入绑定或审批流程，令牌不会被浏览器保存。';

  return (
    <details className="card account-disclosure">
      <summary className="account-disclosure-summary">{summaryTitle}</summary>
      <div className="account-disclosure-body stack">
        <p className="hint">{description}</p>
        <LegacyTokenBindForm onAccountUpdated={onAccountUpdated} onRefresh={onRefresh} />
      </div>
    </details>
  );
}

interface BindingFormProps {
  onAccountUpdated: (account: GithubAccount) => void;
  onRefresh: () => void;
}

export function InviteJoinForm({ onAccountUpdated, onRefresh }: BindingFormProps) {
  const { client, refreshBootstrap } = useSession();
  const toast = useToast();
  const baseId = useId();

  const [invite] = useState(readGithubInvite);
  const [code, setCode] = useState(invite.code);
  const ordinaryInvite = invite.scope === 'prover' && code.trim() === invite.code;
  const [memberId, setMemberId] = useState('');
  const [roles, setRoles] = useState<string[]>(['prover']);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleRole = (roleId: string) => {
    setRoles((current) =>
      current.includes(roleId) ? current.filter((item) => item !== roleId) : [...current, roleId],
    );
    if (error) setError('');
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedCode = code.trim();
    const trimmedMember = memberId.trim();

    if (!trimmedCode) {
      setError('请输入有效的团队邀请码。');
      return;
    }
    if (!isValidMemberId(trimmedMember)) {
      setError(trimmedMember ? MEMBER_ID_ERROR : '请填写期望的成员 ID。');
      return;
    }
    if (roles.length === 0) {
      setError('请至少选择一个成员角色。');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const updated = await commands.joinWithInvite(client, {
        code: trimmedCode,
        member_id: trimmedMember,
        roles,
      });
      clearGithubInvite();
      setCode('');
      setMemberId('');
      onAccountUpdated(updated);
      await refreshBootstrap();
      onRefresh();
      toast.show(`已加入团队，成员 ID：${updated.member_id ?? trimmedMember}`, { tone: 'success' });
    } catch (err) {
      const safeMessage = sanitizeSecretError(errorMessage(err), trimmedCode);
      setError(safeMessage);
      toast.show(safeMessage, { tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="stack" onSubmit={(event) => void onSubmit(event)} autoComplete="off">
      <div className="field">
        <label className="field-label" htmlFor={`${baseId}-code`}>
          邀请码
        </label>
        <input
          id={`${baseId}-code`}
          className="input"
          type="password"
          name="invite-code"
          placeholder="输入团队邀请码"
          autoComplete="off"
          spellCheck={false}
          required
          disabled={submitting}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            if (invite.code) clearGithubInvite();
            if (invite.scope === 'prover' && event.target.value.trim() === invite.code) {
              setRoles((current) => current.filter((role) => role !== 'planner'));
            }
            if (error) setError('');
          }}
        />
      </div>

      <div className="field">
        <label className="field-label" htmlFor={`${baseId}-member`}>
          期望成员 ID
        </label>
        <input
          id={`${baseId}-member`}
          className="input"
          type="text"
          name="member-id"
          placeholder="例如 alice_01"
          autoComplete="off"
          spellCheck={false}
          required
          disabled={submitting}
          value={memberId}
          onChange={(event) => {
            setMemberId(event.target.value);
            if (error) setError('');
          }}
        />
        <span className="field-hint">{MEMBER_ID_HINT}</span>
      </div>

      <fieldset className="account-role-fieldset">
        <legend>申请角色</legend>
        <div className="account-role-options">
          {INVITE_ROLES.map((item) => {
            const checked = roles.includes(item.id);
            return (
              <label
                key={item.id}
                className="account-role-option"
                data-checked={checked ? 'true' : 'false'}
              >
                <input
                  type="checkbox"
                  name="invite-roles"
                  value={item.id}
                  checked={checked}
                  disabled={submitting || (ordinaryInvite && item.id === 'planner')}
                  onChange={() => toggleRole(item.id)}
                />
                <span>{item.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="actions">
        <button type="submit" className="button button-primary button-small" disabled={submitting}>
          {submitting ? '提交中…' : '凭邀请码加入'}
        </button>
      </div>
    </form>
  );
}

export function LegacyTokenBindForm({ onAccountUpdated, onRefresh }: BindingFormProps) {
  const { client, refreshBootstrap } = useSession();
  const toast = useToast();
  const inputId = useId();

  const [tokenInput, setTokenInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submittedToken = tokenInput.trim();
    /* Clear the input immediately so the legacy token never lingers in DOM state. */
    setTokenInput('');

    if (!submittedToken) {
      setError('请输入旧成员令牌。');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const updated = await commands.bindLegacyToken(client, submittedToken);
      onAccountUpdated(updated);
      await refreshBootstrap();
      onRefresh();
      if (updated.pending && !updated.member_id) {
        toast.show(`已提交成员 ${updated.pending} 的绑定申请，等待管理员审批`, { tone: 'info' });
      } else if (updated.member_id) {
        toast.show(`已成功绑定团队成员 ${updated.member_id}`, { tone: 'success' });
      } else {
        toast.show('旧令牌绑定申请已提交', { tone: 'success' });
      }
    } catch (err) {
      const safeMessage = sanitizeSecretError(errorMessage(err), submittedToken);
      setError(safeMessage);
      toast.show(safeMessage, { tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="stack" onSubmit={(event) => void onSubmit(event)} autoComplete="off">
      <div className="field">
        <label className="field-label" htmlFor={inputId}>
          旧成员令牌
        </label>
        <input
          id={inputId}
          className="input"
          type="password"
          name="legacy-token"
          placeholder="输入原具名成员令牌"
          autoComplete="off"
          spellCheck={false}
          required
          disabled={submitting}
          value={tokenInput}
          onChange={(event) => {
            setTokenInput(event.target.value);
            if (error) setError('');
          }}
        />
        <span className="field-hint">提交后输入框会立即清空，令牌绝不会写入浏览器存储。</span>
      </div>

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="actions">
        <button type="submit" className="button button-primary button-small" disabled={submitting}>
          {submitting ? '提交中…' : '提交旧令牌绑定'}
        </button>
      </div>
    </form>
  );
}
