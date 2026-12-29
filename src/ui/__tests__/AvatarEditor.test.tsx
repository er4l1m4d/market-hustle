import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeSave, createTestStore, renderWithStore } from '../../test/fixtures';
import { AvatarEditor } from '../AvatarEditor';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

describe('AvatarEditor', () => {
  it('previews and persists cosmetic choices from the Crew editor', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<AvatarEditor />, handle.store);

    expect(screen.getByRole('img', { name: 'Live preview of your shopkeeper' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hairstyle: Braids' }));

    expect(handle.store.getSnapshot().save.avatar.hairstyle).toBe('hair_braids');
    expect(screen.getByRole('button', { name: 'Hairstyle: Braids' })).toHaveAttribute('aria-pressed', 'true');
    handle.store.dispose();
  });

  it('can render expanded for first-run onboarding', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<AvatarEditor defaultExpanded />, handle.store);

    expect(screen.getByRole('group', { name: 'Skin tone' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Accessory' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Customize' })).toBeNull();
    handle.store.dispose();
  });
});
