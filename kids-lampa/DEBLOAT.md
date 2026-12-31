# Підготовка, очищення і відкат Amazon Fire 7 (2022, KFQUWI)

Цільова прошивка власника: **Fire OS 8.3.3.8** (Android 11, API 30). Модель `KFQUWI`, кодове ім’я `quartz`. SoC MediaTek MT8168, ABI 32/64-біт гібрид, 2 ГБ RAM, екран 1024×600.

Це зведення з кількох незалежних джерел. Там, де джерела розходяться, це прямо сказано. **Жоден крок нижче не ганявся на вашому планшеті** в середовищі збірки.

Автоматизація тих самих кроків: [setup-tool/README.md](setup-tool/README.md). Короткий порядок встановлення дитячої Lampa: [INSTALL.md](INSTALL.md).

---

## 1. Що змінилось по прошивках (важливо)

| Прошивка Fire OS 8 | Що спостерігали спільноти |
| --- | --- |
| 8.3.1.1 … 8.3.1.5 | Багато системних пакетів ще вимикались через `pm disable-user`, включно з OTA і інколи лаунчером |
| 8.3.1.3 | На 12th gen HD 8 підтвердили, що `disable-user` для `com.amazon.kindle.kso` і музики переживає reboot |
| **8.3.1.9+** | Fire Toolbox позначає Gen 12/13 як **Restricted**: OTA, Fire Launcher і частина пакетів стають protected |
| 8.3.3.8 | Окремий звіт на **саме KFQUWI 8.3.3.8**: `disable-user` для protected пакетів дає `Cannot disable a protected package`. Exploit Mode / system user на планшетах Fire OS 8 **RS8338+** закритий (грудень 2025). Ваша 8.3.3.8 якраз у цій зоні |

Джерела:

