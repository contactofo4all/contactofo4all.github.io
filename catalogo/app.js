/**
 * catalogo/app.js — código del catálogo público en GitHub Pages.
 * Es una copia de CatalogoApp.html (repositorio fo4all-gestion). Los datos se piden a la
 * aplicación de Apps Script (?vista=catalogo-json) desde catalogo/index.html, y los pedidos se
 * envían a la misma aplicación (APLICACION, definida en catalogo/index.html).
 *
 * Pedido: el cliente agrega productos (con su talla) a "Mi pedido", escribe su nombre y teléfono,
 * y lo envía. El pedido se registra en el panel (Pedidos) y se abre WhatsApp con el detalle.
 * Si el registro falla por la conexión, igual se abre WhatsApp: nunca se pierde una venta.
 * El servidor vuelve a validar todo y calcula los precios.
 */
'use strict';
// DATOS se define en Catalogo.html (única línea procesada por el servidor).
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
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v);
  });
  hijos.flat().forEach(h => { if (h !== null && h !== undefined && h !== false) e.appendChild(h instanceof Node ? h : document.createTextNode(String(h))); });
  return e;
}

function vaciar(nodo) { while (nodo.firstChild) nodo.removeChild(nodo.firstChild); return nodo; }

function enlaceWhatsApp(p, talla) {
  const texto = `Hola ${DATOS.negocio}, me interesa: ${p.nombre} (código ${p.codigo})` +
    (talla ? `, talla ${talla.talla}` : '') + '. ¿Está disponible?';
  return `${HTTPS}wa.me/${DATOS.whatsapp}?text=${encodeURIComponent(texto)}`;
}

function textoTalla(t) { return t.talla + (t.medida !== '' ? ` (${t.medida} cm)` : ''); }

/** Mensaje breve flotante (por ejemplo, "Agregado a tu pedido"). */
let temporizadorAviso = null;
function avisar(texto) {
  document.querySelectorAll('.aviso-flotante').forEach(a => a.remove());
  const a = el('div', { class: 'aviso-flotante', role: 'status' }, texto);
  document.body.appendChild(a);
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => a.remove(), 2200);
}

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
  const puedePedir = !!DATOS.whatsapp && p.tallas.every(t => t.sku);
  const boton = DATOS.whatsapp ? el('a', {
    class: 'consultar' + (puedePedir ? ' secundario' : ''), target: '_blank', rel: 'noopener', href: enlaceWhatsApp(p, elegida)
  }, puedePedir ? 'Consultar' : 'Consultar por WhatsApp') : null;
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
  const agregar = puedePedir ? el('button', {
    type: 'button', class: 'agregar', onclick: () => {
      if (!elegida) {
        avisar('Elige una talla');
        tallas.classList.add('resaltar');
        setTimeout(() => tallas.classList.remove('resaltar'), 1400);
        return;
      }
      agregarAlPedido(p, elegida);
    }
  }, 'Agregar al pedido') : null;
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
      el('div', { class: 'acciones' }, agregar, boton)));
}

// ------------------------------------------------------------ pedido
const CLAVE_PEDIDO = 'fo4all_pedido';
const CLAVE_CLIENTE = 'fo4all_cliente';
const MAX_CANTIDAD = 10;
const Guardado = {
  leer(k, defecto) { try { return JSON.parse(window.localStorage.getItem(k)) || defecto; } catch (e) { return defecto; } },
  guardar(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navegador sin almacenamiento */ } }
};
let pedido = []; // [{ sku, codigo, nombre, talla, precio, cantidad }]

function totalPedido() { return pedido.reduce((s, l) => s + l.precio * l.cantidad, 0); }
function unidadesPedido() { return pedido.reduce((s, l) => s + l.cantidad, 0); }
function guardarPedido() { Guardado.guardar(CLAVE_PEDIDO, pedido); dibujarBarraPedido(); }

/** Recupera el pedido guardado en el teléfono: conserva solo lo que sigue disponible, con el precio actual. */
function restaurarPedido() {
  const disponibles = {};
  DATOS.productos.forEach(p => p.tallas.forEach(t => { if (t.sku) disponibles[t.sku] = { p: p, t: t }; }));
  const guardado = Guardado.leer(CLAVE_PEDIDO, []);
  pedido = (Array.isArray(guardado) ? guardado : []).filter(l => l && disponibles[l.sku]).map(l => {
    const d = disponibles[l.sku];
    return {
      sku: l.sku, codigo: d.p.codigo, nombre: d.p.nombre, talla: textoTalla(d.t), precio: d.t.precio,
      cantidad: Math.min(Math.max(1, Math.round(Number(l.cantidad) || 1)), MAX_CANTIDAD)
    };
  });
  guardarPedido();
}

