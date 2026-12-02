import { useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Button, SegmentedControl, Text } from '../../../ui';
import { WorkoutFlow } from '../../workout';
import type { Session } from '../../workout/flow';
import { detectLocale, LOCALES, LOCALE_LABEL, LOCALE_NAME, PREVIEW_TEXT, type Locale } from '../i18n';
import { previewWorkout } from '../workout';
import styles from './PreviewPage.module.css';

/** Путь входа: единственная ссылка из превью наружу */
const LOGIN_PATH = '/login';

/**
 * /preview — показательная тренировка для человека без аккаунта.
 *
 * Страница не делает ни одного запроса на сервер: тренировка и ролики лежат в сборке,
 * а дерево поднимается вне AuthProvider, поэтому даже GET /api/auth/me не выстреливает.
 * Любой неизвестный путь внутри /preview ведёт на сам показ.
 */
export function PreviewPage() {
  return (
    <Routes>
      <Route index element={<Preview />} />
      <Route path="*" element={<Navigate to="/preview" replace />} />
    </Routes>
  );
}

function Preview() {
  // Язык браузера на первом рендере; дальше его меняет только переключатель
  const [locale, setLocale] = useState<Locale>(() => detectLocale(navigator.languages));
  const [started, setStarted] = useState(false);
  const t = PREVIEW_TEXT[locale];

  if (started) return <PreviewFlow locale={locale} onLeave={() => setStarted(false)} />;

  return (
    <div className={styles.root} lang={locale}>
      <div className={styles.bar}>
        <SegmentedControl
          label={t.languageLabel}
          options={LOCALES.map((l) => ({ value: l, label: LOCALE_LABEL[l] }))}
          value={locale}
          onChange={setLocale}
        />
      </div>

      <div className={styles.titles}>
        <Text variant="eyebrow">{LOCALE_NAME[locale]}</Text>
        <Text variant="h1">{t.title}</Text>
        <Text color="slate">{t.lead}</Text>
      </div>

      <ul className={styles.outline}>
        {t.outline.map((line) => (
          <li key={line} className={styles.item}>
            <span className={styles.dot} aria-hidden="true" />
            <Text>{line}</Text>
          </li>
        ))}
      </ul>

      <Text variant="caption" color="steel">
        {t.nothingSaved}
      </Text>

      <div className={styles.actions}>
        <Button fullWidth onClick={() => setStarted(true)}>
          {t.start}
        </Button>
        <Button variant="secondary" fullWidth href={LOGIN_PATH} icon="back">
          {t.backToLogin}
        </Button>
      </div>
    </div>
  );
}

/**
 * Сам сценарий. Пропсы урезаны намеренно:
 * без library, exerciseHref и onOpenExercise — из превью некуда уйти в закрытые маршруты;
 * без onSessionChange — прохождение не попадёт в localStorage и не столкнётся с настоящими черновиками;
 * загрузка видео пустая, итог никуда не отправляется.
 */
function PreviewFlow({ locale, onLeave }: { locale: Locale; onLeave: () => void }) {
  const [{ workout, techniques }] = useState(() => previewWorkout(locale));
  // Общее время тренировки: иначе на финише стоит «00:00» и показ выглядит сломанным.
  // В отличие от настоящей тренировки, ничего не сохраняем: метки живут только в памяти вкладки.
  const started = useRef<number | null>(null);
  const finished = useRef<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);

  function onSessionChange(session: Session) {
    if (session.phase === 'start') {
      started.current = null;
      finished.current = null;
      setStartedAt(null);
      setFinishedAt(null);
      return;
    }
    if (started.current === null) {
      started.current = Date.now();
      setStartedAt(started.current);
    }
    if ((session.phase === 'finish' || session.phase === 'feedback') && finished.current === null) {
      finished.current = Date.now();
      setFinishedAt(finished.current);
    }
  }

  return (
    <WorkoutFlow
      workout={workout}
      techniques={techniques}
      comments={[]}
      gender="female"
      dateLabel={PREVIEW_TEXT[locale].dateLabel}
      // Камеру у постороннего человека не просим, а загрузка всё равно никуда не идёт
      allowRecording={false}
      onUploadVideo={async () => undefined}
      startedAt={startedAt}
      finishedAt={finishedAt}
      onSessionChange={onSessionChange}
      onFinish={async () => onLeave()}
      onExit={onLeave}
    />
  );
}
