import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithApp } from '../../test/render';
import { http, HttpResponse, server } from '../../test/server';
import { FollowUps } from './FollowUps';

type Bucket = 'overdue' | 'today' | 'upcoming';
const item = (id: number, bucket: Bucket, day: string) => ({
  id,
  type: 'call' as const,
  description: `Follow-up ${id}`,
  occurred_at: '2026-11-20T10:00:00Z',
  follow_up_date: day,
  bucket,
  on_kind: 'contact' as const,
  on: { id: 100 + id, name: `Person ${id}` },
  organization: { id: 1, name: 'Northfield Freight' },
});

function serve(all: ReturnType<typeof item>[], patched: number[] = []) {
  server.use(
    http.get('*/api/follow-ups', ({ request }) => {
      const url = new URL(request.url);
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      const open = all.filter((i) => !patched.includes(i.id));
      const by = (b: Bucket) => open.filter((i) => i.bucket === b).length;
      return HttpResponse.json({
        today: '2026-12-03',
        items: open.slice(offset, offset + limit),
        counts: { overdue: by('overdue'), today: by('today'), upcoming: by('upcoming'), total: open.length },
        offset,
        limit,
      });
    }),
    http.patch('*/api/activities/:id', async ({ params }) => {
      patched.push(Number(params.id));
      return HttpResponse.json({});
    }),
  );
}

describe('follow-ups on the dashboard (DASH-6)', () => {
  it('groups them, and says Overdue in words', async () => {
    serve([item(1, 'overdue', '2026-11-30'), item(2, 'today', '2026-12-03'), item(3, 'upcoming', '2026-12-08')]);
    renderWithApp(<FollowUps />);
    const overdue = await screen.findByRole('region', { name: /^Overdue/ });
    expect(within(overdue).getByText('Follow-up 1')).toBeInTheDocument();
    expect(within(overdue).getAllByText('Overdue').length).toBeGreaterThan(0);
    expect(screen.getByText('1 overdue')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /^Due today/ })).getByText('Due today', { selector: 'span' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /^Upcoming/ })).getByText('Dec 8')).toBeInTheDocument();
  });

  it('Mark done removes the row', async () => {
    const user = userEvent.setup();
    serve([item(1, 'overdue', '2026-11-30'), item(2, 'upcoming', '2026-12-08')]);
    renderWithApp(<FollowUps />);
    await user.click(await screen.findByRole('checkbox', { name: 'Mark done: Follow-up 1' }));
    await waitFor(() => expect(screen.queryByText('Follow-up 1')).not.toBeInTheDocument());
    expect(screen.getByText('Follow-up 2')).toBeInTheDocument();
  });

  it('shows 20, and Show more loads the next 20', async () => {
    const user = userEvent.setup();
    serve(Array.from({ length: 45 }, (_, i) => item(i + 1, 'upcoming', `2026-12-${String(5 + (i % 20)).padStart(2, '0')}`)));
    renderWithApp(<FollowUps />);
    await screen.findByText('Follow-up 20');
    expect(screen.getAllByRole('checkbox')).toHaveLength(20);
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    await screen.findByText('Follow-up 40');
    expect(screen.getAllByRole('checkbox')).toHaveLength(40);
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    await screen.findByText('Follow-up 45');
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });
});
