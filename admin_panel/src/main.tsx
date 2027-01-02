// Firefox lacks Intl week information, which the date pickers need.
import 'temporal-extra/week-info/polyfill';
import React from 'react';
import ReactDOM from 'react-dom/client';

import { App } from './app/App';

import './index.scss';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Missing root element.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    {typeof Temporal === 'undefined' ? (
      <p style={{ color: '#fff', padding: 24, fontFamily: 'sans-serif' }}>
        This browser is too old for the admin panel. Please use a current Chrome or Firefox.
      </p>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
