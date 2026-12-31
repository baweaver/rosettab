import type { LibraryComposer } from './types';

// What a composer is looked up by. "Johann Strauss I" is under Strauss, and "John Henry Hopkins Jr." under Hopkins.
export const lastName = (name: string) => name.replace(/ (Jr\.|[IVX]+)$/, '').split(' ').pop() || name;

export interface Counted extends LibraryComposer {
  count: number;
}

// Everybody with a piece, by last name.
export const byLastName = (composers: Counted[]): Counted[] =>
  composers
    .filter((one) => one.count > 0)
    .sort((one, other) => lastName(one.name).localeCompare(lastName(other.name)) || one.name.localeCompare(other.name));

// The last name, or all of it if two share one.
export const shortName = (one: { name: string }, all: { name: string }[]) =>
  all.some((other) => other.name !== one.name && lastName(other.name) === lastName(one.name)) ? one.name : lastName(one.name);
