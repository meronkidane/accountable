import { uniqueEntries } from './Timeline';

describe('a timeline across pages (ACT-2)', () => {
  it('shows an entry once when it comes on two pages', () => {
    const entries = [
      { kind: 'activity', id: 3 },
      { kind: 'stage_change', id: 3 },
      { kind: 'activity', id: 2 },
      { kind: 'activity', id: 2 },
      { kind: 'activity', id: 1 },
    ];
    expect(uniqueEntries(entries)).toEqual([
      { kind: 'activity', id: 3 },
      { kind: 'stage_change', id: 3 },
      { kind: 'activity', id: 2 },
      { kind: 'activity', id: 1 },
    ]);
  });
});
