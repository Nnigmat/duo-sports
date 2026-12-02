/**
 * Ролики чибика для превью. Импортируются как ассеты Vite: имя получает хеш, адрес живёт
 * в /assets/ (его кеширует service worker), а ленивый чанк страницы держит эти файлы
 * вне основной сборки — обычные пользователи их не качают.
 *
 * Боевые ролики лежат в базе и отдаются через /api/demo/:file, но тот путь требует сессии,
 * а превью открыто без входа. Исходники те же, из которых seedDemo заливает ролики в базу.
 */
import headRotate from '../../../assets/exercise-video/Вращения головой/girl_head_rotate.mp4';
import squat from '../../../assets/exercise-video/Приседания/girl.mp4';
import legStretch from '../../../assets/exercise-video/Расстяжка к ноге/girl.mp4';

export const CLIPS = { headRotate, squat, legStretch };
