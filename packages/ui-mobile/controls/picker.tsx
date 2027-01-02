import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from './icon.tsx';
import { M } from './metrics.ts';
import { F, leading, type Tone, useTone } from './tokens.ts';

export type PickerItem<T extends string = string> = { id: T; label: string };

export type PickerProps<T extends string = string> = {
  /** Also read by a screen reader. */
  label: string;
  items: readonly PickerItem<T>[];
  value: T;
  onChange?: (id: T) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isDisabled?: boolean;
  toneName?: Tone;
};

const panelStyle = (t: ReturnType<typeof useTone>) => ({
  width: M.fieldW,
  backgroundColor: t.panel,
  borderWidth: M.hair,
  borderColor: t.line,
  borderRadius: M.rPanel,
  padding: M.panelPad,
  gap: M.hair,
  shadowColor: t.ink,
  shadowOpacity: M.shadowOp,
  shadowRadius: M.shadowR,
  shadowOffset: { width: 0, height: M.shadowY },
  elevation: M.lift,
});

type RowProps<T extends string> = {
  item: PickerItem<T>;
  selected: boolean;
  onPick: (id: T) => void;
  t: ReturnType<typeof useTone>;
};

const Option = <T extends string>({ item, selected, onPick, t }: RowProps<T>) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={() => onPick(item.id)}
    style={({ pressed }) => ({
      height: M.panelItemH,
      flexDirection: 'row',
      alignItems: 'center',
      gap: M.panelGap,
      paddingHorizontal: M.panelItemPad,
      borderRadius: M.rChip,
      backgroundColor: selected ? t['fill-strong'] : pressed ? t.fill : 'transparent',
    })}
  >
    {selected ? <Icon name="check" size={M.icon17} color={t['ink-quiet']} /> : null}
    <Text
      numberOfLines={1}
      style={{
        color: t.ink,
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

/** A field where you pick from a short list. */
export const Picker = <T extends string = string>({
  label,
  items,
  value,
  onChange,
  isOpen: controlled,
  onOpenChange,
  isDisabled = false,
  toneName,
}: PickerProps<T>) => {
  const t = useTone(toneName);
  const [open, setOpen] = useState(false);
  const visible = controlled ?? open;
  const set = (next: boolean) => {
    if (controlled === undefined) setOpen(next);
    onOpenChange?.(next);
  };
  const current = items.find((item) => item.id === value) ?? items[0];
  return (
    <View style={{ gap: M.fieldLabelGap, opacity: isDisabled ? M.disabled : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled, expanded: visible }}
        disabled={isDisabled}
        onPress={() => set(!visible)}
        testID="picker"
        style={{
          width: M.fieldW,
          height: M.fieldH,
          borderRadius: M.rButton,
          backgroundColor: t.fill,
          borderWidth: visible ? M.linePicked : M.hair,
          borderColor: visible ? t.ink : t.line,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: M.fieldPad,
        }}
      >
        <Text
          numberOfLines={1}
          style={{ color: t.ink, fontSize: F.lead.size, lineHeight: leading(F.lead.size, M.leading140), flex: 1 }}
        >
          {current?.label ?? ''}
        </Text>
        <Icon name="chevron-down" size={M.icon16} color={t['ink-quiet']} />
      </Pressable>
      {visible ? (
        <View testID="panel" style={panelStyle(t)}>
          {items.map((item) => (
            <Option
              key={item.id}
              item={item}
              selected={item.id === value}
              t={t}
              onPick={(id) => {
                onChange?.(id);
                set(false);
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};
