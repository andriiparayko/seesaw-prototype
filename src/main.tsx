import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { createServices } from '@/app/services';
import '@/app/app.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element');
}

const services = createServices();

createRoot(root).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
);
