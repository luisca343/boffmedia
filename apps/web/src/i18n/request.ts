import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';
import { DEFAULT_LOCALE, loadMessages, SUPPORTED_LOCALES, type SupportedLocale } from './catalog';
import { mergeMessages } from './merge-messages';
import { PATHNAME_HEADER, scopeForPathname } from './scopes';

/**
 * Validate and normalize locale
 */
const validateLocale = (locale: string | undefined): SupportedLocale => {
  if (!locale) return DEFAULT_LOCALE;
  
  const normalizedLocale = locale.toLowerCase().split('-')[0];
  return SUPPORTED_LOCALES.includes(normalizedLocale as SupportedLocale) 
    ? normalizedLocale as SupportedLocale 
    : DEFAULT_LOCALE;
};

/**
 * Get locale from Accept-Language header with fallback
 */
const getLocaleFromHeaders = async (): Promise<SupportedLocale> => {
  try {
    const headersList = await headers();
    const acceptLanguage = headersList.get('Accept-Language') || '';
    
    // Parse Accept-Language header
    const languages = acceptLanguage
      .split(',')
      .map(lang => {
        const [language, priority = '1.0'] = lang.trim().split(';q=');
        return { 
          language: language.split('-')[0].toLowerCase(), 
          priority: parseFloat(priority) 
        };
      })
      .sort((a, b) => b.priority - a.priority);
    
    // Return first supported language
    for (const { language } of languages) {
      if (SUPPORTED_LOCALES.includes(language as SupportedLocale)) {
        return language as SupportedLocale;
      }
    }
  } catch (error) {
    // During static generation, headers are not available - use default locale
    // This is expected behavior and not an error
  }
  
  return DEFAULT_LOCALE;
};

/**
 * Get locale from cookies with fallback
 */
const getLocaleFromCookies = async (): Promise<SupportedLocale | null> => {
  try {
    const cookieStore = await cookies();
    const localeCookie = cookieStore.get('NEXT_LOCALE')?.value;
    return localeCookie ? validateLocale(localeCookie) : null;
  } catch (error) {
    // During static generation, cookies are not available - this is expected
    // Return null to fall back to default locale
    return null;
  }
};

/** The post-rewrite pathname published by the proxy, when available. */
const requestPathname = async (): Promise<string> => {
  try {
    return (await headers()).get(PATHNAME_HEADER) ?? '';
  } catch {
    return '';
  }
};

/**
 * Determine the current locale
 */
const determineLocale = async (): Promise<SupportedLocale> => {
  // Try to get locale from cookie first (user preference)
  const cookieLocale = await getLocaleFromCookies();
  if (cookieLocale) return cookieLocale;
  
  // Fallback to Accept-Language header
  const headerLocale = await getLocaleFromHeaders();
  return headerLocale;
};

export default getRequestConfig(async ({ locale: requestedLocale }) => {
  const locale = requestedLocale ? validateLocale(requestedLocale) : await determineLocale();
  const pathname = await requestPathname();
  if (!pathname) return { locale, messages: await loadMessages(locale, 'all') };

  const prefix = scopeForPathname(pathname);
  if (!prefix) return { locale, messages: await loadMessages(locale, 'core') };

  const [core, additions] = await Promise.all([
    loadMessages(locale, 'core'),
    loadMessages(locale, prefix),
  ]);
  return { locale, messages: mergeMessages(core, additions) };
});
