import { render, screen } from '@testing-library/react';
import { LateBadge, OverdueBadge, StageBadge, StatusBadge } from './badges';
import { STAGES, STATUSES } from './stages';

describe('badges write their word (A11Y-5)', () => {
  it.each(STAGES.map((s) => [s.key, s.name] as const))('stage %s', (key, name) => {
    render(<StageBadge stage={key} />);
    expect(screen.getByText(name)).toBeInTheDocument();
  });
  it.each(STATUSES.map((s) => [s.key, s.name] as const))('status %s', (key, name) => {
    render(<StatusBadge status={key} />);
    expect(screen.getByText(name)).toBeInTheDocument();
  });
  it('late and overdue', () => {
    render(
      <>
        <LateBadge />
        <OverdueBadge />
      </>,
    );
    expect(screen.getByText('Late')).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });
});
