import { type ReactNode, type Ref } from 'react';
import {
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';
import { FocusablePressable } from './FocusablePressable';

export interface CardProps extends ViewProps {
  children: ReactNode;
  padded?: boolean;
}

export function Card({ children, padded = true, style, ...rest }: CardProps) {
  const theme = useTheme();
  const cardStyle: ViewStyle = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.md,
    padding: padded ? theme.spacing.base : 0,
  };
  return (
    <View style={[cardStyle, style]} {...rest}>
      {children}
    </View>
  );
}

export interface PressableCardProps extends Omit<PressableProps, 'style'> {
  ref?: Ref<View>;
  children: ReactNode;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Interactive Card wrapper built on FocusablePressable (for links / action cards). */
export function PressableCard({
  ref,
  children,
  padded = true,
  style,
  ...rest
}: PressableCardProps) {
  const theme = useTheme();
  const cardStyle: ViewStyle = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.md,
    padding: padded ? theme.spacing.base : 0,
  };

  return (
    <FocusablePressable
      ref={ref}
      style={({ pressed }) => [cardStyle, pressed ? styles.pressed : null, style]}
      {...rest}
    >
      {children}
    </FocusablePressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9 },
});
