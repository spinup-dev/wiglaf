import { useUnlessGone } from './gone.ts';

export type CompanyProps = {
  name: string;
  picture?: string;
  big?: boolean;
};

const SIZES = { normal: 'size-28 rounded-chip text-tiny', big: 'size-46 rounded-button text-h2' };
/** The first letter of a name, in any script. */
export const initialOf = (name: string): string => [...name.trim()][0]?.toLocaleUpperCase() ?? '';

/** A company, in a square. */
export const Company = ({ name, picture, big = false }: CompanyProps) => {
  const box = `relative flex shrink-0 ${SIZES[big ? 'big' : 'normal']}`;
  const shown = useUnlessGone(picture);
  if (shown.picture)
    return <img src={shown.picture} alt={name} onError={shown.onError} className={`${box} object-cover`} />;
  return (
    <span
      role="img"
      aria-label={name}
      className={`${box} items-center justify-center bg-own-deep font-semibold text-white tracking-normal`}
    >
      {initialOf(name)}
    </span>
  );
};
