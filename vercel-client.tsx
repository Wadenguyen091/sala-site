import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Home from './app/page';
import './app/globals.css';

flushSync(() => createRoot(document.getElementById('root')!).render(<Home />));
document.getElementById('sala-bootstrap')?.remove();
if (window.parent !== window) {
  window.parent.postMessage('sala-preview-ready', window.location.origin);
}
