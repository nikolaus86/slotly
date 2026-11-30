# Slotly — SaaS demo (Практические работы 5–6)

Демонстрационный SaaS для бронирований с tenant isolation и лимитами тарифов.

## Требования
Docker и Docker Compose.

## Запуск
1. Скопируйте `.env.example` в `.env` (для Docker Compose переменная переопределяется в compose).
2. Соберите и запустите:
   ```bash
   docker compose up --build -d
   ```
3. Инициализируйте БД и тестовых клиентов:
   ```bash
   docker compose exec app npx prisma db push
   docker compose exec app npm run db:seed
   ```
4. Откройте http://localhost:3000

## Demo tokens
- A / Nova Studio (Free, 3): `slotly_demo_token_a`
- B / Beauty Point (Pro, 10): `slotly_demo_token_b`

UI: кнопки Client A/Client B переключают тестовые токены.

## API
Токен передается в заголовке `Authorization: Bearer TOKEN`.

- `GET /api/tenant` — тариф и организация
- `GET /api/bookings` — список своих бронирований
- `POST /api/bookings` — создать (JSON: `customerName`, `service`, `date`)
- `GET /api/bookings/:id` — прочитать запись в пределах tenant
- `DELETE /api/bookings/:id` — удалить запись в пределах tenant

Пример:
```bash
curl -H 'Authorization: Bearer slotly_demo_token_a' http://localhost:3000/api/bookings
curl -X POST http://localhost:3000/api/bookings -H 'Authorization: Bearer slotly_demo_token_a' -H 'Content-Type: application/json' -d '{"customerName":"Demo","service":"Consultation","date":"2026-12-01"}'
```

## Проверки
1. Нормальное использование: переключитесь на A и B, создайте записи, проверьте отображение списков.
2. Изоляция: создайте запись от B; запишите её ID. Запросите этот ID от A через `GET /api/bookings/:id` — ожидается 404. B должен по-прежнему видеть запись.
3. Лимит: A Free — 3 записи. При попытке 4-й ожидается 403 `BOOKING_LIMIT_REACHED`. B Pro — 10, создание 4-й успешно (если у B менее 10).

## Архитектура
Два tenant используют одно приложение и одну БД. Tenant определяется по bearer token. Запросы к записям всегда фильтруются `tenantId` на сервере.

## Ограничения прототипа
Токены демонстрационные; в production нужны защищенная система управления секретами, нормальная авторизация, HTTPS, аудит и дополнительные меры защиты. Дата в демонстрации хранится строкой.
