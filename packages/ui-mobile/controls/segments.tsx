import { useEffect, useRef, useState } from 'react';
import { Animated, type LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { M } from './metrics.ts';
import { beat, F, leading, run, type Tone, useReduceMotion, useTone } from './tokens.ts';

export type SegmentItem<T extends string = string> = { id: T; label: string };

export type SegmentsProps<T extends string = string> = {
  items: readonly SegmentItem<T>[];
  value: T;
  onChange?: (id: T) => void;
  label?: string;
  isDisabled?: boolean;
  isEqual?: boolean;
  isTracked?: boolean;
  toneName?: Tone;
};

type Box = { x: number; w: number };

const useMark = (active: number, boxes: Box[], reduce: boolean) => {
  const markX = useRef(new Animated.Value(0)).current;
  const markW = useRef(new Animated.Value(0)).current;
  const box = boxes[active];
  useEffect(() => {
    if (!box) return;
    const spec = beat('choose', 'mark', 'x');
    run(markX, box.x, spec, reduce);
    run(markW, box.w, spec, reduce);
  }, [box, markX, markW, reduce]);
  return { markX, markW };
};

type ItemBox = { pressed: boolean; selected: boolean; isEqual: boolean; t: ReturnType<typeof useTone> };

const itemStyle = ({ pressed, selected, isEqual, t }: ItemBox) => ({
  paddingHorizontal: isEqual ? 0 : M.segItemPad,
  flex: isEqual ? 1 : undefined,
  minWidth: isEqual ? 0 : undefined,
  borderRadius: M.rChip,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: selected ? t.chosen : 'transparent',
  transform: [{ scale: pressed && !selected ? M.pressScale : 1 }],
});

/** One of a few views of the same thing. */
export const Segments = <T extends string = string>({
  items,
  value,
  onChange,
  label,
  isDisabled = false,
  isEqual = false,
  isTracked = false,
  toneName,
}: SegmentsProps<T>) => {
  const t = useTone(toneName);
  const reduce = useReduceMotion();
  const [boxes, setBoxes] = useState<Box[]>([]);
  const active = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );
  const { markX, markW } = useMark(active, boxes, reduce);
  const measure = (index: number) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setBoxes((old) => {
      const next = [...old];
      next[index] = { x, w: width };
      return next;
    });
  };
  const markStyle = {
    position: 'absolute' as const,
    top: M.segPad,
    bottom: M.segPad,
    left: 0,
    width: markW,
    borderRadius: M.rChip,
    backgroundColor: t.chosen,
    transform: [{ translateX: markX }],
  };
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      testID="segments"
      style={{
        height: M.control,
        padding: M.segPad,
        borderRadius: M.rButton,
        backgroundColor: t.fill,
        flexDirection: 'row',
        gap: M.segGap,
        alignSelf: 'flex-start',
        opacity: isDisabled ? M.disabled : 1,
      }}
    >
      {boxes[active] ? <Animated.View testID={isTracked ? 'mark' : undefined} style={markStyle} /> : null}
      {items.map((item, index) => {
        const selected = item.id === value;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: isDisabled }}
            disabled={isDisabled}
            testID={isTracked ? `seg${index}` : undefined}
            onLayout={measure(index)}
            onPress={() => onChange?.(item.id)}
            style={({ pressed }) => itemStyle({ pressed, selected, isEqual, t })}
          >
            <Text
              numberOfLines={1}
              style={{
                color: selected ? t.ink : t['ink-quiet'],
                fontSize: F.ui.size,
                lineHeight: leading(F.ui.size, M.leading120),
                fontWeight: '400',
              }}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};
