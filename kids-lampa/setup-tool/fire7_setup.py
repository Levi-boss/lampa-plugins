#!/usr/bin/env python3
"""Fire 7 kids setup tool. Uses ADB. disable-user, never uninstall. Dry-run supported."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROFILES_PATH = ROOT / "profiles.json"
LOG_DIR = ROOT / "logs"
BACKUP_DIR = ROOT / "backups"
VERSION = "0.2.0"

KIDS_APP = "com.leviboss.kidslampa"
KIDS_LAUNCHER = "com.leviboss.kidslauncher"
GUARD = "com.leviboss.kidslauncher/com.leviboss.kidslauncher.GuardService"
ADMIN = "com.leviboss.kidslauncher/.AdminReceiver"
JUST_PLAYER = "com.brouken.player"
CONFIG_REMOTE = "/data/local/tmp/kids-lampa-config.json"


def load_profiles():
    with PROFILES_PATH.open(encoding="utf-8") as f:
        return json.load(f)


def profile_packages(data, name):
    order = ["safe", "recommended", "aggressive"]
    if name not in order:
        raise SystemExit("Unknown profile: %s (safe|recommended|aggressive)" % name)
    out = []
    seen = set()
    never = set(data["never_disable"])
    for tier in order:
        for item in data["profiles"][tier]:
            pkg = item["pkg"]
            if pkg in never or pkg in seen:
                continue
            seen.add(pkg)
            out.append(item)
        if tier == name:
            break
    return out


class Logger:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        self._fh = path.open("a", encoding="utf-8")

    def log(self, msg: str):
        line = "%s %s" % (datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), msg)
        print(msg)
        self._fh.write(line + "\n")
        self._fh.flush()

    def close(self):
        self._fh.close()


class Adb:
    def __init__(self, adb_path: str, serial: str | None, dry_run: bool, logger: Logger):
        self.adb_path = adb_path
        self.serial = serial
        self.dry_run = dry_run
        self.logger = logger

    def _base(self):
        cmd = [self.adb_path]
        if self.serial:
            cmd += ["-s", self.serial]
        return cmd

    def run(self, args, timeout=60, mutate=False):
        cmd = self._base() + args
        self.logger.log(("DRY " if (self.dry_run and mutate) else "") + " ".join(cmd))
        if self.dry_run and mutate:
            return 0, "", ""
        try:
            p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
            out = (p.stdout or "").replace("\r", "")
            err = (p.stderr or "").replace("\r", "")
            if out.strip():
                self.logger.log(out.strip()[:2000])
            if err.strip():
                self.logger.log("stderr: " + err.strip()[:1000])
            return p.returncode, out, err
        except FileNotFoundError:
            raise SystemExit("adb not found: %s" % self.adb_path)
        except subprocess.TimeoutExpired:
            return 1, "", "timeout"

    def shell(self, command: str, mutate=False, timeout=60):
        return self.run(["shell", command], timeout=timeout, mutate=mutate)


def find_adb(explicit: str | None) -> str:
    if explicit:
        return explicit
    env = os.environ.get("ADB")
    if env:
        return env
    local = ROOT / "platform-tools" / ("adb.exe" if os.name == "nt" else "adb")
    if local.exists():
        return str(local)
    found = shutil.which("adb")
    if found:
        return found
    raise SystemExit(
        "adb not found. Install platform-tools or run fire7-setup.bat / fire7-setup.sh first."
    )


def pick_device(adb: Adb) -> str:
    code, out, err = adb.run(["devices"])
    lines = []
    for line in out.splitlines():
        parts = line.split()
        if len(parts) >= 2 and parts[0] != "List":
            lines.append((parts[0], parts[1]))
    if adb.serial:
        lines = [x for x in lines if x[0] == adb.serial]
    if not lines:
        raise SystemExit("No device. Enable USB debugging and accept the prompt on the tablet.")
    if len(lines) > 1:
        raise SystemExit("More than one device. Pass --serial.")
    serial, state = lines[0]
    if state == "unauthorized":
        raise SystemExit("Tablet unauthorized. Unlock it and tap Allow USB debugging.")
    if state != "device":
        raise SystemExit("Device state is %s" % state)
    adb.serial = serial
    return serial


def getprop(adb: Adb, key: str) -> str:
    _, out, _ = adb.shell("getprop %s" % key)
    return out.strip().splitlines()[0] if out.strip() else ""


def cmd_status(adb: Adb, data):
    pick_device(adb)
    model = getprop(adb, "ro.product.model")
    fireos = getprop(adb, "ro.build.version.name") or getprop(adb, "ro.build.version.release")
    manufacturer = getprop(adb, "ro.product.manufacturer")
    print("Device: %s %s  serial=%s" % (manufacturer, model, adb.serial))
    print("Fire OS / Android: %s / %s" % (fireos, getprop(adb, "ro.build.version.release")))
    if model and model != "KFQUWI":
        print("WARNING: expected KFQUWI (Fire 7 2022). Continuing anyway.")
    _, disabled, _ = adb.shell("pm list packages -d")
    print("Disabled packages: %d" % len([l for l in disabled.splitlines() if l.strip()]))
    _, acc, _ = adb.shell("settings get secure enabled_accessibility_services")
    print("Accessibility: %s" % (acc.strip() or "(none)"))
    _, owners, _ = adb.shell("dpm list-owners")
    print("Device owners:\n%s" % (owners.strip() or "(none / command unavailable)"))


def cmd_backup(adb: Adb):
    pick_device(adb)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    path = BACKUP_DIR / ("packages-%s-%s.txt" % (adb.serial, stamp))
    _, allp, _ = adb.shell("pm list packages")
    _, disp, _ = adb.shell("pm list packages -d")
    _, en, _ = adb.shell("pm list packages -e")
    text = "# backup %s\n# serial %s\n\n## all\n%s\n## disabled\n%s\n## enabled\n%s\n" % (
        stamp, adb.serial, allp, disp, en
    )
    if adb.dry_run:
        adb.logger.log("DRY would write %s" % path)
        return path
    path.write_text(text, encoding="utf-8")
    adb.logger.log("Wrote %s" % path)
    return path


def undo_path(serial: str) -> Path:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    return BACKUP_DIR / ("undo-%s.log" % serial)


def append_undo(serial: str, line: str, dry: bool):
    if dry:
        return
    with undo_path(serial).open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def disable_pkg(adb: Adb, pkg: str) -> str:
    code, out, err = adb.shell("pm disable-user --user 0 %s" % pkg, mutate=True)
    text = (out + " " + err).lower()
    if adb.dry_run:
        return "would"
    if "protected" in text or "cannot disable" in text:
        return "blocked"
    if "new state: disabled" in text or "already disabled" in text or code == 0:
        append_undo(adb.serial, "enable %s" % pkg, False)
        return "ok"
    if "unknown package" in text or "not installed" in text:
        return "missing"
    return "fail"


def cmd_debloat(adb: Adb, data, profile: str, yes: bool):
    pick_device(adb)
    pkgs = profile_packages(data, profile)
    print("Profile %s: %d packages. Method: pm disable-user (reversible)." % (profile, len(pkgs)))
    if not yes and not adb.dry_run:
        ans = input("Type YES to continue: ").strip()
        if ans != "YES":
            raise SystemExit("Cancelled.")
    cmd_backup(adb)
    stats = {"ok": 0, "blocked": 0, "missing": 0, "fail": 0, "would": 0}
    for item in pkgs:
        result = disable_pkg(adb, item["pkg"])
        stats[result] = stats.get(result, 0) + 1
        adb.logger.log("[%s] %s (%s)" % (result, item["pkg"], item.get("name", "")))
    print("Done:", stats)
    print("Undo log:", undo_path(adb.serial))


def cmd_restore(adb: Adb, log_file: str | None, profile: str | None, data):
    pick_device(adb)
    lines = []
    if log_file:
        lines = Path(log_file).read_text(encoding="utf-8").splitlines()
    elif undo_path(adb.serial).exists():
        lines = undo_path(adb.serial).read_text(encoding="utf-8").splitlines()
    elif profile:
        lines = ["enable %s" % i["pkg"] for i in profile_packages(data, profile)]
    else:
        raise SystemExit("Nothing to restore. Pass --log or --profile, or run debloat first.")
    for line in reversed(lines):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if parts[0] == "enable" and len(parts) >= 2:
            adb.shell("pm enable --user 0 %s" % parts[1], mutate=True)
        elif parts[0] == "unsuspend" and len(parts) >= 2:
            adb.shell("pm unsuspend --user 0 %s" % parts[1], mutate=True)
        elif parts[0] == "keyboard":
            adb.shell("pm enable --user 0 %s" % data["keyboard_package"], mutate=True)
    print("Restore finished.")


def cmd_keyboard(adb: Adb, data, apk: str | None, disable_stock: bool):
    pick_device(adb)
    if apk:
        if not Path(apk).is_file():
            raise SystemExit("Keyboard APK not found: %s" % apk)
        adb.run(["install", "-r", apk], mutate=True, timeout=120)
        print("Installed keyboard APK. Enable it in Settings > Keyboard before disabling Fire Keyboard.")
    if disable_stock:
        print("WARNING: disable stock keyboard only after a replacement is installed AND selected.")
        result = disable_pkg(adb, data["keyboard_package"])
        adb.logger.log("keyboard disable: %s" % result)
        if result == "ok":
            append_undo(adb.serial, "keyboard", adb.dry_run)


def cmd_install(adb: Adb, kids: str | None, launcher: str | None, player: str | None):
    pick_device(adb)
    for label, path in (("kids-app", kids), ("kids-launcher", launcher), ("player", player)):
        if not path:
            continue
        if not Path(path).is_file():
            raise SystemExit("%s APK not found: %s" % (label, path))
        adb.run(["install", "-r", path], mutate=True, timeout=180)
        adb.logger.log("installed %s" % label)


def cmd_accessibility(adb: Adb):
    pick_device(adb)
    adb.shell("pm grant %s android.permission.WRITE_SECURE_SETTINGS" % KIDS_LAUNCHER, mutate=True)
    adb.shell("settings put secure enabled_accessibility_services %s" % GUARD, mutate=True)
    adb.shell("settings put secure accessibility_enabled 1", mutate=True)
    print("Tried to enable GuardService. Confirm on the tablet: Settings > Accessibility.")
    print("On some Fire OS 8 builds the Accessibility page is blank; ADB is the workaround.")


def cmd_push_config(adb: Adb, config_path: str):
    pick_device(adb)
    path = Path(config_path)
    if not path.is_file():
        raise SystemExit("Config not found: %s" % config_path)
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise SystemExit("Config must be a JSON object")
    adb.run(["push", str(path), CONFIG_REMOTE], mutate=True)
    adb.shell("chmod 644 %s" % CONFIG_REMOTE, mutate=True)
    web = str(raw.get("uk_web_url") or "")
    if web.startswith("http"):
        adb.shell(
            "am start -n %s/.MainActivity --es url %s" % (KIDS_APP, web),
            mutate=True,
        )
    print("Pushed config to %s. Restart the kids app so it reloads the file." % CONFIG_REMOTE)


def cmd_block_ota(adb: Adb, data):
    pick_device(adb)
    print("Trying disable-user, then suspend. On 8.3.3.8 disable is often refused (protected).")
    print("Suspend is NOT a verified full block. Also block DNS on the router:")
    for host in data["ota_dns_hosts"]:
        print("  ", host)
    for pkg in data["ota_packages"]:
        result = disable_pkg(adb, pkg)
        adb.logger.log("ota disable %s -> %s" % (pkg, result))
        if result == "blocked" or result == "fail":
            adb.shell("pm suspend --user 0 %s" % pkg, mutate=True)
            append_undo(adb.serial, "unsuspend %s" % pkg, adb.dry_run)
            adb.shell("cmd appops set %s RUN_ANY_IN_BACKGROUND ignore" % pkg, mutate=True)


def cmd_device_owner(adb: Adb, yes: bool):
    pick_device(adb)
    print("WARNING: Device Owner on Fire OS almost always fails:")
    print("  'user already has a profile owner' (Amazon Parental Controls).")
    print("If it succeeds, removal usually needs a factory reset.")
    if not yes and not adb.dry_run:
        ans = input("Type YES to attempt dpm set-device-owner: ").strip()
        if ans != "YES":
            raise SystemExit("Cancelled.")
    code, out, err = adb.shell("dpm set-device-owner %s" % ADMIN, mutate=True)
    print(out or err)
    adb.shell("dpm list-owners")


def cmd_locksettings(adb: Adb):
    pick_device(adb)
    print("Fire OS 8 may keep a swipe lock screen. Optional:")
    adb.shell("locksettings set-disabled true", mutate=True)
    print("Reboot the tablet after this command.")


def interactive(adb: Adb, data):
    menu = """
