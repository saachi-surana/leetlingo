import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

type Props = {
  children: ReactNode;
  /** `rise` for text that arrives, `pop` for a result worth noticing. */
  how?: 'rise' | 'pop';
  delay?: number;
  style?: StyleProp<ViewStyle>;
};

/** Brings something in once, quickly. It can be tapped from the first moment,
 *  and nothing moves when the phone asks for reduced motion. */
export function Appear({ children, how = 'rise', delay = 0, style }: Props) {
  const still = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const native = { useNativeDriver: Platform.OS !== 'web', delay };
    const animation =
      how === 'pop'
        ? Animated.spring(progress, { toValue: 1, friction: 5, tension: 140, ...native })
        : Animated.timing(progress, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), ...native });
    animation.start();
    return () => animation.stop();
  }, [progress, how, delay]);
  if (still) return <Animated.View style={style}>{children}</Animated.View>;
  const move = how === 'pop' ? { transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] } : { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] };
  return <Animated.View style={[style, move]}>{children}</Animated.View>;
}
