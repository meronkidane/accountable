// Whether the backend is answering, for the server-down banner.
type Listener = () => void;

let up = true;
const listeners = new Set<Listener>();

export const serverStatus = {
  get: () => up,
  set(value: boolean) {
    if (value === up) return;
    up = value;
    listeners.forEach((l) => l());
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
