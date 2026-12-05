"""Public API: referentials readable without an account, off by default, rate limited."""

import pytest

from app.ratelimit import RateLimiter
from conftest import new_client, refresh


def enable_public(env, enabled: bool = True) -> None:
    r = env.put("/api/admin/settings/public_api", json={"enabled": enabled})
    assert r.status_code == 200, r.text


def set_limits(env, **limits) -> None:
    body = {"enabled": True, "public_per_minute": 60, "user_per_minute": 600, **limits}
    r = env.put("/api/admin/settings/ratelimit", json=body)
    assert r.status_code == 200, r.text


def make_countries_public(env) -> None:
    """Marks `countries` as anonymous, in the configuration file, and reloads it."""
    path = env.data_dir.parent / "config" / "refs.yml"
    text = path.read_text(encoding="utf-8")
    text = text.replace("validation: {max_drop_pct: 50}", "validation: {max_drop_pct: 50}\n    anonymous_access: true", 1)
    path.write_text(text, encoding="utf-8")
    r = env.post("/api/system/reload")
    assert r.status_code == 200, r.text


@pytest.fixture(autouse=True)
def _fresh_limits():
    from app.ratelimit import limiter

    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture()
def public(env):
    """Public API enabled, `countries` published and readable without an account."""
    refresh(env, "countries")
    make_countries_public(env)
    enable_public(env)
    return new_client(env)  # no session: a visitor


def test_off_by_default_every_public_route_answers_404(env):
    refresh(env, "countries")
    make_countries_public(env)
    anon = new_client(env)
    for path in ("/api/public/referentials", "/api/public/referentials/countries",
                 "/api/public/referentials/countries/rows", "/api/public/referentials/countries/lookup/FR",
                 "/api/public/referentials/countries/export"):
        assert anon.get(path).status_code == 404, path


def test_only_referentials_marked_anonymous_are_served(public):
    assert [r["id"] for r in public.get("/api/public/referentials").json()] == ["countries"]
    assert public.get("/api/public/referentials/countries").status_code == 200
    # `words` exists, is not marked: unknown to a visitor, like a missing one
    assert public.get("/api/public/referentials/words").status_code == 404
    assert public.get("/api/public/referentials/words/rows").status_code == 404
    assert public.get("/api/public/referentials/nope").status_code == 404


def test_summary_hides_source_and_configuration(public):
    body = public.get("/api/public/referentials/countries").json()
    for hidden in ("source", "source_urls", "config_file", "import_folder", "owner", "owner_team", "options"):
        assert hidden not in body
    assert {c["name"] for c in body["columns"]} >= {"code", "label", "population"}


def test_rows_filters_and_search(public):
    rows = public.get("/api/public/referentials/countries/rows", params={"population__gt": 60000000, "sort": "code"}).json()
    assert [r["code"] for r in rows["rows"]] == ["DE", "FR"]
    assert public.get("/api/public/referentials/countries/rows", params={"q": "Italie"}).json()["rows"][0]["code"] == "IT"


def test_lookup_of_one_value(public):
    rec = public.get("/api/public/referentials/countries/lookup/FR")
    assert rec.status_code == 200
    assert rec.json()["label"] == "France"
    assert public.get("/api/public/referentials/countries/lookup/XX").status_code == 404


def test_export_csv(public):
    r = public.get("/api/public/referentials/countries/export", params={"format": "csv", "limit": 2})
    assert r.status_code == 200
    assert r.text.splitlines()[0].startswith("code,label")
    assert len(r.text.splitlines()) == 3


def test_reveal_is_never_granted_to_a_visitor(public):
    r = public.get("/api/public/referentials/countries/rows", params={"reveal": "true"})
    assert r.status_code == 200  # the parameter is ignored: nothing is personal data here, and nothing is revealed


def test_authenticated_api_still_needs_an_account(public):
    assert public.get("/api/referentials/countries/rows").status_code == 401
    assert public.get("/api/referentials").status_code == 401


def test_confidential_referential_is_refused_even_when_marked(env, public):
    # A confidential referential is refused whatever its marking, here through the in-memory definition
    env.app_.state.service.refs["countries"].confidential = True
    try:
        assert public.get("/api/public/referentials/countries").status_code == 404
        assert public.get("/api/public/referentials").json() == []
    finally:
        env.app_.state.service.refs["countries"].confidential = False


def test_disabling_the_api_cuts_access_at_once(env, public):
    assert public.get("/api/public/referentials/countries").status_code == 200
    enable_public(env, enabled=False)
    assert public.get("/api/public/referentials/countries").status_code == 404


def test_visitors_are_rate_limited_per_address(env, public):
    set_limits(env, public_per_minute=3)
    for _ in range(3):
        assert public.get("/api/public/referentials/countries", headers={"X-Forwarded-For": "203.0.113.7"}).status_code == 200
    blocked = public.get("/api/public/referentials/countries", headers={"X-Forwarded-For": "203.0.113.7"})
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    # Another address has its own budget
    assert public.get("/api/public/referentials/countries", headers={"X-Forwarded-For": "198.51.100.9"}).status_code == 200


def test_the_address_added_by_the_proxy_counts_not_the_one_the_client_sends(env, public):
    # A client changing the first address of X-Forwarded-For must not get a new budget: the last one is the proxy's
    set_limits(env, public_per_minute=2)
    for spoofed in ("10.0.0.1", "10.0.0.2"):
        r = public.get("/api/public/referentials/countries", headers={"X-Forwarded-For": f"{spoofed}, 203.0.113.50"})
        assert r.status_code == 200
    r = public.get("/api/public/referentials/countries", headers={"X-Forwarded-For": "10.0.0.3, 203.0.113.50"})
    assert r.status_code == 429


def test_authenticated_accounts_are_rate_limited_too(env):
    set_limits(env, user_per_minute=5)
    statuses = [env.get("/api/referentials").status_code for _ in range(12)]
    assert 429 in statuses
    assert statuses[0] == 200
    from app.ratelimit import limiter

    limiter.reset()  # the administrator's own call below would otherwise be counted against the exhausted budget
    set_limits(env, enabled=False, user_per_minute=5)
    assert env.get("/api/referentials").status_code == 200


def test_rate_limit_window_slides():
    limiter = RateLimiter()
    assert [limiter.check("k", 2, now=t) for t in (0.0, 1.0)] == [None, None]
    assert limiter.check("k", 2, now=2.0) == pytest.approx(58.0)  # full: 60 s after the first request
    assert limiter.check("k", 2, now=60.5) is None  # the first one left the window
