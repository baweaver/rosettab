// The licenses that a public tab may have, what each allows, and where to read it. A tab with any
// other license can't be built.

export interface License {
  name: string;
  url: string;
  use: 'any' | 'noncommercial';
}

export const LICENSES: License[] = [
  { name: 'public domain', url: 'https://creativecommons.org/publicdomain/mark/1.0/', use: 'any' },
  { name: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/', use: 'any' },
  { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/', use: 'any' },
  { name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/', use: 'any' },
  { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/', use: 'any' },
  { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/', use: 'any' },
  { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', use: 'noncommercial' },
  { name: 'CC BY-NC-SA 2.1 JP', url: 'https://creativecommons.org/licenses/by-nc-sa/2.1/jp/deed.en', use: 'noncommercial' },
];

export const licenseOf = (name: string) => LICENSES.find((one) => one.name === name);

// Its author has to be named.
export const needsCredit = (name: string) => name.startsWith('CC BY');

// What an arrangement of a score is under. Share-alike passes a score's own license on.
export const OURS = 'CC BY 4.0';
export const arrangementLicense = (score: string) => (score.includes('SA') ? score : OURS);
