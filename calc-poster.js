'use strict';
(() => {
  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  };

  const fmtRub = (n) => Math.round(n || 0).toLocaleString('ru-RU') + ' ₽';

  function parseRub(text) {
    const num = String(text || '').replace(/[^\d]/g, '');
    return Number(num) || 0;
  }

  function depreciationPct(marketBadge) {
    const s = String(marketBadge || '').toLowerCase();
    if (s.includes('новая')) return 0.24;
    if (s.includes('паралл') || s.includes('импорт')) return 0.20;
    return 0.14;
  }

  function readCalcSnapshot() {
    const carName = document.getElementById('calcCarName')?.textContent?.trim() || 'Автомобиль';
    const carTrim = document.getElementById('calcCarTrim')?.textContent?.trim() || '';
    const badge = document.getElementById('calcCarBadge')?.textContent?.trim() || '';
    const imgSrc = document.getElementById('calcCarImg')?.getAttribute('src') || '';
    const price = Number(document.getElementById('calcPriceRange')?.value) || 0;
    const km = Number(document.getElementById('calcKmRange')?.value) || 15000;
    const totalMonthly = parseRub(document.getElementById('calcTotalMonthly')?.textContent);
    const fuelMonthly = parseRub(document.getElementById('calcFuelMonthly')?.textContent);
    const insYearly = parseRub(document.getElementById('calcInsYearly')?.textContent);
    const serviceYearly = parseRub(document.getElementById('calcServiceYearly')?.textContent);
    const taxYearly = parseRub(document.getElementById('calcTaxYearly')?.textContent);
    const loanAmount = parseRub(document.getElementById('calcLoanAmount')?.textContent);
    const overpay = parseRub(document.getElementById('calcOverpay')?.textContent);
    const isCash = document.getElementById('calcLoanStrip')?.hidden;
    const noCosts = document.querySelector('.calc-result-body')?.classList.contains('loan-only');

    const runYear = fuelMonthly * 12 + insYearly + serviceYearly + taxYearly;
    const depPct = depreciationPct(badge);
    const dep3y = Math.round(price * depPct);
    const total3y = noCosts ? dep3y : Math.round(runYear * 3 + dep3y + (isCash ? 0 : overpay * 0.6));
    const perKm3y = km > 0 ? Math.round(total3y / (km * 3)) : 0;

    return {
      carName, carTrim, badge, imgSrc, price, km, totalMonthly,
      fuelMonthly, insYearly, serviceYearly, taxYearly, loanAmount, overpay,
      isCash, noCosts, runYear, depPct, dep3y, total3y, perKm3y
    };
  }

  function updateThreeYearBlock() {
    const strip = document.getElementById('calcThreeYear');
    if (!strip) return;
    const s = readCalcSnapshot();
    strip.querySelector('[data-k="dep"]').textContent = `${fmtRub(s.dep3y)} (−${Math.round(s.depPct * 100)}%)`;
    strip.querySelector('[data-k="total"]').textContent = fmtRub(s.total3y);
    strip.querySelector('[data-k="km"]').textContent = s.perKm3y ? `${s.perKm3y} ₽/км` : '—';
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  function drawCover(ctx, im, x, y, w, h) {
    const ir = im.width / im.height;
    const br = w / h;
    let sx = 0, sy = 0, sw = im.width, sh = im.height;
    if (ir > br) {
      sw = im.height * br;
      sx = (im.width - sw) / 2;
    } else {
      sh = im.width / br;
      sy = (im.height - sh) / 2;
    }
    ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  }

  async function exportPoster(ratio) {
    const s = readCalcSnapshot();
    const isStory = ratio === '9x16';
    const W = isStory ? 1080 : 1280;
    const H = isStory ? 1920 : 720;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#07090e');
    bg.addColorStop(0.55, '#0c1018');
    bg.addColorStop(1, '#06070a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Amber glow
    const glow = ctx.createRadialGradient(W * 0.8, H * 0.14, 20, W * 0.8, H * 0.14, W * 0.65);
    glow.addColorStop(0, 'rgba(245,158,11,0.22)');
    glow.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const pad = isStory ? 72 : 56;
    const im = await loadImg(s.imgSrc);

    if (isStory) {
      // Brand bar
      ctx.fillStyle = '#f59e0b';
      ctx.font = '800 34px Inter, -apple-system, sans-serif';
      ctx.fillText('REVARO', pad, 108);
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '600 24px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('СТОИМОСТЬ ВЛАДЕНИЯ · 25.12.2026', W - pad, 105);
      ctx.textAlign = 'left';

      // Car image card
      const imgY = 160, imgH = 520, imgW = W - pad * 2;
      ctx.save();
      roundRect(ctx, pad, imgY, imgW, imgH, 34);
      ctx.clip();
      ctx.fillStyle = '#0e1118';
      ctx.fillRect(pad, imgY, imgW, imgH);
      if (im) drawCover(ctx, im, pad, imgY, imgW, imgH);
      const grad = ctx.createLinearGradient(0, imgY + imgH * 0.5, 0, imgY + imgH);
      grad.addColorStop(0, 'rgba(7,9,14,0)');
      grad.addColorStop(1, 'rgba(7,9,14,0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(pad, imgY, imgW, imgH);
      ctx.restore();

      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      roundRect(ctx, pad, imgY, imgW, imgH, 34);
      ctx.stroke();

      // Car title
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 54px Inter, -apple-system, sans-serif';
      ctx.fillText(s.carName.slice(0, 28), pad, imgY + imgH + 88);
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '500 28px Inter, -apple-system, sans-serif';
      ctx.fillText(`${s.carTrim} · ${fmtRub(s.price)}`.slice(0, 48), pad, imgY + imgH + 136);

      // Big metric card
      const mY = imgY + imgH + 190;
      const mH = 260;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      roundRect(ctx, pad, mY, imgW, mH, 30);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,158,11,0.45)';
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 24px ui-monospace, monospace';
      ctx.fillText(s.isCash ? 'СОДЕРЖАНИЕ БЕЗ КРЕДИТА' : 'КРЕДИТ + СОДЕРЖАНИЕ', pad + 40, mY + 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 84px Inter, -apple-system, sans-serif';
      ctx.fillText(`${fmtRub(s.totalMonthly)} / мес`, pad + 40, mY + 165);
      ctx.fillStyle = '#b4bdcb';
      ctx.font = '500 26px Inter, -apple-system, sans-serif';
      ctx.fillText(`Пробег ${s.km.toLocaleString('ru-RU')} км/год · ${s.noCosts ? 'без расчёта расходов' : 'вкл. топливо, ТО, налог, страховку'}`, pad + 40, mY + 216);

      // Breakdown grid
      const gY = mY + mH + 34;
      const items = [
        ['Топливо / мес', s.noCosts ? '—' : fmtRub(s.fuelMonthly)],
        ['Страховка / год', s.noCosts ? '—' : fmtRub(s.insYearly)],
        ['Плановое ТО / год', s.noCosts ? '—' : fmtRub(s.serviceYearly)],
        ['Налог / год', s.noCosts ? '—' : fmtRub(s.taxYearly)],
        ['Потеря цены (3 г.)', fmtRub(s.dep3y)],
        ['Итого за 3 года', fmtRub(s.total3y)],
      ];
      const cw = (imgW - 20) / 2;
      const ch = 140;
      items.forEach(([lbl, val], i) => {
        const cx = pad + (i % 2) * (cw + 20);
        const cy = gY + Math.floor(i / 2) * (ch + 20);
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        roundRect(ctx, cx, cy, cw, ch, 24);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.stroke();
        ctx.fillStyle = '#9aa3b2';
        ctx.font = '500 24px Inter, -apple-system, sans-serif';
        ctx.fillText(lbl, cx + 28, cy + 52);
        ctx.fillStyle = i === 5 ? '#f59e0b' : '#ffffff';
        ctx.font = '800 36px Inter, -apple-system, sans-serif';
        ctx.fillText(val, cx + 28, cy + 104);
      });

      // Footer
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '600 26px ui-monospace, monospace';
      ctx.fillText('celowww.github.io/revaro', pad, H - 86);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('@revarocars', W - pad, H - 86);
      ctx.textAlign = 'left';
    } else {
      // 16:9 landscape card
      ctx.fillStyle = '#f59e0b';
      ctx.font = '800 28px Inter, -apple-system, sans-serif';
      ctx.fillText('REVARO', pad, 74);
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '600 18px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('РАСЧЁТ ВЛАДЕНИЯ · 25.12.2026', W - pad, 72);
      ctx.textAlign = 'left';

      // Left image
      const imgW = 540, imgH = 380, imgY = 122;
      ctx.save();
      roundRect(ctx, pad, imgY, imgW, imgH, 26);
      ctx.clip();
      ctx.fillStyle = '#0e1118';
      ctx.fillRect(pad, imgY, imgW, imgH);
      if (im) drawCover(ctx, im, pad, imgY, imgW, imgH);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      roundRect(ctx, pad, imgY, imgW, imgH, 26);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 34px Inter, -apple-system, sans-serif';
      ctx.fillText(s.carName.slice(0, 26), pad, imgY + imgH + 54);
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '500 20px Inter, -apple-system, sans-serif';
      ctx.fillText(`${s.carTrim} · ${fmtRub(s.price)}`.slice(0, 44), pad, imgY + imgH + 90);

      // Right panel
      const rx = pad + imgW + 38;
      const rw = W - rx - pad;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      roundRect(ctx, rx, imgY, rw, 178, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,158,11,0.45)';
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 18px ui-monospace, monospace';
      ctx.fillText(s.isCash ? 'В МЕСЯЦ БЕЗ КРЕДИТА' : 'ПОЛНАЯ НАГРУЗКА В МЕСЯЦ', rx + 28, imgY + 46);
      ctx.fillStyle = '#fff';
      ctx.font = '800 58px Inter, -apple-system, sans-serif';
      ctx.fillText(`${fmtRub(s.totalMonthly)}`, rx + 28, imgY + 122);
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '500 18px Inter, -apple-system, sans-serif';
      ctx.fillText(`Пробег ${s.km.toLocaleString('ru-RU')} км/год`, rx + 28, imgY + 156);

      const items = [
        ['Топливо / мес', s.noCosts ? '—' : fmtRub(s.fuelMonthly)],
        ['Страховка / год', s.noCosts ? '—' : fmtRub(s.insYearly)],
        ['ТО / год', s.noCosts ? '—' : fmtRub(s.serviceYearly)],
        ['Налог / год', s.noCosts ? '—' : fmtRub(s.taxYearly)],
        ['Амортизация (3 г.)', fmtRub(s.dep3y)],
        ['Итого 3 года', fmtRub(s.total3y)],
      ];
      const cw = (rw - 16) / 2;
      const ch = 84;
      items.forEach(([lbl, val], i) => {
        const cx = rx + (i % 2) * (cw + 16);
        const cy = imgY + 198 + Math.floor(i / 2) * (ch + 14);
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        roundRect(ctx, cx, cy, cw, ch, 18);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.stroke();
        ctx.fillStyle = '#9aa3b2';
        ctx.font = '500 16px Inter, -apple-system, sans-serif';
        ctx.fillText(lbl, cx + 18, cy + 32);
        ctx.fillStyle = i === 5 ? '#f59e0b' : '#fff';
        ctx.font = '800 24px Inter, -apple-system, sans-serif';
        ctx.fillText(val, cx + 18, cy + 66);
      });

      ctx.fillStyle = '#9aa3b2';
      ctx.font = '600 18px ui-monospace, monospace';
      ctx.fillText('celowww.github.io/revaro', pad, H - 36);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('@revarocars', W - pad, H - 36);
      ctx.textAlign = 'left';
    }

    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) return;
    const slug = s.carName.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-').replace(/^-|-$/g, '') || 'revaro';
    const filename = `revaro-${slug}-${ratio}.png`;
    window.revaroTrack?.('calc_poster', `${slug}:${ratio}`);

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  ready(() => {
    const resultBody = document.querySelector('.calc-result-body');
    const calcLinks = document.querySelector('.calcLinks');
    if (!resultBody || !calcLinks) return;

    const strip = document.createElement('div');
    strip.id = 'calcThreeYear';
    strip.className = 'calc-3y-strip';
    strip.style.cssText = 'margin-top:14px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.035);display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;font-size:12.5px;';
    strip.innerHTML = [
      ['Потеря цены (3 г.)', 'dep'],
      ['Итого за 3 года', 'total'],
      ['Цена 1 км', 'km']
    ].map(([lbl, k]) =>
      `<div><span style="display:block;color:var(--text-dim,#9aa3b2);margin-bottom:2px">${lbl}</span><strong data-k="${k}" style="color:${k === 'total' ? '#f59e0b' : '#fff'};font-size:14px">—</strong></div>`
    ).join('');
    resultBody.append(strip);

    const p9 = document.createElement('button');
    p9.type = 'button';
    p9.className = 'btn btn-glass';
    p9.textContent = 'Постер 9:16';
    p9.onclick = () => exportPoster('9x16');

    const p16 = document.createElement('button');
    p16.type = 'button';
    p16.className = 'btn btn-glass';
    p16.textContent = 'Постер 16:9';
    p16.onclick = () => exportPoster('16x9');

    calcLinks.insertBefore(p9, calcLinks.firstChild?.nextSibling || null);
    calcLinks.insertBefore(p16, p9.nextSibling);

    const schedule = () => {
      setTimeout(updateThreeYearBlock, 310);
      updateThreeYearBlock();
    };
    const section = document.getElementById('calculator');
    if (section) {
      section.addEventListener('input', schedule, { passive: true });
      section.addEventListener('change', schedule, { passive: true });
      section.addEventListener('click', schedule, { passive: true });
    }
    setTimeout(updateThreeYearBlock, 400);
    setTimeout(updateThreeYearBlock, 1200);
  });
})();
