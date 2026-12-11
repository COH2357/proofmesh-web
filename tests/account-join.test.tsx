import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { JoinForm } from '../src/features/account/AccountPage';

it('submits the invitation and both selected roles in a single account request', () => {
  sessionStorage.setItem('proofmesh_github_invite', 'test-invite');
  const submit = vi.fn();
  render(<JoinForm hidden={false} onSubmit={submit} />);
  fireEvent.change(screen.getByLabelText('成员 ID'), { target: { value: 'test-member' } });
  fireEvent.click(screen.getByLabelText('Verifier（草稿验证）'));
  fireEvent.click(screen.getByRole('button', { name: '加入团队' }));
  expect(submit).toHaveBeenCalledExactlyOnceWith({
    code: 'test-invite', member_id: 'test-member', roles: ['prover', 'verifier'],
  });
});
