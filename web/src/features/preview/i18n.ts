/**
 * Языки страницы превью: русский, английский, немецкий. Это единственное место в приложении
 * с несколькими языками — остальные экраны только для вошедших, а они русскоязычные.
 * Своего словаря у сценария тренировки пока нет, поэтому переводится то, что превью показывает само.
 */

export type Locale = 'en' | 'ru' | 'de';

/** Порядок в переключателе; английский первым, он же по умолчанию */
export const LOCALES: Locale[] = ['en', 'ru', 'de'];

export const DEFAULT_LOCALE: Locale = 'en';

const SUPPORTED = new Set<string>(LOCALES);

/**
 * Язык из списка браузера (`navigator.languages`): берётся первый поддержанный,
 * регион отбрасывается («de-AT» → «de»). Ничего не подошло — английский.
 */
export function detectLocale(languages: readonly string[] | undefined): Locale {
  for (const tag of languages ?? []) {
    const primary = tag.trim().toLowerCase().split('-')[0];
    if (primary && SUPPORTED.has(primary)) return primary as Locale;
  }
  return DEFAULT_LOCALE;
}

/** Подпись языка в переключателе: на самом языке, как принято в таких переключателях */
export const LOCALE_LABEL: Record<Locale, string> = {
  en: 'EN',
  ru: 'RU',
  de: 'DE',
};

export const LOCALE_NAME: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
  de: 'Deutsch',
};

export interface PreviewText {
  /** Заголовок страницы превью */
  title: string;
  /** Пояснение: что это и чего ждать */
  lead: string;
  /** Из чего состоит показ */
  outline: string[];
  /** Кнопка запуска */
  start: string;
  /** Назад к странице входа */
  backToLogin: string;
  /** Имя переключателя языка для скринридера */
  languageLabel: string;
  /** Подпись «дата» в шапке сценария: настоящей даты у гостя нет */
  dateLabel: string;
  /** Предупреждение: ничего не сохраняется */
  nothingSaved: string;
  /** Текст на экране входа, он же подпись ссылки в превью */
  loginLink: string;
}

export const PREVIEW_TEXT: Record<Locale, PreviewText> = {
  en: {
    title: 'See what a workout looks like',
    lead: 'A short demo workout you can go through from start to finish. The character shows every exercise on video.',
    outline: ['Warm-up: neck rotations', 'Main part: squats, 3 sets', 'Cool-down: hamstring stretch'],
    start: 'Start the demo',
    backToLogin: 'Back to sign-in',
    languageLabel: 'Language',
    dateLabel: 'Demo workout',
    nothingSaved: 'Nothing is saved and nothing is sent anywhere.',
    loginLink: 'See what a workout looks like',
  },
  ru: {
    title: 'Посмотрите, как выглядит тренировка',
    lead: 'Короткая показательная тренировка, которую можно пройти от начала до конца. Персонаж показывает каждое упражнение на видео.',
    outline: ['Разминка: вращения головой', 'Основная часть: приседания, 3 подхода', 'Заминка: растяжка к ноге'],
    start: 'Начать показ',
    backToLogin: 'Назад к входу',
    languageLabel: 'Язык',
    dateLabel: 'Показательная тренировка',
    nothingSaved: 'Ничего не сохраняется и никуда не отправляется.',
    loginLink: 'Посмотреть, как выглядит тренировка',
  },
  de: {
    title: 'So sieht ein Training aus',
    lead: 'Ein kurzes Demo-Training, das Sie von Anfang bis Ende durchlaufen können. Die Figur zeigt jede Übung im Video.',
    outline: ['Aufwärmen: Kopfkreisen', 'Hauptteil: Kniebeugen, 3 Sätze', 'Abwärmen: Beindehnung'],
    start: 'Demo starten',
    backToLogin: 'Zurück zur Anmeldung',
    languageLabel: 'Sprache',
    dateLabel: 'Demo-Training',
    nothingSaved: 'Es wird nichts gespeichert und nichts versendet.',
    loginLink: 'So sieht ein Training aus',
  },
};
