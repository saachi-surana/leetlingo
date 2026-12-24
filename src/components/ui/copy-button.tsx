import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';

import { Button, type ButtonProps } from '@/components/ui/button';

/** Copies text and says so. */
export function CopyButton({ text, label, variant = 'secondary', style }: { text: string | (() => string); label: string } & Pick<ButtonProps, 'variant' | 'style'>) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const t = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(t);
  }, [state]);
  const copy = () => {
    Clipboard.setStringAsync(typeof text === 'function' ? text() : text).then(
      () => setState('copied'),
      () => setState('failed'),
    );
  };
  return <Button label={state === 'copied' ? 'Copied ✓' : state === 'failed' ? 'Could not copy' : label} variant={variant} style={style} onPress={copy} />;
}
