# lampa-plugins

Плагіни для Lampa. Файли віддаються через GitHub Pages:

- https://levi-boss.github.io/lampa-plugins/uk-pack.js
- https://levi-boss.github.io/lampa-plugins/uk-fallback.js
- https://levi-boss.github.io/lampa-plugins/backup.js
- https://levi-boss.github.io/lampa-plugins/badge.js
- https://levi-boss.github.io/lampa-plugins/control.js
- https://levi-boss.github.io/lampa-plugins/diag.js

## UK IPTV у uk-pack

Модуль **UK IPTV** (з uk-pack v1.9.0) відкриває власний екран каналів без плагіна CUB:

- зверху вкладки категорій з `group-title` плейлиста, плюс **Обране** та **Усі**;
- при відкритті показується перша категорія, а не весь список каналів одразу;
- картки з логотипом, назвою і поточною передачею з телепрограми;
- пульт, миша і дотик; довге OK додає канал в обране;
- типовий плейлист — `ua.m3u`, телепрограма — `epg.xml.gz` або `url-tvg` з заголовка плейлиста;
- свої адреси як і раніше задаються ключем `uk_iptv_playlists` (кілька m3u через кому);
- Enter одразу запускає канал: IPTV-плеєр Lampa, а в режимі Авто — власний hls.js, якщо потік не пішов;
- у налаштуваннях UK IPTV є **Плеєр**: Авто / Вбудований Lampa / Власний (hls.js).

Після оновлення плагіна перезапустіть Lampa: додаток кешує `uk-pack.js`.

### Що змінилось у v1.9.0

- Канал запускається через `Lampa.Player.iptv`, як офіційний IPTV: є перемикання каналів і програма.
- Якщо вбудований плеєр не стартує, режим Авто відкриває власний повноекранний плеєр на hls.js.
- У власному плеєрі: вгору/вниз — канал, OK — інфорядок з EPG, Back — назад до сітки.
- Якщо в Lampa вибрано зовнішній IPTV-плеєр, UK IPTV як і раніше віддає потік йому.

### Що змінилось у v1.8.1

- Налаштування UK IPTV більше не валять екран параметрів Lampa: поля плейлиста і телепрограми зареєстровані як текстові (`values: ''`).
- Старе значення `uk_iptv_playlists` з iptv-org `pt.m3u` або парою ua+pt скидається на типовий `ua.m3u`.
- Некоректні значення select у UK Fallback і UK Badge повертаються до типових, щоб екран налаштувань не падав.

### Що змінилось у v1.8.0

- UK IPTV більше не відкриває список груп через вікно вибору: це окремий екран Lampa з вкладками категорій.
- Типовий плейлист змінено з iptv-org (Україна + Португалія) на власний `ua.m3u`.
- Додано телепрограму, обране, кеш плейлиста і повідомлення, якщо мережа або CORS не дали завантажити список.

## Український IPTV-плейлист

Щодня оновлюваний список відкритих українських каналів для офіційного IPTV-плагіна Lampa. У плейлист потрапляють лише безкоштовні публічні потоки. Платні пакети, піратські рестріми та пропагандистські / окупаційні канали відсікаються.

### Посилання

Після злиття в `main` файли доступні тут:

- Плейлист (робочі канали): https://levi-boss.github.io/lampa-plugins/ua.m3u
- Повний плейлист (разом із можливо гео-блокованими): https://levi-boss.github.io/lampa-plugins/ua-full.m3u
- Телепрограма: https://levi-boss.github.io/lampa-plugins/epg.xml.gz
- Статус збірки: https://levi-boss.github.io/lampa-plugins/ua-status.txt

Запасні адреси, якщо Pages ще не оновився:

- https://raw.githubusercontent.com/Levi-boss/lampa-plugins/main/ua.m3u
- https://cdn.jsdelivr.net/gh/Levi-boss/lampa-plugins@main/ua.m3u
- https://raw.githubusercontent.com/Levi-boss/lampa-plugins/main/epg.xml.gz

### Як додати в Lampa

1. **Налаштування → Розширення → Додати плагін** і вставте `https://cub.best/plugin/iptv`.
2. У бічному меню відкрийте **IPTV → Додати новий плейлист** і вставте  
   `https://levi-boss.github.io/lampa-plugins/ua.m3u`
3. Довге натискання OK на плейлисті → **Оновити → Щодня**.
4. **Налаштування → IPTV → Телегід → своє посилання** і вставте  
   `https://levi-boss.github.io/lampa-plugins/epg.xml.gz`

У заголовку плейлиста вже є `url-tvg` / `x-tvg-url`, тож частина плеєрів підхопить телепрограму сама. Якщо Lampa показує гід CUB, увімкніть своє посилання вручну.

Якщо канал не відкривається з-за кордону, спробуйте `ua-full.m3u`: там лишаються потоки, які GitHub-раннер у США бачить як гео-блоковані, але в Україні вони часто працюють.

### Як додати джерело

1. Відкрийте `iptv/config.json`.
2. Додайте об'єкт у масив `sources`:

```json
{
  "id": "my-source",
  "type": "m3u",
  "url": "https://example.com/ukraine.m3u",
  "enabled": true
}
```

Підтримувані типи: `m3u` (віддалений плейлист), `m3u_file` (локальний файл), `iptv_org_streams` (JSON API iptv-org).

3. За потреби допишіть канал у список виключень `exclude_tvg_ids` / `exclude_name_patterns`, а відповідність назв — у `iptv/aliases.json`.
4. Запустіть збірку вручну: **Actions → ua-iptv → Run workflow**.

Локально:

```bash
python3 iptv/build_playlist.py
```

Скрипт збирає джерела, прибирає дублікати, чистить назви, перевіряє потоки, підтягує логотипи й збирає компактний EPG. Потік зникає з робочого списку лише після кількох невдалих перевірок поспіль і повертається, коли знову відповідає.
