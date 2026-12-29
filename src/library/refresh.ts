// A browser may keep a page for ten minutes, and by then a new build can have replaced the files that it
// needs. Loading it again gets everything from the same build. It is tried once, so that a page that is
// really broken doesn't go around in circles.

const TRIED = 'fresh';

export const freshAddress = (address: string, now: number): string | null => {
  const url = new URL(address);
  if (url.searchParams.has(TRIED)) return null;
  url.searchParams.set(TRIED, String(now));
  return url.href;
};

export const refresh = (): boolean => {
  const address = freshAddress(window.location.href, Date.now());
  if (!address) return false;
  window.location.replace(address);
  return true;
};
