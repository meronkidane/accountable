import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { useTableParams } from './useTableParams';

function setup(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
  return renderHook(() => ({ t: useTableParams({ sort: 'name', filter: 'all' }), location: useLocation() }), { wrapper });
}

describe('table state in the address (TABLE-4)', () => {
  it('comes back from the address', () => {
    const { result } = setup('/deals?q=north&sort=value&order=desc&page=3&filter=late');
    expect(result.current.t).toMatchObject({ q: 'north', sort: 'value', order: 'desc', page: 3, filter: 'late' });
  });

  it('defaults when the address has nothing', () => {
    const { result } = setup('/deals');
    expect(result.current.t).toMatchObject({ q: '', sort: 'name', order: 'asc', page: 1, filter: 'all' });
  });

  it('goes into the address, and a new search goes back to page 1', () => {
    const { result } = setup('/deals?page=4');
    act(() => result.current.t.update({ filter: 'open' }));
    expect(result.current.location.search).toBe('?filter=open');
    act(() => result.current.t.update({ page: 2 }));
    act(() => result.current.t.update({ q: 'acme' }));
    expect(new URLSearchParams(result.current.location.search).get('page')).toBeNull();
    expect(new URLSearchParams(result.current.location.search).get('q')).toBe('acme');
  });

  it('clicking the same column again reverses the order', () => {
    const { result } = setup('/deals');
    act(() => result.current.t.toggleSort('value'));
    expect(result.current.t).toMatchObject({ sort: 'value', order: 'asc' });
    act(() => result.current.t.toggleSort('value'));
    expect(result.current.t).toMatchObject({ sort: 'value', order: 'desc' });
  });
});
