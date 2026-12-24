import { usePreventRemove, useRouter } from 'expo-router';
import { useState } from 'react';

import { confirm } from '@/lib/confirm';

/**
 * While `active`, going back (button or swipe) asks first. Returns a function
 * that goes back without asking, for after a save.
 */
export function useConfirmLeave(active: boolean, question: Parameters<typeof confirm>[0]): () => void {
  const router = useRouter();
  // `repeat` and `disablePrevention` lift the guard at once. The state keeps it
  // lifted on the next render.
  const [leaving, setLeaving] = useState(false);
  const disablePrevention = usePreventRemove(active && !leaving, ({ repeat }) =>
    confirm(question, () => {
      setLeaving(true);
      repeat();
    }),
  );
  return () => {
    setLeaving(true);
    disablePrevention();
    router.back();
  };
}
