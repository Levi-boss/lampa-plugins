# Дитяча Lampa для Amazon Fire 7 (експеримент)

Гілка `experimental/kids-fire7`. Усі зміни лежать у `kids-lampa/`. `main` не чіпаємо.

## Навіщо окремий клієнт, а не обрізаний gulp-білд Lampa

Аудит `lampac-nextgen/lampa-source` (коміт у `vendor/UPSTREAM.txt`):

- Збірка: `npm install` → `npm run start` (Gulp + Rollup, вхід `src/app.js`).
- Ядро тягне меню, пошук, CUB, торренти, SISI, плеєр з панелями, теми, анімації.
- Повний бандл важкий для Fire 7 (2 ГБ RAM, 1024×600).

Тому повний вихідник **збережено** в `vendor/lampa-source/` (GPL-2.0), а дитячий рантайм — легкий статичний клієнт: TMDB, Storage у `localStorage`, автовибір Lampac, HTML5-плеєр. Це відповідає обмеженням ТЗ по пам’яті. Подальший крок — за бажанням зібрати урізаний Lampa з vendor.

## Що зроблено

- Веб-збірка: один домашній екран, ряди «Дивився недавно», мультфільми (жанр 16), сімейні, аніме.
- Перший тап — картка (постер + назва). Другий тап по постеру картки — автоплей.
- Немає меню, пошуку, налаштувань, вибору джерела/якості/озвучки, торентів, CUB, 18+.
- Серіали: продовження з місця зупинки, наступна серія після кінця.
- Вихід дорослого: довге натискання в лівому верхньому куті + PIN.
- Автовибір джерела через Lampac `/lite/withsearch` і `/lite/{provider}`: українські спочатку, аніме-джерела для аніме, перевірка потоку, тихий fallback.
- Старт: `GET /settings` (ключі `uk_*`). Помилки: `POST /log` з `X-Diag-Token`.
- Конфіг: `web/config.example.json` → скопіювати в `config.json`. Секрети не захардкоджені.
- APK WebView `kids-app` і окремий `kids-launcher`.
- CI: `.github/workflows/kids-lampa.yml` (лише зміни в `kids-lampa/` або в самому workflow).

## Прототип / не перевірено на живому залізі

- Немає доступу до планшета Fire 7 і до Lampac/diag сервера власника. Формат запитів знято з `Online/plugin.js` і docs.lampac.dev, **не з живої Lampa**.
- Device Owner + lock task на Fire OS 8 майже напевно **не спрацює**: Parental Controls уже profile owner. Лаунчер реалізує цей шлях для звичайного Android і fallback через Accessibility (як LauncherHijack).
- Заміна системного лаунчера на 8.3.3.8 закрита. Exploit Mode на цій прошивці закритий.
- Вбудований WebView на Fire може не грати HLS; тоді потрібен Just Player або MPV (`uk_player=external`).
- TMDB ключ за замовчуванням — той самий публічний клієнтський ключ, що в Lampa; краще підставити свій у `uk_tmdb_key`.

## Як зібрати веб

```bash
cd kids-lampa
cp web/config.example.json web/config.json   # вписати URL/токени/PIN
./scripts/build-web.sh
./scripts/serve.sh   # http://127.0.0.1:4173
```

## Як зібрати APK

```bash
./scripts/build-web.sh
cd android
./gradlew :kids-app:assembleDebug :kids-launcher:assembleDebug
```

Встановлення й блокування планшета: [INSTALL.md](INSTALL.md).  
Debloat, OTA, клавіатура, recovery: [DEBLOAT.md](DEBLOAT.md).  
Інструмент з ПК: [setup-tool/README.md](setup-tool/README.md).

## Далі

1. Прогнати на реальному Fire 7 8.3.3.8.
2. Зняти точні запити з живої дорослої Lampa («Онлайн») і звірити `lampac.js`.
3. Увімкнути CORS або віддавати дитячу збірку з того ж origin, що й Lampac.
4. Перевірити Accessibility-охорону після Home і після reboot.
5. Замінити PIN `0000`.
