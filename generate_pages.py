#!/usr/bin/env python3
"""
Генератор 28 статических SEO-страниц моделей для REVARO Cars (cars/<groupId>.html)
и обновление sitemap.xml с главной, vesta.html и всеми страницами моделей.
Запуск: python3 -B REVARO-Cars/generate_pages.py
"""
import html
import json
import subprocess
from datetime import datetime
from pathlib import Path

SITE = Path(__file__).resolve().parent
OUT_DIR = SITE / "cars"
BASE_URL = "https://celowww.github.io/revaro"


def load_data() -> dict:
    raw = subprocess.check_output(
        [
            "node",
            "-e",
            "const fs=require('fs'),vm=require('vm');const c={window:{}};vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8'),c);console.log(JSON.stringify(c.window.REVARO_DATA));",
            str(SITE / "data/cars.js"),
        ],
        text=True,
    )
    return json.loads(raw)


def fmt_rub(n: int | float | None) -> str:
    if not n:
        return "—"
    return f"{int(round(n)):,}".replace(",", " ") + " ₽"


def yearly_estimate(v: dict) -> int | None:
    own = v.get("ownership") or {}
    if own.get("unavailable"):
        return None
    cons = own.get("consumption") or 0
    fp = own.get("fuelPrice") or 0
    fuel = (15000 / 100.0) * cons * fp
    service = own.get("serviceYear") or 0
    tax = own.get("taxYear") or 0
    osago = own.get("osago") or 0
    return int(round(fuel + service + tax + osago))


def iso_date(ru_date: str) -> str:
    try:
        return datetime.strptime(ru_date.strip(), "%d.%m.%Y").strftime("%Y-%m-%d")
    except Exception:
        return "2026-12-25"


