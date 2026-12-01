// ============ Página de mantenimiento ============
//  · Reintento manual (sin recargas automáticas).
//  · Regreso estimado: si <main data-regreso="AAAA-MM-DDTHH:MM"> tiene una hora
//    (hora de Colombia), muestra la hora y una cuenta regresiva.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);

  const btn = $('retry-btn');
  btn?.addEventListener('click', () => {
    btn.setAttribute('aria-busy', 'true');
    btn.disabled = true;
    btn.querySelector('span').textContent = 'Revisando…';
    setTimeout(() => window.location.reload(), 700);
  });

  // ---------- Estado de cada canal, regreso estimado y correo ----------
  //  En loentrego.com salen de la base (GET /api/publico/info): se cambian en el panel de sistema
  //  (Canales, Mantenimiento, Contacto). Si no se pueden leer, la lista de canales no se muestra.
  //  Fuera del dominio real (GitHub Pages) se ve un ejemplo para revisar el diseño.
  //  estado: 'ok' (activo) · 'warn' (intermitente o en mantenimiento) · 'fail' (sin servicio)
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const REAL = /(^|\.)loentrego\.com$/.test(location.hostname);
  const SITIO = /^app\./.test(location.hostname) ? 'app' : /^admin\./.test(location.hostname) ? 'admin' : 'web';
  const lista = $('service');
  const pintarCanales = (canales) => {
    if (!lista) return;
    lista.hidden = !canales.length;
    lista.innerHTML = canales.map((c) => `<li><span class="svc-dot ${esc(c.estado)}" aria-hidden="true"></span><span><b>${esc(c.canal)}</b><small>${esc(c.texto)}</small></span></li>`).join('');
  };
  const datos = REAL
    ? fetch(`/api/publico/info?sitio=${SITIO}`).then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => null)
    : Promise.resolve({ canales: [
      { canal: 'App LoEntrego', estado: 'warn', texto: 'En mantenimiento' },
      { canal: 'Página web', estado: 'ok', texto: 'Activa' },
      { canal: 'Operación', estado: 'ok', texto: 'Funcionando' },
      { canal: 'Atención', estado: 'ok', texto: 'Correo activo' }] });
  if (lista) lista.hidden = true;
  datos.then((d) => {
    pintarCanales((d && d.canales) || []);
    const correo = d && d.correos && d.correos.general;
    if (correo) document.querySelectorAll('a[href^="mailto:"]').forEach((a) => { a.href = 'mailto:' + correo; a.textContent = correo; });
    if (d && d.mantenimiento && d.mantenimiento.regreso) regreso(d.mantenimiento.regreso);
    const msg = d && d.mantenimiento && d.mantenimiento.mensaje;
    if (msg && document.querySelector('.lead')) document.querySelector('.lead').textContent = msg;
  });

  // ---------- Acceso del equipo ----------
  //  Con la clave correcta deja la cookie le_paso (30 días) y recarga: Nginx la reconoce y muestra el
  //  sistema real en vez de esta página (en web, app y admin, porque la cookie es de loentrego.com).
  const VERIFICA = '17f158cab1762e7a90df354f71ec388a0c6b91cae11855b4ff3c61ffa498f878';   // sha256('loentrego-verifica:' + clave)
  const sha256 = async (t) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (x) => x.toString(16).padStart(2, '0')).join('');
  const form = $('equipo-form'), campo = $('equipo-clave'), err = $('equipo-error'), entrar = $('equipo-entrar'), candado = $('equipo-btn');
  let fallos = 0, esperaHasta = 0;
  candado?.addEventListener('click', () => {
    const abrir = form.hidden;
    form.hidden = !abrir; candado.setAttribute('aria-expanded', String(abrir));
    err.textContent = ''; campo.value = '';
    if (abrir) campo.focus();
  });
  campo?.addEventListener('keydown', (e) => { if (e.key === 'Escape') candado.click(); });
  $('equipo-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (Date.now() < esperaHasta) { err.textContent = 'Demasiados intentos. Espera un minuto.'; return; }
    if (!campo.value) { err.textContent = 'Escribe la clave.'; return; }
    if (!window.crypto?.subtle) { err.textContent = 'Abre el sitio con https:// para entrar.'; return; }
    entrar.disabled = true;
    let ok = false;
    try { ok = (await sha256('loentrego-verifica:' + campo.value)) === VERIFICA; } catch { ok = false; }
    await new Promise((r) => setTimeout(r, 600));   // cada intento tarda: adivinar sale lento
    if (!ok) {
      entrar.disabled = false;
      if (++fallos >= 5) { fallos = 0; esperaHasta = Date.now() + 60000; }
      err.textContent = 'Clave incorrecta.';
      campo.select();
      return;
    }
    const pase = await sha256('loentrego-paso:' + campo.value);
    campo.value = '';
    const dominio = location.hostname.endsWith('loentrego.com') ? '; domain=.loentrego.com' : '';
    document.cookie = `le_paso=${pase}; path=/; max-age=${30 * 24 * 3600}; samesite=lax${dominio}${location.protocol === 'https:' ? '; secure' : ''}`;
    err.textContent = 'Entrando…'; err.classList.add('ok');
    setTimeout(() => window.location.reload(), 300);
  });

  // Regreso estimado: el que diga la base (mantenimiento programado) o, si no, data-regreso del HTML
  const page = document.querySelector('.page');
  const crudoHtml = (page?.dataset.regreso || '').trim();
  if (crudoHtml) regreso(crudoHtml);
  function regreso(crudo) {
  if (page.classList.contains('con-hora')) return;
  const fin = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(crudo) ? crudo : crudo + '-05:00');
  if (isNaN(fin)) return;

  const inicio = Date.now();
  const total = Math.max(1, fin - inicio);
  const hora = fin.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });
  page.classList.add('con-hora');
  $('eta-value').textContent = `Hacia las ${hora}`;
  const cuenta = $('eta-count');
  cuenta.hidden = false;

  const tic = () => {
    const falta = fin - Date.now();
    if (falta <= 0) {
      $('eta-label').textContent = 'Ya casi terminamos';
      $('eta-value').textContent = 'Prueba reintentar';
      cuenta.hidden = true;
      page.style.setProperty('--p', 100);
      return;
    }
    const m = Math.floor(falta / 60000), s = Math.floor((falta % 60000) / 1000);
    cuenta.textContent = m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m}:${String(s).padStart(2, '0')}`;
    page.style.setProperty('--p', Math.round(((Date.now() - inicio) / total) * 100));
    setTimeout(tic, 1000);
  };
  tic();
  }
})();
