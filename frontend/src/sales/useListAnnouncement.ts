// After a search or filter, the number of results is announced (3.8).
import { useEffect, useRef } from 'react';
import { announce } from '../app/a11y';
import { count } from '../lib/format';

export function useListAnnouncement(total: number | undefined, noun: string, key: string, fetching: boolean) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (fetching || total === undefined) return;
    if (last.current === null) {
      last.current = key;
      return;
    }
    if (last.current !== key) {
      last.current = key;
      announce(`${count(total)} ${noun}${total === 1 ? '' : 's'} found.`);
    }
  }, [total, noun, key, fetching]);
}
