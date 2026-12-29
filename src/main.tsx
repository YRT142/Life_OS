import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { applyThemeAttribute, getStoredTheme } from './utils/xpSystem';
import './index.css';

applyThemeAttribute(getStoredTheme());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
