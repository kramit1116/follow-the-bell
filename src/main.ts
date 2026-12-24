import './style.css';
import { start } from './shell/app.ts';

if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('sw.js').catch(() => {});
start(document.getElementById('app')!);
