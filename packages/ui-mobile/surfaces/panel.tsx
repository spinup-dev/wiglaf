import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { cx } from './classes.ts';

export type PanelProps = {
  /** The page this card leads to, when a router is wired to onPress. */
  href?: string;
  isChosen?: boolean;
  isDisabled?: boolean;
  /** Drawn pressed, without a finger. The real press does the same. */
  isPressed?: boolean;
  /** Drawn with the keyboard ring, without a keyboard. */
  isFocused?: boolean;
  onPress?: () => void;
  className?: string;
  children: ReactNode;
};

const BASE = 'relative flex shrink-0 flex-col overflow-hidden rounded-panel border bg-panel shadow-rest';

const toneOf = ({ isChosen, isDisabled, isPressed, isFocused, href, onPress }: PanelProps): string => {
  if (isChosen) return 'border-picked border-ink';
  if (isDisabled) return 'border-line opacity-50';
  if (isPressed) return 'border-line-strong scale-97';
  if (isFocused) return 'border-line focus-ring';
  return href || onPress ? 'border-line active:border-line-strong active:scale-97' : 'border-line';
};

/** A solid card with a line around it. */
export const Panel = (props: PanelProps) => {
  const { onPress, isDisabled = false, isChosen = false, className = '', children } = props;
  const classes = cx(BASE, toneOf(props), className);
  if (onPress) {
    return (
      <Pressable
        testID="panel"
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, selected: isChosen }}
        disabled={isDisabled}
        onPress={onPress}
        className={classes}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View testID="panel" accessibilityState={{ disabled: isDisabled }} className={classes}>
      {children}
    </View>
  );
};
