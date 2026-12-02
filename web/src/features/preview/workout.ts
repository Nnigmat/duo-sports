/**
 * Тренировка превью: одно упражнение в разминке, одно в основной части на три подхода,
 * одно в заминке. Разминка и заминка собираются routineBlock, а порядок — composeBlocks,
 * теми же чистыми функциями, что и на сервере: форма блоков совпадает по построению,
 * а не по внимательности. От kind зависит поведение (отдых перед заминкой, поза растяжки).
 */
import { composeBlocks, routineBlock } from '../../../../shared/routines';
import type { Routine, SetsBlock, Technique, Workout } from '../../../../shared/types';
import { CLIPS } from './clips';
import type { Locale } from './i18n';

/** Идентификаторы блоков и упражнений; routineBlock даёт упражнениям вид r<dbId>-e<i> */
const WARMUP_DB_ID = 1;
const COOLDOWN_DB_ID = 2;
export const WARMUP_EXERCISE_ID = `r${WARMUP_DB_ID}-e0`;
export const COOLDOWN_EXERCISE_ID = `r${COOLDOWN_DB_ID}-e0`;
export const SQUAT_EXERCISE_ID = 'squat';

const WARMUP_SEC = 30;
const COOLDOWN_SEC = 30;
const SQUAT_REPS = 8;
export const SQUAT_SETS = 3;
const SQUAT_REST_SEC = 20;

interface Words {
  workoutTitle: string;
  warmupTitle: string;
  warmupNote: string;
  warmupExercise: string;
  mainTitle: string;
  squat: string;
  cooldownTitle: string;
  cooldownNote: string;
  cooldownExercise: string;
  warmupTechnique: Technique;
  squatTechnique: Technique;
  cooldownTechnique: Technique;
}

const WORDS: Record<Locale, Words> = {
  en: {
    workoutTitle: 'Demo workout',
    warmupTitle: 'Warm-up',
    warmupNote: 'Follow the character',
    warmupExercise: 'Neck rotations',
    mainTitle: 'Main part',
    squat: 'Squats',
    cooldownTitle: 'Cool-down',
    cooldownNote: 'Stretch slowly, without bouncing',
    cooldownExercise: 'Hamstring stretch',
    warmupTechnique: {
      instructions: ['Stand up straight, shoulders relaxed.', 'Roll your head slowly in a circle, first one way, then the other.'],
      mistake: 'rushing, so the neck tenses up instead of loosening.',
    },
    squatTechnique: {
      instructions: ['Feet shoulder-width apart, toes pointing slightly out.', 'Sit back as if onto a chair until your thighs are parallel to the floor.', 'Push through your heels to stand up.'],
      mistake: 'knees collapsing inward.',
    },
    cooldownTechnique: {
      instructions: ['Put one leg forward and keep it straight.', 'Bend from the hips until you feel the stretch at the back of the thigh.'],
      mistake: 'rounding the lower back instead of bending from the hips.',
    },
  },
  ru: {
    workoutTitle: 'Показательная тренировка',
    warmupTitle: 'Разминка',
    warmupNote: 'Повторяйте за персонажем',
    warmupExercise: 'Вращения головой',
    mainTitle: 'Основная часть',
    squat: 'Приседания',
    cooldownTitle: 'Заминка',
    cooldownNote: 'Тянитесь плавно, без рывков',
    cooldownExercise: 'Растяжка к ноге',
    warmupTechnique: {
      instructions: ['Встаньте прямо, плечи расслаблены.', 'Медленно вращайте головой по кругу: сначала в одну сторону, потом в другую.'],
      mistake: 'спешка, от неё шея напрягается вместо того, чтобы размяться.',
    },
    squatTechnique: {
      instructions: ['Стопы на ширине плеч, носки чуть в стороны.', 'Садитесь назад, как на стул, пока бёдра не станут параллельны полу.', 'Поднимайтесь, упираясь в пятки.'],
      mistake: 'колени уходят внутрь.',
    },
    cooldownTechnique: {
      instructions: ['Выставьте одну ногу вперёд и держите её прямой.', 'Наклоняйтесь от таза, пока не почувствуете натяжение под бедром.'],
      mistake: 'круглая поясница вместо наклона от таза.',
    },
  },
  de: {
    workoutTitle: 'Demo-Training',
    warmupTitle: 'Aufwärmen',
    warmupNote: 'Machen Sie die Figur nach',
    warmupExercise: 'Kopfkreisen',
    mainTitle: 'Hauptteil',
    squat: 'Kniebeugen',
    cooldownTitle: 'Abwärmen',
    cooldownNote: 'Langsam dehnen, ohne zu wippen',
    cooldownExercise: 'Beindehnung',
    warmupTechnique: {
      instructions: ['Stellen Sie sich gerade hin, die Schultern locker.', 'Kreisen Sie den Kopf langsam, erst in die eine, dann in die andere Richtung.'],
      mistake: 'zu schnell, dadurch verspannt der Hals statt locker zu werden.',
    },
    squatTechnique: {
      instructions: ['Füße schulterbreit, Zehen leicht nach außen.', 'Setzen Sie sich nach hinten wie auf einen Stuhl, bis die Oberschenkel parallel zum Boden sind.', 'Drücken Sie sich über die Fersen nach oben.'],
      mistake: 'die Knie fallen nach innen.',
    },
    cooldownTechnique: {
      instructions: ['Stellen Sie ein Bein nach vorn und halten Sie es gerade.', 'Beugen Sie sich aus der Hüfte, bis Sie die Dehnung an der Oberschenkelrückseite spüren.'],
      mistake: 'runder unterer Rücken statt Beugen aus der Hüfte.',
    },
  },
};

