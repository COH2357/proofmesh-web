import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SupportFooter } from '../src/components/SupportFooter';
import { UIProvider } from '../src/core/ui';

function renderFooter() {
  return render(
    <UIProvider>
      <SupportFooter />
    </UIProvider>,
  );
}

describe('网站反馈与交流群', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
  });

  it('打开公开问题模板时不附带当前地址中的私有信息', () => {
    window.history.replaceState(null, '', '/?code=test-invite#workbench/test-private-task');
    renderFooter();

    const footer = screen.getByRole('contentinfo');
    const feedback = screen.getByRole('link', { name: '反馈网站问题' });
    expect(footer).toContainElement(feedback);
    expect(feedback).toHaveAttribute(
      'href',
      'https://github.com/ProofMesh-org/ProofMesh/issues/new?template=bug_report.yml',
    );
    expect(feedback).toHaveAttribute('target', '_blank');
    expect(feedback).toHaveAttribute('rel', 'noreferrer');
    expect(feedback).toHaveAccessibleDescription(/公开可见/);
  });

  it('复制可见的官方群号', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderFooter();

    expect(screen.getByText('QQ 交流群 839963861')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '复制群号' }));

    expect(writeText).toHaveBeenCalledWith('839963861');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('群号已复制'));
  });

  it('剪贴板拒绝写入时保留群号并提示手动复制', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard access denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderFooter();

    fireEvent.click(screen.getByRole('button', { name: '复制群号' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('复制失败'));
    expect(screen.getByText('QQ 交流群 839963861')).toBeInTheDocument();
  });
});
