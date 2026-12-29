import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeSave, createTestStore, renderWithStore } from '../../test/fixtures';
import { RosterStage } from '../RosterStage';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

describe('RosterStage', () => {
  it('shows customer traffic and a business owner in the city', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<RosterStage />, handle.store);

    expect(screen.getByRole('img', { name: /Mara, customer|Ada, customer|Tobi, customer|Kofi, customer/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Mr\. Ade, business owner|Madam Rose, business owner/ })).toBeInTheDocument();
    handle.store.dispose();
  });

  it('populates employee characters from actual staff unlocks', () => {
    const save = makeSave(NOW);
    save.staff.unlockedIds = ['cashier'];
    const handle = createTestStore({ save });
    renderWithStore(<RosterStage />, handle.store);

    expect(screen.getByRole('img', { name: 'Nia, employee' })).toBeInTheDocument();
    handle.store.dispose();
  });
});
