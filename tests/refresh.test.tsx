import { renderToStaticMarkup } from 'react-dom/server';
import { freshAddress } from '../src/library/refresh';
import Fallback from '../src/pages/Fallback';

test('loads a page again once, and keeps the rest of its address', () => {
  const first = freshAddress('https://example.com/tabs/one/?version=easy#score', 5);
  expect(first).toBe('https://example.com/tabs/one/?version=easy&fresh=5#score');
  expect(freshAddress(first!, 6)).toBeNull();
});

test('says so when a page is broken', () => {
  const broken = new Fallback({ children: 'fine' });
  expect(renderToStaticMarkup(<>{broken.render()}</>)).toBe('fine');
  broken.state = Fallback.getDerivedStateFromError();
  expect(renderToStaticMarkup(<>{broken.render()}</>)).toContain('Try again');
});
