import type { LibraryComposer } from './types';

// What a composer is looked up by. "Johann Strauss I" is under Strauss, and "John Henry Hopkins Jr." under Hopkins.
export const lastName = (name: string) => name.replace(/ (Jr\.|[IVX]+)$/, '').split(' ').pop() || name;

const plainLetter = (name: string) => lastName(name).normalize('NFD').charAt(0).toUpperCase();

export interface Counted extends LibraryComposer {
  count: number;
}

export interface Letter {
  letter: string;
  composers: Counted[];
}

// Everybody with a piece, by last name, under the letter that it starts with.
export const byLetter = (composers: Counted[]): Letter[] => {
  const sorted = composers
    .filter((one) => one.count > 0)
    .sort((one, other) => lastName(one.name).localeCompare(lastName(other.name)) || one.name.localeCompare(other.name));
  return sorted.reduce<Letter[]>((letters, one) => {
    const letter = plainLetter(one.name);
    const last = letters[letters.length - 1];
    if (last?.letter === letter) last.composers.push(one);
    else letters.push({ letter, composers: [one] });
    return letters;
  }, []);
};

// The last name, or all of it if two share one.
export const shortName = (one: { name: string }, all: { name: string }[]) =>
  all.some((other) => other.name !== one.name && lastName(other.name) === lastName(one.name)) ? one.name : lastName(one.name);
