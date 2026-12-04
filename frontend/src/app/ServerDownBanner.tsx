import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { serverStatus } from '../lib/api/serverStatus';
import { Button } from '../ui/Button';

export function ServerDownBanner() {
  const up = useSyncExternalStore(serverStatus.subscribe, serverStatus.get);
  const queryClient = useQueryClient();
  const [trying, setTrying] = useState(false);
  if (up) return null;
  const retry = async () => {
    setTrying(true);
    try {
      const r = await fetch('/api/health');
      if (r.ok) {
        serverStatus.set(true);
        await queryClient.refetchQueries({ type: 'active' });
      }
    } catch {
      // still down
    } finally {
      setTrying(false);
    }
  };
  return (
    <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-panel bg-raspberry-tint px-5 py-4">
      <AlertTriangle aria-hidden size={20} strokeWidth={1.75} className="text-raspberry-text" />
      <p className="flex-1">
        Accountable's server isn't responding. Check that npm run dev is still running, then try again.
      </p>
      <Button variant="secondary" size="sm" onPress={retry} isDisabled={trying}>
        Try again
      </Button>
    </div>
  );
}
