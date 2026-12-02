import { useEffect, useReducer, useRef, useState, type Dispatch } from 'react';
import type { CoachComment, Gender, NoteAnswer, SessionStepResult, Technique, Workout } from '../../../../../shared/types';
import { Dialog } from '../../../ui/Dialog/Dialog';
import { cameraUrl, idleUrl, restUrl, successUrl } from '../chibi/idle';
import { poseFor } from '../chibi/poseFor';
import {
  blockLabel,
  buildSteps,
  afterReload,
  canGoBack,
  canSwap,
  commentsFor,
  demoFor,
  eyebrow,
  feedbackOf,
  finishStats,
  sessionAnswers,
  sessionSteps,
  hasNewComments,
  initSession,
  LEAD_SEC,
  latestComment,
  markRead,
  recordingEyebrow,
  reduce,
  restEyebrow,
  routineLeadSec,
  routineSignalAt,
  routineSpeechAt,
  routineView,
  signalAt,
  stepLine,
  stepTitle,
  stopwatchView,
  timedView,
  timerSeconds,
  totalSec,
  usesStopwatch,
  type Action,
  type FinishStats,
  type Session,
  type Step,
  type SwapOption,
} from '../flow';
import { FeedbackScreen } from '../FeedbackScreen/FeedbackScreen';
import { FinishScreen } from '../FinishScreen/FinishScreen';
import { useRest } from '../parts/RestRing/useRest';
import { useCountdown } from '../parts/TimerRing/useCountdown';
import { useStopwatch } from '../parts/TimerRing/useStopwatch';
import { createBeeper, type Beeper } from '../sound/beeper';
import { createSpeaker, type Speaker } from '../sound/speaker';
import { DEFAULT_SOUND, type SoundSettings } from '../sound/styles';
import { RecordingScreen } from '../RecordingScreen/RecordingScreen';
import { CommentsSheet } from '../sheets/CommentsSheet/CommentsSheet';
import { ResultSheet } from '../sheets/ResultSheet/ResultSheet';
import { SwapSheet } from '../sheets/SwapSheet/SwapSheet';
import { TechSheet } from '../sheets/TechSheet/TechSheet';
import { NoteStage } from '../NoteStage/NoteStage';
import { StartScreen } from '../StartScreen/StartScreen';
import { TrainingScreen } from '../TrainingScreen/TrainingScreen';

type Props = {
  workout: Workout;
  /** «Пятница, 30 октября» */
  dateLabel: string;
  comments: CoachComment[];
  /** Описание техники по id упражнения; без него панель «Техника» показывает только анимацию */
  techniques: Record<string, Technique>;
  /** Инвентарь по id упражнения: на экране старта список «Инвентарь» */
  equipment?: Record<string, string[]>;
  /** Пол спортсмена: каким чибиком показать «стоит» */
  gender?: Gender;
  /** Загрузить видео подхода. Ошибка (reject) остаётся на экране записи, можно повторить. */
  /** Возвращает id видео на сервере; без него подход всё равно считается записанным */
  onUploadVideo: (video: Blob, step: Step, durationSec: number) => Promise<string | undefined>;
  /**
   * «Отправить тренеру» на обратной связи: итоги, каждый подход с планом и отметкой «выполнен» и самочувствие.
   * Reject оставляет экран как есть с текстом ошибки: можно отправить ещё раз, итог не задвоится (ключ тот же).
   */
  onFinish: (stats: FinishStats, steps: SessionStepResult[], feedback: { feeling: number; comment?: string; answers?: NoteAnswer[] }) => Promise<void>;
  /** Выход с экрана старта и ✕ на финише */
  onExit: () => void;
  /** Сохранённое прохождение: тренировка продолжается с него, а не с экрана старта */
  initialSession?: Session;
  /** Метка начала тренировки (мс): от неё идёт общее время. Нет — время не показывается. */
  startedAt?: number | null;
  /** Момент финиша (мс): с него общее время замирает. Нет — время идёт, пока тренировка не закончена. */
  finishedAt?: number | null;
  /** Ход изменился: контейнер сохраняет прохождение, чтобы оно пережило перезагрузку */
  onSessionChange?: (session: Session) => void;
  /** Секунд до начала записи после «Старт» */
  recordingDelaySec?: number;
  /** Стиль и громкость сигналов из профиля; без них играет стиль по умолчанию */
  sound?: SoundSettings;
  /** Называть вслух упражнения разминки и заминки (профиль); по умолчанию нет */
  speakNames?: boolean;
  /** Упражнения библиотеки, на которые можно заменить текущее; нет — кнопки «Заменить» нет */
  library?: SwapOption[];
  /** Адрес карточки упражнения для списка на экране старта; без него названия остаются текстом */
  exerciseHref?: (name: string) => string | undefined;
  onOpenExercise?: (href: string) => void;
  /** false — кнопки «Запись» нет: в превью камеру у постороннего человека не просим */
  allowRecording?: boolean;
  /** Для дат комментариев; в приложении не передаётся */
  now?: Date;
};

