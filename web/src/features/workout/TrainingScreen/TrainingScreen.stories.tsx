import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { Dialog } from '../../../ui/Dialog/Dialog';
import { Sheet } from '../../../ui/Sheet/Sheet';
import { ARTIFACT } from '../../../ui/storyKit';
import sample from '../parts/DemoVideo/sample.mp4';
import { TrainingScreen } from './TrainingScreen';

const handlers = {
  onExit: fn(),
  onTech: fn(),
  onRecord: fn(),
  onOpenNotes: fn(),
};
const barHandlers = { onDone: fn(), onBack: fn(), onSkip: fn(), onStart: fn(), onPauseToggle: fn(), onAddTime: fn() };

const NOTE = 'Локти назад, не разводи в стороны. Спину держи ближе к лавочке.';

const meta = {
  title: 'Features/Workout/TrainingScreen',
  component: TrainingScreen,
  args: {
    blockLabel: 'Круг 1 из 3',
    progress: { count: 9, current: 0 },
    eyebrow: 'Подход 1 из 9',
    line: 'Обратные отжимания · 18–20 повт',
    pose: 'dips',
    note: NOTE,
    startedAt: Date.now() - 754_000,
    bar: { mode: 'set', onDone: barHandlers.onDone, onBack: barHandlers.onBack, onSkip: barHandlers.onSkip },
    ...handlers,
  },
  parameters: {
    layout: 'fullscreen',
    bleed: true,
    docs: {
      description: {
        component: `Экран тренировки: шапка, полоска прогресса, облачко, чибик с кнопками «Техника» и «Запись», карточка тренера и нижний ряд. Артборды «Подход», «Отдых», «Разминка», «Старт». ${ARTIFACT}`,
      },
    },
  },
  globals: { viewport: { value: 'a15', isRotated: false } },
} satisfies Meta<typeof TrainingScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Подход на повторы с комментарием тренера */
export const SetReps: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Готово' }));
    await userEvent.click(c.getByRole('button', { name: 'Техника' }));
    await userEvent.click(c.getByRole('button', { name: /комментарий тренера/i }));
    await userEvent.click(c.getByRole('button', { name: 'Назад' }));
    await userEvent.click(c.getByRole('button', { name: 'Закончить тренировку' }));
    await expect(barHandlers.onDone).toHaveBeenCalledTimes(1);
    await expect(handlers.onTech).toHaveBeenCalledTimes(1);
    await expect(handlers.onOpenNotes).toHaveBeenCalledTimes(1);
    await expect(barHandlers.onBack).toHaveBeenCalledTimes(1);
    // На экране подхода стрелки в шапке нет, а время идёт под названием круга
    await expect(c.queryByRole('button', { name: 'Шаг назад' })).toBeNull();
    await expect(c.getByRole('timer', { name: 'Время тренировки' })).toHaveTextContent(/^12:\d\d$/);
    await expect(handlers.onExit).toHaveBeenCalledTimes(1);
    await expect(c.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    // Нижний ряд закреплён: экран не выше окна, кнопка «Готово» целиком в окне
    // (документ не меряем: декоратор Storybook добавляет вокруг историй отступ)
    const screen = c.getByRole('progressbar').parentElement as HTMLElement;
    await expect(screen.getBoundingClientRect().height).toBeLessThanOrEqual(window.innerHeight);
    await expect(c.getByRole('button', { name: 'Готово' }).getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  },
};

export const SetWithoutNote: Story = {
  args: { note: undefined, techNew: true },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.queryByRole('button', { name: /комментарий тренера, открыть/i })).toBeNull();
    await expect(c.getByRole('button', { name: 'Техника, новый комментарий тренера' })).toBeVisible();
  },
};

export const SetWeight: Story = {
  args: {
    blockLabel: 'Подходами',
    progress: { count: 3, current: 0 },
    eyebrow: 'Подход 1 из 3',
    line: 'Приседания · 12 кг × 12',
    pose: 'squat',
  },
};

/** Круг с видеозаписью: чибик держит камеру */
export const SetWithCamera: Story = {
  args: {
    blockLabel: 'Круг 2 из 3',
    progress: { count: 9, current: 3 },
    eyebrow: 'Подход 4 из 9',
    pose: 'camera',
    recordable: true,
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Нажмите на камеру, чтобы снять подход')).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: 'Начать запись' }));
    await expect(handlers.onRecord).toHaveBeenCalledTimes(1);
  },
};

