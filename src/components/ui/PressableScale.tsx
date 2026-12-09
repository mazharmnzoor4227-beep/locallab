import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ASTRYX_MOTION, useTheme } from '../../theme';

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}

export const PressableScale: React.FC<Props> = ({
  children,
  style,
  scaleTo = ASTRYX_MOTION.pressScale,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}) => {
  const { reduceMotion } = useTheme();
  const anim = useRef(new Animated.Value(1)).current;

  const animate = (toValue: number) => {
    if (reduceMotion) return;
    Animated.timing(anim, {
      toValue,
      duration: ASTRYX_MOTION.fastMs,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      disabled={disabled}
      onPressIn={e => {
        if (!disabled) animate(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={e => {
        animate(1);
        onPressOut?.(e);
      }}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale: anim }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};
