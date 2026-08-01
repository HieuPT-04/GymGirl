import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import AdminApp from './AdminApp';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AdminApp />
      <Toaster position="top-right" richColors closeButton />
    </BrowserRouter>
  </StrictMode>,
);
