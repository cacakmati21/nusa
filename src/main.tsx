import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier 1 Google Maps Platform Quota Defense & Diagnostic Error Detection
const MAPS_ERROR_CODES = [
  'OverQuotaMapError',
  'QuotaExceededError',
  'RefererNotAllowedMapError',
  'ApiNotActivatedMapError',
  'InvalidKeyMapError',
  'BillingNotEnabledMapError',
  'ExpiredKeyMapError',
  'ProjectDeniedMapError',
  'NoApiKeys',
] as const;

(window as unknown as {gm_authFailure?: () => void}).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  window.dispatchEvent(new CustomEvent('gmp-map-error', {detail: {code: 'AUTH_FAILURE'}}));
};

const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  const matchedCode = MAPS_ERROR_CODES.find((code) => msg.includes(code));
  if (matchedCode) {
    window.dispatchEvent(new CustomEvent('gmp-map-error', {detail: {code: matchedCode}}));
  }
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