- [XDA Fire Toolbox, restricted firmware](https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-4.3889604/)
- [XDA: Fire OS 8.3.3.8 патчить Exploit Mode](https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-3.3889604/page-675)
- [XDA SYSTEM USER, патч планшетів Fire OS 8](https://xdaforums.com/t/system-user-fire-cube-stick-tv-tablet-ps7704-fireos7-rs8149-fireos8.4759215/)
- [deBLOATazon FINDINGS, тест KFQUWI 8.3.3.8](https://github.com/neurocosm/deBLOATazon_fire-tablet/blob/main/docs/FINDINGS.md)
- [XDA HD 8 2022 disabling system apps](https://xdaforums.com/t/amazon-fire-hd-8-2022-12th-gen-disabling-system-apps.4526125/)

Практичний висновок для 8.3.3.8: **не розраховувати** вимкнути Fire Launcher, OTA і lock-screen ads через звичайний ADB. Решту Amazon-додатків часто ще можна `disable-user`. Якщо команда каже `blocked` — це очікувано, не поломка інструмента.

Відкотити прошивку Amazon **не дає**. Factory reset лишає поточну Fire OS. [Amazon staff](https://www.amazonforum.com/s/question/0D54P00007fU7vVSAS/how-can-i-roll-back-to-previous-os), [огляд downgrade](https://blog.rottenwifi.com/how-do-i-downgrade-fire-os-what-fire-tablet-owners-can-and-cannot-do/).

---

## 2. Порядок робіт (рекомендований)

Робити саме в такому порядку.

1. Не оновлювати прошивку «про запас», якщо планшет ще на старішій збірці. На 8.3.3.8 уже пізно: rollback немає.
2. Увімкнути Developer Options і USB debugging. [Amazon ADB](https://developer.amazon.com/docs/fire-tablets/connecting-adb-to-device).
3. Дозволити unknown sources для Silk або Files. [Liliputing, Fire 7 2022](https://liliputing.com/how-to-install-google-play-on-the-amazon-fire-7-tablet-with-fire-os-8-12th-gen-2022-model/).
4. Зняти резервну копію списку пакетів (`setup-tool` → backup).
5. **Спочатку** поставити сторонню клавіатуру, якщо плануєте чіпати стокову. Інакше після агресивного debloat можна лишитися без вводу. [MakeUseOf](https://www.makeuseof.com/my-fire-tablet-stopped-crawling-once-i-stripped-out-amazons-apps/), [WindowsForum](https://windowsforum.com/news/how-to-speed-up-a-fire-tablet-with-fire-toolbox-on-windows-10-and-11.451053/).
6. Debloat профілем `safe`, перевірити Settings, Wi‑Fi, клавіатуру, Silk.
7. За потреби `recommended`. `aggressive` — лише коли APK уже встановлені з комп’ютера і Silk більше не потрібен для завантаження.
8. Оновити Amazon System WebView, якщо відео/JS у WebView ламається.
9. Поставити Just Player або MPV (краще `armeabi-v7a` або universal; ABI планшета гібридний).
10. Поставити дитячу Lampa і лаунчер, прописати config, увімкнути Accessibility.
11. Обмежити OTA на роутері. На 8.3.3.8 це надійніше, ніж `pm disable`.
12. Перезавантажити, перевірити Home, PIN, відтворення.
13. Лише після цього вирішувати, чи блокувати оновлення надовго (ціна — немає security patch).

Не вмикати профіль **Amazon Kids**: він блокує sideload APK. Дитяча Lampa живе в основному профілі, вихід — PIN.

Google Play Services на 2 ГБ RAM не ставити.

---

## 3. Fire Toolbox: Standard / Manual / Complete

Fire Toolbox (Datastream33) — закритий код, офіційні збірки лише з теми XDA. Не качати з випадкових сайтів. Є Windows і Linux/macOS порти. Працювати в **Normal Mode**. Exploit Mode на 8.3.3.8 прихований/не працює.

Manage Amazon Apps:

| Режим Toolbox | Що робить | Ризик |
| --- | --- | --- |
| **Standard Debloat** | Вимикає типовий набір Amazon-медіа, реклами, частини сервісів. Зазвичай лишає клавіатуру, Settings, лаунчер | Помірний. Все одно перевірити після виконання |
| **Manual – Simple** | Кольоровий список: зелений / жовтий / червоний + опис | **Рекомендований** досвідченими учасниками теми. Червоне не чіпати |
| **Manual – Advanced** | Майже всі пакети на пристрої | Легко вимкнути потрібне |
| **Complete Debloat** | Майже все Amazon, часто разом зі стоковою клавіатурою | Високий. Були випадки «немає клавіатури, нічим поставити заміну» |

Поради з теми Toolbox і незалежних оглядів:

- Не ганяти автоматичні «debloat everything» скрипти. [XDA p.829](https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-3.3889604/page-829), [XDA Debloat file](https://xdaforums.com/t/debloat-file.4703490/).
- Лишати Device Setup (`com.amazon.kindle.otter.oobe`): його вимкнення ламало мову/клавіатуру/часовий пояс у звітах спільноти.
- Лишати Shop Amazon / Appstore, якщо ще треба ставити додатки з магазину. Для дитячого планшета після sideload Appstore можна вимкнути пізніше.
- Toolbox **не видаляє** APK з системи, а ховає/вимикає. Restore Everything повертає.
- Списки Toolbox лежать у встановленій програмі як `full-debloat.debloat` тощо; публічного офіційного git-репозиторію зі списками немає. Тому наш інструмент спирається на відкриті списки (нижче) і на тест KFQUWI 8.3.3.8.

Наш `safe` близький до обережного Standard: медіа Amazon, Alexa, Kids, Shopping, метрики. Наш `recommended` ≈ ручний Simple для дитячого сценарію. Наш `aggressive` **не** є Complete Debloat Toolbox: клавіатуру, лаунчер, Settings, WebView і Device Setup він не чіпає.

---

## 4. Пакети: безпечно / обережно / не чіпати

Метод: `adb shell pm disable-user --user 0 <пакет>`. Відкат: `pm enable --user 0 <пакет>`. Не використовувати `pm uninstall -k --user 0` у цьому проєкті: гірше відкочувати, на Fire інколи `DELETE_FAILED`.

### 4.1 Ніколи не вимикати

| Пакет | Навіщо лишати |
| --- | --- |
| `com.amazon.firelauncher` | Єдиний системний HOME. На 8.3.3.8 protected. Вимкнути без заміни = немає робочого столу |
| `com.android.settings` | Налаштування |
| `com.android.systemui` | Шторка, навігація |
| `com.amazon.webview.chromium` | WebView дитячої Lampa |
| `com.android.documentsui` | Файловий пікер |
| `com.amazon.kindle.otter.oobe` | Device Setup |
| `com.amazon.redstone` | Стокова Fire Keyboard, доки немає заміни |
| `com.amazon.dcp*`, `com.amazon.identity*` | Обліковка / внутрішні сервіси Amazon |

Джерело «never add»: [deBLOATazon packages.txt](https://github.com/neurocosm/deBLOATazon_fire-tablet/blob/main/packages.txt).

### 4.2 Зазвичай безпечно (профіль safe)

Alexa (`com.amazon.dee.app` і супутні), Prime Video, Freevee, Music, Photos, Audible, Amazon Kids+ (`com.amazon.tahoe`, `com.amazon.cloud9.kids`, `com.amazon.comms.kids`), Shopping (`com.amazon.windowshop`), Weather, WPS Office, Goodreads, Sneak Peek.

Метрики й crash/log (`com.amazon.device.metrics`, `client.metrics`, `crashmanager`, `logmanager`) і lock-screen ads (`com.amazon.kindle.kso`) на 8.3.3.8 часто **protected** — інструмент спробує і запише `blocked`.

Рекламу на lock screen офіційно знімають платно: Amazon account → Content & Devices → Remove offers. [Android Central](https://www.androidcentral.com/how-remove-lock-screen-ads-your-amazon-kindle-or-fire-tablet), [Lifewire](https://www.lifewire.com/remove-ads-amazon-fire-tablet-5272166). Безкоштовний ADB-шлях `disable-user com.amazon.kindle.kso` працював на ранніх 8.3.1.x і на unrestricted прошивках; на 8.3.3.8 у тесті KFQUWI — protected. Після OTA реклама може повернутися, якщо пакет знову увімкнуть.

### 4.3 Обережно (recommended / aggressive)

Kindle, Silk, Appstore, хмарний backup/sync, Amazon search, карти, Ivona TTS, parental controls.

- Вимикати Silk лише після того, як усі APK уже стоять.
- Вимикати Appstore лише якщо більше не ставите додатки з Amazon.
- `com.amazon.parentalcontrols` на 8.3.3.8 protected і до того ж тримає роль profile owner — не чіпати «щоб звільнити Device Owner».

Повний відкритий список імен пакетів: [Fire-Tools Debloat.txt](https://github.com/mrhaydendp/Fire-Tools/blob/main/Fire-Tools/Debloat.txt). Це **не** список «все безпечно»: там є Device Setup, DCP, identity. Наш інструмент їх відфільтровує.

Приклад довгого ручного списку з XDA (Fire 7 12th gen, 8.3.1.3): [сторінка 578](https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-3.3889604/page-578). На 8.3.1.3 частина OTA-пакетів ще вимикалась; на 8.3.3.8 ті самі команди можуть бути blocked.

### 4.4 Що ламає планшет

- Вимкнути клавіатуру без заміни.
- Вимкнути лаунчер без робочого HOME.
- Вимкнути Settings / System UI / WebView.
- Complete Debloat «щоб було швидше» без читання списку.
- Ставити Google Play «для Gboard» на 2 ГБ RAM.

Після змін перевірити: завантаження до HOME, відкриття Settings, поле пошуку в Silk (клавіатура з’являється), Wi‑Fi.

---

## 5. Клавіатура

Стоковий пакет: `com.amazon.redstone` (Fire Keyboard / Fire Standard Keyboard). [XDA Toolbox](https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-1.3889604/page-535).

Порядок:

1. Поставити APK клавіатури (AnySoftKeyboard, OpenBoard, Simple Keyboard). Без Play Store — з F-Droid або сайту автора.
2. Settings → Device Options → Keyboard & Language → увімкнути нову клавіатуру і зробити її поточною. [Інструкція](https://howpremium.com/how-to-change-the-keyboard-on-a-fire-tablet/).
3. Відкрити текстове поле і переконатися, що нова клавіатура друкує.
4. Лише тоді `pm disable-user --user 0 com.amazon.redstone`.

Наш інструмент **не** вимикає стокову клавіатуру в профілях. Окремо: `keyboard --apk file.apk` і лише потім `--disable-stock`.

Для дитини клавіатура майже не потрібна (немає текстових полів). Дорослому вона потрібна для PIN лаунчера, якщо PIN вводиться з екранної клавіатури Android. Веб-PIN дитячої Lampa — цифрова панель, клавіатура не потрібна.

---

## 6. OTA: що ще можна зробити на 8.3.3.8

Повністю вимкнути оновлення без root на цій прошивці зазвичай **нельзя**: пакети protected.

Що пробують:

1. `pm disable-user` на `com.amazon.device.software.ota`, `com.amazon.device.software.ota.override`, `com.amazon.kindle.otter.oobe.forced.ota`, `com.amazon.settings.systemupdates` — на 8.3.3.8 часто refused.
2. `pm suspend --user 0` на ті самі пакети — на KFQUWI 8.3.3.8 у deBLOATazon suspend **приймався**. На Fire TV Stick 8.1.8.5 suspend **не зупиняв** OTA-процес повністю ([firestick-fixer D20](https://github.com/Hornet34/firestick-fixer/blob/main/docs/DECISIONS.md)). Для планшета suspend вважати **best effort**, не гарантією.
3. Обмежити фонову роботу й background data (як робить deBLOATazon).
4. **Надійніше:** DNS/firewall на роутері. Хости, які фіксували в захопленні трафіку Fire:
   - `softwareupdates.amazon.com`
   - `updates.amazon.com`
   - `d1s31zyz7dcc2d.cloudfront.net`
   - `prod.ota-cloudfront.net`
   - `d2jmp5j6kma5v6.cloudfront.net`
   - `amzdigital-a.akamaihd.net`  
   [XDA DNS block](https://xdaforums.com/t/block-updates-dns-way-no-root-needed.4397079/page-6)
5. Fire Toolbox Normal Mode на restricted firmware пропонує обхід: metered Wi‑Fi або RethinkDNS як always-on VPN. VPN їсть RAM — на 2 ГБ це мінус. [XDA RethinkDNS](https://xdaforums.com/t/app-6-0-rethinkdns-anti-censorship-adblocker-firewall-vpn-open-source-no-root.4144243/page-8)

Побічний ефект блокування OTA: не оновлюється і Amazon System WebView, бо він часто їде разом із системними оновленнями. [XDA Fire OS APK thread](https://xdaforums.com/t/fire-os-7-3-2-7-updated-apks-amazon-apps.4514785/). Тоді WebView оновлюють вручну.

Блокувати OTA варто **після** того, як дитячий режим уже працює кілька днів, не в першу годину.

---

## 7. WebView

Пакет: `com.amazon.webview.chromium`. Не ставити Google WebView без Play Services.

1. Подивитися версію: Settings → Apps → Amazon System WebView, або `adb shell dumpsys package com.amazon.webview.chromium`.
2. Якщо дитяча збірка чорна або відео не стартує — оновити APK. Джерела: [APKMirror Amazon System WebView](https://www.apkmirror.com/apk/amazon-mobile-llc/amazon-system-webview/), APK витягнуті з Fire OS. Брати **tablet**, не TV, і сумісну архітектуру. Помилка `INSTALL_FAILED_UPDATE_INCOMPATIBLE` / multi arch означає не той варіант.
3. Не вимикати WebView під час debloat.

Точну «останню» версію WebView саме для 8.3.3.8 треба зняти з планшета: публічні дзеркала часто відстають.

---

## 8. Amazon Kids / parental controls

- Профіль Amazon Kids / FreeTime **не підходить**: сторонні APK туди не ставляться.
- `com.amazon.parentalcontrols` на Fire є profile owner з першого завантаження. Через це `dpm set-device-owner` майже завжди падає з `user already has a profile owner`. Factory reset без акаунтів часто **не** прибирає цей owner. [Kiosk Satellite](https://kiosksatellite.com/docs/fire/), [Headwind MDM](https://qa.h-mdm.com/17624/amazon-fire-support).
- Вимикати parental controls через debloat на 8.3.3.8 зазвичай не вийде (protected) і не потрібно для нашої схеми.

Дитячий захист робимо своїм лаунчером + PIN, не профілем Amazon Kids.

---

## 9. Як інші роблять kids / kiosk на Fire

| Підхід | Суть | Обмеження на 8.3.3.8 |
| --- | --- | --- |
| Fully Kiosk + Accessibility | Сторонній APK, kiosk mode, Detect Home Button | Автори не радять Fire для production; OTA може зламати. [FAQ](https://www.fully-kiosk.com/docs/en/faq/fire) |
| LauncherHijack | Accessibility ловить Home | На частині Fire OS 8 APK у чорному списку. [HELP](https://github.com/BaronKiko/LauncherHijack/blob/master/HELP.md) |
| Fire Toolbox Custom Launcher | Ставить сторонній лаунчер + hijack/Automate | Home все одно системно лишається Amazon |
| Home on Fire | Hijack для Fire TV | На планшеті дивиться не той launcher. [FINDINGS](https://github.com/neurocosm/deBLOATazon_fire-tablet/blob/main/docs/FINDINGS.md) |
| Device Owner + lock task | Справжній kiosk на звичайному Android | На Fire блокує Parental Controls |
| Screen pinning | Вбудоване закріплення | Дитина часто знімає жестом |
| Наш `kids-launcher` | Accessibility + boot receiver + PIN | Не перевірено на залізі |

На Fire OS 8 Accessibility-сторінка інколи порожня для сторонніх служб. Тоді один раз через ADB:

```bash
adb shell pm grant com.leviboss.kidslauncher android.permission.WRITE_SECURE_SETTINGS
adb shell settings put secure enabled_accessibility_services com.leviboss.kidslauncher/com.leviboss.kidslauncher.GuardService
adb shell settings put secure accessibility_enabled 1
```

`cmd package set-home-activity` на тестованому KFQUWI 8.3.3.8 друкував Success, але Home все одно відкривав Fire Launcher.

Опційно для кіоска: `adb shell locksettings set-disabled true` і reboot, бо Fire OS 8 не дає стороннім додаткам знімати swipe lock. [Kiosk Satellite](https://kiosksatellite.com/docs/fire/).

---

## 10. Factory reset і recovery

Якщо Settings відкриваються: Device Options → Reset to Factory Defaults.

Якщо ні: вимкнути планшет, тримати **Power + Volume Down** ~10 с до recovery, вибрати Wipe data/factory reset. [Amazon recovery](https://www.amazon.com/gp/help/customer/display.html?nodeId=GBMYCY5F7P7XFMWH), [Fire 7 2022 recovery](https://www.hardreset.info/devices/amazon/amazon-fire-7-2022/recovery-mode/).

Reset:

- стирає дані й sideload-додатки;
- знову вмикає вимкнені системні пакети;
- **не** знижує версію Fire OS;
- знову вмикає OTA.

Після reset треба заново пройти майстер, USB debugging, sideload і debloat.

Кастомний recovery / unlock bootloader для quartz існують у спільноти LineageOS/TWRP, але це вже не «звичайне налаштування» і для дитячого планшета не потрібне. Не змішувати з цією інструкцією.

---

## 11. Відкат без factory reset

1. Увімкнути пакети: `python3 fire7_setup.py restore` або `adb shell pm enable --user 0 <пакет>`.
2. Зняти suspend OTA: `adb shell pm unsuspend --user 0 com.amazon.device.software.ota` (і сусідні пакети).
3. Повернути клавіатуру: `adb shell pm enable --user 0 com.amazon.redstone`, вибрати її в Settings.
4. Вимкнути Accessibility лаунчера, видалити `com.leviboss.kidslauncher` і `com.leviboss.kidslampa`.
5. Прибрати DNS-блок на роутері, якщо ставили.
6. Якщо колись спрацював Device Owner — практично лише factory reset.

Поки планшет завантажується і ADB живий, `disable-user` майже завжди можна відкотити з комп’ютера. Саме тому інструмент не робить uninstall.

---

## 12. Джерела

- Amazon ADB: https://developer.amazon.com/docs/fire-tablets/connecting-adb-to-device
- Amazon device specs (Fire 7 2022): https://developer.amazon.com/ja/docs/device-specs/ft-device-specifications-fire-models.html
- Fire Toolbox XDA: https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-4.3889604/
- Toolbox Normal vs Exploit: та сама тема, FAQ / changelog 42+
- SYSTEM USER patch: https://xdaforums.com/t/system-user-fire-cube-stick-tv-tablet-ps7704-fireos7-rs8149-fireos8.4759215/
- deBLOATazon (тест KFQUWI 8.3.3.8): https://github.com/neurocosm/deBLOATazon_fire-tablet
- Fire-Tools Debloat.txt: https://github.com/mrhaydendp/Fire-Tools/blob/main/Fire-Tools/Debloat.txt
- HD 8 2022 disable: https://xdaforums.com/t/amazon-fire-hd-8-2022-12th-gen-disabling-system-apps.4526125/
- DNS OTA: https://xdaforums.com/t/block-updates-dns-way-no-root-needed.4397079/page-6
- Fully Kiosk Fire: https://www.fully-kiosk.com/docs/en/faq/fire
- Kiosk Satellite Fire: https://kiosksatellite.com/docs/fire/
- Keyboard package: https://xdaforums.com/t/windows-linux-tool-fire-toolbox-v44-1.3889604/page-535
- Complete Debloat keyboard trap: https://www.makeuseof.com/my-fire-tablet-stopped-crawling-once-i-stripped-out-amazons-apps/
- No OS downgrade: https://www.amazonforum.com/s/question/0D54P00007fU7vVSAS/how-can-i-roll-back-to-previous-os
