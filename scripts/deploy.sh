#!/usr/bin/env bash
# Запускается на сервере под пользователем sport: ~/duo-sport/scripts/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

# SENTRY_DSN, VITE_SENTRY_DSN и ANTHROPIC_API_KEY приходят из GitHub Secrets (deploy.yml)
# строками NAME=значение на stdin, а не в аргументах: в командной строке их видно
# в ps и /proc/<pid>/cmdline любому локальному пользователю всё время сборки.
if [ ! -t 0 ]; then
  while IFS='=' read -r name value; do
    [[ $name =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    export "$name=$value"
  done
  # Остаток stdin никому дальше не нужен: ни git, ни npm не должны его вычитать
  exec 0</dev/null
fi

for name in SENTRY_DSN VITE_SENTRY_DSN; do
  [ -n "${!name:-}" ] || echo "Предупреждение: $name не задан, Sentry будет выключен" >&2
done
[ -n "${ANTHROPIC_API_KEY:-}" ] || echo "Предупреждение: ANTHROPIC_API_KEY не задан, сборка тренировок будет выключена" >&2

git fetch origin main
git reset --hard origin/main
npm ci
npm run build
pm2 restart duo-sport --update-env

# Ждём, пока сервер поднимется
for _ in $(seq 1 20); do
  if curl -fsS "http://localhost:${PORT:-3000}/api/health" >/dev/null; then
    echo "Деплой завершён"
    exit 0
  fi
  sleep 1
done

echo "Сервер не отвечает после перезапуска" >&2
pm2 logs duo-sport --lines 30 --nostream >&2 || true
exit 1
