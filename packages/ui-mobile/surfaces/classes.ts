/** Joins the class names that apply, so each part writes its classes as one string Uniwind reads. */
export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ');
