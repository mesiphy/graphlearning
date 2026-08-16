import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateBranchDialog } from '../components/CreateBranchDialog';

describe('CreateBranchDialog', () => {
  afterEach(() => vi.restoreAllMocks());

  it('submits a branch question and closes after success', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(<CreateBranchDialog isOpen onClose={onClose} onSubmit={onSubmit} />);

    const submitButton = screen.getByRole('button', { name: '创建分支' });
    expect((submitButton as HTMLButtonElement).disabled).toBe(true);

    await user.type(screen.getByLabelText('分支问题 *'), '请解释一个具体例子');
    await user.click(submitButton);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        '请解释一个具体例子',
        'deepening',
        'deepseek-chat',
        false
      );
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('keeps the dialog open and renders a submission error', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockRejectedValue(new Error('API unavailable'));
    const onClose = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(<CreateBranchDialog isOpen onClose={onClose} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('分支问题 *'), '继续追问');
    await user.click(screen.getByRole('button', { name: '创建分支' }));

    expect((await screen.findByRole('alert')).textContent).toContain('API unavailable');
    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});
