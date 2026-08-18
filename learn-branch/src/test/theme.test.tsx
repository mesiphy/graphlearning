import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppThemeSchema } from '../services/config';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { getGraphNodeSizes, getGraphThemeStyle, getNodePalette } from '../utils/nodeStyles';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const invokeMock = vi.mocked(invoke);

function ThemeHarness() {
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="active-theme">{theme}</span>
      <button type="button" onClick={() => void setTheme('dark').catch(() => undefined)}>
        切换深色
      </button>
    </div>
  );
}

describe('application theme', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    delete document.documentElement.dataset.theme;
    document.documentElement.style.colorScheme = '';
  });

  it('accepts only supported public theme values', () => {
    expect(AppThemeSchema.parse('watercolor')).toBe('watercolor');
    expect(AppThemeSchema.parse('dark')).toBe('dark');
    expect(() => AppThemeSchema.parse('sepia')).toThrow();
  });

  it('applies the persisted theme before rendering the application surface', async () => {
    invokeMock.mockResolvedValue({
      vaultPath: null,
      apiKeyConfigured: false,
      theme: 'dark',
      lastOpenedSession: null,
    });

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );

    expect(screen.getByRole('status', { name: '正在加载应用外观' })).not.toBeNull();
    expect((await screen.findByTestId('active-theme')).textContent).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('does not block the application when configuration loading stalls', async () => {
    vi.useFakeTimers();
    invokeMock.mockReturnValue(new Promise(() => undefined));

    try {
      render(
        <ThemeProvider>
          <ThemeHarness />
        </ThemeProvider>
      );

      expect(screen.queryByTestId('active-theme')).toBeNull();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(800);
      });

      expect(screen.getByTestId('active-theme').textContent).toBe('watercolor');
      expect(document.documentElement.dataset.theme).toBe('watercolor');
    } finally {
      vi.useRealTimers();
    }
  });

  it('switches immediately and persists the new theme', async () => {
    const user = userEvent.setup();
    invokeMock.mockImplementation(async (command) => {
      if (command === 'get_config') {
        return {
          vaultPath: null,
          apiKeyConfigured: false,
          theme: 'watercolor',
          lastOpenedSession: null,
        };
      }
      return undefined;
    });

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );

    await screen.findByTestId('active-theme');
    await user.click(screen.getByRole('button', { name: '切换深色' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByTestId('active-theme').textContent).toBe('dark');
    expect(invokeMock).toHaveBeenCalledWith('set_theme', { theme: 'dark' });
  });

  it('rolls back the visible theme when persistence fails', async () => {
    const user = userEvent.setup();
    invokeMock.mockImplementation(async (command) => {
      if (command === 'get_config') {
        return {
          vaultPath: null,
          apiKeyConfigured: false,
          theme: 'watercolor',
          lastOpenedSession: null,
        };
      }
      if (command === 'set_theme') throw new Error('store unavailable');
      return undefined;
    });

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );

    await screen.findByTestId('active-theme');
    await user.click(screen.getByRole('button', { name: '切换深色' }));

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('watercolor'));
    expect(screen.getByTestId('active-theme').textContent).toBe('watercolor');
  });

  it('provides distinct but coordinated graph palettes', () => {
    expect(getNodePalette('watercolor').questionType.root).toBe('#4e7895');
    expect(getNodePalette('dark').questionType.root).toBe('#38bdf8');
    expect(getGraphThemeStyle('watercolor').nodeText).toBe('#2f3d42');
    expect(getGraphThemeStyle('dark').nodeText).toBe('#dbe5ef');
    expect(getGraphThemeStyle('watercolor').nodeShape).toBe('ellipse');
    expect(getGraphThemeStyle('watercolor').nodeSelected).toBe('#bd6949');
    expect(getGraphThemeStyle('dark').nodeShape).toBe('ellipse');
    expect(getGraphThemeStyle('watercolor').edgeWidth).toBeGreaterThanOrEqual(1.3);
    expect(getGraphThemeStyle('watercolor').edgeOpacity).toBeGreaterThanOrEqual(0.7);
    expect(getGraphThemeStyle('watercolor').dimmedEdgeOpacity).toBeGreaterThanOrEqual(0.5);
    expect(getGraphNodeSizes(true)).toEqual({ regular: 12, root: 16, hover: 16, selected: 21 });
  });
});
