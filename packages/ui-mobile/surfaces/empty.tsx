import type { Trade } from '@app/brand';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { cx } from './classes.ts';
import { BrandFigure } from './figure.tsx';

export type EmptyProps = {
  face: Trade;
  title: string;
  text: string;
  action?: ReactNode;
  className?: string;
};

const FIGURE_SIZE = 72;

/** Nothing here yet, and the one thing to do about it. */
export const Empty = ({ face, title, text, action, className = '' }: EmptyProps) => {
  const actionRow = action ? <View className="relative mt-4 flex shrink-0 flex-row">{action}</View> : null;
  return (
    <View testID="empty" className={cx('relative flex shrink-0 flex-col items-center gap-10 px-20 py-26', className)}>
      <BrandFigure trade={face} size={FIGURE_SIZE} mood="smile" shield />
      <Text className="text-h3 leading-120 text-ink">{title}</Text>
      <Text className="text-center text-body leading-150 text-ink-quiet">{text}</Text>
      {actionRow}
    </View>
  );
};
