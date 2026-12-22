# The Logistika Holding — сайт

Лендинг транспортной компании The Logistika Holding (Ташкент). Статический сайт: HTML + CSS + чистый JavaScript, без сборки. Заявки с формы уходят в Telegram и на почту через serverless-функцию Vercel.

Сайт: https://www.thelogistika.uz

## Структура

```
index.html              — главная страница (RU, источник), SEO-мета, Open Graph, JSON-LD
privacy.html            — политика обработки персональных данных (RU, источник) → /privacy
uz/, en/                — узбекская и английская версии (генерируются, не редактировать руками)
i18n/translations.json  — переводы: [русский, English, O‘zbekcha]
scripts/build-i18n.mjs  — сборка /uz/ и /en/, sitemap.xml и robots.txt
404.html                — страница «не найдено»
api/lead.js             — Vercel Function: POST /api/lead → Telegram и email
assets/css/styles.css   — стили (mobile-first, брендбук)
assets/js/main.js       — меню, анимации, вкладки услуг, интерактивная карта, формы
assets/fonts/           — Inter (self-hosted, кириллица + латиница)
assets/img/             — логотипы, favicon, иконки, og-image.jpg
robots.txt, sitemap.xml, site.webmanifest, vercel.json
```

## Языки (RU / UZ / EN)

Русские версии — `index.html` и `privacy.html`, они же источник. После любых правок текста:

1. добавьте/исправьте строку в `i18n/translations.json` — `[«как в index.html», "English", "O‘zbekcha"]`;
2. запустите `node scripts/build-i18n.mjs` — он пересоздаст страницы в `en/` и `uz/`, `sitemap.xml` и `robots.txt`;
3. если какой-то русский текст остался без перевода, скрипт перечислит его и завершится с ошибкой.

Скрипт также добавляет к `styles.css` и `main.js` хэш содержимого (`?v=…`), чтобы после деплоя браузеры сразу получали новые файлы. **Запускайте его перед каждым коммитом, если меняли CSS/JS.**

Переключатель языков в шапке ведёт на `/`, `/uz`, `/en`; в `<head>` прописаны `hreflang`, в `sitemap.xml` — все три версии.

## Локальный просмотр

```bash
npx serve .            # или: python3 -m http.server 8000  (пути к ресурсам абсолютные — открывайте через сервер, не как файл)
```

Форма заявки работает только на Vercel (или через `vercel dev`), локально покажет сообщение с телефоном.

## Деплой на Vercel

1. Импортируйте репозиторий в Vercel (Framework preset: **Other**, Build command — пусто, Output — корень).
2. Добавьте переменные окружения (Settings → Environment Variables):
   - `TELEGRAM_BOT_TOKEN` — токен бота от [@BotFather](https://t.me/BotFather)
   - `TELEGRAM_CHAT_ID` — куда слать заявки:
     - **личный чат**: напишите боту `/start`, затем узнайте свой id у [@userinfobot](https://t.me/userinfobot);
     - **группа**: добавьте бота в группу, id вида `-100…`;
     - **канал**: добавьте бота администратором канала, укажите `@имя_канала` или `-100…`.
   - `RESEND_API_KEY` — ключ с [resend.com](https://resend.com) (для отправки заявок на почту)
   - `LEAD_EMAIL_TO` — куда слать письма, например `uz.silkroad@mail.ru`; несколько адресов — через запятую
   - `LEAD_EMAIL_FROM` — необязательно: отправитель на подтверждённом в Resend домене, например `The Logistika <site@thelogistika.uz>`. Без него письма приходят только на email, на который зарегистрирован аккаунт Resend.
3. Redeploy — готово. Проверьте форму на сайте.

Telegram и почта работают независимо: можно настроить один канал или оба. Если один не сработал, заявка всё равно придёт в другой.

## Перед запуском замените

- [ ] В `privacy.html` — официальное название юрлица и почтовый адрес оператора (раздел 1); текст политики должен проверить юрист.

Цифры в блоке «Знакомство» меняются в двух местах: текст внутри `<span>` и атрибут `data-count`.

## Фотографии

Фото в `assets/img/photos/` сгенерированы в ElevenLabs (модель Seedream 5 Lite) и сохранены в WebP в двух размерах — 960 и 1920 px (`srcset`):

| Файл | Где на сайте |
|---|---|
| `hero-branded-*` | первый экран (960 и 1280 px — исходник 1280×720) |
| `road-*`, `multimodal-*`, `customs-*` | карточки услуг |
| `dock-*` | фон блока заявки |
| `hero-960`, `hero-1920`, `border-*`, `warehouse-*`, `driver-*` | сейчас не используются |

Чтобы заменить на реальные фото автопарка — сохраните свои файлы с теми же именами (16:9, 960 и 1920 px).

## Контакты на сайте

- Телефон: +998 99 523 27 05
- Email: uz.silkroad@mail.ru
- Telegram и WhatsApp: по номеру телефона (`t.me/+998995232705`, `wa.me/998995232705`)
