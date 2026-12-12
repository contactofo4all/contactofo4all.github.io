/**
 * catalogo/app.js — código del catálogo público en GitHub Pages.
 * Es una copia de CatalogoApp.html (repositorio fo4all-gestion). Los datos se piden a la
 * aplicación de Apps Script (?vista=catalogo-json) desde catalogo/index.html.
 */
'use strict';
// DATOS se carga en catalogo/index.html y luego se llama a mostrar().
// Cualquier error inesperado se muestra en pantalla en vez de dejar la página en blanco.
window.addEventListener('error', ev => {
  const c = document.getElementById('contenido');
  if (c && !c.dataset.error) {
    c.dataset.error = '1';
    const p = document.createElement('p');
    p.className = 'vacio';
    p.textContent = 'No se pudo mostrar el catálogo. Detalle técnico: ' + (ev.message || 'error desconocido');
    c.appendChild(p);
  }
});
// Las direcciones se arman sin escribir dos barras seguidas: Apps Script corta el código
// desde esa secuencia porque la confunde con un comentario.
const HTTPS = 'https:' + '\/\/';
const FORMATO = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

function el(tag, props, ...hijos) {
  const e = document.createElement(tag);
  Object.entries(props || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === false) return;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  });
  hijos.flat().forEach(h => { if (h !== null && h !== undefined && h !== false) e.appendChild(h instanceof Node ? h : document.createTextNode(String(h))); });
  return e;
}

function enlaceWhatsApp(p, talla) {
  const texto = `Hola ${DATOS.negocio}, me interesa: ${p.nombre} (código ${p.codigo})` +
    (talla ? `, talla ${talla.talla}` : '') + '. ¿Está disponible?';
  return `${HTTPS}wa.me/${DATOS.whatsapp}?text=${encodeURIComponent(texto)}`;
}

function textoTalla(t) { return t.talla + (t.medida !== '' ? ` (${t.medida} cm)` : ''); }

/** Foto del producto. Con dos fotos: tocar o deslizar cambia la imagen; los puntos indican cuál se ve. */
function galeria(p) {
  const fotos = (p.fotos && p.fotos.length) ? p.fotos : [p.foto];
  const img = el('img', { src: fotos[0], alt: p.nombre, loading: 'lazy' });
  if (fotos.length < 2) return img;
  let actual = 0;
  const puntos = el('div', { class: 'puntos' }, fotos.map((f, i) => el('span', { class: i === 0 ? 'activo' : '' })));
  const mostrar = i => {
    actual = (i + fotos.length) % fotos.length;
    img.src = fotos[actual];
    Array.from(puntos.children).forEach((pt, k) => pt.classList.toggle('activo', k === actual));
  };
  const caja = el('div', { class: 'galeria', role: 'button', 'aria-label': 'Ver otra foto', onclick: () => mostrar(actual + 1) }, img, puntos);
  let inicioX = null;
  caja.addEventListener('touchstart', ev => { inicioX = ev.touches[0].clientX; }, { passive: true });
  caja.addEventListener('touchend', ev => {
    if (inicioX === null) return;
    const dx = ev.changedTouches[0].clientX - inicioX;
    inicioX = null;
    if (Math.abs(dx) > 40) { ev.preventDefault(); mostrar(actual + (dx < 0 ? 1 : -1)); }
  });
  return caja;
}

function tarjeta(p) {
  let elegida = p.tallas.length === 1 ? p.tallas[0] : null;
  const unico = p.tallas.every(t => t.precio === p.tallas[0].precio);
  const precio = el('div', { class: 'precio' }, (unico ? '' : 'Desde ') + FORMATO.format(p.precio));
  // En oferta: precio anterior tachado sobre el precio nuevo.
  const anterior = p.oferta ? el('div', { class: 'anterior' }, FORMATO.format(p.precioAnterior)) : null;
  const boton = DATOS.whatsapp ? el('a', { class: 'consultar', target: '_blank', rel: 'noopener', href: enlaceWhatsApp(p, elegida) }, 'Consultar por WhatsApp') : null;
  const tallas = el('div', { class: 'tallas' });
  p.tallas.forEach(t => {
    const b = el('button', {
      type: 'button', class: t === elegida ? 'elegida' : '', onclick: () => {
        elegida = t;
        tallas.querySelectorAll('button').forEach(x => x.classList.remove('elegida'));
        b.classList.add('elegida');
        precio.textContent = FORMATO.format(t.precio);
        if (boton) boton.href = enlaceWhatsApp(p, t);
      }
    }, textoTalla(t));
    tallas.appendChild(b);
  });
  return el('div', { class: 'producto' + (p.oferta ? ' en-oferta' : '') },
    p.oferta ? el('div', { class: 'cinta' }, 'OFERTA') : null,
    galeria(p),
    el('div', { class: 'cuerpo' },
      el('div', { class: 'nombre' }, p.nombre),
      anterior,
      precio,
      p.descripcion ? el('div', { class: 'descripcion' }, p.descripcion) : null,
      el('div', { class: 'descripcion' }, p.tallas.length > 1 ? 'Tallas disponibles:' : 'Disponible:'),
      tallas,
      boton));
}

function mostrar() {
  const cont = document.getElementById('contenido');
  if (!DATOS) {
    cont.appendChild(el('p', { class: 'vacio' }, 'El catálogo no está disponible en este momento. Intente más tarde.'));
    cont.appendChild(el('p', { class: 'vacio' }, '(Administrador: revise que Codigo.gs y CatalogoDatos.gs estén actualizados y publique una nueva versión.)'));
    return;
  }
  document.getElementById('negocio').textContent = DATOS.negocio;
  document.title = DATOS.negocio + ' · Catálogo';
  const redes = document.getElementById('redes');
  if (DATOS.whatsapp) redes.appendChild(el('a', { href: `${HTTPS}wa.me/${DATOS.whatsapp}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'));
  if (DATOS.instagram) redes.appendChild(el('a', { href: `${HTTPS}www.instagram.com/${encodeURIComponent(DATOS.instagram)}/`, target: '_blank', rel: 'noopener' }, 'Instagram @' + DATOS.instagram));
  if (DATOS.facebook) redes.appendChild(el('a', { href: `${HTTPS}www.facebook.com/${encodeURIComponent(DATOS.facebook)}`, target: '_blank', rel: 'noopener' }, 'Facebook'));

  if (!DATOS.productos.length) {
    cont.appendChild(el('p', { class: 'vacio' }, 'Pronto publicaremos nuestros productos. Síguenos en redes sociales.'));
    return;
  }
  const nav = document.getElementById('categorias');
  const grupos = [];
  DATOS.productos.forEach(p => {
    // Los productos en oferta forman la primera sección ("Ofertas"); no se repiten en su categoría.
    const seccion = p.oferta ? 'Ofertas' : p.categoria;
    let g = grupos.find(x => x.nombre === seccion);
    if (!g) { g = { nombre: seccion, productos: [] }; grupos.push(g); }
    g.productos.push(p);
  });
  grupos.forEach((g, i) => {
    const id = 'cat' + i;
    nav.appendChild(el('a', { href: '#' + id, target: '_self', onclick: ev => { ev.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: 'smooth' }); } }, g.nombre));
    cont.appendChild(el('section', {}, el('h2', { id: id }, g.nombre), el('div', { class: 'grilla' }, g.productos.map(tarjeta))));
  });
  document.getElementById('pie').textContent = `${DATOS.negocio} · Precios en pesos chilenos · Actualizado ${DATOS.actualizado}`;
}
