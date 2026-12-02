import { describe, expect, it } from 'vitest';
import { buildSteps } from '../workout/flow';
import { LOCALES } from './i18n';
import { COOLDOWN_EXERCISE_ID, previewWorkout, SQUAT_EXERCISE_ID, SQUAT_SETS, WARMUP_EXERCISE_ID } from './workout';

describe('тренировка превью', () => {
  it('три блока по порядку: разминка, основная часть, заминка', () => {
    const { workout } = previewWorkout('ru');
    expect(workout.blocks.map((b) => b.mode)).toEqual(['timed', 'sets', 'timed']);
  });

  it('разминка и заминка помечены kind: без него блок считался бы основной частью', () => {
    const [warmup, , cooldown] = previewWorkout('ru').workout.blocks;
    expect(warmup.mode === 'timed' && warmup.kind).toBe('warmup');
    expect(cooldown.mode === 'timed' && cooldown.kind).toBe('cooldown');
  });

  it('в каждом блоке по одному упражнению, в основной части три подхода', () => {
    const { workout } = previewWorkout('ru');
    for (const block of workout.blocks) {
      expect(block.mode === 'note' ? 0 : block.exercises.length).toBe(1);
    }
    const main = workout.blocks[1];
    expect(main.mode === 'sets' && main.exercises[0].sets).toBe(SQUAT_SETS);
  });

  it('три подхода дают три шага, а перед заминкой есть отдых', () => {
    const steps = buildSteps(previewWorkout('ru').workout.blocks);
    const squatSteps = steps.filter((s) => s.exerciseId === SQUAT_EXERCISE_ID);
    expect(squatSteps.length).toBe(SQUAT_SETS);
    expect(squatSteps[squatSteps.length - 1]!.restAfterSec).toBeGreaterThan(0);
  });

  it('видео в превью не снимается: ни один шаг не просит камеру', () => {
    const steps = buildSteps(previewWorkout('ru').workout.blocks);
    expect(steps.some((s) => s.record)).toBe(false);
  });

  it('у каждого упражнения есть техника с настоящим роликом', () => {
    for (const locale of LOCALES) {
      const { workout, techniques } = previewWorkout(locale);
      const ids = workout.blocks.flatMap((b) => (b.mode === 'note' ? [] : b.exercises.map((e) => e.id)));
      expect(ids.sort(), locale).toEqual([COOLDOWN_EXERCISE_ID, SQUAT_EXERCISE_ID, WARMUP_EXERCISE_ID].sort());
      for (const id of ids) {
        const t = techniques[id];
        expect(t, `${locale}: ${id}`).toBeDefined();
        expect(t!.demoUrl, `${locale}: ${id}`).toBeTruthy();
        expect(t!.instructions.length, `${locale}: ${id}`).toBeGreaterThan(0);
      }
    }
  });

  it('названия и техника переведены на каждый язык, ролики те же', () => {
    const ru = previewWorkout('ru');
    const en = previewWorkout('en');
    const de = previewWorkout('de');
    expect(ru.workout.title).not.toBe(en.workout.title);
    expect(de.workout.title).not.toBe(en.workout.title);
    for (const id of [WARMUP_EXERCISE_ID, SQUAT_EXERCISE_ID, COOLDOWN_EXERCISE_ID]) {
      expect(ru.techniques[id]!.demoUrl).toBe(en.techniques[id]!.demoUrl);
      expect(ru.techniques[id]!.instructions).not.toEqual(en.techniques[id]!.instructions);
      expect(de.techniques[id]!.instructions).not.toEqual(en.techniques[id]!.instructions);
    }
    // Структура от языка не зависит: переводятся только слова
    for (const locale of LOCALES) {
      expect(previewWorkout(locale).workout.blocks.map((b) => b.mode)).toEqual(['timed', 'sets', 'timed']);
    }
  });
});
