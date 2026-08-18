import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CreateSessionDialog from '../components/CreateSessionDialog';

describe('dialog layering', () => {
  it('portals the create-session dialog above the application layout', () => {
    render(<CreateSessionDialog isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Create Learning Session' });
    const overlay = dialog.closest('.dialog-overlay');

    expect(overlay?.parentElement).toBe(document.body);
  });
});
