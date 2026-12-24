import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useRef } from 'react';

import { confirm } from '@/lib/confirm';

/**
 * While `active`, going back (button or swipe) asks first. Returns a function
 * that goes back without asking, for after a save.
 */
export function useConfirmLeave(active: boolean, question: Parameters<typeof confirm>[0]): () => void {
  const router = useRouter();
  const navigation = useNavigation();
  // A ref, not state: leaving must not wait for a render.
  const allowed = useRef(false);
  usePreventRemove(active, ({ data }) => {
    const leave = () => navigation.dispatch(data.action);
    if (allowed.current) leave();
    else confirm(question, leave);
  });
  return () => {
    allowed.current = true;
    router.back();
  };
}
