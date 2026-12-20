import { useEffect, useState } from 'react';
import { pushState, type PushState } from './push';

// Where this device stands, looked up once when shown.
export function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    let live = true;
    pushState().then(
      (found) => live && setState(found),
      () => live && setState('unavailable'),
    );
    return () => {
      live = false;
    };
  }, []);
  return [state, setState] as const;
}
