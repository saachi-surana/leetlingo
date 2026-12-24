import { useEffect, useState } from 'react';

import { subscribeConfig } from '@/db/config';
import { aiEnabled } from '@/lib/ai';

/** Whether to show the Claude features. False until known, and by default. */
export function useAiEnabled(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let active = true;
    const load = () =>
      aiEnabled().then(
        (v) => active && setOn(v),
        () => active && setOn(false),
      );
    load();
    const stop = subscribeConfig(load);
    return () => {
      active = false;
      stop();
    };
  }, []);
  return on;
}
