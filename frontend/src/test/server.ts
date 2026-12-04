// MSW: the API's answers for the component tests.
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { fixtures } from './fixtures';

export const server = setupServer(
  http.get('*/api/health', () => HttpResponse.json({ status: 'ok', today: fixtures.today })),
  http.get('*/api/organizations', ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase();
    const items = fixtures.organizations.filter((o) => o.name.toLowerCase().includes(q));
    return HttpResponse.json({ items, total: items.length, page: 1, page_size: 20 });
  }),
  http.get('*/api/contacts', ({ request }) => {
    const org = Number(new URL(request.url).searchParams.get('organization_id'));
    const items = fixtures.contacts.filter((c) => !org || c.organization.id === org);
    return HttpResponse.json({ items, total: items.length, page: 1, page_size: 100 });
  }),
);

export { http, HttpResponse };
