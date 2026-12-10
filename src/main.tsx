import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { LangProvider } from './lib/i18n';
import { BillProvider } from './lib/store';
import './index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element missing');

createRoot(container).render(
  <StrictMode>
    <LangProvider>
      <BillProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </BillProvider>
    </LangProvider>
  </StrictMode>,
);
