#!/usr/bin/env python3
"""Build a curated Ukrainian IPTV playlist, EPG, and status report."""

from __future__ import annotations

import argparse
import concurrent.futures
import copy
import gzip
import json
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = Path(__file__).resolve().parent / "config.json"
STATE_PATH = Path(__file__).resolve().parent / "state.json"

NAME_TAG_RE = re.compile(
    r"""
    \s*[\[\(]
    (?:
        \d{3,4}[pi]|hd|sd|fhd|uhd|4k|
        geo-blocked|not\s*24/7|offline
    )
    [\]\)]
    """,
    re.I | re.X,
)
SUBSCRIPTION_MARK_RE = re.compile(r"\s*Ⓢ\s*")
ATTR_RE = re.compile(r'([A-Za-z0-9\-_]+)="([^"]*)"')
NON_ALNUM_RE = re.compile(r"[^0-9a-zа-яіїєґ]+", re.I)
FEED_SUFFIX_RE = re.compile(r"@[^@]+$")
TRANSLIT = str.maketrans(
    {
        "а": "a",
        "б": "b",
        "в": "v",
        "г": "h",
        "ґ": "g",
        "д": "d",
        "е": "e",
        "є": "ie",
        "ж": "zh",
        "з": "z",
        "и": "y",
        "і": "i",
        "ї": "i",
        "й": "i",
        "к": "k",
        "л": "l",
        "м": "m",
        "н": "n",
        "о": "o",
        "п": "p",
        "р": "r",
        "с": "s",
        "т": "t",
        "у": "u",
        "ф": "f",
        "х": "kh",
        "ц": "ts",
        "ч": "ch",
        "ш": "sh",
        "щ": "shch",
        "ь": "",
        "ю": "iu",
        "я": "ia",
        "ы": "y",
        "э": "e",
        "ъ": "",
    }
)

SSL_UNVERIFIED = ssl._create_unverified_context()


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_json(path: Path, default):
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def save_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    tmp.replace(path)


def http_get(url: str, timeout: int, user_agent: str, referrer: str | None = None, max_bytes: int | None = None):
    headers = {"User-Agent": user_agent, "Accept": "*/*"}
    if referrer:
        headers["Referer"] = referrer
    req = urllib.request.Request(url, headers=headers, method="GET")
    last_err = None
    for context in (None, SSL_UNVERIFIED):
        try:
            with urllib.request.urlopen(req, timeout=timeout, context=context) as resp:
                status = getattr(resp, "status", 200)
                data = resp.read() if max_bytes is None else resp.read(max_bytes)
                final_url = resp.geturl()
                content_type = resp.headers.get("Content-Type", "")
                return status, data, final_url, content_type
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            continue
    raise last_err  # type: ignore[misc]


def fetch_bytes(url: str, timeout: int, user_agent: str) -> bytes:
    status, data, _, _ = http_get(url, timeout=timeout, user_agent=user_agent)
    if status >= 400:
        raise RuntimeError(f"HTTP {status} for {url}")
    return data


