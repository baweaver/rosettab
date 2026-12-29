import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Fallback from './pages/Fallback';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fallback>
      <App />
    </Fallback>
  </StrictMode>
);