function agregarAlPedido(p, t) {
  const linea = pedido.find(l => l.sku === t.sku);
  if (linea) {
    if (linea.cantidad >= MAX_CANTIDAD) return avisar('Para más unidades, escríbenos por WhatsApp');
    linea.cantidad++;
  } else {
    pedido.push({ sku: t.sku, codigo: p.codigo, nombre: p.nombre, talla: textoTalla(t), precio: t.precio, cantidad: 1 });
  }
  guardarPedido();
  avisar(`Agregado a tu pedido: ${p.nombre} · ${textoTalla(t)}`);
}

/** Barra fija inferior con la cantidad y el total; al tocarla se abre el pedido. */
function dibujarBarraPedido() {
  let barra = document.getElementById('barraPedido');
  if (!barra) {
    barra = el('button', { id: 'barraPedido', type: 'button', class: 'barra-pedido oculto', onclick: abrirPedido });
    document.body.appendChild(barra);
  }
  vaciar(barra);
  const n = unidadesPedido();
  barra.classList.toggle('oculto', !n);
  document.body.classList.toggle('con-pedido', !!n);
  barra.appendChild(el('span', { class: 'insignia' }, String(n)));
  barra.appendChild(el('span', { class: 'barra-texto' }, 'Ver mi pedido'));
  barra.appendChild(el('strong', {}, FORMATO.format(totalPedido())));
}

