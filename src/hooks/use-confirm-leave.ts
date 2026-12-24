import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';

import { confirm } from '@/lib/confirm';

type Leave = () => void;

/**
 * While `active`, going back (button or swipe) asks first. Returns a function
 * that goes back without asking, for after a save.
 */
export function useConfirmLeave(active: boolean, question: Parameters<typeof confirm>[0]): Leave {
  const router = useRouter();
  const navigation = useNavigation();
  // The guard has to be off before leaving. From SDK 58 on, it also catches the
  // action it is asked to repeat, and would go around forever.
  const [leave, setLeave] = useState<{ go: Leave } | null>(null);
  usePreventRemove(active && leave === null, ({ data }) => confirm(question, () => setLeave({ go: () => navigation.dispatch(data.action) })));

  // Deleting a story also removes its editor from the screen, perhaps before the
  // state above is seen. Then the way out is taken on the way down.
  const pending = useRef<Leave | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    pending.current = null;
    leave?.go();
  }, [leave]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.();
    };
  }, []);
  return () => {
    const go = () => router.back();
    if (!mounted.current) return go();
    pending.current = go;
    setLeave({ go });
  };
}
