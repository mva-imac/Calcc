import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker immediately so all fonts, scripts, styles, and icons
// are precached locally after the very first load for week-long offline use.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Cache populated silently
    },
    onNeedRefresh() {
      // autoUpdate strategy handles seamless updates when back online
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