function abrirPedido() {
  cerrarPedido();
  const hoja = el('div', { class: 'hoja-pedido', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tu pedido' });
  const velo = el('div', { class: 'velo-pedido', id: 'veloPedido', onclick: ev => { if (ev.target === velo) cerrarPedido(); } }, hoja);
  document.body.appendChild(velo);
  document.body.classList.add('sin-scroll');
  dibujarHojaPedido(hoja);
}

function cerrarPedido() {
  const velo = document.getElementById('veloPedido');
  if (velo) velo.remove();
  document.body.classList.remove('sin-scroll');
}

/** Teléfono en dígitos con código de país (569XXXXXXXX) o vacío si no es válido. */
function telefonoValido(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (/^9\d{8}$/.test(d)) d = '56' + d;
  return /^\d{8,15}$/.test(d) ? d : '';
}

function dibujarHojaPedido(hoja) {
  vaciar(hoja);
  hoja.appendChild(el('div', { class: 'hoja-cabecera' },
    el('h2', {}, 'Tu pedido'),
    el('button', { type: 'button', class: 'cerrar', 'aria-label': 'Cerrar', onclick: cerrarPedido }, '×')));
  if (!pedido.length) {
    hoja.appendChild(el('p', { class: 'vacio' }, 'Tu pedido está vacío. Elige una talla y toca «Agregar al pedido».'));
    hoja.appendChild(el('button', { type: 'button', class: 'boton-secundario', onclick: cerrarPedido }, 'Ver el catálogo'));
    return;
  }
  pedido.forEach((l, i) => {
    const cambiar = delta => {
      const n = l.cantidad + delta;
      if (n > MAX_CANTIDAD) return avisar('Para más unidades, escríbenos por WhatsApp');
      if (n < 1) pedido.splice(i, 1); else l.cantidad = n;
      guardarPedido();
      dibujarHojaPedido(hoja);
    };
    hoja.appendChild(el('div', { class: 'linea' },
      el('div', { class: 'linea-info' },
        el('div', { class: 'nombre' }, l.nombre),
        el('div', { class: 'descripcion' }, `Talla ${l.talla} · ${FORMATO.format(l.precio)} c/u`)),
      el('div', { class: 'linea-control' },
        el('button', { type: 'button', 'aria-label': l.cantidad === 1 ? 'Quitar' : 'Uno menos', onclick: () => cambiar(-1) }, l.cantidad === 1 ? '×' : '−'),
        el('strong', {}, String(l.cantidad)),
        el('button', { type: 'button', 'aria-label': 'Uno más', onclick: () => cambiar(1) }, '+'))));
  });
  hoja.appendChild(el('div', { class: 'total-pedido' }, el('span', {}, 'Total'), el('strong', {}, FORMATO.format(totalPedido()))));

  const cliente = Guardado.leer(CLAVE_CLIENTE, {});
  const nombre = el('input', { id: 'pedidoNombre', autocomplete: 'name', maxlength: 60, placeholder: 'Tu nombre', value: cliente.cliente || '' });
  const telefono = el('input', { id: 'pedidoTelefono', type: 'tel', autocomplete: 'tel', inputmode: 'tel', maxlength: 20, placeholder: '+56 9 1234 5678', value: cliente.telefono || '' });
  const notas = el('textarea', { id: 'pedidoNotas', maxlength: 200, rows: 2, placeholder: '¿Retiro o envío? ¿Alguna consulta?' });
  const trampa = el('input', { name: 'sitio', tabindex: '-1', autocomplete: 'off', class: 'trampa', 'aria-hidden': 'true' });
  const error = el('div', { class: 'error oculto', role: 'alert' });
  const enviar = el('button', { type: 'submit', class: 'enviar' }, 'Enviar pedido por WhatsApp');
  const mostrarError = texto => { error.textContent = texto; error.classList.remove('oculto'); };
  [nombre, telefono].forEach(c => c.addEventListener('input', () => error.classList.add('oculto')));

  hoja.appendChild(el('form', {
    class: 'form-pedido', novalidate: 'novalidate', onsubmit: ev => {
      ev.preventDefault();
      error.classList.add('oculto');
      const datosCliente = { cliente: nombre.value.trim(), telefono: telefono.value.trim(), notas: notas.value.trim() };
      if (!datosCliente.cliente) return mostrarError('Escribe tu nombre.');
      if (!telefonoValido(datosCliente.telefono)) return mostrarError('Escribe un teléfono válido, por ejemplo +56 9 1234 5678.');
      Guardado.guardar(CLAVE_CLIENTE, { cliente: datosCliente.cliente, telefono: datosCliente.telefono });
      enviar.disabled = true;
      enviar.textContent = 'Enviando…';
      const lineas = pedido.map(l => ({ sku: l.sku, cantidad: l.cantidad }));
      enviarAlServidor(Object.assign({ sitio: trampa.value, lineas: lineas }, datosCliente)).then(r => {
        // Error de negocio (por ejemplo, un producto se agotó): se informa y el cliente corrige.
        if (r && r.ok === false && !r.red) {
          enviar.disabled = false;
          enviar.textContent = 'Enviar pedido por WhatsApp';
          return mostrarError(r.error || 'No se pudo enviar el pedido.');
        }
        // Pedido registrado (o sin conexión con el servidor): se abre WhatsApp igual.
        const id = r && r.ok && r.datos ? r.datos.id : '';
        const url = enlacePedidoWhatsApp(id, datosCliente);
        pedido = [];
        guardarPedido();
        mostrarConfirmacion(hoja, id, datosCliente.cliente, url);
        setTimeout(() => { try { window.top.location.href = url; } catch (e) { window.location.href = url; } }, 1200);
      });
    }
  },
    el('label', { for: 'pedidoNombre' }, 'Nombre'), nombre,
    el('label', { for: 'pedidoTelefono' }, 'Teléfono (WhatsApp)'), telefono,
    el('label', { for: 'pedidoNotas' }, 'Comentario (opcional)'), notas,
    trampa, error, enviar,
    el('p', { class: 'descripcion nota' }, 'Aún no pagas nada: te confirmaremos disponibilidad, forma de pago y entrega por WhatsApp.')));
}

/** Mensaje de WhatsApp con el detalle del pedido. */
function enlacePedidoWhatsApp(id, c) {
  const lineas = pedido.map(l => `• ${l.cantidad} × ${l.nombre} (talla ${l.talla}) — ${FORMATO.format(l.precio * l.cantidad)}`);
  const texto = [`Hola ${DATOS.negocio}, quiero hacer este pedido` + (id ? ` (N° ${id})` : '') + ':', '']
    .concat(lineas, ['', `Total: ${FORMATO.format(totalPedido())}`, `Nombre: ${c.cliente}`, `Teléfono: ${c.telefono}`])
    .concat(c.notas ? [`Comentario: ${c.notas}`] : []).join('\n');
  return `${HTTPS}wa.me/${DATOS.whatsapp}?text=${encodeURIComponent(texto)}`;
}

/**
 * Envía el pedido al servidor. En la página de Apps Script usa google.script.run; en GitHub Pages,
 * una solicitud POST a la aplicación (APLICACION, definida en catalogo/index.html).
 * Devuelve { ok, datos } | { ok: false, error } | { ok: false, red: true } (sin conexión o sin respuesta).
 */
function enviarAlServidor(datos) {
  const limite = new Promise(res => setTimeout(() => res({ ok: false, red: true }), 15000));
  let envio;
  if (window.google && google.script && google.script.run) {
    envio = new Promise(res => google.script.run.withSuccessHandler(res)
      .withFailureHandler(() => res({ ok: false, red: true })).api('pedidoCrear', null, datos));
  } else if (window.APLICACION) {
    envio = fetch(window.APLICACION, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ accion: 'pedidoCrear', datos: datos })
    }).then(r => r.json()).catch(() => ({ ok: false, red: true }));
  } else {
    envio = Promise.resolve({ ok: false, red: true });
  }
  return Promise.race([envio, limite]);
}

