# Встановлення дитячої Lampa на Amazon Fire 7 (12th gen, 2022)

Планшет: **KFQUWI / quartz**, Fire OS **8.3.3.8** (Android 11), 2 ГБ RAM, екран 1024×600.

Повне дослідження debloat, OTA, клавіатури, WebView, recovery і відкату: **[DEBLOAT.md](DEBLOAT.md)**.  
Автоматизація з ПК (Windows/Linux/macOS): **[setup-tool/README.md](setup-tool/README.md)**.

Це експериментальна інструкція. Кроки з Device Owner, Accessibility і поведінкою Home **не перевірені на вашому конкретному планшеті** — у середовищі збірки немає Fire 7. Позначки «не перевірено» стоять там, де ризик найбільший.

Джерела, на які спирається текст:

- Amazon: [Connect to Fire Tablet through ADB](https://developer.amazon.com/docs/fire-tablets/connecting-adb-to-device)
- Liliputing: sideload / unknown sources на Fire 7 2022
- XDA: [Fire Toolbox](https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-4.3889604/)
- XDA: [SYSTEM USER exploit, патч Fire Tablet Fire OS 8](https://xdaforums.com/t/system-user-fire-cube-stick-tv-tablet-ps7704-fireos7-rs8149-fireos8.4759215/)
- [LauncherHijack HELP](https://github.com/BaronKiko/LauncherHijack/blob/master/HELP.md)
- [Fully Kiosk on Fire](https://www.fully-kiosk.com/docs/en/faq/fire)
- [Kiosk Satellite: Fire tablets](https://kiosksatellite.com/docs/fire/) — Device Owner на Fire недоступний через Parental Controls
- Lampac Online API: [docs.lampac.dev/api/online](https://docs.lampac.dev/api/online)
- deBLOATazon, тест саме KFQUWI 8.3.3.8: [FINDINGS](https://github.com/neurocosm/deBLOATazon_fire-tablet/blob/main/docs/FINDINGS.md)
- Fire-Tools Debloat.txt: [список пакетів](https://github.com/mrhaydendp/Fire-Tools/blob/main/Fire-Tools/Debloat.txt)
- DNS-блок OTA: [XDA](https://xdaforums.com/t/block-updates-dns-way-no-root-needed.4397079/page-6)

---

## 0. Що реально працює на Fire OS 8.3.3.8

| Спосіб | Очікування на цьому планшеті |
| --- | --- |
| Sideload APK (Silk / Files / ADB) | Працює, якщо дозволити «невідомі джерела» для тієї програми, яка відкриває APK |
| Fire Toolbox **Normal Mode** | Працює: ручний debloat, встановити APK, обмежити OTA на рівні мережі |
| Fire Toolbox **Exploit Mode** / system user | На 8.3.3.8 має бути **закрито** Amazon (патч планшетів Fire OS 8 з грудня 2025; ваша прошивка новіша за RS8338) |
| Замінити `com.amazon.firelauncher` як HOME | У Normal Mode пакет **protected**, `pm disable-user` зазвичай не діє |
| `pm disable-user com.amazon.firelauncher` | На старіших unrestricted прошивках інколи працювало; на 8.3.3.x **не розраховувати**. Якщо вимкнути лаунчер і не мати запасного HOME — можна лишитися без робочого столу |
| Device Owner `dpm set-device-owner` | На Fire майже завжди помилка *user already has a profile owner*: Parental Controls уже власник профілю user 0. Навіть factory reset без акаунтів часто не допомагає. **Не перевірено на KFQUWI 8.3.3.8**, але так само описують Fire OS 8 загалом |
| Lock task / screen pinning | Screen pinning можна увімкнути вручну; дитина часто може вийти жестом. Повний lock task потребує Device Owner |
| Accessibility hijack (LauncherHijack, Fully Kiosk, наш `kids-launcher`) | Найреалістичніший шлях: Home лишається Amazon, сервіс повертає дитину в мультики. Amazon уже блокував старий LauncherHijack на частині Fire OS 8 — **наш APK треба перевірити на пристрої** |
| Профіль Amazon Kids | Сторонні APK блокує. Дитяча Lampa живе в **основному** профілі |
| Google Play Services | **Не ставити** — з’їдять 2 ГБ RAM |

Рекомендована схема: sideload двох APK + Accessibility-охорона + PIN. Device Owner лишаємо як спробу «якщо раптом дозволить», з відкатом.

---

## 1. Підготовка планшета

1. Зарядити планшет, підключити Wi‑Fi.
2. **Не** вмикати профіль Amazon Kids для цього експерименту.
3. Settings → Security & Privacy → Apps from Unknown Sources (або Install unknown apps):
   - увімкнути для **Silk Browser**, якщо ставите APK з браузера;
   - увімкнути для **Files**, якщо відкриваєте APK з Завантажень.
4. Developer Options:
   - Settings → Device Options → About Fire Tablet;
   - 7 разів натиснути **Serial Number**;
   - назад у Device Options → Developer Options → увімкнути Developer options і **USB debugging**.
5. Підключити USB, на планшеті підтвердити «Allow USB debugging».
6. На комп’ютері: `adb devices` має показати пристрій. Офіційна інструкція Amazon: [Connecting ADB](https://developer.amazon.com/docs/fire-tablets/connecting-adb-to-device).

OTA повністю вимкнути на цій прошивці не можна. Можна обмежити оновлення фаєрволом/роутером, розуміючи ризик пропуску патчів безпеки.

---

## 2. Fire Toolbox (Normal Mode), обережний debloat

1. Завантажити Fire Toolbox з першого поста теми XDA (Windows або Linux).
2. Запустити в **Normal Mode**, не Exploit Mode.
3. Manage Amazon Apps → **Manual / Simple**. Не запускати **Complete Debloat**, доки не стоїть стороння клавіатура: Complete вимикає стокову клавіатуру, і поставити заміну вже нічим. Це неодноразово описували користувачі Fire Toolbox.
4. Вимикати пакети малими порціями, після кожної перевіряти Silk, Settings, клавіатуру.
5. Не чіпати Device Setup, клавіатуру, WebView, Settings.

Після OTA Amazon інколи знову вмикає свої пакети — перевірити debloat ще раз.

---

### 2.1 Автоматизація з комп’ютера

Замість ручного Toolbox можна запустити `kids-lampa/setup-tool/fire7-setup.bat` (Windows) або `./fire7-setup.sh`. Спочатку пункт status і `--dry-run`. Профіль за замовчуванням — `safe`. Деталі профілів і відкат: [DEBLOAT.md](DEBLOAT.md).

Рекомендований короткий ланцюжок інструмента:

1. `status` і `backup`
2. за потреби `keyboard --apk …` (стокову клавіатуру не вимикати, доки нова не друкує)
3. `debloat --profile safe`, перевірка планшета
4. `install` APK дитячої Lampa, лаунчера і Just Player
5. `push-config` з локальним `config.json` (секрети не комітити)
6. `accessibility`
7. `block-ota` лише після успішної перевірки; паралельно DNS на роутері

## 3. Оновити Amazon System WebView

Старий WebView ламає відео й JS.

1. Дізнатися версію: Settings → Apps → Amazon System WebView (або `adb shell dumpsys package com.amazon.webview.chromium | grep versionName`).
2. За потреби поставити свіжіший APK з APKMirror (той самий пакет `com.amazon.webview.chromium`, підпис Amazon). Не ставити Google WebView без Play Services.
3. Перезавантажити планшет.

**Не перевірено**, яку саме версію WebView зараз віддає 8.3.3.8.

---

## 4. Зовнішній плеєр (бажано)

WebView на слабкому Fire погано тягне відео. Поставити один легкий плеєр:

- **Just Video Player**: [GitHub moneytoo/Player](https://github.com/moneytoo/Player/releases) або F-Droid `com.brouken.player`
- або **mpv-android**: [releases](https://github.com/mpv-android/mpv-android/releases), для Fire — `armeabi-v7a` або universal

У `config.json` тоді `"uk_player": "external"` або `"auto"`. Обгортка APK сама шукає Just Player, потім MPV.

---

## 5. Збірка й хостинг веб-версії на VPS

Планшет може відкривати збірку з сервера — тоді оновлення без перевстановлення APK.

### 5.1 Зібрати статику

```bash
cd kids-lampa
cp web/config.example.json web/config.json
# відредагувати config.json — див. розділ 7
./scripts/build-web.sh
```

Готові файли: `kids-lampa/web/dist/`.

### 5.2 nginx, окремий сайт

```nginx
server {
    listen 80;
    server_name kids.example;
    root /var/www/kids-lampa;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }
    # Якщо Lampac на іншому порті — браузер упреться в CORS.
    # Краще проксіювати API з того ж origin:
    location /lite/ {
        proxy_pass http://127.0.0.1:9118;
        proxy_set_header Host $host;
    }
}
```

Скопіювати `dist/` у `/var/www/kids-lampa`.

### 5.3 Поруч із Lampac на порту 9118

Якщо Lampac уже віддає статику, можна покласти збірку в окремий location, наприклад `/kids/`, і відкривати `http://VPS:9118/kids/`. Тоді `uk_lampac_url` = `http://VPS:9118` (без слеша в кінці) — запити `/lite/...` йдуть на той самий origin, CORS не заважає.

Перевірка з браузера на ПК: відкрити сторінку, мають з’явитися постери TMDB. Відтворення без живого Lampac не стартує — це нормально.

---

## 6. Встановлення APK

Збірка (після `./scripts/build-web.sh`):

```bash
cd kids-lampa/android
./gradlew :kids-app:assembleDebug :kids-launcher:assembleDebug
```

Файли:

- `kids-app/build/outputs/apk/debug/kids-app-debug.apk` — дитяча Lampa
- `kids-launcher/build/outputs/apk/debug/kids-launcher-debug.apk` — лаунчер/охорона

### 6.1 Через Silk

1. Викласти APK на свій VPS або скинути в Downloads.
2. Відкрити файл → Install.

### 6.2 Через ADB

```bash
adb install -r kids-app-debug.apk
adb install -r kids-launcher-debug.apk
```

### 6.3 Через Fire Toolbox

Install APK → вибрати обидва файли. Normal Mode достатньо.

Після встановлення відкрити **Дитяча Lampa** і переконатися, що сітка постерів є.

Якщо веб лежить на VPS, у додатку можна пізніше задати URL (міст `KidsBridge.setWebUrl`) або перезібрати APK з `config.json`, де є `uk_web_url`. Поточний прототип читає `file:///android_asset/www/` або extra/intent `url` / SharedPreferences `web_url`.

---

## 7. Налаштування URL, токенів, PIN

Секрети не комітити. Приклад:

```json
{
  "uk_lampac_url": "http://YOUR_VPS:9118",
  "uk_lampac_token": "",
  "uk_account_email": "",
  "uk_kids_pin": "ЗМІНІТЬ",
  "uk_diag_url": "http://YOUR_VPS:8787",
  "uk_diag_token": "",
  "uk_tmdb_key": "",
  "uk_tmdb_lang": "uk-UA",
  "uk_player": "external",
  "uk_poster_size": "w185"
}
```

- `uk_lampac_url` — база Lampac NextGen, порт 9118.
- `uk_lampac_token` — токен, який доросла Lampa бере з `/online/js/{token}`. Без службових параметрів (`uid`, `token`, `account_email`) сервер часто відповідає `disable`.
- `uk_diag_url` — база diag-сервера (порт 8787). Клієнт сам додає `/settings` і `/log`.
- `uk_diag_token` — заголовок `X-Diag-Token`.
- PIN за замовчуванням у прикладі `0000` — **обов’язково змінити**.

Віддалено: `GET /settings` має повернути JSON `{ "settings": { "uk_lampac_url": "...", ... } }` або плаский об’єкт. Застосовуються лише ключі `uk_*`. Той самий токен, що для `/log`.

На старті клієнт:

1. читає `config.json`;
2. робить `GET /settings`;
3. пише лог і при помилці відтворення шле `POST /log`.

---

## 8. Блокування планшета (дитячий лаунчер)

### 8.1 Спочатку перевірити Device Owner (ймовірно не вийде)

Лише на скинутому планшеті без акаунтів:

```bash
adb shell dpm set-device-owner com.leviboss.kidslauncher/.AdminReceiver
adb shell dpm list-owners
```

Очікувана відповідь на Fire: `Trying to set the device owner, but the user already has a profile owner.` Тоді **не боротися** з `device_owner.xml` без root — ризик цегли.

Якщо раптом спрацює (не Fire / не перевірено): відкрити лаунчер, він викличе lock task. Зняття — factory reset.

### 8.2 Робочий шлях: Accessibility (основний для Fire OS 8)

1. Встановити обидва APK і плеєр.
2. Відкрити **Дитячий лаунчер** → Дорослий вихід → PIN (спочатку `0000`, доки не зміните в коді/`SharedPreferences`; у прототипі PIN лаунчера окремий від веб-PIN, за замовчуванням теж `0000`).
3. Settings → Accessibility → увімкнути службу **Дитячий лаунчер** / Guard.
4. За потреби ADB (якщо екран Accessibility порожній, як на частині Fire OS 8 TV/планшетів):

```bash
adb shell settings put secure enabled_accessibility_services com.leviboss.kidslauncher/.GuardService
adb shell settings put secure accessibility_enabled 1
```

5. Перезавантажити. Після boot `BootReceiver` відкриває дитячу Lampa.
6. Натиснути Home: Amazon launcher може блимнути, охорона має повернути мультики. **Не перевірено на KFQUWI.**

Дозволені пакети охорони: дитяча Lampa, сам лаунчер, Just Player, MPV, System UI.

### 8.3 Screen pinning (слабкий запасний)

Settings → Security → Screen pinning (якщо пункт є). Закріпити дитячу Lampa. Дитина часто знімає pinning довгим Back+Overview. Для малої дитини недостатньо.

### 8.4 Fully Kiosk (готовий сторонній варіант)

Якщо наш лаунчер на 8.3.3.8 не втримає Home: [Fully Kiosk](https://www.fully-kiosk.com/docs/en/faq/fire) ставлять з APK (не з Amazon Store), вмикають Kiosk Mode + Accessibility. Автори прямо не радять Fire для production: OTA може зламати обхід.

### 8.5 Чого не робити

- Не вимикати `com.amazon.firelauncher`, доки немає перевіреного запасного HOME.
- Не ставити Google Play «про всяк випадок».
- Не вмикати Amazon Kids profile — sideload APK там не живуть.
- Не покладатися на Exploit Mode на 8.3.3.8.

---

## 9. Фінальна перевірка

1. Перезавантажити планшет — мають відкритися мультики, не магазин Amazon.
2. Дитина бачить лише постери мультфільмів/аніме, без пошуку й меню.
3. Тап → картка. Другий тап по постеру → відео.
4. Серіал: вийти й зайти знову — продовження з місця.
5. Довге натискання лівого верхнього кута → PIN → доросле меню.
6. Невірний PIN нічого не відкриває.
7. Вимкнути Wi‑Fi під час старту відтворення: дитина не повинна бачити список балансерів; після повернення мережі можна натиснути ще раз.
8. На diag-сервері з’являється `POST /log` після примусової помилки (дорослий: «Надіслати лог»).

---

## 10. Як відкотити блокування

1. Довге натискання в куті дитячої Lampa → PIN → «Вийти з дитячого режиму» (шле unlock лаунчеру).
2. Або лаунчер → Дорослий вихід → PIN.
3. Вимкнути Accessibility для «Дитячий лаунчер».
4. За потреби:

```bash
adb uninstall com.leviboss.kidslauncher
adb uninstall com.leviboss.kidslampa
adb shell settings put secure enabled_accessibility_services ""
adb shell settings put secure accessibility_enabled 0
```

5. Якщо колись спрацював Device Owner — лише factory reset.
6. Якщо вимикали системні пакети Toolbox — Restore / увімкнути назад у Manage Amazon Apps.
7. Повернути Amazon launcher як єдиний HOME (він і так лишається системним на цій прошивці).

---

## 11. Типові поломки

- **Немає постерів**: немає інтернету, TMDB блокується, порожній ключ і мережа ріже `api.themoviedb.org`. Можна задати `uk_tmdb_proxy`.
- **Постери є, відео немає**: невірний `uk_lampac_url`/токен, CORS (хостити збірку з того ж origin або проксі `/lite/`), відповідь `disable`.
- **Чорний екран у WebView**: оновити Amazon System WebView; увімкнути зовнішній плеєр.
- **Після Home знову Amazon**: Accessibility вимкнена або OTA скинула службу — увімкнути знову.
- **Після Complete Debloat немає клавіатури**: Restore Everything у Toolbox, далі лише Manual.