Fire 7 kids setup  v%s
1 status
2 backup package list
3 debloat safe
4 debloat recommended
5 debloat aggressive
6 restore last undo log
7 install APKs (asks paths)
8 enable launcher accessibility
9 push config.json
10 block OTA (best effort)
11 try Device Owner (warns)
12 disable lock screen (optional)
0 exit
""" % VERSION
    while True:
        print(menu)
        choice = input("> ").strip()
        try:
            if choice == "1":
                cmd_status(adb, data)
            elif choice == "2":
                cmd_backup(adb)
            elif choice == "3":
                cmd_debloat(adb, data, "safe", False)
            elif choice == "4":
                cmd_debloat(adb, data, "recommended", False)
            elif choice == "5":
                cmd_debloat(adb, data, "aggressive", False)
            elif choice == "6":
                cmd_restore(adb, None, None, data)
            elif choice == "7":
                kids = input("kids-app apk path: ").strip() or None
                launcher = input("kids-launcher apk path: ").strip() or None
                player = input("Just Player apk path (optional): ").strip() or None
                cmd_install(adb, kids, launcher, player)
            elif choice == "8":
                cmd_accessibility(adb)
            elif choice == "9":
                cfg = input("config.json path: ").strip()
                cmd_push_config(adb, cfg)
            elif choice == "10":
                cmd_block_ota(adb, data)
            elif choice == "11":
                cmd_device_owner(adb, False)
            elif choice == "12":
                cmd_locksettings(adb)
            elif choice == "0":
                return
            else:
                print("Unknown choice")
        except SystemExit as e:
            print(e)


def build_parser():
    p = argparse.ArgumentParser(description="Fire 7 kids tablet setup (ADB)")
    p.add_argument("--adb", help="Path to adb")
    p.add_argument("--serial", help="Device serial")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--yes", action="store_true")
    sub = p.add_subparsers(dest="cmd")
    sub.add_parser("menu")
    sub.add_parser("status")
    sub.add_parser("backup")
    d = sub.add_parser("debloat")
    d.add_argument("--profile", default="safe", choices=["safe", "recommended", "aggressive"])
    r = sub.add_parser("restore")
    r.add_argument("--log")
    r.add_argument("--profile", choices=["safe", "recommended", "aggressive"])
    k = sub.add_parser("keyboard")
    k.add_argument("--apk")
    k.add_argument("--disable-stock", action="store_true")
    i = sub.add_parser("install")
    i.add_argument("--kids-apk")
    i.add_argument("--launcher-apk")
    i.add_argument("--player-apk")
    sub.add_parser("accessibility")
    c = sub.add_parser("push-config")
    c.add_argument("config")
    sub.add_parser("block-ota")
    sub.add_parser("device-owner")
    sub.add_parser("locksettings")
    sub.add_parser("list-profiles")
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    data = load_profiles()
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_path = LOG_DIR / ("setup-%s.log" % datetime.now().strftime("%Y%m%d-%H%M%S"))
    logger = Logger(log_path)
    logger.log("fire7_setup %s dry_run=%s" % (VERSION, args.dry_run))
    try:
        if args.cmd == "list-profiles":
            for name in ("safe", "recommended", "aggressive"):
                print("== %s ==" % name)
                for item in profile_packages(data, name):
                    flag = " [protected on 8.3.3.8]" if item.get("protected_8338") else ""
                    print("  %s  %s%s" % (item["pkg"], item["name"], flag))
            return 0
        adb_path = find_adb(args.adb) if args.cmd not in (None, "menu") or True else "adb"
        # menu also needs adb except list-profiles
        try:
            adb_path = find_adb(args.adb)
        except SystemExit:
            if args.dry_run:
                adb_path = args.adb or "adb"
            else:
                raise
        adb = Adb(adb_path, args.serial, args.dry_run, logger)
        cmd = args.cmd or "menu"
        if cmd == "menu":
            interactive(adb, data)
        elif cmd == "status":
            cmd_status(adb, data)
        elif cmd == "backup":
            cmd_backup(adb)
        elif cmd == "debloat":
            cmd_debloat(adb, data, args.profile, args.yes)
        elif cmd == "restore":
            cmd_restore(adb, args.log, args.profile, data)
        elif cmd == "keyboard":
            cmd_keyboard(adb, data, args.apk, args.disable_stock)
        elif cmd == "install":
            cmd_install(adb, args.kids_apk, args.launcher_apk, args.player_apk)
        elif cmd == "accessibility":
            cmd_accessibility(adb)
        elif cmd == "push-config":
            cmd_push_config(adb, args.config)
        elif cmd == "block-ota":
            cmd_block_ota(adb, data)
        elif cmd == "device-owner":
            cmd_device_owner(adb, args.yes)
        elif cmd == "locksettings":
            cmd_locksettings(adb)
        logger.log("log file %s" % log_path)
        return 0
    finally:
        logger.close()


if __name__ == "__main__":
    sys.exit(main())
