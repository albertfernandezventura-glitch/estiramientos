(() => {
  'use strict';

  const STORE_KEY = 'estiramientos.v1';
  const SESIONES = { m: '1', n: '2' };  // etiquetas visibles; las claves m/n son internas

  let ejercicios = [];          // [{id, nombre, descripcion, imagen}]
  let dias = cargar();          // { 'YYYY-MM-DD': { m: [ids], n: [ids], t: total } }
  let hoyKey = claveHoy();
  let mesVista = new Date(); mesVista.setDate(1);
  let diaSel = null;

  const $ = (id) => document.getElementById(id);

  /* ---------- Fechas ---------- */
  function clave(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function claveHoy() { return clave(new Date()); }
  function deClave(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- Almacenamiento ---------- */
  function cargar() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
    catch { return {}; }
  }
  function guardar() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(dias)); } catch { /* sin espacio / modo privado */ }
  }
  function registro(k) {
    return dias[k] || { m: [], n: [], t: ejercicios.length };
  }
  // Ids marcados que siguen existiendo (para hoy se usa la lista actual)
  function marcados(k, s) {
    const ids = registro(k)[s];
    if (k !== hoyKey) return ids.length;
    const validos = new Set(ejercicios.map((e) => e.id));
    return ids.filter((id) => validos.has(id)).length;
  }
  function totalDia(k) { return k === hoyKey ? ejercicios.length : registro(k).t; }

  function estadoDia(k) {
    const t = totalDia(k);
    if (!t || !dias[k]) return 'none';
    const completas = ['m', 'n'].filter((s) => marcados(k, s) >= t).length;
    return completas === 2 ? 'full' : completas === 1 ? 'half' : 'none';
  }

  /* ---------- Carga de ejercicios ---------- */
  function slug(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  async function cargarEjercicios() {
    const r = await fetch('exercises.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    const lista = Array.isArray(data) ? data : data.ejercicios;
    if (!Array.isArray(lista)) throw new Error('Formato inesperado');
    const usados = new Set();
    return lista.map((e, i) => {
      let id = e.id || slug(e.nombre || `ejercicio-${i + 1}`) || `ejercicio-${i + 1}`;
      while (usados.has(id)) id += '-2';
      usados.add(id);
      const imagenes = (Array.isArray(e.imagenes) ? e.imagenes : [e.imagen]).filter(Boolean);
      return { id, nombre: e.nombre || `Ejercicio ${i + 1}`, descripcion: e.descripcion || '', imagenes };
    });
  }

  /* ---------- Vista "Hoy" ---------- */
  const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  function botonCheck(e, s) {
    const on = registro(hoyKey)[s].includes(e.id);
    return `<button class="check" data-ex="${e.id}" data-s="${s}" aria-pressed="${on}" aria-label="Sesión ${SESIONES[s]}: ${escapar(e.nombre)}">
      <span class="box">${ICON_CHECK}</span><span class="label">${SESIONES[s]}</span></button>`;
  }
  function escapar(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function pintarLista() {
    const cont = $('lista');
    cont.innerHTML = ejercicios.map((e, i) => `
      <article class="card" data-card="${e.id}">
        <div class="media" style="--n:${Math.max(1, e.imagenes.length)}">
          ${e.imagenes.map((src) => `<img src="${escapar(src)}" alt="${escapar(e.nombre)}" loading="lazy">`).join('')}
          <div class="sin-imagen" ${e.imagenes.length ? 'hidden' : ''}>${i + 1}</div>
        </div>
        <div class="info"><h2>${escapar(e.nombre)}</h2><p>${escapar(e.descripcion)}</p></div>
        <div class="checks">${botonCheck(e, 'm')}${botonCheck(e, 'n')}</div>
      </article>`).join('');
    // Si una imagen falla se quita; si no queda ninguna, se muestra el número
    cont.querySelectorAll('.media img').forEach((img) => {
      img.addEventListener('error', () => {
        const m = img.parentElement;
        img.remove();
        if (!m.querySelector('img')) m.querySelector('.sin-imagen').hidden = false;
      });
    });
    cont.querySelectorAll('.card').forEach(actualizarTarjeta);
    pintarProgreso();
  }

  function actualizarTarjeta(card) {
    const r = registro(hoyKey);
    const id = card.dataset.card;
    card.classList.toggle('hecho', r.m.includes(id) && r.n.includes(id));
  }

  function pintarProgreso() {
    const t = ejercicios.length;
    const m = marcados(hoyKey, 'm'), n = marcados(hoyKey, 'n');
    const hechos = m + n, total = t * 2;
    $('progreso-total').textContent = `${hechos}/${total} completados`;
    $('progreso-detalle').textContent = `Sesión 1: ${m}/${t} · Sesión 2: ${n}/${t}`;
    const fill = $('bar-fill');
    fill.style.width = total ? `${(hechos / total) * 100}%` : '0';
    fill.classList.toggle('done', total > 0 && hechos === total);
  }

  function pintarFecha() {
    const f = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    $('fecha').textContent = cap(f);
  }

  function alternar(id, s, btn) {
    const r = dias[hoyKey] || (dias[hoyKey] = { m: [], n: [], t: ejercicios.length });
    const i = r[s].indexOf(id);
    const activar = i === -1;
    if (activar) r[s].push(id); else r[s].splice(i, 1);
    // limpiar ids que ya no existen y fijar el total actual
    const validos = new Set(ejercicios.map((e) => e.id));
    r.m = r.m.filter((x) => validos.has(x));
    r.n = r.n.filter((x) => validos.has(x));
    r.t = ejercicios.length;
    guardar();

    btn.setAttribute('aria-pressed', String(activar));
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    if (navigator.vibrate) navigator.vibrate(activar ? 18 : 8);
    actualizarTarjeta(btn.closest('.card'));
    pintarProgreso();
  }

  /* ---------- Vista "Historial" ---------- */
  function pintarCalendario() {
    const y = mesVista.getFullYear(), m = mesVista.getMonth();
    const titulo = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(mesVista);
    $('mes-titulo').textContent = cap(titulo);

    const primero = new Date(y, m, 1);
    const offset = (primero.getDay() + 6) % 7; // lunes = 0
    const nDias = new Date(y, m + 1, 0).getDate();
    const hoy = hoyKey;
    let html = '';
    for (let i = 0; i < offset; i++) html += '<span class="dia vacio"></span>';
    let completos = 0;
    for (let d = 1; d <= nDias; d++) {
      const k = clave(new Date(y, m, d));
      const futuro = k > hoy;
      const est = futuro ? 'none' : estadoDia(k);
      if (est === 'full') completos++;
      const cls = ['dia', futuro ? 'futuro' : est, k === hoy ? 'hoy' : '', k === diaSel ? 'sel' : ''].join(' ');
      html += futuro
        ? `<span class="${cls}">${d}</span>`
        : `<button class="${cls}" data-k="${k}" aria-label="${d}: ${textoEstado(est)}">${d}</button>`;
    }
    $('cal').innerHTML = html;
    $('resumen-mes').textContent = `Días con las dos sesiones este mes: ${completos}`;

    const ahora = new Date();
    $('mes-next').disabled = y === ahora.getFullYear() && m === ahora.getMonth();
    pintarDetalle();
  }

  function textoEstado(e) {
    return e === 'full' ? 'las dos sesiones' : e === 'half' ? 'una sesión' : 'ninguna sesión';
  }

  function pintarDetalle() {
    const k = diaSel || hoyKey;
    const f = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(deClave(k));
    const t = totalDia(k);
    const tieneDatos = !!dias[k];
    $('detalle').innerHTML = `<b>${cap(f)}</b><span>` + (tieneDatos
      ? `Sesión 1: ${marcados(k, 'm')}/${t} · Sesión 2: ${marcados(k, 'n')}/${t}`
      : 'Sin registros este día') + '</span>';
  }

  /* ---------- Navegación ---------- */
  function mostrarVista(v) {
    $('vista-hoy').hidden = v !== 'hoy';
    $('vista-historial').hidden = v !== 'historial';
    document.querySelectorAll('.tab').forEach((t) => {
      if (t.dataset.vista === v) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    $('progreso-wrap').hidden = v !== 'hoy';
    if (v === 'historial') pintarCalendario();
    window.scrollTo(0, 0);
  }

  /* ---------- Nuevo día ---------- */
  function revisarCambioDeDia() {
    const k = claveHoy();
    if (k === hoyKey) return;
    hoyKey = k;
    diaSel = null;
    mesVista = new Date(); mesVista.setDate(1);
    pintarFecha();
    pintarLista();
    if (!$('vista-historial').hidden) pintarCalendario();
  }

  /* ---------- Arranque ---------- */
  async function init() {
    pintarFecha();

    $('lista').addEventListener('click', (ev) => {
      const btn = ev.target.closest('.check');
      if (btn) alternar(btn.dataset.ex, btn.dataset.s, btn);
    });
    document.querySelector('.tabbar').addEventListener('click', (ev) => {
      const t = ev.target.closest('.tab');
      if (t) mostrarVista(t.dataset.vista);
    });
    $('mes-prev').addEventListener('click', () => { mesVista.setMonth(mesVista.getMonth() - 1); pintarCalendario(); });
    $('mes-next').addEventListener('click', () => { mesVista.setMonth(mesVista.getMonth() + 1); pintarCalendario(); });
    $('cal').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-k]');
      if (!b) return;
      diaSel = b.dataset.k;
      pintarCalendario();
    });

    document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarCambioDeDia(); });
    window.addEventListener('focus', revisarCambioDeDia);
    setInterval(revisarCambioDeDia, 30000);

    try {
      ejercicios = await cargarEjercicios();
      pintarLista();
    } catch (err) {
      const e = $('error');
      e.hidden = false;
      e.textContent = 'No se pudo cargar exercises.json. Revisa que el archivo exista y tenga un formato JSON válido.';
      console.error(err);
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW no registrado', e));
    }
  }

  init();
})();
