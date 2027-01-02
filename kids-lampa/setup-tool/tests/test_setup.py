#!/usr/bin/env python3
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import fire7_setup as s  # noqa: E402


class ProfileTests(unittest.TestCase):
    def setUp(self):
        self.data = s.load_profiles()

    def test_profiles_grow(self):
        safe = {i["pkg"] for i in s.profile_packages(self.data, "safe")}
        rec = {i["pkg"] for i in s.profile_packages(self.data, "recommended")}
        agg = {i["pkg"] for i in s.profile_packages(self.data, "aggressive")}
        self.assertTrue(safe < rec < agg)

    def test_never_disable_critical(self):
        never = set(self.data["never_disable"])
        for required in (
            "com.amazon.firelauncher",
            "com.android.settings",
            "com.amazon.webview.chromium",
            "com.amazon.redstone",
            "com.amazon.kindle.otter.oobe",
        ):
            self.assertIn(required, never)
        for name in ("safe", "recommended", "aggressive"):
            pkgs = {i["pkg"] for i in s.profile_packages(self.data, name)}
            self.assertFalse(pkgs & never)

    def test_unknown_profile(self):
        with self.assertRaises(SystemExit):
            s.profile_packages(self.data, "complete")


class DryRunTests(unittest.TestCase):
    def test_dry_run_does_not_call_adb_mutate(self):
        logger = s.Logger(ROOT / "logs" / "test-dry.log")
        adb = s.Adb("adb", "SERIAL", True, logger)
        with patch("subprocess.run") as run:
            code, out, err = adb.shell("pm disable-user --user 0 com.amazon.avod", mutate=True)
            self.assertEqual(code, 0)
            run.assert_not_called()
        logger.close()

    def test_list_profiles_cli(self):
        rc = s.main(["list-profiles"])
        self.assertEqual(rc, 0)


class JsonTests(unittest.TestCase):
    def test_profiles_json_valid(self):
        raw = json.loads((ROOT / "profiles.json").read_text(encoding="utf-8"))
        self.assertIn("safe", raw["profiles"])
        self.assertTrue(raw["ota_dns_hosts"])


if __name__ == "__main__":
    unittest.main()
