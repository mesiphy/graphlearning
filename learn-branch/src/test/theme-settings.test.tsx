import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SettingsDialog from '../components/SettingsDialog';

const themeMocks = vi.hoisted(() => ({
  setTheme: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('../theme/ThemeProvider', () => ({
  useTheme: () => ({ theme: 'watercolor', setTheme: themeMocks.setTheme }),
}));

const invokeMock = vi.mocked(invoke);

function SettingsHarness() {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open settings
      </button>
      <SettingsDialog isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}

describe('settings theme picker', () => {
  beforeEach(() => {
    themeMocks.setTheme.mockReset();
    invokeMock.mockReset();
    invokeMock.mockResolvedValue({
      vaultPath: 'C:/vault',
      apiKeyConfigured: false,
      theme: 'watercolor',
      lastOpenedSession: null,
    });
  });

  it('offers both themes and applies the selected option', async () => {
    const user = userEvent.setup();
    themeMocks.setTheme.mockResolvedValue(undefined);

    render(<SettingsDialog isOpen onClose={vi.fn()} />);

    const watercolor = screen.getByRole('radio', { name: /水彩纸/ });
    const dark = screen.getByRole('radio', { name: /深色/ });
    expect((watercolor as HTMLInputElement).checked).toBe(true);
    expect((dark as HTMLInputElement).checked).toBe(false);

    await user.click(dark);
    expect(themeMocks.setTheme).toHaveBeenCalledWith('dark');
    expect(await screen.findByText('已切换到深色主题。')).not.toBeNull();
  });

  it('shows an error when theme persistence is rolled back', async () => {
    const user = userEvent.setup();
    themeMocks.setTheme.mockRejectedValue(new Error('无法保存主题'));

    render(<SettingsDialog isOpen onClose={vi.fn()} />);
    await user.click(screen.getByRole('radio', { name: /深色/ }));

    await waitFor(() => expect(screen.getByText('无法保存主题')).not.toBeNull());
  });

  it('clears an unsaved API key before closing the dialog', async () => {
    const user = userEvent.setup();
    invokeMock
      .mockResolvedValueOnce({
        vaultPath: 'C:/vault',
        apiKeyConfigured: false,
        theme: 'watercolor',
        lastOpenedSession: null,
      })
      .mockImplementationOnce(() => new Promise<never>(() => {}));
    render(<SettingsHarness />);

    await screen.findByDisplayValue('C:/vault');
    const input = screen.getByLabelText('DeepSeek API key');
    const secret = ['temporary', 'runtime', 'credential', '9d31'].join('-');
    await user.type(input, secret);
    expect((input as HTMLInputElement).value).toBe(secret);

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(2));

    expect((screen.getByLabelText('DeepSeek API key') as HTMLInputElement).value).toBe('');
  });
});
