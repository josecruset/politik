import { messages } from './messages-es.js';

export const language = document.documentElement.lang === 'es' ? 'es' : 'de';
export const locale = language === 'es' ? 'es-ES' : 'de-DE';

export function t(text) {
  return language === 'es' && Object.hasOwn(messages, text) ? messages[text] : text;
}

export function msg(parts, ...values) {
  const key = parts.reduce((message, part, index) => message + (index ? `{${index - 1}}` : '') + part, '');
  return t(key).replace(/\{(\d+)\}/g, (_, index) => values[index]);
}

export function localizedPath(path) {
  const url = new URL(path, location.origin);
  if (language === 'es') url.searchParams.set('lang', language);
  return url.pathname + url.search + url.hash;
}

export function updateLanguageSwitch() {
  const url = new URL(location.href);
  if (language === 'es') url.searchParams.delete('lang');
  else url.searchParams.set('lang', 'es');
  document.getElementById('language-switch').href = url.pathname + url.search + url.hash;
}

window.addEventListener('hashchange', updateLanguageSwitch);
updateLanguageSwitch();