/** Превью для человека без аккаунта: кнопки «Запись» нет совсем, камеру у него не просят */
export const WithoutRecord: Story = {
  args: { showRecord: false },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.queryByRole('button', { name: 'Запись' })).toBeNull();
    await expect(c.queryByRole('button', { name: 'Начать запись' })).toBeNull();
    // Остальные действия на месте
    await expect(c.getByRole('button', { name: 'Техника' })).toBeVisible();
  },
};

/** Ролик чибика вместо статичного */
export const SetWithDemo: Story = {
  args: { demoUrl: sample },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(canvasElement.querySelector('video')).not.toBeNull();
    await expect(c.queryByRole('img')).toBeNull();
    await expect(c.getByRole('button', { name: 'Техника' })).toBeVisible();
    await expect(c.getByRole('button', { name: 'Готово' })).toBeVisible();
  },
};

/** Файл ролика не загрузился: возвращается статичный чибик */
export const DemoFailed: Story = {
  args: { demoUrl: '/net-takogo-rolika.mp4' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await waitFor(() => expect(c.getByRole('img')).toBeVisible());
    await expect(canvasElement.querySelector('video')).toBeNull();
  },
};

export const Rest: Story = {
  args: {
    pose: 'rest',
    thinkPose: 'scissors',
    onBack: fn(),
    bar: { mode: 'rest', elapsed: 0, goalSec: 60, reached: false, progress: 0, onAddTime: barHandlers.onAddTime, onStart: barHandlers.onStart, onSkip: barHandlers.onSkip },
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('timer', { name: 'Отдых 00:00 из 01:00' })).toBeVisible();
    // Облачко-мысль: мини-чибик следующего упражнения рядом с основным
    await expect(canvasElement.querySelector('[data-pose="scissors"]')).not.toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Добавить 15 секунд' }));
    await expect(barHandlers.onAddTime).toHaveBeenCalledTimes(1);
    // На отдыхе стрелка в шапке остаётся
    await expect(c.getByRole('button', { name: 'Шаг назад' })).toBeVisible();
  },
};

/** Цель отдыха достигнута: залитая кнопка «Начать», время идёт дальше */
export const RestOver: Story = {
  args: {
    pose: 'rest',
    thinkPose: 'scissors',
    eyebrow: 'Отдых окончен · далее подход 2 из 9',
    onBack: fn(),
    bar: { mode: 'rest', elapsed: 72, goalSec: 60, reached: true, progress: 1, onAddTime: barHandlers.onAddTime, onStart: barHandlers.onStart, onSkip: barHandlers.onSkip },
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /отдыхаете 01:12 Начать/ }));
    await expect(barHandlers.onStart).toHaveBeenCalledTimes(1);
  },
};

/** Разминка по таймеру */
export const Timer: Story = {
  args: {
    blockLabel: 'Разминка',
    progress: { count: 6, current: 0 },
    eyebrow: 'Упражнение 1 из 6',
    line: 'Вращения головой · 00:30',
    pose: 'headroll',
    note: undefined,
    onBack: fn(),
    bar: { mode: 'timer', seconds: 18, total: 30, onPauseToggle: barHandlers.onPauseToggle, onSkip: barHandlers.onSkip },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Пауза, 00:18 осталось' }));
    await expect(barHandlers.onPauseToggle).toHaveBeenCalledTimes(1);
  },
};

export const TimerPaused: Story = {
  args: {
    ...Timer.args,
    bar: { mode: 'timer', paused: true, seconds: 18, total: 30, onPauseToggle: barHandlers.onPauseToggle, onSkip: barHandlers.onSkip },
  },
};

/** Время перед стартом: упражнение на время ждёт нажатия */
export const Start: Story = {
  args: {
    blockLabel: 'Подходами',
    progress: { count: 2, current: 0 },
    eyebrow: 'Подход 1 из 2',
    line: 'Планка · 00:45–01:00',
    pose: 'plank',
    bar: { mode: 'start', onStart: barHandlers.onStart, onBack: barHandlers.onBack, onSkip: barHandlers.onSkip },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Старт' }));
    await expect(barHandlers.onStart).toHaveBeenCalledTimes(1);
  },
};

