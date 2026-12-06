# Сайт Tessera.ink

Статический сайт (HTML/CSS/JS) + Supabase (база, фото, вход в админку). Сборка не нужна.

- `index.html` — сайт
- `admin.html` — админка мастера (ссылка «Вход для мастера» внизу сайта)
- `js/config.js` — адрес и публичный ключ Supabase
- `supabase/schema.sql` — таблицы, права доступа, хранилище фото

## Настройка Supabase (один раз)
1. Создать проект на supabase.com (на почту, предназначенную для сайта).
2. SQL Editor → вставить `supabase/schema.sql` → Run.
3. Authentication → Sign In / Providers → Email: **выключить «Allow new users to sign up»** (иначе любой сможет зарегистрироваться и править сайт).
4. Authentication → Users → Add user → почта и пароль мастера (Auto Confirm).
5. Authentication → URL Configuration → Site URL = адрес сайта (нужно для письма «забыли пароль»).
6. Project Settings → API: скопировать Project URL и anon public key в `js/config.js`.

## Публикация
Любой статический хостинг: Vercel, Netlify, GitHub Pages. Корень сайта — эта папка.
