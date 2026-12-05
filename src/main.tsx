import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initSentry } from './lib/sentry';
import '@mantine/core/styles.css';

// エラー監視（Sentry）は DSN が設定されている環境でのみ初期化する。
// 未設定なら何も読み込まない（design.md §8）
void initSentry();

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('root element not found');

createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
