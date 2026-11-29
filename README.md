# СПМК-24 — панель директора

Статический сайт: одна страница `index.html`, данные лежат в CSV-файлах в папке корне репозитория.
Сервер и база данных не нужны: GitHub Pages просто отдаёт файлы.

Сейчас в корне репозитория **демо-данные**: машины, люди и объекты придуманы для примера.

## Как опубликовать на GitHub Pages

1. Зайти на github.com → **New repository**.
   Название, например, `spmk24-panel`. Тип **Public**: на бесплатном тарифе Pages работает только с публичными репозиториями.
   Галочку «Add a README» не ставить.
2. На странице пустого репозитория нажать **uploading an existing file**.
3. Перетащить в окно **всё содержимое** этой папки: `index.html`, `config.js`, `dash.js`, `core.js`, `draw.js`, `README.md`, `.nojekyll`, папки `data` и `vendor`.
   На Mac файл `.nojekyll` скрыт: нажмите Cmd + Shift + . в Finder, чтобы его увидеть. Если не загрузится, ничего страшного.
4. Внизу нажать **Commit changes**.
5. **Settings → Pages**: Source = *Deploy from a branch*, Branch = `main`, папка `/ (root)` → **Save**.
6. Через 1–2 минуты сайт будет доступен по адресу
   `https://<ваш-логин>.github.io/spmk24-panel/`

## Как обновлять данные

- **Вручную:** заменить CSV-файл в папке корне репозитория (в репозитории: открыть файл → значок карандаша, или Add file → Upload files с тем же именем). Колонки должны остаться те же.
- **Автоматически из Google Таблицы:** в таблице выбрать **Файл → Поделиться → Опубликовать в интернете**, выбрать нужный лист и формат **CSV**, скопировать ссылку и вставить её в `config.js` вместо `data/....csv`.
  Важно: опубликованный лист может открыть любой, у кого есть ссылка. Для реальных цифр компании нужен закрытый хостинг.

## Что в каких файлах

| Файл | Что внутри |
| --- | --- |
| `index.html` | Разметка и оформление страницы |
| `config.js` | Откуда брать каждый набор данных |
| `dash.js` | Загрузка CSV и перерисовка блоков |
| `core.js` | Расчёт показателей (норма топлива, перерасход, отставание и т.д.) |
| `draw.js` | Графики и таблицы |
| `data/*.csv` | Данные |
| `vendor/d3.min.js` | Библиотека для графиков (D3, лицензия ISC) |

## Колонки CSV

- `fleet_weekly.csv`: week, plate, model, driver, km, norm_l100, norm_l, limit_l, fact_l
- `fuel_flags.csv`: date, plate, driver, station, liters, gps_gap_km, reason
- `crews.csv`: crew, foreman, site, people, plan_nh, fact_nh, attendance_pct, safety, rework
- `sites.csv`: site, district, type, budget_k, spent_k, plan_pct, fact_pct, deadline, people, foreman
- `tenders.csv`: id, name, customer, district, platform, proc_type, deadline, start_price_k, our_cost_k, our_bid_k, status, owner, docs_pct
- `materials.csv`: site, material, unit, qty_plan, qty_fact, price_plan, price_fact

Даты в формате `ГГГГ-ММ-ДД`, суммы — числа без пробелов и знака валюты, дробная часть через точку.

Открыть `index.html` двойным кликом с компьютера не получится: браузер не даст загрузить CSV с диска. Сайт работает только с GitHub Pages или с любого веб-сервера.