const routine = (kind: 'warmup' | 'cooldown', title: string, note: string, name: string, sec: number): Routine => ({
  id: `preview-${kind}`,
  kind,
  title,
  note,
  items: [{ exercise: `preview-${kind}-exercise`, name, sec: { min: sec, max: sec } }],
  totalSec: sec,
});

/** Тренировка и техника упражнений на выбранном языке. Ролики одни и те же: они без слов. */
export function previewWorkout(locale: Locale): { workout: Workout; techniques: Record<string, Technique> } {
  const w = WORDS[locale];
  const main: SetsBlock = {
    id: 'main',
    mode: 'sets',
    title: w.mainTitle,
    restSec: SQUAT_REST_SEC,
    // Записи видео в превью нет: просить камеру у постороннего человека незачем, загрузка всё равно никуда не идёт
    videoRounds: [],
    exercises: [
      {
        id: SQUAT_EXERCISE_ID,
        name: w.squat,
        kind: 'reps',
        pose: 'squat',
        target: { min: SQUAT_REPS, max: SQUAT_REPS },
        sets: SQUAT_SETS,
      },
    ],
  };
  const warmup = routineBlock(routine('warmup', w.warmupTitle, w.warmupNote, w.warmupExercise, WARMUP_SEC), WARMUP_DB_ID);
  const cooldown = routineBlock(routine('cooldown', w.cooldownTitle, w.cooldownNote, w.cooldownExercise, COOLDOWN_SEC), COOLDOWN_DB_ID);
  return {
    workout: {
      id: 'preview',
      title: w.workoutTitle,
      blocks: composeBlocks([main], warmup, cooldown),
    },
    techniques: {
      [WARMUP_EXERCISE_ID]: { ...w.warmupTechnique, demoUrl: CLIPS.headRotate },
      [SQUAT_EXERCISE_ID]: { ...w.squatTechnique, demoUrl: CLIPS.squat },
      [COOLDOWN_EXERCISE_ID]: { ...w.cooldownTechnique, demoUrl: CLIPS.legStretch },
    },
  };
}
