#!/usr/bin/env python3
"""
Генератор актуального PDF-каталога REVARO из data/cars.js через headless Chrome.
Создаёт assets/REVARO-2026-12-25.pdf и превью assets/dec-preview.jpg (первая страница).
"""
import html
import json
import subprocess
import tempfile
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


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


def build_html(data: dict, tmp_dir: Path) -> str:
    updated = html.escape(data.get("updated", "25.12.2026"))
    groups = data.get("groups", [])
    total_pages = len(groups) + 1  # 1 page per model + final summary page
    md = data.get("marketDefaults", {})
    fuels = md.get("fuelPrices", {})

    pages_html = []
    for idx, g in enumerate(groups, 1):
        name = html.escape(g["name"])
        gens = g.get("generations", [])
        lead_note = ""
        for gen in gens:
            if gen.get("genNote"):
                lead_note = gen["genNote"]
                break
        lead_note = html.escape(lead_note or "Актуальные версии и ориентиры цен в России")
        cover_path = (SITE / g.get("cover", "")).resolve()
        cover_uri = ""
        if cover_path.exists():
            jpg_copy = tmp_dir / f"{g['groupId']}.jpg"
            im_c = Image.open(cover_path).convert("RGB")
            im_c.thumbnail((720, 405), Image.Resampling.LANCZOS)
            im_c.save(jpg_copy, "JPEG", quality=78, optimize=True)
            cover_uri = jpg_copy.as_uri()

        rows = []
        for gen in gens:
            gen_short = html.escape(gen.get("genShort", ""))
            gen_years = html.escape(gen.get("years", ""))
            for v in gen.get("variants", []):
                tab = html.escape(v.get("tabLabel") or v.get("trim") or "")
                engine = html.escape(v.get("engine", ""))
                kpp = html.escape(v.get("kpp", ""))
                drive = html.escape(v.get("drive", ""))
                price = html.escape(v.get("priceText", ""))
                market = html.escape(v.get("marketLabel", ""))
                alt = ""
                if v.get("altPriceText"):
                    lbl = html.escape(v.get("altPriceLabel", ""))
                    alt_t = html.escape(v.get("altPriceText", ""))
                    alt = f'<div class="sub">{lbl + ": " if lbl else ""}{alt_t}</div>'
                date = html.escape(v.get("date", updated))
                if v.get("source"):
                    src_label = html.escape(v.get("sourceLabel") or "Источник")
                    src_url = html.escape(v["source"])
                    src_cell = f'<a href="{src_url}">{src_label}</a><div class="sub">{date}</div>'
                else:
                    src_cell = f'<span>REVARO</span><div class="sub">{date}</div>'
                rows.append(
                    f"""<tr>
                      <td><strong>{tab}</strong><div class="sub">{gen_short} · {gen_years}</div></td>
                      <td>{engine}<div class="sub">{kpp} · {drive}</div></td>
                      <td><strong class="price">{price}</strong><div class="sub">{market}</div>{alt}</td>
                      <td class="src">{src_cell}</td>
                    </tr>"""
                )

        rows_html = "\n".join(rows)
        img_tag = f'<img src="{cover_uri}" alt="{name}">' if cover_uri else ""
        pages_html.append(
            f"""<section class="page">
              <header class="hdr">
                <div class="hdr-left">
                  <span class="logo">REVARO</span>
                  <span class="hdr-meta">КАТАЛОГ &nbsp;/&nbsp; {updated}</span>
                </div>
                <span class="page-pill">{idx:02d} / {total_pages:02d}</span>
              </header>

              <div class="hero-card">
                <div class="hero-left">
                  <div class="kicker">ЦЕНЫ В РОССИИ</div>
                  <h1>{name}</h1>
                  <p>{lead_note}</p>
                </div>
                <div class="hero-img">{img_tag}</div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th style="width:24%">Версия</th>
                    <th style="width:28%">Двигатель и трансмиссия</th>
                    <th style="width:28%">Цена и условия</th>
                    <th style="width:20%">Источник</th>
                  </tr>
                </thead>
                <tbody>{rows_html}</tbody>
              </table>

              <footer class="ftr">
                Цены указаны в рублях на дату в строке. Ссылки на источники кликабельны. Значения REVARO — ориентиры из редакционной базы; для акций и трейд-ин действуют условия продавца. Фото и ИИ-иллюстрации могут отличаться от комплектаций.
              </footer>
            </section>"""
        )

    # Final summary page
    cbr = md.get("cbrKeyRate", 14)
    rate = md.get("avgCreditRate", 20)
    ai92 = f"{fuels.get('АИ-92', 72.55):.2f}".replace(".", ",")
    ai95 = f"{fuels.get('АИ-95', 78.93):.2f}".replace(".", ",")
    ai100 = f"{fuels.get('АИ-100', 105.45):.2f}".replace(".", ",")
    pages_html.append(
        f"""<section class="page">
          <header class="hdr">
            <div class="hdr-left">
              <span class="logo">REVARO</span>
              <span class="hdr-meta">СВОДКА И ССЫЛКИ &nbsp;/&nbsp; {updated}</span>
            </div>
            <span class="page-pill">{total_pages:02d} / {total_pages:02d}</span>
          </header>

          <div class="summary-hero">
            <div class="kicker">ОРИЕНТИРЫ РЫНКА РФ · ДЕКАБРЬ 2026</div>
            <h1>{data['modelCount']} моделей · {data['generationCount']} поколений · {data['count']} версий</h1>
            <p>Актуальный оффлайн-снимок базы цен REVARO. Полная интерактивная версия с фильтром по ежемесячному платежу, сравнением лоб в лоб и калькулятором владения доступна на сайте.</p>
          </div>

          <div class="stats-grid">
            <div class="stat-box">
              <div class="stat-lbl">Ключевая ставка ЦБ РФ</div>
              <div class="stat-val">{cbr}%</div>
              <div class="sub">с 18.12.2026 · базовая ставка расчёта {rate}%</div>
            </div>
            <div class="stat-box">
              <div class="stat-lbl">Средние цены топлива (Росстат)</div>
              <div class="stat-val fuel-row">АИ-92: {ai92} ₽ · АИ-95: {ai95} ₽ · АИ-100: {ai100} ₽</div>
              <div class="sub">срез от 21.12.2026 (АИ-100 по категории АИ-98+)</div>
            </div>
          </div>

          <div class="links-card">
            <h2>Интерактивные инструменты и каналы REVARO</h2>
            <ul>
              <li><strong>Онлайн-каталог и калькулятор:</strong> <a href="https://celowww.github.io/revaro/">celowww.github.io/revaro</a></li>
              <li><strong>Главный канал с разборами:</strong> <a href="https://t.me/revarocars">t.me/revarocars</a></li>
              <li><strong>PDF-гид: 12 правил без переплат:</strong> <a href="https://t.me/revaropub_bot?start=guide_rf2026">t.me/revaropub_bot</a></li>
              <li><strong>YouTube Shorts 60 FPS:</strong> <a href="https://www.youtube.com/@revarocars/shorts">youtube.com/@revarocars</a></li>
              <li><strong>Instagram Reels и карусели:</strong> <a href="https://www.instagram.com/revaro.cars/">instagram.com/revaro.cars</a></li>
              <li><strong>REVARO AI:</strong> <a href="https://celowww.github.io/revaro-ai/">celowww.github.io/revaro-ai</a></li>
            </ul>
          </div>

          <footer class="ftr">
            © 2026 REVARO · Не является публичной офертой (ст. 437 ГК РФ). Срез актуализирован {updated}.
          </footer>
        </section>"""
    )

    body = "\n".join(pages_html)
    return f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>REVARO · Цены в России ({updated})</title>
