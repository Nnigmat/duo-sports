import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Skeleton } from '../shared';
import { AuthProvider } from './auth/AuthProvider';
import { AppRoutes } from './routes';

/**
 * Превью грузится отдельным чанком: вместе с ним уезжают ролики упражнений,
 * и обычные пользователи их не качают.
 */
const PreviewPage = lazy(async () => ({ default: (await import('../features/preview')).PreviewPage }));

/**
 * /preview стоит выше AuthProvider намеренно: страница открыта без входа и не должна
 * ходить на сервер вообще, а AuthProvider на старте дёргает GET /api/auth/me.
 * Всё остальное приложение живёт под ним, как и раньше.
 */
export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/preview/*"
          element={
            <Suspense fallback={<Skeleton height={320} />}>
              <PreviewPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
