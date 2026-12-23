# Библия с пометками

Синодальный перевод + греческий SBLGNT, маркеры, подчёркивание, обводка, комментарии,
рукописные пометки Apple Pencil, режим показа. Пометки синхронизируются между устройствами
через Cloudflare (Worker `bible-markup` + база D1 `bible-markup-db`, она уже создана, таблицы в ней есть).

## Первая публикация (один раз, на Mac в Терминале)

    cd ~/Desktop/bible-markup
    npx wrangler login              # если wrangler ещё не входил в ваш аккаунт Cloudflare
    npx wrangler deploy
    npx wrangler secret put LOGIN_CODE     # введите свой код входа
    npx wrangler secret put LOGIN_HINT     # необязательно: подсказка к коду

Адрес программы: https://bible-markup.oleksiidadochkin.workers.dev
(свой домен можно подключить позже: Worker → Settings → Domains & Routes).

## На каждом устройстве

1. Откройте адрес в Safari и введите код (устройство запомнится на год).
2. iPad и iPhone: «Поделиться» → «На экран „Домой“». Программа откроется как приложение.
   Внутри приложения код нужно ввести ещё раз: у него свой отдельный вход.

## Обновления

Новую версию страницы кладите в `app/index.html`, затем:

    ./build.sh && npx wrangler deploy

## Что где

- `app/index.html` — сама программа; `app/data/` — тексты (syn — Синодальный, grc — SBLGNT).
- `worker/index.js` — вход по коду и синхронизация (`/api/sync`).
- `site/` — собранная папка, которую публикует wrangler (делает `build.sh`).
- `schema.sql` — таблицы базы (уже созданы; нужно только для новой базы).
- `tools/` — скрипты, которыми тексты переведены в JSON.

Греческий текст: SBL Greek New Testament (Society of Biblical Literature, Logos Bible Software).
Морфология и леммы: MorphGNT (J. K. Tauber), CC BY-SA.

## Публикация через GitHub

Cloudflare Workers Builds: push в `main` выкладывает сайт. Команда выкладки `npx wrangler deploy`, папку `site/` собирает сам wrangler (`build.sh`). Коммит и push только по слову владельца. Код входа (секрет `LOGIN_CODE`) хранится в настройках Worker.

Кнопка «Проповеди» читает указатель из базы архива (`sermons-db`, запись `idx`); в архив программа ничего не пишет.
