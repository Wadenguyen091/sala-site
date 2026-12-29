import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Home from './app/page';
import './app/globals.css';

const heroRevealed = window.frameElement?.hasAttribute('data-hero-revealed');
flushSync(() => createRoot(document.getElementById('root')!).render(
  <Home heroRevealed={heroRevealed} />,
));
document.getElementById('sala-bootstrap')?.remove();
if (window.parent !== window) {
  window.parent.postMessage('sala-preview-ready', window.location.origin);
}
