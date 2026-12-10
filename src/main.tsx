import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './index.css';
import { registerServiceWorker } from './lib/pwa';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installAuthFetch } from './lib/authFetch';
import { detectAdminPath } from './lib/adminPath';

// Non-critical font CSS is fetched as media="print" so it does not block the first paint; switch it on
// now (an inline onload= handler would be blocked by the Content-Security-Policy).
document.querySelectorAll<HTMLLinkElement>('link[data-async-css]').forEach((l) => { l.media = 'all'; });

// Send the signed-in user's ID token with API calls so the server can verify identity.
installAuthFetch();

// Register PWA Service Worker for offline application shell & caching
registerServiceWorker();

// Recognise the secret admin URL (a hash check, a millisecond) before the first render.
detectAdminPath(window.location.pathname).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
});
