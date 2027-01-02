import serialize from 'canonicalize';

/** RFC 8785 JSON Canonicalization Scheme. */
export const canonicalize = (value: unknown): string => {
  const text = serialize(value);
  if (text === undefined) throw new Error('canonicalize: value has no JSON form');
  return text;
};