def render_model_page(g: dict, updated: str, all_groups: list[dict]) -> str:
    gid = g["groupId"]
    name = html.escape(g["name"])
    gens = g.get("generations", [])
    variants = [v for gen in gens for v in gen.get("variants", [])]
    prices = [v["priceNum"] for v in variants if v.get("priceNum")]
    min_price = min(prices) if prices else 0
    max_price = max(prices) if prices else 0
    first_var = variants[0] if variants else {}
    cover_rel = g.get("cover") or first_var.get("cover") or "assets/revaro-og.jpg"
    cover_src = f"../{cover_rel}"
    og_img = f"{BASE_URL}/{cover_rel}"
    canonical = f"{BASE_URL}/cars/{gid}.html"
    lead_note = next((gen.get("genNote") for gen in gens if gen.get("genNote")), "")
    lead_note_esc = html.escape(lead_note or f"Актуальные цены, поколения и расходы на владение {g['name']} в России.")

    price_range_str = (
        f"от {fmt_rub(min_price)}" if min_price == max_price else f"{fmt_rub(min_price)} — {fmt_rub(max_price)}"
    ) if min_price else "уточняется"

    desc = (
        f"{g['name']} в России на {updated}: {len(variants)} версий, цены {price_range_str}, "
        f"поколения, расход топлива, налог и ТО. Сравнение и калькулятор владения REVARO."
    )

    ld = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": g["name"],
        "description": desc,
        "image": og_img,
        "url": canonical,
        "brand": {"@type": "Brand", "name": g["name"].split()[0]},
        "offers": {
            "@type": "AggregateOffer",
            "priceCurrency": "RUB",
            "lowPrice": min_price or None,
            "highPrice": max_price or None,
            "offerCount": len(variants),
            "url": canonical,
        },
    }
    if not min_price:
        del ld["offers"]["lowPrice"]
        del ld["offers"]["highPrice"]

    rows = []
    for gen in gens:
        gen_short = html.escape(gen.get("genShort", ""))
        years = html.escape(gen.get("years", ""))
        for v in gen.get("variants", []):
            tab = html.escape(v.get("tabLabel") or v.get("trim") or "")
            engine = html.escape(v.get("engine", "—"))
            kpp = html.escape(v.get("kpp", "—"))
            drive = html.escape(v.get("drive", "—"))
            price = html.escape(v.get("priceText", "—"))
            market = html.escape(v.get("marketLabel", ""))
            own = v.get("ownership") or {}
            yr = yearly_estimate(v)
            yr_txt = f"{fmt_rub(yr)} / год" if yr else "—"
            fuel_txt = (
                f"{own.get('fuelType', '')} · {own.get('consumption', '—')} л/100 км"
                if own and not own.get("unavailable")
                else "Нет оценки"
            )
            tax_txt = fmt_rub(own.get("taxYear")) if own and not own.get("unavailable") else "—"
            vid = html.escape(v["id"])
            rows.append(
                f"""<tr>
                  <td><strong>{tab}</strong><div class="sub">{gen_short} · {years}</div></td>
                  <td>{engine}<div class="sub">{kpp} · {drive}</div></td>
                  <td class="num"><strong class="price">{price}</strong><div class="sub">{market}</div></td>
                  <td>{html.escape(fuel_txt)}<div class="sub">Налог Москва: {tax_txt}</div></td>
                  <td class="num">{yr_txt}<div class="sub">15 000 км, без КАСКО</div></td>
                  <td><a class="row-link" href="../?car={vid}">Открыть</a></td>
                </tr>"""
            )

    rival = next((og for og in all_groups if og["groupId"] != gid and abs((og.get("generations", [{}])[0].get("variants", [{}])[0].get("priceNum") or 0) - min_price) < max(min_price * 0.35, 1000000)), None)
    rival_id = rival["generations"][0]["variants"][0]["id"] if rival else None
    first_id = html.escape(first_var.get("id", gid))
    battle_btn = (
        f'<a class="btn" href="../?battle={first_id}%7C{html.escape(rival_id)}#compare">Баттл с {html.escape(rival["name"])}</a>'
        if rival_id
        else '<a class="btn" href="../#compare">Сравнить в Баттле</a>'
    )

    related = [og for og in all_groups if og["groupId"] != gid][:6]
    related_html = "".join(
        f'<a class="rel" href="{html.escape(og["groupId"])}.html"><strong>{html.escape(og["name"])}</strong><span>{len([v for ge in og.get("generations",[]) for v in ge.get("variants",[])])} верс.</span></a>'
        for og in related
    )

    return f"""<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'none'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://yzmmgttnmxmwmgezhmwl.supabase.co; img-src 'self' data:" />
  <meta name="theme-color" content="#050608" />
  <title>{name} — цены в РФ ({updated}), поколения и расходы · REVARO</title>
  <meta name="description" content="{html.escape(desc)}" />
  <link rel="canonical" href="{canonical}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="{canonical}" />
  <meta property="og:title" content="{name} — цены и расходы в РФ · REVARO" />
  <meta property="og:description" content="{html.escape(desc)}" />
  <meta property="og:image" content="{html.escape(og_img)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png?v=8" />
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
  <style>
    :root{{color-scheme:dark;--bg:#050608;--panel:#0e1017;--line:#ffffff18;--text:#f5f7fb;--muted:#9aa3b2;--accent:#f59e0b}}
    *{{box-sizing:border-box}}
    body{{margin:0;background:radial-gradient(ellipse at 70% 0%,#f59e0b16,transparent 50%),var(--bg);color:var(--text);font:15px/1.55 Inter,-apple-system,BlinkMacSystemFont,sans-serif}}
    a{{color:inherit;text-decoration:none}}
    header{{border-bottom:1px solid var(--line);background:#050608d9;backdrop-filter:blur(12px);position:sticky;top:0;z-index:10}}
    .wrap{{width:min(1120px,100% - 32px);margin:0 auto}}
    .top{{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px}}
    .brand{{font-weight:800;letter-spacing:.04em;display:flex;align-items:center;gap:8px}}
    .brand b{{color:var(--accent)}}
    .nav{{display:flex;gap:14px;font-size:14px;color:var(--muted)}}
    .nav a:hover{{color:#fff}}
    main{{padding:28px 0 64px}}
    .crumb{{font-size:13px;color:var(--muted);margin-bottom:16px}}
    .crumb a:hover{{color:#fff}}
    .hero{{display:grid;grid-template-columns:1.1fr .9fr;gap:24px;align-items:center;padding:24px;border:1px solid var(--line);border-radius:24px;background:var(--panel)}}
    .eyebrow{{font:600 12px ui-monospace,SFMono-Regular,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}}
    h1{{margin:10px 0 8px;font-size:clamp(28px,4.5vw,44px);line-height:1.1;letter-spacing:-.03em}}
    .lead{{margin:0 0 18px;color:var(--muted);font-size:15.5px}}
    .price-big{{font-size:clamp(22px,3vw,30px);font-weight:800;color:#fff;margin-bottom:18px}}
    .price-big small{{display:block;font-size:12px;font-weight:500;color:var(--muted);margin-top:2px}}
    .hero-img{{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px;background:#090b10}}
    .actions{{display:flex;flex-wrap:wrap;gap:10px}}
    .btn{{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid var(--line);font-weight:600;font-size:14px;background:#ffffff08}}
    .btn.primary{{background:var(--accent);border-color:var(--accent);color:#0b0c0e}}
    .btn:hover{{border-color:var(--accent)}}
    h2{{margin:34px 0 14px;font-size:22px;letter-spacing:-.02em}}
    .tbl-wrap{{overflow-x:auto;border:1px solid var(--line);border-radius:18px;background:var(--panel)}}
    table{{width:100%;border-collapse:collapse;min-width:680px;font-size:14px}}
    th,td{{padding:14px 16px;border-bottom:1px solid #ffffff10;text-align:left;vertical-align:top}}
    th{{font:600 11px ui-monospace,SFMono-Regular,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);background:#ffffff05}}
    tr:last-child td{{border-bottom:0}}
    .sub{{color:var(--muted);font-size:12.5px;margin-top:3px}}
    .price{{color:#fff;white-space:nowrap}}
    .num{{white-space:nowrap}}
    .row-link{{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid #f59e0b55;color:var(--accent);font-size:13px;font-weight:600}}
    .row-link:hover{{background:#f59e0b1a}}
    .note{{margin-top:16px;padding:16px 18px;border-radius:14px;border:1px solid var(--line);background:#ffffff05;font-size:13.5px;color:var(--muted)}}
    .rel-grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}}
    .rel{{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-radius:14px;border:1px solid var(--line);background:var(--panel);font-size:14px}}
    .rel span{{color:var(--muted);font-size:12.5px}}
    .rel:hover{{border-color:var(--accent)}}
    footer{{border-top:1px solid var(--line);padding:24px 0;color:var(--muted);font-size:13px}}
    .foot{{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}}
    @media(max-width:820px){{
      .hero{{grid-template-columns:1fr;padding:18px}}
      .rel-grid{{grid-template-columns:1fr 1fr}}
      .nav{{gap:10px;font-size:13px}}
    }}
    @media(max-width:520px){{.rel-grid{{grid-template-columns:1fr}}}}
  </style>
  <script defer src="../track.js?v=1" data-site="revaro"></script>
</head>
<body>
  <header>
    <div class="wrap top">
      <a class="brand" href="../">REVARO <b>РФ</b></a>
      <nav class="nav" aria-label="Разделы">
        <a href="../#catalog">Каталог</a>
        <a href="../#compare">Баттл</a>
        <a href="../#calculator">Калькулятор</a>
      </nav>
    </div>
  </header>
  <main class="wrap">
    <div class="crumb"><a href="../">База цен REVARO</a> / {name}</div>
    <section class="hero">
      <div>
        <div class="eyebrow">Срез цен РФ · {updated}</div>
        <h1>{name}</h1>
        <p class="lead">{lead_note_esc}</p>
        <div class="price-big">{price_range_str}<small>{len(gens)} поколений · {len(variants)} модификаций в базе</small></div>
        <div class="actions">
          <a class="btn primary" href="../?car={first_id}">Открыть в каталоге</a>
          <a class="btn" href="../?calc={first_id}#calculator">Рассчитать владение</a>
          {battle_btn}
        </div>
      </div>
      <img class="hero-img" src="{html.escape(cover_src)}" alt="{name}" width="720" height="405" />
    </section>

    <h2>Комплектации, цены и расходы</h2>
    <div class="tbl-wrap">
      <table>
        <thead>
          <tr>
            <th>Версия / поколение</th>
            <th>Мотор и привод</th>
            <th>Ориентир цены</th>
            <th>Топливо и налог</th>
            <th>Содержание</th>
            <th>Карточка</th>
          </tr>
        </thead>
        <tbody>
          {"".join(rows)}
        </tbody>
      </table>
    </div>

    <p class="note">
      Цены и расходы актуальны на {updated} и не являются публичной офертой (ст. 437 ГК РФ).
      Для точного расчёта с кредитом, КАСКО и своим пробегом используй <a href="../?calc={first_id}#calculator" style="color:var(--accent)">калькулятор REVARO</a>.
      Больше разборов — в Telegram <a href="https://t.me/revarocars" style="color:var(--accent)">@revarocars</a>.
    </p>

    <h2>Другие модели в базе</h2>
    <div class="rel-grid">{related_html}</div>
  </main>
  <footer>
    <div class="wrap foot">
      <span>© 2026 REVARO · База цен авто РФ</span>
      <span><a href="../">Каталог</a> · <a href="https://celowww.github.io/revaro-ai/">REVARO AI</a> · <a href="https://celowww.github.io/portfolio/">Портфолио</a></span>
    </div>
  </footer>
</body>
</html>
"""


def main():
    data = load_data()
    updated = data.get("updated", "25.12.2026")
    lastmod = iso_date(updated)
    groups = data.get("groups", [])
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    urls = [
        (f"{BASE_URL}/", lastmod),
        (f"{BASE_URL}/vesta.html", lastmod),
    ]
    for g in groups:
        out_file = OUT_DIR / f"{g['groupId']}.html"
        out_file.write_text(render_model_page(g, updated, groups), encoding="utf-8")
        urls.append((f"{BASE_URL}/cars/{g['groupId']}.html", lastmod))

    sitemap_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for loc, lm in urls:
        sitemap_lines.append("  <url>")
        sitemap_lines.append(f"    <loc>{html.escape(loc)}</loc>")
        sitemap_lines.append(f"    <lastmod>{lm}</lastmod>")
        sitemap_lines.append("  </url>")
    sitemap_lines.append("</urlset>")
    (SITE / "sitemap.xml").write_text("\n".join(sitemap_lines) + "\n", encoding="utf-8")

    print(f"Generated {len(groups)} model pages in {OUT_DIR} and updated sitemap.xml ({len(urls)} URLs).")


if __name__ == "__main__":
    main()
