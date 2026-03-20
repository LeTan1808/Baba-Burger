import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Always clear admin session on full page load to ensure /admin requires login
sessionStorage.removeItem('admin_token');
sessionStorage.removeItem('admin_role');
sessionStorage.removeItem('admin_username');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