type Sheet = 'result' | 'tech' | 'comments' | 'swap' | null;

/**
 * Весь сценарий тренировки: старт → подходы, таймеры, отдых, запись, панели → финиш.
 * Ход тренировки считает чистый автомат из flow/session, здесь только экран и побочные эффекты.
 * Данные и сохранение приходят пропсами: контейнер выше делает запросы к API.
 */
export function WorkoutFlow({ workout, dateLabel, techniques, equipment, gender, onUploadVideo, onFinish, onExit, recordingDelaySec, sound, speakNames, library, exerciseHref, onOpenExercise, allowRecording = true, now, initialSession, onSessionChange, startedAt, finishedAt, ...rest }: Props) {
  const [session, dispatch] = useReducer(reduce, workout, (w) => initialSession ? afterReload(initialSession) : initSession(buildSteps(w.blocks)));
  // Один AudioContext на Прохождение: создаётся по «Начать тренировку», закрывается при выходе
  const [beeper] = useState(() => createBeeper(sound));
  useEffect(() => () => beeper.close(), [beeper]);
  const [speaker] = useState<Speaker | null>(() => (speakNames ? createSpeaker((sound ?? DEFAULT_SOUND).volume) : null));
  useEffect(() => () => speaker?.cancel(), [speaker]);
  useEffect(() => onSessionChange?.(session), [session, onSessionChange]);
  const [comments, setComments] = useState(rest.comments);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [commentsFromTech, setCommentsFromTech] = useState(false);
  const [recording, setRecording] = useState(false);
  // Видео записано и загружено, ждём факт подхода; шаг засчитывается после шторки
  const [recorded, setRecorded] = useState<{ videoId?: string } | null>(null);
  // Секунды секундомера на момент «Стоп»: подставляются в окно результата, пока оно открыто
  const [stoppedSec, setStoppedSec] = useState<number | null>(null);
  const [exiting, setExiting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const { steps, index, phase } = session;
  const step = steps[index];

  // Подход идёт с появления на экране (у упражнения на время — с «Старт») до «Готово»; метки в ref, чтобы не перерисовывать экран
  const workStart = useRef(Date.now());
  const workEnd = useRef<number | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: метку нужно сбрасывать при смене шага и запуске таймера, хотя их значения в теле не читаются
  useEffect(() => {
    workStart.current = Date.now();
    workEnd.current = null;
  }, [index, phase, session.timerStarted]);
  // Побеждает последняя отметка: после «Стоп» → закрыли шторку → продолжили → «Стоп» подход кончился во второй раз
  const markWorkEnd = () => {
    workEnd.current = Date.now();
  };
  const timeNow = () => ({ startedAt: workStart.current, endedAt: workEnd.current ?? Date.now() });

  if (phase === 'start') {
    return (
      <StartScreen
        title={workout.title}
        notes={workout.notes}
        blocks={workout.blocks}
        dateLabel={dateLabel}
        equipment={equipment}
        idleUrl={idleUrl(gender)}
        exerciseHref={exerciseHref}
        onOpenExercise={onOpenExercise}
        onBack={onExit}
        onStart={() => {
          beeper.unlock();
          speaker?.unlock();
          dispatch({ type: 'begin' });
        }}
      />
    );
  }

  if (phase === 'feedback') {
    const send = async () => {
      const rated = feedbackOf(session);
      // Без оценки итог не уходит, даже если кнопку как-то нажали
      if (!rated || sending) return;
      const answers = sessionAnswers(steps, session.completed, session.answers);
      const feedback = answers.length > 0 ? { ...rated, answers } : rated;
      setSending(true);
      setSendError(null);
      try {
        await onFinish(finishStats(steps, session.completed, session.videos), sessionSteps(steps, session.completed, session.videoIds, session.restSec, session.actuals, session.times), feedback);
      } catch (e) {
        setSendError(e instanceof Error ? e.message : 'Итоги не отправлены');
      }
      setSending(false);
    };
    return (
      <FeedbackScreen
        feeling={session.feeling}
        comment={session.comment}
        sending={sending}
        error={sendError}
        onRate={(value) => dispatch({ type: 'rate', value })}
        onComment={(text) => dispatch({ type: 'comment', text })}
        onSend={() => void send()}
        onBack={() => dispatch({ type: 'toSummary' })}
      />
    );
  }

  if (phase === 'finish') {
    const stats = finishStats(steps, session.completed, session.videos);
    // Время на финише то же, что в шапке, и дальше не растёт
    const total = startedAt == null ? 0 : totalSec(startedAt, finishedAt, Date.now());
    return <FinishScreen stats={stats} totalSec={total} successUrl={successUrl(gender)} onNext={() => dispatch({ type: 'toFeedback' })} onClose={onExit} />;
  }

  const exitDialog = (
    <Dialog
      open={exiting}
      onOpenChange={setExiting}
      title="Закончить тренировку?"
      description="Выполненные подходы сохранятся"
      confirmLabel="Закончить"
      onConfirm={() => {
        setExiting(false);
        dispatch({ type: 'finishNow' });
      }}
    />
  );

  // Шаг-заметка: свой экран без камеры, таймеров и шторок
  if (phase === 'work' && step.noteStep) {
    return (
      <>
        <NoteStage
          key={index}
          title={step.noteStep.title}
          text={step.noteStep.text}
          answer={session.answers[index] ?? ''}
          onAnswer={(text) => dispatch({ type: 'answer', text })}
          onDone={() => dispatch({ type: 'done' })}
          onBack={canGoBack(session) ? () => dispatch({ type: 'back' }) : undefined}
          onSkip={() => dispatch({ type: 'skip' })}
          onExit={() => setExiting(true)}
        />
        {exitDialog}
      </>
    );
  }

  if (recording) {
    return (
      <RecordingScreen
        eyebrow={recordingEyebrow(step)}
        line={stepLine(step)}
        startDelaySec={recordingDelaySec}
        beeper={beeper}
        onUpload={async (video, durationSec) => {
          const videoId = await onUploadVideo(video, step, durationSec);
          markWorkEnd();
          setRecording(false);
          setRecorded(videoId ? { videoId } : {});
        }}
        onCancel={() => setRecording(false)}
      />
    );
  }

  // На отдыхе экран про следующий подход: его техника, его комментарии
  const resting = phase === 'rest';
  const shown = resting ? steps[index + 1] : step;
  const note = latestComment(comments, shown.exerciseId);

  const closeReading = (open: boolean) => {
    if (open) return;
    setSheet(null);
    setComments((c) => markRead(c, shown.exerciseId));
  };

  return (
    <>
      <Stage
        // Новый отсчёт на каждом шаге, отдыхе и запуске таймера
        key={`${index}-${phase}-${session.timerStarted}`}
        session={session}
        dispatch={dispatch}
        beeper={beeper}
        speaker={speaker}
        shown={shown}
        idleUrl={idleUrl(gender)}
        restUrl={restUrl(gender)}
        cameraUrl={cameraUrl(gender)}
        demoUrl={demoFor({ phase, record: step.record, demoUrl: techniques[shown.exerciseId]?.demoUrl })}
        thinkDemoUrl={resting ? techniques[shown.exerciseId]?.demoUrl : undefined}
        note={note?.text}
        techNew={hasNewComments(comments, shown.exerciseId)}
        startedAt={startedAt}
        showRecord={allowRecording}
        // На подходах упражнений «Готово» сначала спрашивает факт; у разминки и заминки шторки нет
        onDone={() => {
          markWorkEnd();
          if (step.mode === 'timed') dispatch({ type: 'done', time: timeNow() });
          else setSheet('result');
        }}
        onStop={(sec) => {
          markWorkEnd();
          setStoppedSec(sec);
          setSheet('result');
        }}
        onTech={() => setSheet('tech')}
        onSwap={library && library.length > 0 && canSwap(session) ? () => setSheet('swap') : undefined}
        onOpenNotes={() => {
          setCommentsFromTech(false);
          setSheet('comments');
        }}
        onRecord={() => setRecording(true)}
        onExit={() => setExiting(true)}
      />

      <ResultSheet
        open={(sheet === 'result' || recorded !== null) && phase === 'work'}
        onOpenChange={(open) => {
          if (open) return;
          setSheet(null);
          setStoppedSec(null);
          // Шторку после записи закрыли без факта: видео уже на сервере, подход засчитываем по плану
          if (recorded) dispatch({ type: 'recorded', ...(recorded.videoId ? { videoId: recorded.videoId } : {}), time: timeNow() });
          setRecorded(null);
        }}
        eyebrow={eyebrow(step)}
        kind={step.kind}
        plan={step.plan}
        actual={session.actuals[index]}
        initialSec={stoppedSec ?? undefined}
        onSave={(actual) => {
          // Закрываем сами, а не через onOpenChange: там в замыкании ещё прежний recorded, и подход засчитался бы второй раз — уже следующий
          setSheet(null);
          if (recorded) dispatch({ type: 'recorded', ...(recorded.videoId ? { videoId: recorded.videoId } : {}), actual, time: timeNow() });
          else dispatch({ type: 'done', actual, time: timeNow() });
          setRecorded(null);
          setStoppedSec(null);
        }}
      />

      {library && (
        <SwapSheet
          open={sheet === 'swap' && phase === 'work'}
          onOpenChange={(open) => !open && setSheet(null)}
          currentId={step.exerciseId}
          currentName={step.exerciseName}
          library={library}
          onPick={(to) => {
            setSheet(null);
            dispatch({ type: 'swap', to });
          }}
        />
      )}

      <TechSheet
        open={sheet === 'tech'}
        onOpenChange={closeReading}
        title={shown.exerciseName}
        pose={shown.pose ?? 'stand'}
        idleUrl={idleUrl(gender)}
        technique={techniques[shown.exerciseId] ?? { instructions: [] }}
        comment={note}
        commentsCount={commentsFor(comments, shown.exerciseId).length}
        now={now}
        onOpenComments={() => {
          setCommentsFromTech(true);
          setSheet('comments');
        }}
      />

      <CommentsSheet
        open={sheet === 'comments'}
        onOpenChange={closeReading}
        onBack={commentsFromTech ? () => setSheet('tech') : undefined}
        exerciseId={shown.exerciseId}
        exerciseName={shown.exerciseName}
        comments={comments}
        now={now}
      />

      {exitDialog}
    </>
  );
}

type StageProps = {
  session: Session;
  dispatch: Dispatch<Action>;
  beeper: Beeper;
  speaker: Speaker | null;
  /** Шаг, про который экран: текущий или (на отдыхе) следующий */
  shown: Step;
  demoUrl?: string;
  /** Ролик следующего упражнения для облачка на отдыхе */
  thinkDemoUrl?: string;
  idleUrl: string;
  restUrl: string;
  cameraUrl: string;
  note?: string;
  techNew: boolean;
  startedAt?: number | null;
  /** false — кнопки «Запись» на экране тренировки нет */
  showRecord?: boolean;
  /** «Готово» на подходе: у упражнения откроет шторку факта, у разминки завершит шаг */
  onDone: () => void;
  /** «Стоп» у времени на максимум: секунды секундомера уходят в окно результата */
  onStop: (sec: number) => void;
  onTech: () => void;
  /** Нет — кнопки «Заменить» нет */
  onSwap?: () => void;
  onOpenNotes: () => void;
  onRecord: () => void;
  onExit: () => void;
};

/** Экран шага. Часы нужны только отдыху и упражнению на время, остальным хуки не запускаем. */
function Stage(props: StageProps) {
  const { session } = props;
  const step = session.steps[session.index];
  if (session.phase === 'rest') return <RestStage {...props} />;
  if (step.kind !== 'time' || !session.timerStarted) return <SetStage {...props} />;
  return usesStopwatch(step) ? <StopwatchStage {...props} /> : <TimedStage {...props} />;
}

/** Подход на повторы или упражнение на время до «Старт» */
function SetStage(props: StageProps) {
  const { session, dispatch, onDone, beeper } = props;
  const step = session.steps[session.index];
  const onSkip = () => dispatch({ type: 'skip' });
  const onBack = canGoBack(session) ? () => dispatch({ type: 'back' }) : undefined;
  return (
    <StageView
      {...props}
      bar={
        step.kind === 'time'
          ? { mode: 'start', onStart: () => {
                // Нажатие даёт право на звук; после перезагрузки контекст создаётся заново
                beeper.unlock();
                dispatch({ type: 'startTimer' });
              }, onBack, onSkip }
          : { mode: 'set', onDone, onBack, onSkip }
      }
    />
  );
}

/**
 * Идущий таймер. Разминка и заминка: отсчёт 5 с перед первым шагом набора, работа, короткие сигналы на 3, 2, 1
 * и длинный на смене; конец засчитывает шаг сам, «Пропустить» идёт без сигнала.
 * Упражнение на время: отсчёт 5 с, работа, финиш; сигналы по расписанию, в конце кнопка «Готово».
 */
function TimedStage(props: StageProps) {
  const { session, dispatch, beeper, speaker, onDone } = props;
  const step = session.steps[session.index];
  const routine = step.mode === 'timed';
  const workSec = timerSeconds(step.plan);
  const leadSec = routine ? routineLeadSec(step) : LEAD_SEC;
  const t = useCountdown({
    seconds: leadSec + workSec,
    // Конец таймера набора засчитывает шаг сам; у упражнения круг ждёт «Готово»
    onFinish: routine ? onDone : undefined,
  });
  const elapsed = t.total - t.seconds;

  // Сигнал в каждую новую секунду. На паузе секунда не меняется, значит, и звука нет
  const last = useRef(-1);
  useEffect(() => {
    if (elapsed <= last.current) return;
    last.current = elapsed;
    const signal = routine ? routineSignalAt(workSec, elapsed, leadSec) : signalAt(workSec, elapsed);
    if (signal) beeper.play(signal);
    if (routine && speaker) {
      // Называем следующее упражнение набора; у последнего шага набора фразы нет
      const next = session.steps[session.index + 1];
      const hasNext = step.indexInBlock < step.blockSize && next?.mode === 'timed';
      const speech = routineSpeechAt(workSec, elapsed, leadSec, hasNext);
      if (speech) speaker.say(`Следующее упражнение «${stepTitle(speech === 'self' ? step : next)}»`);
    }
  }, [routine, elapsed, workSec, leadSec, beeper, speaker, session.steps, session.index, step]);

  // Пауза замораживает и речь; пропуск шага и выход обрывают её через размонтирование
  useEffect(() => {
    if (t.paused) speaker?.cancel();
  }, [t.paused, speaker]);
  useEffect(() => () => speaker?.cancel(), [speaker]);

  const view = routine ? routineView(workSec, elapsed, leadSec) : timedView(workSec, elapsed);
  return (
    <StageView
      {...props}
      onBack={() => dispatch({ type: 'back' })}
      bar={{
        mode: 'timer',
        seconds: view.seconds,
        total: view.total,
        paused: t.paused,
        alert: view.alert,
        caption: view.caption,
        onDone: routine ? undefined : onDone,
        onPauseToggle: t.toggle,
        onSkip: () => dispatch({ type: 'skip' }),
      }}
    />
  );
}

/** Время на максимум: секундомер вверх от «Старт», без отсчёта и сигналов; «Стоп» ставит на паузу и спрашивает результат */
function StopwatchStage(props: StageProps) {
  const { dispatch, onStop } = props;
  const w = useStopwatch();
  return (
    <StageView
      {...props}
      onBack={() => dispatch({ type: 'back' })}
      bar={{
        mode: 'stopwatch',
        label: stopwatchView(w.elapsed).label,
        paused: w.paused,
        onPauseToggle: w.toggle,
        onStop: () => onStop(w.stop()),
        onSkip: () => dispatch({ type: 'skip' }),
      }}
    />
  );
}

/** Отдых: считает вверх до цели и дальше; сколько он шёл, уходит в факт при «Начать» и «Пропустить» */
function RestStage(props: StageProps) {
  const { session, dispatch } = props;
  const step = session.steps[session.index];
  const rest = useRest(step.restAfterSec);
  return (
    <StageView
      {...props}
      restOver={rest.reached}
      onBack={() => dispatch({ type: 'back' })}
      bar={{
        mode: 'rest',
        elapsed: rest.elapsed,
        goalSec: rest.goalSec,
        reached: rest.reached,
        progress: rest.progress,
        onAddTime: () => rest.add(15),
        onStart: () => dispatch({ type: 'restOver', restSec: rest.elapsedNow() }),
        onSkip: () => dispatch({ type: 'skip', restSec: rest.elapsedNow() }),
      }}
    />
  );
}

function StageView({ session, shown, demoUrl, thinkDemoUrl, idleUrl, restUrl, cameraUrl, note, techNew, startedAt, showRecord, bar, restOver, onBack, onTech, onSwap, onOpenNotes, onRecord, onExit }: StageProps & {
  bar: React.ComponentProps<typeof TrainingScreen>['bar'];
  /** Стрелка в шапке: только на таймере и отдыхе */
  onBack?: () => void;
  /** На отдыхе: цель достигнута, подпись «Отдых окончен» */
  restOver?: boolean;
}) {
  const step = session.steps[session.index];
  const resting = session.phase === 'rest';
  return (
    <TrainingScreen
      blockLabel={blockLabel(shown)}
      progress={{ count: shown.blockSize, current: shown.indexInBlock - 1 }}
      eyebrow={resting ? restEyebrow(shown, restOver) : eyebrow(step)}
      line={stepLine(shown)}
      exerciseNote={shown.note}
      demoUrl={demoUrl}
      idleUrl={idleUrl}
      restUrl={restUrl}
      cameraUrl={cameraUrl}
      pose={poseFor({ phase: resting ? 'rest' : 'work', exercisePose: step.pose, record: step.record })}
      thinkPose={resting ? (shown.pose ?? 'stand') : undefined}
      thinkDemoUrl={thinkDemoUrl}
      note={note}
      techNew={techNew}
      recordable={!resting && step.record}
      canRecord={!resting}
      showRecord={showRecord}
      bar={bar}
      startedAt={startedAt}
      onBack={onBack}
      onExit={onExit}
      onTech={onTech}
      onSwap={onSwap}
      onRecord={onRecord}
      onOpenNotes={onOpenNotes}
    />
  );
}
