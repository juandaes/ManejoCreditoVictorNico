// Prueba E2E en modo demo (Playwright). Uso: npm run serve:e2e en otra terminal y luego node tests/e2e.cjs
// Capturas en $CAPTURAS (por defecto el directorio temporal del sistema).
const { chromium } = require('playwright');
const S = process.env.CAPTURAS || require("os").tmpdir();
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, colorScheme: scheme });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await pg.addInitScript(() => {
      window.open = (u) => { window.__opened = u; };
      navigator.canShare = () => true;
      navigator.share = async d => { window.__shared = (d.files?.[0]?.name || '') + ' | ' + (d.text || ''); };
    });
    await pg.goto('http://localhost:8765/?demo');
    await pg.waitForSelector('.stats .stat.wide .v');
    const hs = async n => { const w = await pg.evaluate(() => document.documentElement.scrollWidth); if (w > 375) console.log('HSCROLL', n, w); await pg.screenshot({ path: `${S}/${scheme}-${n}.png`, fullPage: true }); };
    await hs('01-cobrar');
    console.log(scheme, 'title:', await pg.title());
    await pg.click('[data-act=wa][data-tipo]'); console.log('wa:', (await pg.evaluate(() => window.__opened || '')).slice(0, 90));
    await pg.click('nav.tabs a[data-tab=deudores]'); await pg.waitForTimeout(200); await hs('02-deudores');
    // crear deudor
    await pg.click('.nav-actions [data-act=new-deudor]');
    await pg.fill('#f-nombre', 'Ana'); await pg.fill('#f-tel', '300 555 1234');
    await hs('03-form-deudor');
    await pg.click('.sheet button[type=submit].btn');
    await pg.waitForFunction(() => location.hash.startsWith('#/deudor/'));
    await pg.waitForTimeout(200); await hs('04-deudor');
    // crear préstamo
    await pg.click('.btn-row [data-act=new-prestamo]');
    await pg.fill('#f-cap', '10000000'); await pg.fill('#f-tasa', '2');
    await hs('05-form-prestamo');
    await pg.click('.sheet button[type=submit].btn');
    await pg.waitForFunction(() => location.hash.startsWith('#/prestamo/'));
    await pg.waitForTimeout(200); await hs('06-prestamo');
    const cuota = () => pg.locator('.kv > div').first().locator('.v').textContent();
    console.log('cuota inicial', await cuota());
    // pago de interés
    await pg.click('.hero-acts [data-act=pago]');
    await pg.click('.qchip >> nth=0');
    await pg.waitForTimeout(100); await hs('07-pago-interes');
    await pg.click('#pg-save');
    await pg.waitForTimeout(300);
    console.log('pendiente tras pago', await pg.locator('.kv > div').nth(2).locator('.v').textContent());
    // abono a capital
    await pg.click('.hero-acts [data-act=pago]');
    await pg.click('.seg button[data-tipo=capital]');
    await pg.fill('#f-valor', '4000000');
    await pg.waitForTimeout(100);
    console.log('preview:', (await pg.locator('#pg-prev').textContent()).trim());
    await hs('08-abono');
    await pg.click('#pg-save'); await pg.waitForTimeout(300);
    console.log('cuota tras abono', await cuota());
    await hs('09-prestamo-abono');
    // mixto preview
    await pg.click('.hero-acts [data-act=pago]');
    await pg.click('.seg button[data-tipo=mixto]');
    await pg.fill('#f-valor', '1120000'); await pg.waitForTimeout(100);
    console.log('mixto split', await pg.inputValue('#f-si'), await pg.inputValue('#f-sc'));
    await hs('10-mixto');
    await pg.keyboard.press('Escape');
    // eliminar abono + deshacer
    const btn = pg.locator('.tl [data-act=mov-menu]').first();
    await btn.click();
    await hs('11-mov-menu');
    await pg.click('.acts-card button.danger');
    await pg.waitForTimeout(300);
    console.log('cuota tras borrar', await cuota());
    await hs('12-toast-deshacer');
    await pg.click('#toast button'); await pg.waitForTimeout(300);
    console.log('cuota tras deshacer', await cuota());
    // ajustes
    await pg.click('nav.tabs a[data-tab=ajustes]'); await pg.waitForTimeout(200); await hs('13-ajustes');
    // préstamo en mora demo
    await pg.goto('http://localhost:8765/?demo#/prestamo/p2'); await pg.waitForSelector('.hero'); await hs('14-prestamo-mora');
    // ---- Caja ----
    await pg.goto('about:blank'); await pg.goto('http://localhost:8765/?demo#/caja');
    await pg.waitForSelector('.stats .stat.wide .v');
    await pg.click('[data-act=periodo][data-p=mes]');
    const saldoDe = async n => (await pg.locator('a.item', { hasText: n }).locator('.amt').textContent()).replace('saldo', '').trim();
    console.log('caja recaudado marzo', await pg.locator('.stat.wide .v').textContent(), '| Bancolombia', await saldoDe('Bancolombia'), '| Efectivo', await saldoDe('Efectivo casa'));
    await hs('15-caja');
    // crear cuenta
    await pg.click('button.btn[data-act=new-cuenta]');
    await pg.fill('#c-nombre', 'Nequi'); await pg.fill('#c-detalle', '300 555 1234');
    await hs('16-form-cuenta');
    await pg.click('.sheet button[type=submit].btn'); await pg.waitForTimeout(300);
    // pago recibido en la cuenta nueva
    await pg.goto('http://localhost:8765/?demo#/prestamo/p2'); await pg.waitForSelector('.hero');
    await pg.click('.hero-acts [data-act=pago]');
    await pg.click('.qchip >> nth=0');
    await pg.selectOption('#f-cuenta', { label: 'Nequi · 300 555 1234' });
    await hs('17-pago-cuenta');
    await pg.click('#pg-save'); await pg.waitForTimeout(300);
    console.log('pago en Nequi:', (await pg.locator('.tl li.mov .t2').first().textContent()).trim());
    // traslado Nequi → Bancolombia
    await pg.click('nav.tabs a[data-tab=caja]'); await pg.waitForSelector('.op-row');
    console.log('recaudado tras pago', await pg.locator('.stat.wide .v').textContent(), '| Nequi', await saldoDe('Nequi'));
    await pg.click('.op-row [data-tipo=traslado]');
    await pg.fill('#o-valor', '100000');
    await pg.selectOption('#o-cuenta', { label: 'Nequi · 300 555 1234' }); await pg.selectOption('#o-dest', { label: 'Bancolombia ahorros · Cta. ahorros ****1234' });
    await hs('18-traslado');
    await pg.click('#o-save'); await pg.waitForTimeout(300);
    console.log('tras traslado: Nequi', await saldoDe('Nequi'), '| Bancolombia', await saldoDe('Bancolombia'));
    // retiro con advertencia de saldo negativo
    await pg.click('.op-row [data-tipo=retiro]');
    await pg.fill('#o-valor', '5000000'); await pg.selectOption('#o-cuenta', { label: 'Nequi · 300 555 1234' });
    await pg.click('#o-save'); await pg.waitForTimeout(150);
    console.log('advertencia:', (await pg.locator('#o-prev').textContent()).trim().slice(0, 80), '| botón:', await pg.locator('#o-save').textContent());
    await hs('19-retiro-advertencia');
    await pg.click('#o-save'); await pg.waitForTimeout(300);
    console.log('tras retiro: Nequi', await saldoDe('Nequi'));
    // compartir balance
    await pg.click('[data-act=share-balance]'); await pg.waitForFunction(() => window.__shared, null, { timeout: 5000 });
    console.log('compartido:', (await pg.evaluate(() => window.__shared)).slice(0, 100));
    await hs('20-caja-final');
    // detalle de cuenta
    await pg.click('a.item:has-text("Nequi")'); await pg.waitForSelector('.hero'); await pg.waitForTimeout(450); await hs('21-cuenta');
    console.log(scheme, 'errores:', errs);
    await ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