<style>
  @page {{ size: A4 portrait; margin: 0; }}
  * {{ box-sizing: border-box; }}
  html, body {{ margin: 0; padding: 0; background: #080c12; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Inter, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
  .page {{
    width: 210mm;
    height: 297mm;
    padding: 13mm 14mm 12mm;
    display: flex;
    flex-direction: column;
    page-break-after: always;
    break-after: page;
    position: relative;
    background: radial-gradient(ellipse 70% 42% at 8% 0%, #162436 0%, #080c12 62%), radial-gradient(ellipse 55% 38% at 95% 100%, #261b10 0%, #080c12 60%), #080c12;
  }}
  .page:last-child {{ page-break-after: auto; break-after: auto; }}
  .hdr {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 7mm;
  }}
  .hdr-left {{ display: flex; align-items: baseline; gap: 14px; }}
  .logo {{ font-size: 20pt; font-weight: 900; font-style: italic; letter-spacing: -0.04em; color: #f8fafc; }}
  .hdr-meta {{ font-size: 8.5pt; font-weight: 700; letter-spacing: 0.1em; color: #94a3b8; }}
  .page-pill {{
    background: rgba(245, 158, 11, 0.16);
    color: #fcd34d;
    border: 1px solid rgba(245, 158, 11, 0.35);
    border-radius: 999px;
    padding: 4px 12px;
    font-size: 8.5pt;
    font-weight: 800;
    letter-spacing: 0.08em;
  }}
  .hero-card, .summary-hero {{
    background: linear-gradient(125deg, #131c2b 0%, #0e141f 100%);
    color: #fff;
    border: 1px solid #243044;
    border-radius: 16px;
    overflow: hidden;
    display: flex;
    min-height: 54mm;
    margin-bottom: 6mm;
  }}
  .summary-hero {{ display: block; padding: 12mm; min-height: auto; }}
  .hero-left {{
    width: 50%;
    padding: 10mm 9mm;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }}
  .hero-img {{ width: 50%; background: #070b12; overflow: hidden; }}
  .hero-img img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
  .kicker {{ font-size: 7.5pt; font-weight: 700; letter-spacing: 0.16em; color: #fbbf24; margin-bottom: 6px; }}
  h1 {{ margin: 0 0 8px; font-size: 22pt; line-height: 1.08; letter-spacing: -0.03em; font-weight: 800; color: #ffffff; }}
  .hero-left p, .summary-hero p {{ margin: 0; font-size: 9.2pt; line-height: 1.48; color: #cbd5e1; }}
  table {{ width: 100%; border-collapse: collapse; table-layout: fixed; background: #0e141e; border-radius: 12px; overflow: hidden; border: 1px solid #1f2a3c; }}
  thead th {{
    background: #161f2f;
    color: #e2e8f0;
    font-size: 8.2pt;
    font-weight: 700;
    text-align: left;
    padding: 8px 10px;
    border-bottom: 1.5px solid #2a374e;
  }}
  tbody td {{
    padding: 6.5px 9px;
    font-size: 8.3pt;
    line-height: 1.32;
    color: #e2e8f0;
    border-bottom: 1px solid #1c2636;
    vertical-align: top;
    word-wrap: break-word;
  }}
  tbody tr:last-child td {{ border-bottom: none; }}
  .price {{ font-size: 9pt; color: #fcd34d; }}
  .sub {{ font-size: 7.4pt; color: #94a3b8; margin-top: 2px; }}
  .src a {{ color: #fbbf24; text-decoration: underline; text-decoration-color: rgba(251, 191, 36, 0.45); }}
  .stats-grid {{ display: grid; grid-template-columns: 1fr 1.6fr; gap: 5mm; margin-bottom: 6mm; }}
  .stat-box {{ border: 1px solid #243044; background: #101723; border-radius: 12px; padding: 6mm; }}
  .stat-lbl {{ font-size: 8pt; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; font-weight: 700; margin-bottom: 4px; }}
  .stat-val {{ font-size: 20pt; font-weight: 800; color: #fcd34d; }}
  .stat-val.fuel-row {{ font-size: 10.5pt; line-height: 1.5; color: #f8fafc; }}
  .links-card {{ border: 1px solid #243044; background: #101723; border-radius: 14px; padding: 7mm 8mm; }}
  .links-card h2 {{ margin: 0 0 10px; font-size: 13pt; color: #f8fafc; }}
  .links-card ul {{ margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 9.5pt; color: #cbd5e1; }}
  .links-card a {{ color: #fbbf24; text-decoration: none; font-weight: 600; }}
  .ftr {{
    margin-top: auto;
    padding-top: 4mm;
    border-top: 1px solid #1e293b;
    font-size: 7.2pt;
    line-height: 1.45;
    color: #7c8ca3;
  }}
</style>
</head>
<body>
{body}
</body>
</html>"""


def main():
    data = load_data()
    pdf_out = SITE / "assets/REVARO-2026-12-25.pdf"
    preview_out = SITE / "assets/dec-preview.jpg"

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        html_str = build_html(data, tmp_dir)
        html_file = tmp_dir / "catalog.html"
        html_file.write_text(html_str, encoding="utf-8")

        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--disable-gpu",
                "--no-pdf-header-footer",
                "--allow-file-access-from-files",
                f"--print-to-pdf={pdf_out}",
                html_file.as_uri(),
            ],
            check=True,
        )

        # Render first page cleanly at 2x ratio (794x1123 CSS px at 96dpi => 1191x1684 at 1.5x)
        png_tmp = Path(tmp) / "p1.png"
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--allow-file-access-from-files",
                "--window-size=794,1123",
                "--force-device-scale-factor=1.5",
                f"--screenshot={png_tmp}",
                html_file.as_uri(),
            ],
            check=True,
        )
        im = Image.open(png_tmp).convert("RGB")
        im.thumbnail((1000, 1414), Image.Resampling.LANCZOS)
        im.save(preview_out, "JPEG", quality=82, optimize=True, progressive=True)

    print(f"OK PDF: {pdf_out.name} ({pdf_out.stat().st_size // 1024} KB), preview: {preview_out.name} ({preview_out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
