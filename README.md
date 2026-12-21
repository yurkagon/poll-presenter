# Найкращий різдвяний образ

Голосування на одну подію. Загальний QR направляє в Telegram-бот, а іменне запрошення для сторіс відкриває картку конкретного гостя. Кожен Telegram-акаунт може віддати один голос. Стейдж показує до п’яти учасників із найбільшою кількістю голосів.

## Екрани

| Шлях | Призначення |
| --- | --- |
| `/present` | Стейдж із топ-5 і загальним QR |
| `/admin` | Панель ведучого, список учасників і голоси за кожного |
| `/vote` | Telegram Mini App і завантаження іменних карток PNG |

## Локальний запуск

Потрібні Node.js 24 і PostgreSQL. Для локальної бази можна використати Docker.

```bash
npm ci
cp .env.example .env
npm run db
npm run prisma:generate
npm run prisma:deploy
npx prisma db seed
npm run dev
```

Відкрий `http://localhost:5173`. Vite проксує API й Socket.IO на бекенд NestJS на порту `3011`. Посів додає вісім вигаданих учасників та адміна `admin` з паролем `123456`. Для іншого пароля задай `SEED_ADMIN_PASSWORD` перед першим посівом.

### Supabase

Задай серверний `DATABASE_URL` через transaction pooler на порту 6543 з `pgbouncer=true`, а `DIRECT_URL` через session pooler на порту 5432. Додай `schema=christmas_vote` до обох URL. Міграції й посів працюють у цій схемі.

Для TLS із перевіркою сертифіката додай `sslmode=verify-full&sslrootcert=/path/to/prod-ca-2021.crt` до обох URL. Сертифікат доступний у налаштуваннях бази Supabase. [Документація Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement)

## Запуск із Telegram

1. Задай у серверному оточенні `PUBLIC_URL` із публічною HTTPS-адресою, додай її до `CORS_ORIGINS` і задай випадкові значення для `JWT_SECRET` та `TELEGRAM_WEBHOOK_SECRET`.
2. Додай `TELEGRAM_BOT_USERNAME` та `TELEGRAM_BOT_TOKEN`. У BotFather вкажи `<PUBLIC_URL>/vote` як URL головного Mini App.
3. Збери та запусти застосунок із `PORT=3011` у серверному оточенні. Спрямуй HTTPS-проксі на `3011` і ввімкни проксіювання WebSocket для `/socket.io`.

   ```bash
   npm run build
   NODE_ENV=production npm run start
   ```

4. Зареєструй webhook командою `npm run telegram:setup`. На `/start` бот покаже кнопку «Відкрити голосування». Іменні запрошення використовують прямі посилання головного Mini App. [Документація Telegram](https://core.telegram.org/bots/webapps#launching-the-main-mini-app)

Для генерації PNG на сервері потрібен системний шрифт із кирилицею, наприклад DejaVu Sans.
