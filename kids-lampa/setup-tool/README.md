# Інструмент налаштування Fire 7 з комп’ютера

Крос-платформний Python 3 CLI + ADB. Windows, Linux, macOS. Нічого не видаляє (`pm uninstall` немає): лише `pm disable-user`, тож зміни можна відкотити.

**Не перевірено на живому KFQUWI.** Спочатку `--dry-run`.

## Що вміє

- перевірка підключення, моделі, Fire OS;
- резервна копія списку пакетів;
- debloat-профілі `safe` / `recommended` / `aggressive`;
- повний restore з undo-логу;
- встановлення сторонньої клавіатури (APK даєте ви);
- встановлення `kids-app`, `kids-launcher`, Just Player;
- увімкнення Accessibility-служби лаунчера через ADB;
- push `config.json` на планшет (`/data/local/tmp/kids-lampa-config.json`);
- спроба блокування OTA (disable, інакше suspend) + список DNS-хостів;
- спроба Device Owner з попередженням;
- dry-run і журнал у `logs/`.

Секрети в git не класти. Конфіг тримайте локально.

## Запуск

Потрібні Python 3.8+ і USB-налагодження на планшеті.

Windows:

```bat
fire7-setup.bat
```

Скрипт за потреби завантажить офіційні platform-tools Google. На Windows може знадобитися USB-драйвер Amazon/ADB.

Linux / macOS:

```bash
chmod +x fire7-setup.sh
./fire7-setup.sh
```

Без меню:

```bash
python3 fire7_setup.py --dry-run status
python3 fire7_setup.py list-profiles
python3 fire7_setup.py --dry-run debloat --profile safe --yes
python3 fire7_setup.py debloat --profile recommended
python3 fire7_setup.py restore
python3 fire7_setup.py install --kids-apk ..\android\kids-app\build\outputs\apk\debug\kids-app-debug.apk --launcher-apk ..\android\kids-launcher\build\outputs\apk\debug\kids-launcher-debug.apk --player-apk JustPlayer.apk
python3 fire7_setup.py push-config C:\path\config.json
python3 fire7_setup.py accessibility
python3 fire7_setup.py block-ota
```

## Профілі

| Профіль | Що вимикає | Для кого |
| --- | --- | --- |
| `safe` | Alexa, Prime Video, Music, Photos, Kids+, Shopping, рекламні/метричні пакети | Перший прохід, нічого критичного |
| `recommended` | + Kindle, новини, пошук Amazon, карти, демо | Дитячий планшет без магазину Amazon як основного UI |
| `aggressive` | + Appstore, Silk, хмарний бекап, TTS | Лише після того, як APK уже стоять і Silk більше не потрібен для sideload |

Ніколи не чіпає: Fire Launcher, Settings, System UI, WebView, Files, Device Setup, стокову клавіатуру `com.amazon.redstone`.

На Fire OS **8.3.3.8** частина пакетів protected: disable поверне `blocked`, інструмент іде далі. Деталі й джерела: [../DEBLOAT.md](../DEBLOAT.md).

## Відкат

```bash
python3 fire7_setup.py restore
python3 fire7_setup.py restore --profile aggressive
```

Або вручну: `adb shell pm enable --user 0 <пакет>`. Останній засіб — factory reset (прошивку не відкочує).

## Тести

```bash
python3 -m unittest discover -s tests -v
```
