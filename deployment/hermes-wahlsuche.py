import argparse
import json
import re
from pathlib import Path
from time import time_ns
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None


opener = build_opener(NoRedirect)
default_engine = "yahoo"
hosts = {"x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"}
post_path = re.compile(r"/([A-Za-z0-9_]{1,15})/status/([1-9]\d{0,19})/?", re.ASCII)
x_epoch_ms = 1288834974657
day_ms = 24 * 60 * 60 * 1000
queries = (
    'site:x.com "29N" "elecciones generales" España',
    'site:x.com/interiorgob "elecciones" "participación"',
    'site:x.com elecciones generales "Castelldefels" OR "Sant Just Desvern" OR "Cornellà de Llobregat" 29N',
)


def search_results(search_url, engine, query):
    params = urlencode({
        "q": query, "engines": engine, "format": "json", "language": "es-ES", "time_range": "day",
    })
    request = Request(f"{search_url.rstrip('/')}/search?{params}", headers={"Accept": "application/json"})
    with opener.open(request, timeout=30) as response:
        payload = json.loads(response.read(1024 * 1024))
    if not isinstance(payload.get("results"), list):
        raise ValueError("SearXNG hat keine gültigen Suchergebnisse geliefert")
    if any(failed[0] == engine for failed in payload.get("unresponsive_engines", []) if failed):
        raise RuntimeError(f"Suche über SearXNG ({engine}) fehlgeschlagen")
    return payload["results"]


def collect_posts(search_url, engine):
    now = time_ns() // 1_000_000
    posts = {}
    for query in queries:
        for result in search_results(search_url, engine, query):
            if engine not in result.get("engines", []) and result.get("engine") != engine:
                continue
            try:
                url = urlsplit(result.get("url", ""))
            except (TypeError, ValueError):
                continue
            match = post_path.fullmatch(url.path)
            if url.scheme != "https" or url.netloc.lower() not in hosts or not match:
                continue
            account, post_id = match.groups()
            published = (int(post_id) >> 22) + x_epoch_ms
            if not now - day_ms <= published <= now:
                continue
            title = " ".join((result.get("content") or result.get("title") or "").split())[:400]
            if title and post_id not in posts:
                posts[post_id] = {"url": f"https://x.com/{account}/status/{post_id}", "title": title}
    newest = sorted(posts, key=int, reverse=True)[:30]
    return [posts[post_id] for post_id in newest]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--search-only", action="store_true", help="Suchen, ohne den Feed zu aktualisieren")
    args = parser.parse_args()
    settings = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
    engine = settings.get("search_engine", default_engine)
    if not isinstance(engine, str) or not re.fullmatch(r"[a-z0-9][a-z0-9 ._-]*", engine):
        raise ValueError("Ungültige Such-Engine für SearXNG")
    if args.search_only:
        posts = collect_posts(settings["search_url"], engine)
        print(f"SearXNG ({engine}): {len(posts)} aktuelle Treffer mit direktem X-Link.")
        return
    token = settings["token"]
    if not isinstance(token, str) or not re.fullmatch("[a-f0-9]{64}", token):
        raise ValueError("Ungültiger Token für die Wahlseite")
    destination = urlsplit(settings["destination"])
    if destination.scheme != "https" or not destination.hostname or destination.username is not None:
        raise ValueError("Die Wahlseite muss über HTTPS erreichbar sein")
    posts = collect_posts(settings["search_url"], engine)
    request = Request(destination.geturl(), method="POST", data=json.dumps({"items": posts}).encode(), headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json",
    })
    with opener.open(request, timeout=15) as response:
        if response.status != 204:
            raise RuntimeError(f"Wahlseite hat die Aktualisierung nicht bestätigt (HTTP {response.status})")
    print(f"Wahlseite aktualisiert: {len(posts)} Treffer mit direktem X-Link über SearXNG ({engine}).")


if __name__ == "__main__":
    main()
