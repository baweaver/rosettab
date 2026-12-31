import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Frame from './pages/Frame';
import HomePage from './pages/HomePage';
import LibraryPage from './pages/LibraryPage';
import PiecePage from './pages/PiecePage';
import CreditsPage from './pages/CreditsPage';
import StatsPage from './pages/StatsPage';
import ContactPage from './pages/ContactPage';

const Top = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
};

const App = () => (
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <Top />
    <Frame>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tabs" element={<LibraryPage />} />
        <Route path="/tabs/:id" element={<PiecePage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/credits" element={<CreditsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="*" element={<p className="py-16 text-center">There is no such page here.</p>} />
      </Routes>
    </Frame>
  </BrowserRouter>
);

export default App;
