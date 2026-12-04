// The polite announcer, page titles in the tab, and focus to the page title after navigation.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';

let message = '';
const listeners = new Set<() => void>();

/** Says something politely to screen readers, through the live region in the app shell. */
export function announce(text: string) {
  message = '';
  listeners.forEach((l) => l());
  window.setTimeout(() => {
    message = text;
    listeners.forEach((l) => l());
  }, 50);
}

export function useAnnouncement() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => message,
  );
}

export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · Accountable`;
  }, [title]);
}

/**
 * After moving to another page, focus goes to the new page's title (3.6). Not on the first load, and not
 * if the person has already put focus somewhere else while the page was loading, such as the search.
 */
export function useFocusTitleOnNavigate() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const startedOn = document.activeElement;
    let tries = 0;
    let frame = 0;
    const look = () => {
      const now = document.activeElement;
      if (now && now !== startedOn && now !== document.body) return;
      const heading = document.querySelector<HTMLElement>('main h1');
      if (heading && !heading.dataset.loading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: false });
        return;
      }
      if (tries++ < 120) frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
}