def decode_text(data: bytes) -> str:
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    for enc in ("utf-8", "utf-8-sig", "cp1251", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", "replace")


def clean_name(name: str) -> str:
    name = SUBSCRIPTION_MARK_RE.sub(" ", name or "")
    name = NAME_TAG_RE.sub(" ", name)
    name = re.sub(r"\s+", " ", name).strip(" -_|")
    return name


def normalize_name(name: str) -> str:
    name = clean_name(name).lower().replace("ё", "е").replace("+", "plus")
    return NON_ALNUM_RE.sub("", name)


def match_key(name: str) -> str:
    return normalize_name(name).translate(TRANSLIT)


def channel_id_base(tvg_id: str) -> str:
    tvg_id = (tvg_id or "").strip()
    return FEED_SUFFIX_RE.sub("", tvg_id)


def parse_attrs(extinf: str) -> dict:
    return {k.lower(): v for k, v in ATTR_RE.findall(extinf)}


def host_of(url: str) -> str:
    try:
        return urllib.parse.urlparse(url).hostname or ""
    except Exception:  # noqa: BLE001
        return ""


def parse_m3u(text: str, source_id: str) -> list[dict]:
    entries = []
    pending = None
    user_agent = ""
    referrer = ""
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith("#EXTINF:"):
            comma = line.rfind(",")
            display = line[comma + 1 :] if comma >= 0 else ""
            attrs = parse_attrs(line)
            pending = {
                "name": display,
                "tvg_id": attrs.get("tvg-id", ""),
                "tvg_name": attrs.get("tvg-name", ""),
                "logo": attrs.get("tvg-logo", ""),
                "group": attrs.get("group-title", ""),
                "country": attrs.get("tvg-country", ""),
                "language": attrs.get("tvg-language", ""),
                "user_agent": attrs.get("user-agent", ""),
                "referrer": attrs.get("referrer", "") or attrs.get("http-referrer", ""),
                "source": source_id,
                "geo_blocked": bool(re.search(r"geo-blocked", display, re.I)),
                "subscription_marked": "Ⓢ" in display or "Ⓢ" in line,
            }
            user_agent = pending["user_agent"]
            referrer = pending["referrer"]
            continue
        if line.startswith("#EXTVLCOPT:"):
            opt = line.split(":", 1)[1]
            if "=" in opt:
                key, value = opt.split("=", 1)
                key = key.strip().lower()
                value = value.strip()
                if key == "http-user-agent":
                    user_agent = value
                    if pending:
                        pending["user_agent"] = value
                elif key in ("http-referrer", "http-referer"):
                    referrer = value
                    if pending:
                        pending["referrer"] = value
            continue
        if line.startswith("#"):
            continue
        if pending is None:
            continue
        pending["url"] = line
        pending["user_agent"] = pending.get("user_agent") or user_agent
        pending["referrer"] = pending.get("referrer") or referrer
        entries.append(pending)
        pending = None
        user_agent = ""
        referrer = ""
    return entries


def looks_like_m3u(data: bytes, content_type: str) -> bool:
    head = data[:64].lstrip()
    return head.startswith(b"#EXTM3U") or "mpegurl" in (content_type or "").lower()


def resolve_url(base: str, ref: str) -> str:
    return urllib.parse.urljoin(base, ref.strip())


def first_media_uri(playlist_text: str) -> str | None:
    for raw in playlist_text.splitlines():
        line = raw.strip()
        if line and not line.startswith("#"):
            return line
    return None


def check_stream(entry: dict, timeout: int, default_ua: str) -> dict:
    url = entry["url"]
    ua = entry.get("user_agent") or default_ua
    referrer = entry.get("referrer") or None
    result = {"ok": False, "status": None, "reason": "", "geo_hint": False}
    try:
        status, data, final_url, content_type = http_get(
            url, timeout=timeout, user_agent=ua, referrer=referrer, max_bytes=256_000
        )
        result["status"] = status
        if status in (401, 403, 451):
            result["geo_hint"] = True
            result["reason"] = f"http_{status}"
            return result
        if status >= 400:
            result["reason"] = f"http_{status}"
            return result
        if not data:
            result["reason"] = "empty"
            return result
        if looks_like_m3u(data, content_type) or url.lower().endswith(".m3u8") or b"#EXTM3U" in data[:200]:
            text = decode_text(data)
            media = first_media_uri(text)
            if not media:
                result["reason"] = "empty_playlist"
                return result
            media_url = resolve_url(final_url or url, media)
            if media.lower().endswith(".m3u8") or "m3u8" in media.lower():
                st2, data2, final2, ct2 = http_get(
                    media_url, timeout=timeout, user_agent=ua, referrer=referrer, max_bytes=256_000
                )
                if st2 in (401, 403, 451):
                    result["geo_hint"] = True
                    result["reason"] = f"variant_http_{st2}"
                    return result
                if st2 >= 400 or not data2:
                    result["reason"] = f"variant_http_{st2}"
                    return result
                text2 = decode_text(data2)
                seg = first_media_uri(text2)
                if not seg:
                    # Some live playlists are valid even if the first fetch is a master without a listed segment yet.
                    if "#EXTINF" in text2 or "#EXT-X-STREAM-INF" in text2:
                        result["ok"] = True
                        result["reason"] = "playlist_ok"
                        return result
                    result["reason"] = "empty_variant"
                    return result
                seg_url = resolve_url(final2 or media_url, seg)
            else:
                seg_url = media_url
            st3, data3, _, _ = http_get(
                seg_url, timeout=timeout, user_agent=ua, referrer=referrer, max_bytes=4096
            )
            if st3 in (401, 403, 451):
                result["geo_hint"] = True
                result["reason"] = f"segment_http_{st3}"
                return result
            if st3 >= 400 or not data3:
                result["reason"] = f"segment_http_{st3}"
                return result
            result["ok"] = True
            result["reason"] = "segment_ok"
            return result
        # Non-HLS: accept if we received media-looking bytes.
        if data[:3] == b"ID3" or data[:1] == b"G" or b"ftyp" in data[:32] or "video" in content_type or "audio" in content_type or "octet-stream" in content_type:
            result["ok"] = True
            result["reason"] = "media_ok"
            return result
        result["ok"] = True
        result["reason"] = "http_ok"
        return result
    except urllib.error.HTTPError as exc:
        result["status"] = exc.code
        result["geo_hint"] = exc.code in (401, 403, 451)
        result["reason"] = f"http_{exc.code}"
        return result
    except Exception as exc:  # noqa: BLE001
        result["reason"] = type(exc).__name__
        return result


class Builder:
    def __init__(self, config: dict, skip_check: bool = False):
        self.config = config
        self.skip_check = skip_check
        self.ua = config.get("user_agent") or "Mozilla/5.0"
        self.timeout = int(config.get("check", {}).get("timeout_sec", 10))
        self.channels_meta = {}
        self.alias_index = {}
        self.logos = {}
        self.tv_logos = {}
        self.source_stats = []

    def fetch_source(self, source: dict) -> list[dict]:
        sid = source["id"]
        try:
            if source["type"] == "m3u_file":
                text = (ROOT / source["path"]).read_text(encoding="utf-8")
            elif source["type"] == "iptv_org_streams":
                payload = json.loads(decode_text(fetch_bytes(source["url"], 40, self.ua)))
                entries = []
                for item in payload:
                    channel = item.get("channel") or ""
                    if not channel.endswith(".ua"):
                        continue
                    labels = [str(x).lower() for x in (item.get("labels") or [])]
                    entries.append(
                        {
                            "name": item.get("title") or channel,
                            "tvg_id": channel,
                            "tvg_name": item.get("title") or "",
                            "logo": "",
                            "group": "",
                            "country": "UA",
                            "language": "",
                            "user_agent": item.get("user_agent") or "",
                            "referrer": item.get("referrer") or "",
                            "source": sid,
                            "url": item.get("url") or "",
                            "geo_blocked": "geo-blocked" in labels or "geo blocked" in labels,
                            "subscription_marked": False,
                        }
                    )
                self.source_stats.append({"id": sid, "ok": True, "entries": len(entries)})
                return entries
            else:
                text = decode_text(fetch_bytes(source["url"], 40, self.ua))
            entries = parse_m3u(text, sid)
            if source.get("ua_only"):
                entries = [e for e in entries if self.is_ukrainian_entry(e)]
            if source.get("skip_subscription_marked"):
                entries = [e for e in entries if not e.get("subscription_marked")]
            if source.get("keep_unreachable"):
                for entry in entries:
                    entry["geo_blocked"] = True
            if source.get("keep_group"):
                for entry in entries:
                    entry["keep_group"] = True
            self.source_stats.append({"id": sid, "ok": True, "entries": len(entries)})
            return entries
        except Exception as exc:  # noqa: BLE001
            self.source_stats.append({"id": sid, "ok": False, "entries": 0, "error": str(exc)})
            print(f"[warn] source {sid} failed: {exc}", file=sys.stderr)
            return []

    def is_ukrainian_entry(self, entry: dict) -> bool:
        cid = channel_id_base(entry.get("tvg_id") or "")
        if cid.endswith(".ua"):
            return True
        country = (entry.get("country") or "").upper()
        if country == "UA":
            return True
        meta = self.channels_meta.get(cid)
        return bool(meta and meta.get("country") == "UA")

    def load_metadata(self) -> None:
        meta_cfg = self.config.get("metadata", {})
        try:
            channels = json.loads(decode_text(fetch_bytes(meta_cfg["channels_json"], 60, self.ua)))
            for item in channels:
                if item.get("country") == "UA" or str(item.get("id", "")).endswith(".ua"):
                    self.channels_meta[item["id"]] = item
                    names = [item.get("id"), item.get("name")] + list(item.get("alt_names") or [])
                    for name in names:
                        for key in {normalize_name(name or ""), match_key(name or "")}:
                            if key and key not in self.alias_index:
                                self.alias_index[key] = item["id"]
            aliases_path = Path(__file__).resolve().parent / "aliases.json"
            extra = load_json(aliases_path, {})
            for alias, cid in extra.items():
                for key in {normalize_name(alias), match_key(alias), alias}:
                    if key:
                        self.alias_index[key] = cid
            print(f"[info] loaded {len(self.channels_meta)} UA channel records")
        except Exception as exc:  # noqa: BLE001
            print(f"[warn] channels.json failed: {exc}", file=sys.stderr)
        try:
            logos = json.loads(decode_text(fetch_bytes(meta_cfg["logos_json"], 60, self.ua)))
            for item in logos:
                channel = item.get("channel")
                if not channel or not str(channel).endswith(".ua"):
                    continue
                if item.get("in_use") is False:
                    continue
                url = item.get("url")
                if url and channel not in self.logos:
                    self.logos[channel] = url
            print(f"[info] loaded {len(self.logos)} UA logos")
        except Exception as exc:  # noqa: BLE001
            print(f"[warn] logos.json failed: {exc}", file=sys.stderr)
        try:
            listing = json.loads(decode_text(fetch_bytes(meta_cfg["tv_logos_api"], 40, self.ua)))
            raw_base = meta_cfg["tv_logos_raw"]
            for item in listing:
                name = item.get("name") or ""
                if name.endswith(".png"):
                    self.tv_logos[name[:-4]] = raw_base + name
            print(f"[info] loaded {len(self.tv_logos)} tv-logo files")
        except Exception as exc:  # noqa: BLE001
            print(f"[warn] tv-logos listing failed: {exc}", file=sys.stderr)

    def canonical_id(self, entry: dict) -> str:
        raw_id = channel_id_base(entry.get("tvg_id") or "")
        if raw_id in self.channels_meta:
            return raw_id
        for candidate in (
            entry.get("tvg_name"),
            entry.get("name"),
            raw_id,
        ):
            for key in (candidate or "", normalize_name(candidate or ""), match_key(candidate or "")):
                if key and key in self.alias_index:
                    return self.alias_index[key]
        return raw_id

    def is_allowed_channel(self, entry: dict, cid: str) -> bool:
        if cid.endswith(".ua") or cid in self.channels_meta:
            return True
        meta = self.channels_meta.get(cid)
        if meta and meta.get("country") == "UA":
            return True
        # Keep well-known Ukraine-facing services that iptv-org lists under UA playlists.
        if cid in {"CurrentTimeTV.cz", "MusicBoxPolska.pl"}:
            return True
        if entry.get("source") in {"official-static", "extra-ua"}:
            return True
        return False

    def excluded(self, entry: dict) -> bool:
        cid = self.canonical_id(entry) or channel_id_base(entry.get("tvg_id") or "")
        name = clean_name(entry.get("name") or entry.get("tvg_name") or "")
        blob = f"{cid} {name}".lower()
        if not self.is_allowed_channel(entry, cid):
            return True
        if cid in self.config.get("exclude_tvg_ids", []):
            return True
        if cid.endswith(".ru"):
            return True
        meta = self.channels_meta.get(cid)
        if meta and meta.get("is_nsfw"):
            return True
        if meta and meta.get("closed"):
            return True
        for pat in self.config.get("exclude_name_patterns", []):
            if pat.lower() in blob:
                return True
        for pat in self.config.get("exclude_premium_patterns", []):
            if pat.lower() in blob:
                return True
        host = host_of(entry.get("url") or "")
        if host in self.config.get("blocked_hosts", []):
            return True
        url = entry.get("url") or ""
        if not url.startswith(("http://", "https://")):
            return True
        return False

    def logo_for(self, cid: str, name: str, current: str) -> str:
        if current:
            return current
        if cid and cid in self.logos:
            return self.logos[cid]
        slug = re.sub(r"[^a-z0-9]+", "-", (name or cid).lower()).strip("-")
        for candidate in (
            f"{slug}-ua",
            slug.replace("plus", "plus"),
            slug,
        ):
            if candidate in self.tv_logos:
                return self.tv_logos[candidate]
        # fuzzy: any tv-logo whose slug is contained in the channel slug
        for key, url in self.tv_logos.items():
            if slug and (slug in key or key.replace("-ua", "") in slug):
                return url
        return ""

    def category_for(self, cid: str, name: str, group: str) -> str:
        if group in {
            "Новини",
            "Регіональні",
            "Загальні",
            "Дитячі",
            "Музика",
            "Спорт",
            "Кіно",
            "Розважальні",
            "Релігійні",
            "Стиль життя",
        }:
            return group
        meta = self.channels_meta.get(cid) or {}
        cats = [str(c).lower() for c in (meta.get("categories") or [])]
        mapping = self.config.get("category_map", {})
        for cat in cats:
            if cat in mapping:
                mapped = mapping[cat]
                if mapped != "Загальні":
                    return mapped
        blob = f"{name} {group} {cid}".lower()
        for pat in self.config.get("regional_name_patterns", []):
            if pat.lower() in blob:
                return "Регіональні"
        if group:
            g = group.lower()
            if g in mapping:
                return mapping[g]
            for key, value in mapping.items():
                if key in g:
                    return value
        if cats:
            return mapping.get(cats[0], "Загальні")
        return "Загальні"

    def preferred_name(self, cid: str, raw_name: str) -> str:
        meta = self.channels_meta.get(cid) or {}
        alt = meta.get("alt_names") or []
        for candidate in alt:
            if re.search(r"[А-Яа-яІіЇїЄєҐґ]", candidate or ""):
                return clean_name(candidate)
        if meta.get("name"):
            # Keep a cleaned source name if it is already Ukrainian, else use metadata name.
            cleaned = clean_name(raw_name)
            if re.search(r"[А-Яа-яІіЇїЄєҐґ]", cleaned):
                return cleaned
            return clean_name(meta["name"])
        return clean_name(raw_name) or cid or "Канал"

    def merge_entries(self, entries: list[dict]) -> dict:
        channels = {}
        url_seen = set()
        for entry in entries:
            if self.excluded(entry):
                continue
            url = entry["url"].strip()
            if url in url_seen:
                # Still attach the URL to the same channel if we already know it.
                pass
            cid = self.canonical_id(entry)
            name = self.preferred_name(cid, entry.get("name") or entry.get("tvg_name") or "")
            key = cid or normalize_name(name)
            if not key:
                continue
            channel = channels.get(key)
            if channel is None:
                channel = {
                    "key": key,
                    "tvg_id": cid or key,
                    "name": name,
                    "logo": "",
                    "group": "",
                    "streams": [],
                }
                channels[key] = channel
            if not channel["name"] or (
                re.search(r"[А-Яа-яІіЇїЄєҐґ]", name) and not re.search(r"[А-Яа-яІіЇїЄєҐґ]", channel["name"])
            ):
                channel["name"] = name
            logo = self.logo_for(cid, channel["name"], entry.get("logo") or "")
            if logo and not channel["logo"]:
                channel["logo"] = logo
            group = self.category_for(cid, channel["name"], entry.get("group") or "")
            if entry.get("keep_group") and entry.get("group"):
                channel["group"] = entry["group"]
            elif group and (not channel["group"] or channel["group"] == "Загальні"):
                channel["group"] = group
            existing_urls = {s["url"] for s in channel["streams"]}
            if url not in existing_urls:
                channel["streams"].append(
                    {
                        "url": url,
                        "user_agent": entry.get("user_agent") or "",
                        "referrer": entry.get("referrer") or "",
                        "geo_blocked": bool(entry.get("geo_blocked")),
                        "source": entry.get("source"),
                    }
                )
            else:
                for stream in channel["streams"]:
                    if stream["url"] != url:
                        continue
                    if entry.get("geo_blocked"):
                        stream["geo_blocked"] = True
                    if entry.get("source") == "extra-ua":
                        stream["source"] = "extra-ua"
            url_seen.add(url)
        # Second pass: merge leftover keys that share a normalized name.
        by_name = {}
        merged = {}
        for key, channel in channels.items():
            nkey = match_key(channel["name"]) or normalize_name(channel["name"])
            if nkey and nkey in by_name:
                target = merged[by_name[nkey]]
                existing = {s["url"] for s in target["streams"]}
                for stream in channel["streams"]:
                    if stream["url"] not in existing:
                        target["streams"].append(stream)
                if not target["logo"] and channel["logo"]:
                    target["logo"] = channel["logo"]
                if (not target["tvg_id"] or target["tvg_id"] == target["key"]) and channel["tvg_id"]:
                    target["tvg_id"] = channel["tvg_id"]
                continue
            merged[key] = channel
            if nkey:
                by_name[nkey] = key
        return merged

    def apply_checks(self, channels: dict, state: dict) -> dict:
        streams_state = state.setdefault("streams", {})
        threshold = int(self.config.get("check", {}).get("fail_threshold", 3))
        jobs = []
        for channel in channels.values():
            for stream in channel["streams"]:
                jobs.append(stream)
        print(f"[info] checking {len(jobs)} streams")
        results = {}
        if self.skip_check:
            for stream in jobs:
                results[stream["url"]] = {"ok": True, "reason": "skipped", "geo_hint": False}
        else:
            workers = int(self.config.get("check", {}).get("concurrency", 20))
            with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
                future_map = {
                    pool.submit(check_stream, stream, self.timeout, self.ua): stream["url"] for stream in jobs
                }
                done = 0
                for fut in concurrent.futures.as_completed(future_map):
                    url = future_map[fut]
                    try:
                        results[url] = fut.result()
                    except Exception as exc:  # noqa: BLE001
                        results[url] = {"ok": False, "reason": str(exc), "geo_hint": False}
                    done += 1
                    if done % 25 == 0 or done == len(jobs):
                        print(f"[info] checked {done}/{len(jobs)}")

        now = utc_now()
        for stream in jobs:
            url = stream["url"]
            check = results.get(url) or {"ok": False, "reason": "missing", "geo_hint": False}
            rec = streams_state.get(url) or {"fails": 0, "ok": False}
            if check.get("ok"):
                rec["fails"] = 0
                rec["ok"] = True
                rec["last_ok"] = now
                rec["reason"] = check.get("reason")
            else:
                rec["fails"] = int(rec.get("fails") or 0) + 1
                rec["ok"] = False
                rec["last_fail"] = now
                rec["reason"] = check.get("reason")
            rec["geo_hint"] = bool(check.get("geo_hint") or stream.get("geo_blocked"))
            rec["last_check"] = now
            streams_state[url] = rec
            stream["check_ok"] = bool(check.get("ok"))
            stream["fails"] = rec["fails"]
            stream["keep"] = bool(check.get("ok")) or rec["fails"] < threshold
            stream["geo_hint"] = rec["geo_hint"]
        # Drop stale state for URLs we no longer see, but keep them for a while.
        live_urls = {s["url"] for s in jobs}
        for url in list(streams_state):
            if url not in live_urls:
                rec = streams_state[url]
                rec["unseen"] = int(rec.get("unseen") or 0) + 1
                if rec["unseen"] > 14:
                    del streams_state[url]
            else:
                streams_state[url]["unseen"] = 0
        state["updated_at"] = now
        return results

    def select_outputs(self, channels: dict) -> tuple[list[dict], list[dict]]:
        max_fallbacks = int(self.config.get("check", {}).get("max_fallbacks", 2))
        working = []
        full = []
        for channel in channels.values():
            streams = channel["streams"]
            ok_streams = [s for s in streams if s.get("check_ok")]
            ok_streams.sort(key=lambda s: 0 if s.get("source") == "extra-ua" else 1)
            keep_streams = [s for s in streams if s.get("keep")]
            geo_streams = [s for s in streams if s.get("geo_hint") or s.get("geo_blocked")]
            if ok_streams:
                chosen = ok_streams[: max_fallbacks + 1]
                for stream in ok_streams:
                    if stream.get("source") == "extra-ua" and stream not in chosen:
                        chosen.append(stream)
                working.append({**channel, "streams": chosen, "status": "working"})
            if keep_streams or geo_streams:
                pool = ok_streams + [s for s in keep_streams if s not in ok_streams] + [
                    s for s in geo_streams if s not in ok_streams and s not in keep_streams
                ]
                # unique preserve order
                seen = set()
                uniq = []
                for stream in pool:
                    if stream["url"] in seen:
                        continue
                    seen.add(stream["url"])
                    uniq.append(stream)
                if uniq:
                    chosen = uniq[: max_fallbacks + 1]
                    for stream in uniq:
                        if stream.get("source") == "extra-ua" and stream not in chosen:
                            chosen.append(stream)
                    status = "working" if ok_streams else ("geo" if geo_streams else "unstable")
                    full.append({**channel, "streams": chosen, "status": status})
        working.sort(key=lambda c: (c.get("group") or "", c.get("name") or ""))
        full.sort(key=lambda c: (c.get("group") or "", c.get("name") or ""))
        return working, full

    def write_m3u(self, path: Path, channels: list[dict], title: str, include_fallbacks: bool = False) -> int:
        epg_url = self.config["epg_public_url"]
        lines = [
            f'#EXTM3U url-tvg="{epg_url}" x-tvg-url="{epg_url}"',
            f"# {title}",
            f"# Updated: {utc_now()}",
        ]
        count = 0
        for channel in channels:
            streams = channel["streams"]
            if not streams:
                continue
            # One primary URL per channel so Lampa does not list duplicates.
            stream = streams[0]
            attrs = [
                f'tvg-id="{channel["tvg_id"]}"',
                f'tvg-name="{channel["name"]}"',
            ]
            if channel.get("logo"):
                attrs.append(f'tvg-logo="{channel["logo"]}"')
            if channel.get("group"):
                attrs.append(f'group-title="{channel["group"]}"')
            if stream.get("user_agent"):
                attrs.append(f'user-agent="{stream["user_agent"]}"')
            lines.append(f'#EXTINF:-1 {" ".join(attrs)},{channel["name"]}')
            if stream.get("user_agent"):
                lines.append(f'#EXTVLCOPT:http-user-agent={stream["user_agent"]}')
            if stream.get("referrer"):
                lines.append(f'#EXTVLCOPT:http-referrer={stream["referrer"]}')
            lines.append(stream["url"])
            count += 1
            if not include_fallbacks:
                continue
            # Extra fallbacks as additional entries with the same tvg-id.
            for extra in streams[1:]:
                extra_name = f'{channel["name"]} (резерв)'
                extra_attrs = [
                    f'tvg-id="{channel["tvg_id"]}"',
                    f'tvg-name="{channel["name"]}"',
                ]
                if channel.get("logo"):
                    extra_attrs.append(f'tvg-logo="{channel["logo"]}"')
                if channel.get("group"):
                    extra_attrs.append(f'group-title="{channel["group"]}"')
                lines.append(f'#EXTINF:-1 {" ".join(extra_attrs)},{extra_name}')
                if extra.get("user_agent"):
                    lines.append(f'#EXTVLCOPT:http-user-agent={extra["user_agent"]}')
                if extra.get("referrer"):
                    lines.append(f'#EXTVLCOPT:http-referrer={extra["referrer"]}')
                lines.append(extra["url"])
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return count

    def build_epg(self, channels: list[dict], out_path: Path) -> dict:
        wanted = {c["tvg_id"]: c for c in channels if c.get("tvg_id")}
        mapping = {}  # playlist tvg-id -> source channel id
        source_for = {}
        parsed_sources = []

        for source in self.config.get("epg_sources", []):
            try:
                raw = fetch_bytes(source["url"], 90, self.ua)
                xml_bytes = gzip.decompress(raw) if raw[:2] == b"\x1f\x8b" else raw
                parsed_sources.append((source, xml_bytes))
                print(f"[info] downloaded EPG {source['id']} ({len(xml_bytes)} bytes)")
            except Exception as exc:  # noqa: BLE001
                print(f"[warn] EPG {source['id']} failed: {exc}", file=sys.stderr)

        # Build name index from each source, first source wins.
        indexes = []
        for source, xml_bytes in parsed_sources:
            index = self.index_epg_channels(xml_bytes)
            indexes.append((source, xml_bytes, index))

        manual = self.config.get("epg_map", {})
        for tvg_id, channel in wanted.items():
            candidates = []
            meta = self.channels_meta.get(tvg_id) or {}
            names = [channel["name"], meta.get("name") or ""] + list(meta.get("alt_names") or [])
            names = [n for n in names if n]
            if tvg_id in manual:
                candidates.extend(manual[tvg_id])
            for source, _, index in indexes:
                for cand in candidates:
                    if cand in index["by_id"]:
                        mapping[tvg_id] = cand
                        source_for[tvg_id] = source["id"]
                        break
                if tvg_id in mapping:
                    break
                for name in names:
                    hit = None
                    for nkey in (normalize_name(name), match_key(name)):
                        hit = index["by_name"].get(nkey)
                        if hit:
                            break
                    if hit:
                        mapping[tvg_id] = hit
                        source_for[tvg_id] = source["id"]
                        break
                if tvg_id in mapping:
                    break

        # Write compact XMLTV with rewritten ids.
        tv = ET.Element("tv", {"generator-info-name": "lampa-plugins-ua-iptv"})
        written_channels = set()
        programmes = 0
        reverse = defaultdict(list)
        for tvg_id, src_id in mapping.items():
            reverse[(source_for[tvg_id], src_id)].append(tvg_id)

        for source, xml_bytes, index in indexes:
            needed_src_ids = {src for (sid, src) in reverse if sid == source["id"]}
            if not needed_src_ids:
                continue
            for event, elem in ET.iterparse(BytesIO(xml_bytes), events=("end",)):
                if elem.tag == "channel":
                    src_id = elem.get("id")
                    if src_id in needed_src_ids:
                        for tvg_id in reverse[(source["id"], src_id)]:
                            if tvg_id in written_channels:
                                continue
                            ch = ET.SubElement(tv, "channel", {"id": tvg_id})
                            display = wanted[tvg_id]["name"]
                            dn = ET.SubElement(ch, "display-name")
                            dn.text = display
                            if wanted[tvg_id].get("logo"):
                                icon = ET.SubElement(ch, "icon", {"src": wanted[tvg_id]["logo"]})
                            written_channels.add(tvg_id)
                    elem.clear()
                elif elem.tag == "programme":
                    src_id = elem.get("channel")
                    if src_id in needed_src_ids:
                        for tvg_id in reverse[(source["id"], src_id)]:
                            prog = ET.SubElement(tv, "programme", dict(elem.attrib))
                            prog.set("channel", tvg_id)
                            for child in list(elem):
                                prog.append(copy.deepcopy(child))
                            programmes += 1
                    elem.clear()

        xml_body = ET.tostring(tv, encoding="utf-8", xml_declaration=True)
        with gzip.open(out_path, "wb") as fh:
            fh.write(xml_body)
        stats = {
            "mapped_channels": len(mapping),
            "playlist_channels": len(wanted),
            "programmes": programmes,
            "sources_ok": [s["id"] for s, _ in parsed_sources],
        }
        print(f"[info] EPG mapped {stats['mapped_channels']}/{stats['playlist_channels']} channels, {programmes} programmes")
        return stats

    def index_epg_channels(self, xml_bytes: bytes) -> dict:
        by_id = {}
        by_name = {}
        prefer_ua = []
        other = []
        for event, elem in ET.iterparse(BytesIO(xml_bytes), events=("end",)):
            if elem.tag != "channel":
                if elem.tag == "programme":
                    elem.clear()
                continue
            cid = elem.get("id") or ""
            names = [cid] + [((n.text or "").strip()) for n in elem.findall("display-name")]
            rec = {"id": cid, "names": names}
            if "[UA-UA]" in cid or any("[UA]" in n or "[UA-UA]" in n for n in names):
                prefer_ua.append(rec)
            else:
                other.append(rec)
            elem.clear()
        for rec in prefer_ua + other:
            by_id[rec["id"]] = rec
            for name in rec["names"]:
                for nkey in {normalize_name(name), match_key(name)}:
                    if nkey and nkey not in by_name:
                        by_name[nkey] = rec["id"]
        return {"by_id": by_id, "by_name": by_name}

    def write_status(self, path: Path, working: list[dict], full: list[dict], epg_stats: dict, stream_total: int, stream_ok: int) -> None:
        lines = [
            "UA IPTV status",
            f"Updated: {utc_now()}",
            f"Working channels: {len(working)}",
            f"Full channels (incl. geo-blocked / unstable): {len(full)}",
            f"Streams checked: {stream_total}",
            f"Streams working: {stream_ok}",
            f"EPG mapped channels: {epg_stats.get('mapped_channels', 0)} / {epg_stats.get('playlist_channels', 0)}",
            f"EPG programmes: {epg_stats.get('programmes', 0)}",
            "",
            "Sources:",
        ]
        for item in self.source_stats:
            if item.get("ok"):
                lines.append(f"- {item['id']}: {item['entries']} entries")
            else:
                lines.append(f"- {item['id']}: FAILED ({item.get('error', '')})")
        lines += [
            "",
            f"Playlist: {self.config['public_base_url']}/ua.m3u",
            f"Full playlist: {self.config['public_base_url']}/ua-full.m3u",
            f"EPG: {self.config['epg_public_url']}",
        ]
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-check", action="store_true")
    parser.add_argument("--config", default=str(CONFIG_PATH))
    args = parser.parse_args()

    config = load_json(Path(args.config), {})
    state = load_json(STATE_PATH, {"streams": {}})
    builder = Builder(config, skip_check=args.skip_check)
    builder.load_metadata()

    entries = []
    for source in config.get("sources", []):
        if not source.get("enabled", True):
            continue
        got = builder.fetch_source(source)
        print(f"[info] {source['id']}: {len(got)} entries")
        entries.extend(got)

    channels = builder.merge_entries(entries)
    print(f"[info] unique channels after filter/dedupe: {len(channels)}")
    builder.apply_checks(channels, state)
    working, full = builder.select_outputs(channels)

    ua_count = builder.write_m3u(ROOT / "ua.m3u", working, "Ukrainian IPTV — working streams")
    full_count = builder.write_m3u(
        ROOT / "ua-full.m3u",
        full,
        "Ukrainian IPTV — working + geo-blocked/unstable",
        include_fallbacks=True,
    )
    epg_stats = builder.build_epg(working or full, ROOT / "epg.xml.gz")

    stream_total = sum(len(c["streams"]) for c in channels.values())
    stream_ok = sum(1 for c in channels.values() for s in c["streams"] if s.get("check_ok"))
    builder.write_status(ROOT / "ua-status.txt", working, full, epg_stats, stream_total, stream_ok)
    save_json(STATE_PATH, state)
    save_json(
        ROOT / "ua-status.json",
        {
            "updated_at": utc_now(),
            "working_channels": ua_count,
            "full_channels": full_count,
            "unique_channels": len(channels),
            "streams_checked": stream_total,
            "streams_working": stream_ok,
            "epg": epg_stats,
            "sources": builder.source_stats,
        },
    )
    print(
        f"[done] working={ua_count} full={full_count} unique={len(channels)} "
        f"streams_ok={stream_ok}/{stream_total}"
    )
    if ua_count < 10:
        print("[error] too few working channels", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
