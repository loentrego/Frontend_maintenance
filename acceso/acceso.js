// LoEntrego · Acceso técnico durante el mantenimiento (provisional)
(() => {
  'use strict';
  // sha256('loentrego-verifica:' + clave): solo sirve para revisar la clave aquí.
  // El pase que acepta Nginx es sha256('loentrego-paso:' + clave) y solo está en el servidor.
  const VERIFICA = '17f158cab1762e7a90df354f71ec388a0c6b91cae11855b4ff3c61ffa498f878';
  const HORAS = 12;
  const $ = (id) => document.getElementById(id);

  const hex = async (texto) => {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
  };
  // En loentrego.com el pase sirve para web, app y admin (cookie del dominio raíz)
  const dominio = () => (location.hostname.endsWith('loentrego.com') ? '; domain=.loentrego.com' : '');
  const seguro = () => (location.protocol === 'https:' ? '; secure' : '');
  const tienePase = () => /(?:^|; )le_paso=[0-9a-f]{64}/.test(document.cookie);

  const raiz = location.hostname.replace(/^(www|app|admin)\./, '');
  const SITIOS = raiz.endsWith('loentrego.com')
    ? [['Web pública', 'https://' + raiz + '/'], ['AppWeb', 'https://app.' + raiz + '/'], ['Panel admin', 'https://admin.' + raiz + '/'],
       ['Panel de sistema', 'https://admin.' + raiz + '/sistema/panel.html']]
    : [['Web pública', 'https://loentrego.github.io/Frontend_MainWeb/'], ['AppWeb', 'https://loentrego.github.io/Frontend_AppWeb/'],
       ['Panel admin', 'https://loentrego.github.io/Frontend_Admin/'], ['Panel de sistema', 'https://loentrego.github.io/Frontend_Admin/sistema/panel.html'],
       ['Página técnica', 'https://loentrego.github.io/Tecnico_loEntrego/']];

  function mostrarDentro() {
    $('paso-clave').hidden = true;
    $('paso-dentro').hidden = false;
    $('destinos').innerHTML = SITIOS.map(([n, u]) => '<a href="' + u + '">' + n + '<span>' + u.replace(/^https:\/\//, '') + '</span></a>').join('');
  }

  let fallos = 0, bloqueadoHasta = 0;
  $('ver').addEventListener('click', (e) => {
    const c = $('clave'), ver = c.type === 'password';
    c.type = ver ? 'text' : 'password';
    e.currentTarget.textContent = ver ? 'Ocultar' : 'Ver';
    e.currentTarget.setAttribute('aria-pressed', String(ver));
  });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const clave = $('clave').value;
    if (Date.now() < bloqueadoHasta) { $('error').textContent = 'Demasiados intentos. Espera un momento.'; return; }
    if (!clave) { $('error').textContent = 'Escribe la clave.'; return; }
    $('entrar').disabled = true;
    const ok = (await hex('loentrego-verifica:' + clave)) === VERIFICA;
    await new Promise((r) => setTimeout(r, 600));   // cada intento tarda: adivinar sale lento
    $('entrar').disabled = false;
    if (!ok) {
      fallos++;
      if (fallos >= 5) { bloqueadoHasta = Date.now() + 60000; fallos = 0; }
      $('error').textContent = 'Clave incorrecta.';
      $('clave').select();
      return;
    }
    const pase = await hex('loentrego-paso:' + clave);
    document.cookie = 'le_paso=' + pase + '; path=/; max-age=' + HORAS * 3600 + '; samesite=lax' + dominio() + seguro();
    $('clave').value = '';
    mostrarDentro();
  });

  $('salir').addEventListener('click', () => {
    document.cookie = 'le_paso=; path=/; max-age=0' + dominio() + seguro();
    location.reload();
  });

  if (tienePase()) mostrarDentro();
})();
