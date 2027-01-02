import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import { Icon, type IconName } from './icon.tsx';
import { M } from './metrics.ts';
import { beat, F, leading, run, type Tone, useReduceMotion, useTone } from './tokens.ts';

export type MenuItem = { label: string; icon: IconName; bad?: boolean; onPress?: () => void };

export type MenuProps = {
  items: readonly MenuItem[];
  isOpen?: boolean;
  onClose?: () => void;
  label?: string;
  isTracked?: boolean;
  toneName?: Tone;
};

const panelOf = (t: ReturnType<typeof useTone>) => ({
  width: M.menuW,
  backgroundColor: t.panel,
  borderWidth: M.hair,
  borderColor: t.line,
  borderRadius: M.rPanel,
  padding: M.panelPad,
  gap: M.hair,
  overflow: 'hidden' as const,
  shadowColor: t.ink,
  shadowOpacity: M.shadowOp,
  shadowRadius: M.shadowR,
  shadowOffset: { width: 0, height: M.shadowY },
  elevation: M.lift,
});

type RowProps = { item: MenuItem; t: ReturnType<typeof useTone>; onPick: () => void };

const Row = ({ item, t, onPick }: RowProps) => (
  <Pressable
    accessibilityRole="menuitem"
    accessibilityLabel={item.label}
    onPress={onPick}
    style={({ pressed }) => ({
      height: M.panelItemH,
      flexDirection: 'row',
      alignItems: 'center',
      gap: M.panelGap,
      paddingHorizontal: M.panelItemPad,
      borderRadius: M.rChip,
      backgroundColor: pressed ? t.fill : 'transparent',
    })}
  >
    <Icon name={item.icon} size={M.icon17} color={item.bad ? t.bad : t['ink-quiet']} />
    <Text
      numberOfLines={1}
      style={{
        color: item.bad ? t.bad : t.ink,
        fontSize: F.lead.size,
        lineHeight: leading(F.lead.size, M.leading140),
        fontWeight: '500',
        flex: 1,
      }}
    >
      {item.label}
    </Text>
  </Pressable>
);

/** What "..." opens. */
export const Menu = ({ items, isOpen = true, onClose, label, isTracked = false, toneName }: MenuProps) => {
  const t = useTone(toneName);
  const reduce = useReduceMotion();
  const opacity = useRef(new Animated.Value(isOpen ? 1 : 0)).current;
  const scale = useRef(new Animated.Value(isOpen ? 1 : M.menuScale)).current;
  useEffect(() => {
    if (isOpen) {
      run(opacity, 1, beat('menu', 'menu', 'opacity', 0), reduce);
      run(scale, 1, beat('menu', 'menu', 'scale'), reduce);
    } else {
      run(opacity, 0, beat('menu', 'menu', 'opacity', 1), reduce);
    }
  }, [isOpen, opacity, scale, reduce]);
  return (
    <Animated.View
      accessibilityRole="menu"
      accessibilityLabel={label}
      accessibilityElementsHidden={!isOpen}
      pointerEvents={isOpen ? 'auto' : 'none'}
      testID={isTracked ? 'menu' : 'panel'}
      style={{ ...panelOf(t), opacity, transform: [{ scale }] }}
    >
      {items.map((item) => (
        <Row
          key={item.label}
          item={item}
          t={t}
          onPick={() => {
            item.onPress?.();
            onClose?.();
          }}
        />
      ))}
    </Animated.View>
  );
};
