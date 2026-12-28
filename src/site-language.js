import { readFile } from 'node:fs/promises';
import { usBanner, usRanking } from './us-programs.js';
import { renderPollingBanner } from './polling-banner.js';
import { socialPreview } from './social-preview.js';

const spanish = JSON.parse(await readFile(new URL('./content/site-es.json', import.meta.url), 'utf8'));
const escapeText = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const localizeText = text => {
  const match = Object.hasOwn(spanish, text.trim()) && spanish[text.trim()];
  return match ? text.replace(text.trim(), () => escapeText(match)) : text;
};

export const languageOrigins = {
  de: 'https://politik.cruset.com',
  es: 'https://politica.cruset.com',
};
const languageHosts = new Map(Object.entries(languageOrigins).map(([language, origin]) => [new URL(origin).hostname, language]));

function pageOnLanguageHost(url, language) {
  const page = new URL(languageOrigins[language]);
  page.pathname = url.pathname;
  page.search = url.search;
  page.hash = url.hash;
  page.searchParams.delete('lang');
  return page;
}

export function siteLanguage(url, host) {
  const hostname = host?.toLowerCase().replace(/:\d+$/, '');
  const hostLanguage = languageHosts.get(hostname);
  const requested = url.searchParams.get('lang');
  const language = requested === 'de' || requested === 'es' ? requested : hostLanguage ?? 'de';
  const onLanguageHost = Boolean(hostLanguage);
  const redirect = onLanguageHost && url.searchParams.has('lang') ? pageOnLanguageHost(url, language) : null;
  return { language, onLanguageHost, redirect };
}

export function localizePage(html, language, url, onLanguageHost = false) {
  const otherLanguage = language === 'es' ? 'de' : 'es';
  const alternate = onLanguageHost ? pageOnLanguageHost(url, otherLanguage) : new URL(url);
  if (!onLanguageHost) {
    if (otherLanguage === 'es') alternate.searchParams.set('lang', 'es');
    else alternate.searchParams.delete('lang');
  }
  const linkPath = onLanguageHost ? alternate.href : alternate.pathname + alternate.search + alternate.hash;
  const label = otherLanguage === 'es' ? 'Español' : 'Deutsch';
  const link = `<a id="language-switch" class="theme-toggle language-switch" href="${escapeText(linkPath)}" lang="${otherLanguage}" hreflang="${otherLanguage}">${label}</a>`;

  const path = url.pathname === '/wahlabend/' ? '/wahlabend' : url.pathname;
  const canonical = escapeText(languageOrigins[language] + path);
  const alternates = Object.entries(languageOrigins).map(([code, origin]) =>
    `<link rel="alternate" hreflang="${code}" href="${escapeText(origin + path)}">`).join('\n  ');

  return localizeMarkup(html, language, onLanguageHost)
    .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${canonical}">\n  ${alternates}`)
    .replace('<!-- SOCIAL_PREVIEW -->', () => socialPreview(language, path, languageOrigins[language])
      .map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeText(value)}">`).join('\n  '))
    .replace('<!-- LANGUAGE_SWITCH -->', () => link)
    .replace('<!-- US_BANNER -->', () => usBanner(language))
    .replace('<!-- US_RANKING -->', () => usRanking(language))
    .replace('<!-- POLLING_BANNER -->', () => renderPollingBanner(language, onLanguageHost));
}

export function localizeMarkup(html, language, onLanguageHost = false) {
  if (language !== 'es') return html;
  // Only translate static text and presentation attributes in the trusted page templates.
  return html.replace(/<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g, token => {
    if (token.startsWith('<!--')) return token;
    if (!token.startsWith('<')) return localizeText(token);
    return token
      .replace(/^(<html lang=")de"/, '$1es"')
      .replace(/ (aria-label|alt|title|content)="([^"]*)"/g, (_, key, value) => ` ${key}="${localizeText(value)}"`)
      .replace(/ ((?:href|src)=")([^"]+)"/g, (original, attribute, value) => {
        if (!onLanguageHost && (value === '/' || /^\/wahlabend(?:#|$)/.test(value))) {
          const [path, fragment] = value.split('#');
          return ` ${attribute}${path}?lang=es${fragment ? '#' + fragment : ''}"`;
        }
        if (value.startsWith('https://generales29n.com/embed/')) return ` ${attribute}${value.replace('lang=de', 'lang=es')}"`;
        if (value === 'https://29nresponde.es/de/resultados/') return ` ${attribute}https://29nresponde.es/es/resultados/"`;
        return original;
      });
  });
}
