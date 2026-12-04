import { cancelled, dropped, over, pickedUp } from './announcements';

describe('announcements (3.6)', () => {
  it('uses the spec wording', () => {
    expect(pickedUp('Northfield renewal', 'proposal', 2, 6)).toBe('Picked up Northfield renewal, in Proposal, position 2 of 6.');
    expect(over('Northfield renewal', 'negotiation', 1, 4)).toBe('Northfield renewal is over Negotiation, position 1 of 4.');
    expect(dropped('Northfield renewal', 'negotiation')).toBe('Dropped Northfield renewal in Negotiation.');
    expect(cancelled('Northfield renewal', 'proposal')).toBe("Moving Northfield renewal was cancelled. It's back in Proposal.");
  });
});
