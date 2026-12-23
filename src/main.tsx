import { createRoot } from 'react-dom/client';
import { App } from './App';
import { PHONES_AVAILABLE } from './phones/link';
import { PhoneApp } from './phones/PhoneApp';
import './styles.css';

/*
 * One page, two jobs. "?join=ABCD" (what the QR code on the TV opens) makes
 * this a player's phone. A phone that lands on the plain address gets the
 * join screen too, unless it asks to host with "?host".
 */
const params = new URLSearchParams(window.location.search);
const join = params.get('join');
const looksLikeAPhone =
  window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600;
const asPhone = PHONES_AVAILABLE && (join !== null || (looksLikeAPhone && !params.has('host')));

createRoot(document.getElementById('root')!).render(asPhone ? <PhoneApp initialCode={join ?? ''} /> : <App />);
