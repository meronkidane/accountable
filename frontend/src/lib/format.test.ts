import { count, date, money, percent, relative, shortMoney, time } from './format';

describe('formats (3.7)', () => {
  it('money is whole dollars with the $ sign', () => {
    expect(money(12_500)).toBe('$12,500');
    expect(money(0)).toBe('$0');
    expect(money(1_234_567.6)).toBe('$1,234,568');
  });
  it('short money for chart axes', () => {
    expect(shortMoney(40_000)).toBe('$40K');
    expect(shortMoney(1_200_000)).toBe('$1.2M');
    expect(shortMoney(2_500)).toBe('$2.5K');
    expect(shortMoney(0)).toBe('$0');
  });
  it('percentages and counts', () => {
    expect(percent(50)).toBe('50%');
    expect(count(1234)).toBe('1,234');
  });
  it('dates and times', () => {
    expect(date('2026-12-03')).toBe('Dec 3, 2026');
    expect(time(new Date(2026, 11, 3, 15, 15))).toBe('3:15 PM');
  });
  it('relative times', () => {
    const now = new Date(2026, 11, 3, 16, 0);
    expect(relative(new Date(2026, 11, 3, 15, 59, 40), now)).toBe('Just now');
    expect(relative(new Date(2026, 11, 3, 15, 35), now)).toBe('25 minutes ago');
    expect(relative(new Date(2026, 11, 3, 13, 0), now)).toBe('3 hours ago');
    expect(relative(new Date(2026, 11, 2, 15, 15), now)).toBe('Yesterday at 3:15 PM');
    expect(relative(new Date(2026, 10, 30, 17, 20), now)).toBe('Nov 30 at 5:20 PM');
    expect(relative(new Date(2025, 10, 30, 17, 20), now)).toBe('Nov 30, 2025');
  });
});