/** В центре облачка сверху лежит затемнение, а не облачко */
async function expectScrimOverBubble(canvasElement: HTMLElement) {
  const bubble = within(canvasElement).getByText('Подход 1 из 9').parentElement as HTMLElement;
  const r = bubble.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  await expect(bubble.contains(top)).toBe(false);
  await expect(top).toHaveAttribute('data-state', 'open');
}

/** Облачко не перекрывает шторку: затемнение (слой 10) и шторка (слой 11) выше экрана */
export const SheetOverBubble: Story = {
  render: (args) => (
    <>
      <TrainingScreen {...args} />
      <Sheet open onOpenChange={fn()} title="Сколько повторений сделали?" eyebrow="Подход 1 из 9">
        <p>Шторка лежит выше облачка</p>
      </Sheet>
    </>
  ),
  play: async ({ canvasElement }) => {
    const sheet = await screen.findByRole('dialog', { name: 'Сколько повторений сделали?' });
    await expect(getComputedStyle(sheet).zIndex).toBe('11');
    await expect(getComputedStyle(sheet.previousElementSibling as Element).zIndex).toBe('10');
    await expectScrimOverBubble(canvasElement);
  },
};

/** Облачко не перекрывает модальное окно */
export const DialogOverBubble: Story = {
  render: (args) => (
    <>
      <TrainingScreen {...args} />
      <Dialog
        open
        onOpenChange={fn()}
        title="Закончить тренировку?"
        description="Выполненные подходы сохранятся"
        confirmLabel="Закончить"
        onConfirm={fn()}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await screen.findByRole('dialog', { name: 'Закончить тренировку?' });
    await expect(getComputedStyle(dialog).zIndex).toBe('11');
    await expectScrimOverBubble(canvasElement);
  },
};

const LONG_EXERCISE_NOTE =
  'Стартовая поза: стопы на ширине плеч, носки чуть в стороны. Опускайся до параллели бедра с полом, колени смотрят туда же, куда носки. На подъёме выдыхай, поясницу не округляй, пятки не отрывай от пола.';

/** Заметка упражнения под названием: короткая целиком, без «Ещё» */
export const NoteUnderExercise: Story = {
  args: { exerciseNote: 'Колено не заводить внутрь.' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Колено не заводить внутрь.')).toBeVisible();
    await expect(c.queryByRole('button', { name: 'Ещё' })).toBeNull();
  },
};

/** Длинная заметка обрезана двумя строками; «Ещё» раскрывает, «Свернуть» возвращает */
export const LongNoteUnderExercise: Story = {
  args: { exerciseNote: LONG_EXERCISE_NOTE, line: 'Приседания · 12 кг × 12 на сторону' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const more = await c.findByRole('button', { name: 'Ещё' });
    await expect(more.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    const text = c.getByText(LONG_EXERCISE_NOTE);
    await expect(text.scrollHeight).toBeGreaterThan(text.clientHeight);
    const done = c.getByRole('button', { name: 'Готово' });
    // Облачко (корень блока заметки -> облачко), хвостик и сцена не вылезают за окно и не наезжают на нижний ряд
    const bubble = text.parentElement?.parentElement as HTMLElement;
    let stage = c.getByRole('button', { name: 'Запись' }).parentElement as HTMLElement;
    while (getComputedStyle(stage).overflowY !== 'auto') stage = stage.parentElement as HTMLElement;
    const inside = () => {
      const b = bubble.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      const bar = done.getBoundingClientRect();
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(window.innerWidth);
      expect(b.top).toBeGreaterThanOrEqual(0);
      // Хвостик выступает из облачка на 7 px вниз: его конец не уходит глубже сцены на эту величину
      expect(b.bottom + 7).toBeLessThanOrEqual(st.top + 8);
      expect(st.height).toBeGreaterThan(150);
      expect(st.bottom).toBeLessThanOrEqual(bar.top + 1);
      expect(bar.bottom).toBeLessThanOrEqual(window.innerHeight + 1);
    };
    inside();
    await userEvent.click(more);
    await expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight + 1);
    inside();
    await userEvent.click(c.getByRole('button', { name: 'Свернуть' }));
    await expect(c.getByRole('button', { name: 'Ещё' })).toBeVisible();
    inside();
  },
};
