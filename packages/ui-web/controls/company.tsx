export type CompanyProps = {
  name: string;
  picture?: string;
  big?: boolean;
};

const initialOf = (name: string): string => [...name.trim()][0]?.toUpperCase() ?? '';

/** A company, in a square. */
export const Company = ({ name, picture, big = false }: CompanyProps) => {
  const box = big ? 'size-46 rounded-button text-h2' : 'size-28 rounded-chip text-tiny';
  if (picture)
    return (
      <img
        src={picture}
        alt={name}
        className={`relative flex shrink-0 object-cover ${big ? 'rounded-button' : 'rounded-chip'} ${box}`}
      />
    );
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center bg-own-deep text-white font-semibold tracking-normal ${box}`}
    >
      {initialOf(name)}
    </span>
  );
};
