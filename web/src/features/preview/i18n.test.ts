import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, detectLocale, LOCALES, LOCALE_LABEL, LOCALE_NAME, PREVIEW_TEXT } from './i18n';

describe('detectLocale', () => {
  it('берёт первый поддержанный язык из списка браузера', () => {
    expect(detectLocale(['ru-RU', 'en-US'])).toBe('ru');
    expect(detectLocale(['de'])).toBe('de');
    expect(detectLocale(['en-GB'])).toBe('en');
  });

  it('отбрасывает регион', () => {
    expect(detectLocale(['de-AT'])).toBe('de');
    expect(detectLocale(['ru-BY'])).toBe('ru');
  });

  it('пропускает неподдержанные языки и берёт следующий', () => {
    expect(detectLocale(['fr-FR', 'tr', 'de-DE'])).toBe('de');
  });

  it('английский, когда ничего не подошло или списка нет', () => {
    expect(detectLocale(['fr', 'es'])).toBe('en');
    expect(detectLocale([])).toBe('en');
    expect(detectLocale(undefined)).toBe('en');
    expect(DEFAULT_LOCALE).toBe('en');
  });

  it('не спотыкается о пустые строки и регистр', () => {
    expect(detectLocale([''])).toBe('en');
    expect(detectLocale([' ', 'DE-de'])).toBe('de');
  });
});

describe('словарь превью', () => {
  it('у каждого языка заполнены все поля', () => {
    for (const locale of LOCALES) {
      const t = PREVIEW_TEXT[locale];
      for (const [key, value] of Object.entries(t)) {
        if (Array.isArray(value)) {
          expect(value.length, `${locale}.${key}`).toBeGreaterThan(0);
          for (const line of value) expect(line.trim(), `${locale}.${key}`).not.toBe('');
        } else {
          expect(value.trim(), `${locale}.${key}`).not.toBe('');
        }
      }
      expect(LOCALE_LABEL[locale].trim()).not.toBe('');
      expect(LOCALE_NAME[locale].trim()).not.toBe('');
    }
  });

  it('у всех языков одинаковый набор ключей и одинаковая длина списка', () => {
    const keys = Object.keys(PREVIEW_TEXT.en).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(PREVIEW_TEXT[locale]).sort(), locale).toEqual(keys);
      expect(PREVIEW_TEXT[locale].outline.length, locale).toBe(PREVIEW_TEXT.en.outline.length);
    }
  });

  it('по правилам интерфейса: без восклицательных знаков', () => {
    for (const locale of LOCALES) {
      const all = Object.values(PREVIEW_TEXT[locale]).flat().join(' ');
      expect(all, locale).not.toContain('!');
    }
  });
});
