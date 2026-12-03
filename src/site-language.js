import { readFile } from 'node:fs/promises';
import { renderPollingBanner } from './polling-banner.js';

const spanish = JSON.parse(await readFile(new URL('./content/site-es.json', import.meta.url), 'utf8'));
const escapeText = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const localizeText = text => {
  const match = Object.hasOwn(spanish, text.trim()) && spanish[text.trim()];
  return match ? text.replace(text.trim(), () => escapeText(match)) : text;
};

export function localizePage(html, language, url) {
  const alternate = new URL(url);
  if (language === 'es') alternate.searchParams.delete('lang');
  else alternate.searchParams.set('lang', 'es');
  const label = language === 'es' ? 'Deutsch' : 'Español';
  const link = `<a id="language-switch" class="theme-toggle language-switch" href="${escapeText(alternate.pathname + alternate.search)}" lang="${language === 'es' ? 'de' : 'es'}" hreflang="${language === 'es' ? 'de' : 'es'}">${label}</a>`;
  const localized = localizeMarkup(html, language);
  const meta = language === 'es'
    ? localized.replace(/((?:rel="canonical" href|property="og:url" content)="https:\/\/politik\.cruset\.com[^"]*)"/g, '$1?lang=es"')
    : localized;
  return meta
    .replace('<!-- LANGUAGE_SWITCH -->', () => link)
    .replace('<!-- POLLING_BANNER -->', () => renderPollingBanner(language));
}

export function localizeMarkup(html, language) {
  if (language !== 'es') return html;
  // Only translate static text and presentation attributes in the trusted page templates.
  return html.replace(/<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g, token => {
    if (token.startsWith('<!--')) return token;
    if (!token.startsWith('<')) return localizeText(token);
    return token
      .replace(/^(<html lang=")de"/, '$1es"')
      .replace(/ (aria-label|alt|title|content)="([^"]*)"/g, (_, key, value) => ` ${key}="${localizeText(value)}"`)
      .replace(/ ((?:href|src)=")([^"]+)"/g, (original, attribute, value) => {
        if (value === '/' || /^\/wahlabend(?:#|$)/.test(value)) {
          const [path, fragment] = value.split('#');
          return ` ${attribute}${path}?lang=es${fragment ? '#' + fragment : ''}"`;
        }
        if (value.startsWith('https://generales29n.com/embed/')) return ` ${attribute}${value.replace('lang=de', 'lang=es')}"`;
        if (value === 'https://29nresponde.es/de/resultados/') return ` ${attribute}https://29nresponde.es/es/resultados/"`;
        return original;
      });
  });
}