function mostrarConfirmacion(hoja, id, nombre, url) {
  vaciar(hoja);
  hoja.appendChild(el('div', { class: 'confirmacion' },
    el('div', { class: 'marca-ok' }, '✓'),
    el('h2', {}, `¡Gracias, ${nombre.split(' ')[0]}!`),
    el('p', {}, id ? `Tu pedido N° ${id} quedó registrado.` : 'Tu pedido está listo.'),
    el('p', { class: 'descripcion' }, 'Se abrirá WhatsApp con el detalle: solo toca Enviar y te responderemos a la brevedad.'),
    el('a', { class: 'enviar', href: url, target: '_top', rel: 'noopener' }, 'Abrir WhatsApp'),
    el('button', { type: 'button', class: 'boton-secundario', onclick: cerrarPedido }, 'Seguir viendo el catálogo')));
}

// ------------------------------------------------------------ redes sociales y teléfono
// Íconos dibujados con figuras simples (sin imágenes externas). Las direcciones salen de
// Configuración → Negocio (WhatsApp, Instagram, Facebook): al cambiarlas allí, cambian aquí.
const SVG_NS = 'http:' + '\/\/' + 'www.w3.org/2000/svg';
const ICONOS = {
  instagram: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 5.5, fill: 'none', stroke: '#fff', 'stroke-width': 2 }],
    ['circle', { cx: 12, cy: 12, r: 4.2, fill: 'none', stroke: '#fff', 'stroke-width': 2 }],
    ['circle', { cx: 17.2, cy: 6.8, r: 1.3, fill: '#fff' }]],
  facebook: [['path', { fill: '#fff', d: 'M13.5 22v-8.2h2.8l.4-3.3h-3.2V8.4c0-.9.3-1.6 1.6-1.6h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.5H7.4v3.3h2.8V22z' }]],
  whatsapp: [['path', { fill: 'none', stroke: '#fff', 'stroke-width': 1.9, 'stroke-linejoin': 'round', d: 'M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z' }],
    ['path', { fill: '#fff', d: 'M9.1 7.6c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.2-.2.3 0 .6.5.9 1.3 1.7 2.2 2.2.2.1.4.1.5 0l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.2.1.4.2.4.4 0 .6-.2 1.1-.6 1.5-.5.4-1.3.6-2 .4-1.4-.4-2.7-1.1-3.8-2.2-1-1-1.8-2.2-2.1-3.5-.2-.8 0-1.5.4-2.1z' }]]
};
function icono(nombre) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  ICONOS[nombre].forEach(([tag, attrs]) => {
    const f = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => f.setAttribute(k, v));
    svg.appendChild(f);
  });
  return svg;
}

/** 56973219088 → "+56 9 7321 9088". */
function telefonoLegible(numero) {
  const m = /^569(\d{4})(\d{4})$/.exec(numero);
  return m ? `+56 9 ${m[1]} ${m[2]}` : '+' + numero;
}

/** Botones grandes de Instagram, Facebook y WhatsApp (solo los configurados). */
function dibujarRedes(contenedor, titulo) {
  if (!contenedor) return;
  vaciar(contenedor);
  const botones = [];
  const boton = (clase, href, nombre, detalle) => el('a', { class: 'red ' + clase, href: href, target: '_blank', rel: 'noopener' },
    icono(clase), el('strong', {}, nombre), el('span', {}, detalle));
  if (DATOS.instagram) botones.push(boton('instagram', `${HTTPS}www.instagram.com/${encodeURIComponent(DATOS.instagram)}/`, 'Instagram', '@' + DATOS.instagram));
  if (DATOS.facebook) botones.push(boton('facebook', `${HTTPS}www.facebook.com/${encodeURIComponent(DATOS.facebook)}`, 'Facebook', DATOS.facebook));
  if (DATOS.whatsapp) botones.push(boton('whatsapp', `${HTTPS}wa.me/${DATOS.whatsapp}`, 'WhatsApp', telefonoLegible(DATOS.whatsapp)));
  if (!botones.length) return;
  contenedor.appendChild(el('p', { class: 'titulo-redes' }, titulo));
  contenedor.appendChild(el('div', { class: 'lista-redes' }, botones));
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
  dibujarRedes(document.getElementById('redes'), 'Síguenos y escríbenos');
  dibujarRedes(document.getElementById('redes-pie'), '¿Dudas o buscas otra talla? Escríbenos');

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
  if (DATOS.whatsapp) restaurarPedido();
}
