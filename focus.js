// ================================
// UTILIDADES (localStorage)
// ================================
function leer(clave, porDefecto) {
    try {
        const v = localStorage.getItem(clave);
        return v === null ? porDefecto : JSON.parse(v);
    } catch (e) { return porDefecto; }
}
function guardar(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {}
}

// Fecha local en formato AAAA-MM-DD (no usa UTC, así no cambia de día por la zona horaria)
function hoyISO(d = new Date()) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const $ = id => document.getElementById(id);
let prefs = Object.assign({ sonido: true, animaciones: true, nombre: '', desde: hoyISO(), snd: '', vol: 0.6 }, leer('allifocus_prefs', {}));
function guardarPrefs() { guardar('allifocus_prefs', prefs); }

// ================================
// EFECTOS DE SONIDO (assets/sfx). Se activan o desactivan en Perfil > Preferencias.
// Cada efecto tiene su propio volumen para que todos suenen parejos.
// ================================
let turnoSqueeze = 0;   // cuál de los 7 sonidos "squeeze" toca (se comparte entre Floppy y Pacey)
const SFX = {
    click:   ['click.mp3', 1],      // al pulsar botones
    inicio:  ['inicio.mp3', 1],     // al empezar una sesión
    comprar: ['comprar.mp3', 0.35], // al comprar comida
    item:    ['item.mp3', 0.4],     // un momento después, cuando se guarda en el inventario
    fin:     ['fin.mp3', 0.3],      // al terminar la sesión (o el descanso)
    moneda:  ['moneda.mp3', 1],     // al conseguir monedas
    squeeze1: ['squeeze1.mp3', 0.9], squeeze2: ['squeeze2.mp3', 0.9], squeeze3: ['squeeze3.mp3', 0.9], squeeze4: ['squeeze4.mp3', 0.9],  // al tocar a Floppy o Pacey:
    squeeze5: ['squeeze5.mp3', 0.9], squeeze6: ['squeeze6.mp3', 0.9], squeeze7: ['squeeze7.mp3', 0.9]   // suena uno por clic, en orden y en bucle
};
const sfxBase = {};
function precargarSfx() {
    Object.keys(SFX).forEach(n => { const a = new Audio(`assets/sfx/${SFX[n][0]}`); a.preload = 'auto'; sfxBase[n] = a; });
}
function sfx(nombre, retraso) {
    if (!prefs.sonido || !SFX[nombre]) return;
    const reproducir = () => {
        if (!sfxBase[nombre]) { const a = new Audio(`assets/sfx/${SFX[nombre][0]}`); a.preload = 'auto'; sfxBase[nombre] = a; }
        const copia = sfxBase[nombre].cloneNode(); // así pueden sonar varios efectos a la vez
        copia.volume = SFX[nombre][1];
        const p = copia.play();
        if (p && p.catch) p.catch(() => {});       // si el navegador bloquea el audio, la app sigue igual
    };
    if (retraso) setTimeout(reproducir, retraso); else reproducir();
}

// ================================
// PANTALLA DE CARGA
// ================================
// 1) Aparece solo "..." en pantalla. Por curiosidad el usuario hace clic: ese toque inicia la música
//    ("Loading Wait") y aparece "¡Bienvenido, [usuario]!".
// 2) Enseguida sale la pantalla de carga normal (logo + barra) con la música sonando.
// 3) Al llenarse la barra aparece solo el botón "Empezar"; al pulsarlo suena "Loading" y se entra a la app.
(function pantallaCarga() {
    const el = $('carga');
    if (!el) return;
    const puerta = $('carga-puerta'), txt = $('carga-puerta-txt');
    const barra = el.querySelector('.carga-barra'), bien = $('carga-bienvenida'), boton = $('carga-entrar');
    const musica = new Audio('assets/sfx/loading-wait.mp3');
    musica.loop = true; musica.volume = 0.6;
    const sonidoLoading = new Audio('assets/sfx/loading.mp3');   // suena una vez, al pulsar "Empezar"
    sonidoLoading.preload = 'auto'; sonidoLoading.volume = 0.7;
    const MINIMO = 3000, MAXIMO = 8000, FUNDIDO = 1000, SALUDO = 2500, T_SALE = 850;
    let inicio = performance.now();
    let abierta = false, completa = false, saliendo = false, cargado = false;

    // ---- Música: se intenta al abrir; si el navegador la bloquea, arranca con el primer clic (el de "...") ----
    function sonar() {
        if (!prefs.sonido || completa || saliendo || !musica.paused) return;
        const p = musica.play();
        if (p && p.catch) p.catch(() => {});
    }
    sonar();

    // ---- Paso 1: "..." -> clic -> "¡Bienvenido, usuario!" -> pantalla de carga ----
    function abrirPuerta() {
        if (abierta) return;
        abierta = true;
        sonar();                                                     // el clic desbloquea el audio
        const nombre = (prefs.nombre || '').trim();
        txt.classList.add('saliendo');                                   // 1) los puntos suben y desaparecen
        setTimeout(() => {                                           // 2) aparece el saludo, palabra por palabra hacia arriba
            txt.classList.remove('saliendo');
            txt.textContent = nombre ? `¡Bienvenido, ${nombre}!` : '¡Bienvenido!';
            if (window.animarLetras) window.animarLetras(txt);
        }, T_SALE);
        setTimeout(() => txt.classList.add('saliendo'), T_SALE + SALUDO);   // 3) el saludo sube y desaparece
        setTimeout(() => {                                           // 4) sube la pantalla de carga (logo + barra)
            el.classList.remove('en-puerta');
            inicio = performance.now();
            requestAnimationFrame(paso);
        }, T_SALE + SALUDO + T_SALE);
    }
    puerta.addEventListener('click', abrirPuerta);
    puerta.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirPuerta(); } });
    puerta.focus();

    // ---- Paso 2: barra de carga de 0 a 100 % ----
    function pintar(p) { barra.style.setProperty('--p', p.toFixed(1) + '%'); barra.setAttribute('aria-valuenow', Math.round(p)); }
    function paso() {
        const t = performance.now() - inicio;
        let p = Math.min(1, t / MINIMO) * 100;                       // avanza con el tiempo mínimo...
        if (!cargado && t < MAXIMO) p = Math.min(p, 92);             // ...pero espera en 92 % hasta que todo esté cargado
        pintar(p);
        if (p >= 100) return terminar();
        requestAnimationFrame(paso);
    }
    function terminar() {
        if (completa) return;
        completa = true;
        pintar(100);
        setTimeout(() => { bien.hidden = false; if (window.animarLetras) window.animarLetras(boton); boton.focus(); }, 250);   // aparece solo el botón "Empezar"
    }
    pintar(0);

    const pagina = new Promise(res => document.readyState === 'complete' ? res() : window.addEventListener('load', res, { once: true }));
    const fuentes = document.fonts ? document.fonts.ready : Promise.resolve();
    const sprite = new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = 'assets/floppy/idle.webp'; });
    Promise.all([pagina, fuentes, sprite]).then(() => { cargado = true; });

    // ---- Paso 3: botón "Empezar" ----
    boton.addEventListener('click', () => {
        if (saliendo || !completa) return;
        saliendo = true;
        if (prefs.sonido) {
            sonidoLoading.currentTime = 0;
            const p = sonidoLoading.play();
            if (p && p.catch) p.catch(() => {});
        }
        el.classList.add('oculta');                                  // desvanecimiento suave de la pantalla
        document.querySelector('.app').classList.add('entrando');    // la app aparece mientras tanto
        const v0 = musica.volume, t0 = performance.now();
        const bajar = setInterval(() => {                            // la música baja de volumen al mismo ritmo
            const k = Math.min(1, (performance.now() - t0) / FUNDIDO);
            musica.volume = Math.max(0, v0 * (1 - k));
            if (k >= 1) { clearInterval(bajar); musica.pause(); }
        }, 40);
        setTimeout(() => el.remove(), FUNDIDO + 100);                // "Loading" sigue sonando aunque se quite la pantalla
    });
})();

let avisoTimeout;
function mostrarAviso(texto, img) {
    const a = document.getElementById('aviso');
    a.textContent = '';
    if (img) { const i = document.createElement('img'); i.className = 'mini'; i.src = img; i.alt = ''; a.append(i); }
    a.append(texto);
    a.classList.add('visible');
    clearTimeout(avisoTimeout);
    avisoTimeout = setTimeout(() => a.classList.remove('visible'), 2600);
}

// ================================
// RACHA (🔥)
// ================================
// La racha solo sube cuando el usuario completa una sesión de enfoque,
// y solo una vez por día (aunque complete varias sesiones el mismo día).

function obtenerRachaGuardada() {
    return parseInt(localStorage.getItem('allifocus_racha') || '0');
}

function mostrarRacha() {
    const racha = obtenerRachaGuardada();
    const el = document.getElementById('racha');
    el.textContent = '';
    const txt = document.createElement('span');
    txt.textContent = 'Racha';
    const img = document.createElement('img');
    img.className = 'fuego'; img.src = 'recursos/fuego.png'; img.alt = ''; img.height = 20;
    img.onerror = () => img.remove(); // si falta la imagen, solo queda el número
    const num = document.createElement('b');
    num.textContent = String(racha);
    el.append(txt, img, num); // cada pieza va en su propio hueco: el número no se encima
}

// Se llama desde el temporizador cuando termina una sesión de enfoque.
function completarSesionEnfoque() {
    const hoy = new Date().toDateString();
    const ultimoDiaCompletado = localStorage.getItem('allifocus_ultimo_dia_completado');

    if (ultimoDiaCompletado === hoy) {
        // Ya se registró una sesión hoy, la racha no vuelve a subir.
        return;
    }

    let racha = obtenerRachaGuardada();

    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);

    if (ultimoDiaCompletado === ayer.toDateString()) {
        racha += 1; // El usuario vino ayer y hoy también -> la racha continúa.
    } else {
        racha = 1; // Se rompió la racha, o es la primera sesión de siempre.
    }

    localStorage.setItem('allifocus_racha', racha);
    localStorage.setItem('allifocus_ultimo_dia_completado', hoy);
    if (racha > leer('allifocus_mejor_racha', 0)) guardar('allifocus_mejor_racha', racha);
    // Recompensa por constancia: monedas extra al alcanzar ciertos días seguidos (una vez por día, no se repite al recargar)
    const premioHito = HITOS_RACHA[racha];
    if (premioHito) {
        guardar('allifocus_monedas', obtenerMonedas() + premioHito);
        hitoMsg = ` · Racha de ${racha} días: +${premioHito} monedas`;
    }
    mostrarRacha();
}

// ================================
// FECHA
// ================================
function mostrarFecha() {
    const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    let fecha = new Date().toLocaleDateString('es-ES', opciones);
    fecha = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    document.getElementById('fecha').textContent = fecha;
}

// ================================
// SALUDO ALEATORIO
// ================================
function mostrarSaludo() {
    const saludos = [
        '¡Hola de nuevo!',
        '¡Bienvenido de vuelta!',
        '¡Qué gusto verte!',
        '¡A por otro gran día!',
        '¿Listo para enfocarte?'
    ];
    const random = saludos[Math.floor(Math.random() * saludos.length)];
    document.getElementById('saludo').textContent =
        prefs.nombre ? random.replace(/([!?])$/, `, ${prefs.nombre}$1`) : random;
}

// ================================
// MENSAJE MOTIVACIONAL
// ================================
function mostrarMotivacion() {
    const mensajes = [
        '¿Todo listo para tu próxima sesión de enfoque?',
        'Un pequeño paso hoy, un gran logro mañana.',
        'Tu mente está lista, ¡empecemos!',
        'Cada sesión te acerca a tu meta.',
        '¡Vamos a lograrlo juntos!'
    ];
    const random = mensajes[Math.floor(Math.random() * mensajes.length)];
    document.getElementById('motivacion').textContent = random;
}

// ================================
// NAVEGACIÓN ENTRE VISTAS
// ================================
function irAVista(nombre) {
    document.querySelectorAll('.vista').forEach(v => v.classList.remove('visible'));
    document.getElementById('vista-' + nombre).classList.add('visible');
    document.querySelectorAll('.nav-item').forEach(h =>
        h.classList.toggle('activo', h.dataset.vista === nombre));
    if (nombre === 'perfil') { pintarPerfil(); Pacey.celebrar(); }
    if (nombre === 'inicio') pintarInicio();
    if (nombre === 'tienda') mostrarEstado();
    if (nombre === 'guias') pintarGuias();
    window.scrollTo({ top: 0 });
}

// ================================
// MONEDAS, SESIONES Y MOCHILA
// ================================
const PREMIO_SESION = 10;
const HITOS_RACHA = { 3: 15, 7: 30, 14: 60, 30: 120 }; // días seguidos -> monedas extra
let hitoMsg = '';

// Ilustraciones de la tienda (los productos antiguos sin imagen siguen mostrando su emoji)
const IMG_ITEM = { Fresa: 'recursos/fresa.png', Jugo: 'recursos/jugo.png', Lechuga: 'recursos/lechuga.png', Zanahoria: 'recursos/zanahoria.png' };

function iconoItem(nombre, d) {
    if (!IMG_ITEM[nombre]) { const s = document.createElement('span'); s.textContent = d.icono || ''; return s; }
    const im = document.createElement('img');
    im.className = 'mini'; im.src = IMG_ITEM[nombre]; im.alt = nombre;
    return im;
}

function pintarMochila(el, prefijo, vacio) {
    const items = Object.entries(leer('allifocus_mochila', {}));
    el.textContent = prefijo;
    if (!items.length) { el.append(vacio); return; }
    items.forEach(([n, d]) => {
        const w = document.createElement('span');
        w.className = 'item-mochila';
        w.append(iconoItem(n, d), ` ×${d.cantidad}`);
        el.appendChild(w);
    });
}

function obtenerMonedas() { return leer('allifocus_monedas', 0); }

function mostrarEstado() {
    const m = obtenerMonedas();
    const el = $('monedas');
    const antes = el.dataset.v;
    el.querySelector('b').textContent = m;
    if (antes !== undefined && antes !== String(m)) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    el.dataset.v = m;
    $('tienda-saldo').textContent = m;
    pintarMascotas(true);
    pintarInicio();
}

function sumarSesionHoy(minutos) {
    const hoy = new Date().toDateString();
    const s = leer('allifocus_sesiones', { dia: hoy, total: 0, min: 0 });
    if (s.dia !== hoy) { s.dia = hoy; s.total = 0; s.min = 0; }
    s.total += 1;
    s.min = (s.min || 0) + minutos;
    guardar('allifocus_sesiones', s);
}

function comprar(boton) {
    const precio = parseInt(boton.dataset.precio);
    const monedas = obtenerMonedas();
    if (monedas < precio) {
        mostrarAviso(`Te faltan ${precio - monedas} monedas. ¡Completa una sesión de enfoque para ganar más!`);
        sfx('click');
        return;
    }
    guardar('allifocus_monedas', monedas - precio);
    sfx('comprar');
    sfx('item', 1600); // después, como se guarda en el inventario
    const mochila = leer('allifocus_mochila', {});
    const item = boton.dataset.item;
    mochila[item] = { icono: boton.dataset.icono, cantidad: (mochila[item]?.cantidad || 0) + 1 };
    guardar('allifocus_mochila', mochila);
    mostrarEstado();
    const tarjeta = boton.closest('.comida');
    if (tarjeta) { tarjeta.classList.remove('comprada'); void tarjeta.offsetWidth; tarjeta.classList.add('comprada'); }
    mostrarAviso(`¡${item} ${item === 'Jugo' ? 'añadido' : 'añadida'} a tu mochila!`, IMG_ITEM[item]);
}

// ================================
// TEMPORIZADOR POMODORO
// ================================
// Ciclo: Concentración -> Descanso corto (x bloques) -> Descanso largo -> repite.
// Cambia de fase solo; se detiene únicamente si el usuario pausa.
const CFG_DEF = { enfoque: 25, corto: 5, largo: 15, bloques: 4, metaDia: 50 };
const NOMBRES = { enfoque: 'Concentración', corto: 'Descanso corto', largo: 'Descanso largo' };
let cfg = Object.assign({}, CFG_DEF, leer('allifocus_cfg', {}));
let est = { fase: 'enfoque', bloque: 1, restante: cfg.enfoque * 60, corriendo: false, fin: 0 };
let intervalo = null;

function duracionFase(f) { return cfg[f] * 60; }
function guardarEstado() { guardar('allifocus_timer', est); }

function proximaFase() {
    if (est.fase === 'enfoque') return { fase: est.bloque >= cfg.bloques ? 'largo' : 'corto', bloque: est.bloque };
    if (est.fase === 'corto') return { fase: 'enfoque', bloque: est.bloque + 1 };
    return { fase: 'enfoque', bloque: 1 };
}

function formato(seg) {
    return String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
}

// Dibuja el tiempo con cada carácter en su propio hueco de ancho fijo (la tipografía no tiene dígitos tabulares).
function pintarDigitos(el, texto) {
    if (el.children.length !== texto.length) {
        el.textContent = '';
        [...texto].forEach(ch => { const s = document.createElement('span'); s.className = ch === ':' ? 'sep' : 'd'; el.appendChild(s); });
    }
    [...texto].forEach((ch, i) => { if (el.children[i].textContent !== ch) el.children[i].textContent = ch; });
    el.setAttribute('aria-label', texto.replace(':', ' minutos ') + ' segundos');
}

function pintarTimer() {
    const sig = proximaFase();
    document.getElementById('fase-nombre').textContent = NOMBRES[est.fase];
    document.getElementById('pomodoro-info').textContent = `Pomodoro ${est.bloque} de ${cfg.bloques}`;
    document.getElementById('siguiente-fase').textContent =
        sig.fase === 'enfoque' ? `Siguiente: Concentración · ${cfg.enfoque} min`
                               : `Descanso siguiente: ${cfg[sig.fase]} min`;
    pintarDigitos($('tiempo'), formato(est.restante));
    document.title = est.corriendo ? `${formato(est.restante)} · Allífocus` : 'Allífocus';
    document.querySelector('.fondoapp').dataset.fase = est.fase;
    $('anillo').style.strokeDashoffset = String(565.49 * (1 - est.restante / duracionFase(est.fase)));

    const puntos = document.getElementById('puntos');
    puntos.innerHTML = '';
    for (let i = 1; i <= cfg.bloques; i++) {
        const p = document.createElement('span');
        const hecho = i < est.bloque || (i === est.bloque && est.fase !== 'enfoque');
        p.className = hecho ? 'hecho' : (i === est.bloque ? 'actual' : '');
        puntos.appendChild(p);
    }

    const iniciado = est.restante < duracionFase(est.fase);
    document.getElementById('btn-iniciar').textContent = est.corriendo ? 'Pausar' : (iniciado ? 'Continuar' : 'Iniciar');
    Floppy.activo(est.corriendo && est.fase === 'enfoque');

    let msg;
    if (!est.corriendo) msg = iniciado ? 'En pausa.' : 'Pulsa Iniciar cuando estés listo.';
    else if (est.fase === 'enfoque') msg = 'Concéntrate en tu tarea.';
    else msg = 'Levántate, estírate o bebe agua.';
    document.getElementById('estado-timer').textContent = msg;
    $('ciclos-hoy').textContent = `Ciclos completos hoy: ${ciclosHoy()}`;
}

// Un ciclo completo son todos los bloques de estudio seguidos del descanso largo.
function ciclosHoy() {
    const c = leer('allifocus_ciclos', { dia: '', n: 0 });
    return c.dia === new Date().toDateString() ? c.n : 0;
}
function sumarCiclo() {
    const hoy = new Date().toDateString();
    const c = leer('allifocus_ciclos', { dia: hoy, n: 0 });
    if (c.dia !== hoy) { c.dia = hoy; c.n = 0; }
    c.n += 1;
    guardar('allifocus_ciclos', c);
}

function pitido() { sfx('fin'); }

// Se guarda solo al completar un bloque de concentración (no cada segundo).
function acreditarBloque() {
    completarSesionEnfoque();
    sumarSesionHoy(cfg.enfoque);
    const fin = new Date();
    const h = leer('allifocus_historial', []);
    h.push({ inicio: new Date(fin - cfg.enfoque * 60000).toISOString(), fin: fin.toISOString(), min: cfg.enfoque,
             fase: 'enfoque', estado: 'completada', tarea: $('tarea-select').value });
    guardar('allifocus_historial', h.slice(-200));
    Floppy.celebrar();
    // El estudio completado suma atención a la mascota elegida (las pausas no cuentan)
    if (mascota.elegida) sumarAtencion(Math.round(cfg.enfoque * MASCOTA_CFG.atencionPorMinuto * 10) / 10);
    guardar('allifocus_monedas', obtenerMonedas() + PREMIO_SESION);
    sfx('moneda', 1500); // suena después del sonido de fin de sesión
    mostrarEstado();
}

function pasarAFase(completada) {
    if (completada && est.fase === 'enfoque') {
        acreditarBloque();
        if (est.bloque >= cfg.bloques) sumarCiclo();
        mostrarAviso(`¡Bloque completado! +${PREMIO_SESION} monedas${hitoMsg}`);
        hitoMsg = '';
        const tc = document.querySelector('.timer-card');
        tc.classList.remove('celebra'); void tc.offsetWidth; tc.classList.add('celebra');
    } else if (completada) {
        mostrarAviso('¡Descanso terminado! Vamos a concentrarnos.');
    }
    const sig = proximaFase();
    est.fase = sig.fase;
    est.bloque = sig.bloque;
    est.restante = duracionFase(est.fase);
    est.fin = Date.now() + est.restante * 1000;
    guardarEstado();
    if (completada && est.fase !== 'enfoque') Pacey.celebrar(); // Pacey llega a acompañar el descanso
}

function tick() {
    est.restante = Math.max(0, Math.ceil((est.fin - Date.now()) / 1000));
    if (est.restante <= 0) {
        pitido();
        pasarAFase(true); // sigue corriendo: cambia de fase automáticamente
    }
    pintarTimer();
}

function arrancarIntervalo() {
    clearInterval(intervalo);
    intervalo = setInterval(tick, 250);
}

function alternarTimer() {
    if (est.corriendo) {
        clearInterval(intervalo);
        est.corriendo = false;
    } else {
        est.corriendo = true;
        est.fin = Date.now() + est.restante * 1000;
        arrancarIntervalo();
        sfx('inicio');
    }
    guardarEstado();
    pintarTimer();
}

function reiniciarFase() {
    est.restante = duracionFase(est.fase);
    est.fin = Date.now() + est.restante * 1000;
    guardarEstado();
    pintarTimer();
}


function guardarAjustes() {
    const lim = (id, min, max, def) => {
        const n = parseInt(document.getElementById(id).value);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
    };
    cfg = {
        enfoque: lim('cfg-enfoque', 1, 180, CFG_DEF.enfoque),
        corto: lim('cfg-corto', 1, 60, CFG_DEF.corto),
        largo: lim('cfg-largo', 1, 90, CFG_DEF.largo),
        bloques: lim('cfg-bloques', 1, 12, CFG_DEF.bloques),
        metaDia: lim('cfg-metaDia', 10, 600, CFG_DEF.metaDia)
    };
    guardar('allifocus_cfg', cfg);
    cargarAjustesEnCampos();
    if (est.bloque > cfg.bloques) est.bloque = cfg.bloques;
    reiniciarFase();
    mostrarAviso('Ajustes guardados.');
    pintarInicio();
}

function cargarAjustesEnCampos() {
    ['enfoque', 'corto', 'largo', 'bloques', 'metaDia'].forEach(k => document.getElementById('cfg-' + k).value = cfg[k]);
}

// Recupera el estado si el usuario recargó o salió de la página.
function restaurarTimer() {
    const g = leer('allifocus_timer', null);
    if (g && NOMBRES[g.fase] && g.restante > 0) est = Object.assign(est, g);
    if (est.bloque > cfg.bloques) est.bloque = 1;
    if (est.corriendo) {
        if (est.fin > Date.now()) {
            arrancarIntervalo();
            tick();
            return;
        }
        // La fase terminó mientras la página estaba cerrada: se cuenta una vez y queda en pausa.
        est.corriendo = false;
        pasarAFase(true);
        guardarEstado();
    }
}

// ================================
// METAS: título, descripción, fecha límite y estado
// ================================
let metaEditando = null;   // id de la meta que se está editando
let filtroMetas = 'todas';

// Lee las metas y migra el formato antiguo ({ texto, hecha }) sin perder nada.
function cargarMetas() {
    const crudas = leer('allifocus_metas', []);
    let cambio = false;
    const metas = (Array.isArray(crudas) ? crudas : []).map((m, i) => {
        if (m && m.id && m.titulo !== undefined) return m;
        cambio = true;
        return { id: `m${Date.now()}_${i}`, titulo: String((m && (m.titulo || m.texto)) || 'Meta'), descripcion: '', fecha: '', hecha: !!(m && m.hecha) };
    });
    if (cambio) guardar('allifocus_metas', metas);
    return metas;
}

function estadoMeta(m) {
    if (m.hecha) return { txt: 'Completada', clase: 'ok' };
    if (!m.fecha) return { txt: 'Pendiente', clase: 'neutro' };
    const [y, mo, d] = m.fecha.split('-').map(Number);
    const f = new Date(y, mo - 1, d).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' });
    const hoy = hoyISO();
    if (m.fecha < hoy) return { txt: `Vencida · ${f}`, clase: 'alerta' };
    if (m.fecha === hoy) return { txt: 'Vence hoy', clase: 'naranja-suave' };
    return { txt: `Pendiente · ${f}`, clase: 'neutro' };
}

function ordenarMetas(a, b) {
    return (a.hecha - b.hecha) || ((a.fecha || '9999') < (b.fecha || '9999') ? -1 : (a.fecha || '9999') > (b.fecha || '9999') ? 1 : 0);
}

function pintarMetas() {
    const todas = cargarMetas();
    const hechas = todas.filter(m => m.hecha).length;
    $('metas-barra').style.width = todas.length ? Math.round(hechas / todas.length * 100) + '%' : '0%';
    $('metas-progreso-txt').textContent = todas.length ? `${hechas} de ${todas.length} metas completadas` : 'Aún no tienes metas. Crea la primera.';
    document.querySelectorAll('.filtro').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filtro === filtroMetas)));

    const ul = $('lista-metas');
    ul.innerHTML = '';
    const visibles = todas.filter(m => filtroMetas === 'todas' || (filtroMetas === 'completadas') === m.hecha).sort(ordenarMetas);
    if (!visibles.length) {
        const li = document.createElement('li');
        li.className = 'vacio';
        li.textContent = todas.length ? 'No hay metas en este filtro.' : 'Todavía no hay metas.';
        ul.appendChild(li);
    }
    visibles.forEach(m => {
        const li = document.createElement('li');
        li.className = m.hecha ? 'hecha' : '';
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.checked = m.hecha;
        cb.setAttribute('aria-label', `Marcar «${m.titulo}» como completada`);
        cb.addEventListener('change', () => alternarMeta(m.id, cb.checked));
        const info = document.createElement('div');
        info.className = 'meta-info';
        const t = document.createElement('span'); t.className = 'meta-titulo'; t.textContent = m.titulo; // textContent evita inyectar HTML
        info.appendChild(t);
        if (m.descripcion) { const d = document.createElement('span'); d.className = 'meta-desc'; d.textContent = m.descripcion; info.appendChild(d); }
        const est = estadoMeta(m);
        const b = document.createElement('span'); b.className = 'badge ' + est.clase; b.textContent = est.txt; info.appendChild(b);
        const acc = document.createElement('div');
        acc.className = 'meta-acciones';
        const ed = document.createElement('button'); ed.className = 'btn ghost'; ed.textContent = 'Editar';
        ed.setAttribute('aria-label', `Editar «${m.titulo}»`);
        ed.addEventListener('click', () => editarMeta(m.id));
        const del = document.createElement('button'); del.className = 'btn ghost peligro'; del.textContent = 'Eliminar';
        del.setAttribute('aria-label', `Eliminar «${m.titulo}»`);
        del.addEventListener('click', () => eliminarMeta(m.id));
        acc.append(ed, del);
        li.append(cb, info, acc);
        ul.appendChild(li);
    });
    llenarTareas(todas);
    pintarInicio();
}

function alternarMeta(id, hecha) {
    const metas = cargarMetas();
    const m = metas.find(x => x.id === id);
    if (!m) return;
    m.hecha = hecha;
    guardar('allifocus_metas', metas);
    pintarMetas();
    if (hecha) {
        mostrarAviso('¡Meta completada!');
        if (mascota.elegida) (mascota.elegida === 'floppy' ? Floppy : Pacey).celebrar();
    }
}

function limpiarFormMeta() {
    metaEditando = null;
    $('nueva-meta').value = ''; $('meta-desc').value = ''; $('meta-fecha').value = '';
    $('meta-form-titulo').textContent = 'Nueva meta';
    $('btn-agregar').textContent = 'Agregar meta';
    $('btn-cancelar-edicion').hidden = true;
}

function editarMeta(id) {
    const m = cargarMetas().find(x => x.id === id);
    if (!m) return;
    metaEditando = id;
    $('nueva-meta').value = m.titulo; $('meta-desc').value = m.descripcion || ''; $('meta-fecha').value = m.fecha || '';
    $('meta-form-titulo').textContent = 'Editar meta';
    $('btn-agregar').textContent = 'Guardar cambios';
    $('btn-cancelar-edicion').hidden = false;
    $('nueva-meta').focus();
}

function eliminarMeta(id) {
    const metas = cargarMetas();
    const m = metas.find(x => x.id === id);
    if (!m || !confirm(`¿Eliminar la meta «${m.titulo}»?`)) return;
    guardar('allifocus_metas', metas.filter(x => x.id !== id));
    if (metaEditando === id) limpiarFormMeta();
    pintarMetas();
}

function guardarMeta() {
    const titulo = $('nueva-meta').value.trim();
    if (!titulo) { mostrarAviso('Escribe el título de tu meta.'); $('nueva-meta').focus(); return; }
    const datos = { titulo, descripcion: $('meta-desc').value.trim(), fecha: $('meta-fecha').value };
    const metas = cargarMetas();
    const editando = metaEditando;
    if (editando) {
        const m = metas.find(x => x.id === editando);
        if (m) Object.assign(m, datos);
    } else {
        metas.push(Object.assign({ id: `m${Date.now()}${Math.random().toString(36).slice(2, 6)}`, hecha: false }, datos));
    }
    guardar('allifocus_metas', metas);
    limpiarFormMeta();
    pintarMetas();
    mostrarAviso(editando ? 'Meta actualizada.' : 'Meta creada.');
}

function iniciarMetas() {
    $('btn-agregar').addEventListener('click', guardarMeta);
    $('nueva-meta').addEventListener('keydown', e => { if (e.key === 'Enter') guardarMeta(); });
    $('btn-cancelar-edicion').addEventListener('click', limpiarFormMeta);
    document.querySelectorAll('.filtro').forEach(b => b.addEventListener('click', () => { filtroMetas = b.dataset.filtro; pintarMetas(); }));
}

// ================================
// FLOPPY: animación con hojas de sprites (assets/floppy/<animacion>.webp)
// ================================
// Cada hoja es una cuadrícula de 8×8 con 61 cuadros. Hay recursos para idle, blink y happy.
// "running" y "tap" aún no existen: running = idle con trote suave (CSS) y tap = rebote (CSS).
function crearMascota({ carpeta, selector, fps: FPS, frames: NF, diagnostico }) {
    const COLS = 8, hojas = {};
    let anim = 'idle', f = 0, last = 0, repetir = true, prox = 0, tapHasta = 0;
    const url = a => `assets/${carpeta}/${a}.webp`;
    const els = () => document.querySelectorAll(selector);
    const visible = () => [...els()].some(e => e.offsetParent !== null); // no anima lo que está oculto
    // Solo depende del interruptor de Ajustes (el modo "reducir movimiento" del sistema no la apaga)
    const movimiento = () => prefs.animaciones;
    const lista = a => hojas[a] && hojas[a].complete && hojas[a].naturalWidth > 0;

    function cargar(a) {
        if (hojas[a]) return;
        const im = new Image();
        hojas[a] = im;
        if (a === 'idle') {
            im.onload = poner;
            im.onerror = () => els().forEach(e => e.classList.add('sin-sprite')); // sin archivo: muestra un 🐰
        }
        im.src = url(a);
    }
    function poner() {
        if (!lista(anim)) return;
        const x = (f % COLS) / (COLS - 1) * 100, y = Math.floor(f / COLS) / (COLS - 1) * 100;
        els().forEach(e => {
            if (e.dataset.hoja !== anim) { e.style.backgroundImage = `url(${url(anim)})`; e.dataset.hoja = anim; }
            e.style.backgroundPosition = `${x}% ${y}%`;
        });
    }
    function reproducir(a, rep) {
        cargar(a);
        if (!lista(a)) return false; // aún no cargó: se queda en la animación actual
        anim = a; f = 0; repetir = rep; last = performance.now(); poner();
        return true;
    }
    function bucle(t) {
        if (movimiento() && !document.hidden && lista(anim) && visible()) {
            if (t - last >= 1000 / FPS[anim]) {
                last = t; f++;
                if (f >= NF[anim]) {
                    if (repetir) f = 0;
                    else { reproducir('idle', true); prox = t + 4000 + Math.random() * 4000; } // vuelve a idle
                }
                poner();
            }
            if (anim === 'idle' && t > prox && reproducir('blink', false)) { /* parpadeo ocasional */ }
        } else if (!movimiento() && lista('idle') && (anim !== 'idle' || f !== 0)) { anim = 'idle'; f = 0; poner(); }
        diag();
        requestAnimationFrame(bucle);
    }
    // Panel de diagnóstico: abre index.html#debug para verlo
    let panel;
    function diag() {
        if (!diagnostico || location.hash !== '#debug') return;
        if (!panel) {
            panel = document.createElement('pre');
            panel.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;background:#000d;color:#7CFC9A;padding:8px;font:12px monospace;max-width:92vw;white-space:pre-wrap;margin:0';
            document.body.appendChild(panel);
        }
        const est = a => !hojas[a] ? 'sin pedir' : lista(a) ? 'OK' : (hojas[a].complete ? 'NO ENCONTRADO' : 'cargando');
        panel.textContent = `idle: ${est('idle')} | blink: ${est('blink')} | happy: ${est('happy')}\n` +
            `animación=${anim} cuadro=${f} | interruptor animaciones=${prefs.animaciones}\n` +
            `busca: ${new URL(url('idle'), location.href).href}`;
    }
    function tocar() {
        sfx('squeeze' + (turnoSqueeze++ % 7 + 1));            // un sonido por clic: 1,2,3...7 y vuelve al 1
        if (anim === 'happy' || performance.now() < tapHasta) return; // sin spam
        tapHasta = performance.now() + 500;
        els().forEach(e => { e.classList.remove('tap'); void e.offsetWidth; e.classList.add('tap'); });
    }
    return {
        iniciar() {
            cargar('idle');
            setTimeout(() => { cargar('blink'); cargar('happy'); }, 1500);
            prox = performance.now() + 5000;
            els().forEach(e => {
                e.addEventListener('click', tocar);
                e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tocar(); } });
            });
            requestAnimationFrame(bucle);
        },
        celebrar() { if (movimiento()) reproducir('happy', false); }, // happy tiene prioridad
        activo(on) { els().forEach(e => e.classList.toggle('activa', on)); }
    };
}

// Floppy (liebre): 61 cuadros por animación. Pacey (tortuga): idle 46, blink 46, happy 53.
const Floppy = crearMascota({ carpeta: 'floppy', selector: '[data-floppy]', diagnostico: true,
    fps: { idle: 18, blink: 24, happy: 30 }, frames: { idle: 61, blink: 61, happy: 61 } });
// Pacey aún no tiene wake ni walking: al entrar en Perfil saluda con happy.
const Pacey = crearMascota({ carpeta: 'pacey', selector: '[data-pacey]',
    fps: { idle: 18, blink: 24, happy: 30 }, frames: { idle: 46, blink: 46, happy: 53 } });


// ================================
// INICIO, TAREAS PARA FOKUS, TIENDA
// ================================
function pintarInicio() {
    const hoy = new Date().toDateString();
    const s = leer('allifocus_sesiones', { dia: '', total: 0, min: 0 });
    const ok = s.dia === hoy;
    const metas = cargarMetas();
    const min = ok ? (s.min || 0) : 0;
    $('res-min').textContent = min;
    $('res-bloques').textContent = ok ? s.total : 0;
    $('res-meta').textContent = `${metas.filter(m => m.hecha).length}/${metas.length}`;
    // Progreso del día respecto a la meta diaria
    $('dia-barra').style.width = Math.min(100, Math.round(min / cfg.metaDia * 100)) + '%';
    $('dia-txt').textContent = min >= cfg.metaDia ? `¡Meta diaria cumplida! ${min} de ${cfg.metaDia} min` : `${min} de ${cfg.metaDia} min de tu meta diaria`;
    const ul = $('res-pendientes');
    ul.innerHTML = '';
    const pend = metas.filter(m => !m.hecha).sort(ordenarMetas);
    if (!pend.length) { const li = document.createElement('li'); li.textContent = metas.length ? 'Todo al día.' : 'Aún no tienes metas. Crea la primera en Metas.'; ul.appendChild(li); }
    pend.slice(0, 4).forEach(m => {
        const li = document.createElement('li');
        li.className = 'pendiente';
        const t = document.createElement('span'); t.textContent = m.titulo;
        const e = estadoMeta(m);
        const b = document.createElement('span'); b.className = 'badge ' + e.clase; b.textContent = e.txt;
        li.append(t, b);
        ul.appendChild(li);
    });
}

function llenarTareas(metas) {
    const sel = $('tarea-select'), actual = sel.value;
    sel.innerHTML = '';
    sel.add(new Option('(Sin tarea)', ''));
    metas.filter(m => !m.hecha).forEach(m => sel.add(new Option(m.titulo, m.titulo)));
    sel.value = [...sel.options].some(o => o.value === actual) ? actual : '';
}

function abrirTienda() { irAVista('tienda'); }

// ================================
// SONIDOS AMBIENTALES (archivos en assets/sounds, siempre en bucle)
// ================================
const SONIDOS = [
    { id: 'lluvia', n: 'Lluvia', e: '🌧️', icono: 'recursos/sonido-lluvia.png', base: 'lluvia', ogg: true },
    { id: 'viento', n: 'Viento', e: '🍃', icono: 'recursos/sonido-viento.png', base: 'viento', ogg: true },
    { id: 'naturaleza', n: 'Naturaleza', e: '🐦', icono: 'recursos/sonido-naturaleza.png', base: 'naturaleza', ogg: true },
    { id: 'musica', n: 'Música relajante', e: '🎵', icono: 'recursos/sonido-musica.png', base: 'musica-relajante', ogg: false }
];
// Los efectos vienen en .ogg; si el navegador no lo reproduce (p. ej. Safari) se usa la copia .mp3
const SOPORTA_OGG = new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== '';
function archivoSonido(s) { return `assets/sounds/${s.base}.${s.ogg && SOPORTA_OGG ? 'ogg' : 'mp3'}`; }
const audio = new Audio();
audio.loop = true;
audio.preload = 'none';

function estadoSonido(t) { $('estado-sonido').textContent = t; }
function etiquetaPlay() { $('btn-sonido-play').textContent = audio.paused ? 'Reproducir' : 'Pausar'; }

function asegurarSrc() {
    const esperado = archivoSonido(SONIDOS.find(x => x.id === prefs.snd)); // una sola pista a la vez
    if (audio.getAttribute('src') !== esperado) audio.src = esperado;
}

function elegirSonido(id, reproducir) {
    const s = SONIDOS.find(x => x.id === id);
    if (!s) return;
    prefs.snd = id; guardarPrefs();
    document.querySelectorAll('.sonido').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
    estadoSonido(`Sonido elegido: ${s.n}`);
    if (reproducir) { asegurarSrc(); audio.play().catch(() => estadoSonido('El navegador bloqueó el audio. Pulsa Reproducir.')); }
}

function iniciarSonidos() {
    SONIDOS.forEach(s => {
        const b = document.createElement('button');
        b.className = 'btn sonido'; b.dataset.id = s.id; b.title = s.n; b.setAttribute('aria-label', s.n);
        const ic = document.createElement('img'); ic.src = s.icono; ic.alt = ''; ic.className = 'sonido-icono';
        ic.onerror = () => { ic.remove(); b.textContent = `${s.e} ${s.n}`; };   // si falta la imagen, vuelve al texto
        b.appendChild(ic);
        b.addEventListener('click', () => elegirSonido(s.id, true));
        $('lista-sonidos').appendChild(b);
    });
    audio.volume = prefs.vol; $('volumen').value = Math.round(prefs.vol * 100);
    $('volumen').addEventListener('input', e => { prefs.vol = e.target.value / 100; audio.volume = prefs.vol; guardarPrefs(); });
    $('btn-sonido-play').addEventListener('click', () => {
        if (!prefs.snd) { estadoSonido('Primero elige un sonido.'); return; }
        if (audio.paused) { asegurarSrc(); audio.play().catch(() => estadoSonido('No se pudo reproducir. ¿Existe el archivo?')); }
        else audio.pause();
    });
    $('btn-sonido-stop').addEventListener('click', () => { audio.pause(); audio.currentTime = 0; });
    audio.addEventListener('play', etiquetaPlay);
    audio.addEventListener('pause', etiquetaPlay);
    audio.addEventListener('error', () => estadoSonido(`No se encontró ${audio.getAttribute('src')}. Agrega ese archivo en assets/sounds.`));
    if (prefs.snd === 'tranquilo') prefs.snd = 'musica';            // el antiguo "Ambiente tranquilo" ahora es "Música relajante"
    if (!SONIDOS.some(x => x.id === prefs.snd)) prefs.snd = '';     // sonidos que ya no existen (p. ej. Bosque)
    if (prefs.snd) elegirSonido(prefs.snd, false); // recuerda el último, sin reproducir solo
}

// ================================
// PERFIL
// ================================
function pintarPerfil() {
    const h = leer('allifocus_historial', []);
    const metas = cargarMetas();
    const stats = [
        [h.length, 'bloques completados'], [h.reduce((a, x) => a + x.min, 0), 'min de concentración'],
        [metas.filter(m => m.hecha).length, 'metas completadas'], [obtenerRachaGuardada(), 'racha actual (días)'],
        [leer('allifocus_mejor_racha', 0), 'mejor racha (días)']
    ];
    $('perfil-stats').innerHTML = stats.map(([n, t]) => `<div class="card stat"><b>${n}</b><span>${t}</span></div>`).join('');
    const ul = $('historial');
    ul.innerHTML = '';
    if (!h.length) { const li = document.createElement('li'); li.textContent = 'Aún no hay sesiones. ¡Completa tu primer bloque!'; ul.appendChild(li); }
    h.slice(-8).reverse().forEach(x => {
        const li = document.createElement('li');
        li.textContent = `${new Date(x.fin).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })} · ${x.min} min · ${x.tarea || 'Sin tarea'} · completada`;
        ul.appendChild(li);
    });
    pintarMochila($('perfil-recompensas'), '', 'Todavía no has comprado nada en la tienda.');
    $('perfil-desde').textContent = `Usas AlliFocus desde el ${prefs.desde}`;
}

// ================================
// FOTO DE PERFIL (se guarda en este dispositivo, ya recortada y reducida)
// ================================
function pintarFoto() {
    let f = '';
    try { f = localStorage.getItem('allifocus_foto') || ''; } catch (e) {}
    const hay = f.startsWith('data:image/');
    [$('perfil-foto'), $('topbar-foto')].forEach(i => { if (hay) i.src = f; i.hidden = !hay; });
    document.querySelector('.avatar-vacio').hidden = hay;
    document.querySelectorAll('.icon-btn svg').forEach(s => { s.style.display = hay ? 'none' : ''; });
    $('btn-foto').textContent = hay ? 'Cambiar foto' : 'Elegir foto';
    $('btn-quitar-foto').hidden = !hay;
}

function procesarFoto(archivo) {
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) { mostrarAviso('Elige un archivo de imagen.'); return; }
    if (archivo.size > 15 * 1024 * 1024) { mostrarAviso('La imagen es demasiado grande (máximo 15 MB).'); return; }
    const lector = new FileReader();
    lector.onerror = () => mostrarAviso('No se pudo leer esa imagen.');
    lector.onload = () => {
        const img = new Image();
        img.onerror = () => mostrarAviso('No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.');
        img.onload = () => {
            // Recorte cuadrado centrado y reducción a 256 px: ocupa poco y se ve bien en círculo
            const lado = Math.min(img.width, img.height), L = 256;
            const lienzo = document.createElement('canvas');
            lienzo.width = L; lienzo.height = L;
            const ctx = lienzo.getContext('2d');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L, L);
            ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, L, L);
            try {
                localStorage.setItem('allifocus_foto', lienzo.toDataURL('image/jpeg', 0.88));
            } catch (e) { mostrarAviso('No hay espacio para guardar la foto.'); return; }
            pintarFoto();
            mostrarAviso('Foto de perfil actualizada.');
        };
        img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
}

function iniciarFoto() {
    const entrada = $('foto-input');
    $('btn-foto').addEventListener('click', () => entrada.click());      // abre la galería o los archivos del dispositivo
    entrada.addEventListener('change', () => { procesarFoto(entrada.files && entrada.files[0]); entrada.value = ''; });
    $('btn-quitar-foto').addEventListener('click', () => {
        if (!confirm('¿Quitar tu foto de perfil?')) return;
        try { localStorage.removeItem('allifocus_foto'); } catch (e) {}
        pintarFoto();
    });
    pintarFoto();
}

function iniciarPerfil() {
    iniciarFoto();
    $('perfil-nombre').value = prefs.nombre;
    $('perfil-nombre').addEventListener('input', e => { prefs.nombre = e.target.value.trim().slice(0, 20); guardarPrefs(); mostrarSaludo(); });
    $('chk-sonido').checked = prefs.sonido;
    $('chk-anim').checked = prefs.animaciones;
    $('chk-sonido').addEventListener('change', e => { prefs.sonido = e.target.checked; guardarPrefs(); });
    $('chk-anim').addEventListener('change', e => { prefs.animaciones = e.target.checked; guardarPrefs(); });
    $('btn-restablecer').addEventListener('click', () => {
        cfg = Object.assign({}, CFG_DEF); guardar('allifocus_cfg', cfg);
        cargarAjustesEnCampos(); reiniciarFase(); mostrarAviso('Valores restablecidos');
    });
    $('btn-borrar').addEventListener('click', () => {
        if (!confirm('Se borrarán tus tareas, historial, monedas, compras y ajustes. ¿Continuar?')) return;
        Object.keys(localStorage).filter(k => k.startsWith('allifocus_')).forEach(k => localStorage.removeItem(k));
        location.reload();
    });
}

// ================================
// MASCOTAS: atención, comida y efectos temporales
// ================================
// Todos los valores del sistema están aquí para poder ajustarlos fácilmente.
const MASCOTA_CFG = {
    nombres: { floppy: 'Floppy', pacey: 'Pacey' },
    modos: { floppy: 'Modo exigente', pacey: 'Modo tranquilo' },
    inicial: 70,                                         // atención al elegir mascota por primera vez
    decaimientoPorHora: { floppy: 3, pacey: 1.8 },       // puntos que baja por hora (Floppy un poco más rápido)
    atencionPorMinuto: 0.8,                              // puntos de atención por minuto de estudio completado
    factorEfecto: 0.4,                                   // con comida, la atención baja a este % del ritmo normal
    efectoMaxHoras: 6,                                   // tope de protección acumulada
    recuperandoMin: 10,                                  // minutos que se muestra "recuperándose" tras estar en cero
    alimentos: {                                         // coinciden con los productos de la tienda
        Fresa:     { atencion: 10, horas: 1 },
        Jugo:      { atencion: 15, horas: 2 },
        Lechuga:   { atencion: 8,  horas: 1 },
        Zanahoria: { atencion: 8,  horas: 1 }
    },
    frases: ['Un paso a la vez, vamos bien.', 'Tu constancia se nota.', 'Estoy contigo cuando quieras estudiar.', 'Descansar también es parte del plan.']
};

let mascota = Object.assign({ elegida: null, atencion: 0, t: 0, efecto: null, recuperando: 0 }, leer('allifocus_mascota', {}));
if (!MASCOTA_CFG.nombres[mascota.elegida]) mascota.elegida = null;           // datos inválidos
mascota.atencion = Math.min(100, Math.max(0, Number(mascota.atencion) || 0));
if (!mascota.efecto || !(mascota.efecto.fin > mascota.efecto.ini)) mascota.efecto = null;

function guardarMascota() { guardar('allifocus_mascota', mascota); }

// Calcula la pérdida de atención desde la última marca de tiempo, una sola vez por intervalo.
// Funciona igual si la página estuvo cerrada: solo depende de las marcas de tiempo guardadas.
function actualizarAtencion() {
    if (!mascota.elegida) return;
    const ahora = Date.now();
    if (ahora <= mascota.t) { mascota.t = ahora; return; }            // reloj atrasado: no cambia nada
    const tasa = MASCOTA_CFG.decaimientoPorHora[mascota.elegida] / 3600000;
    const total = ahora - mascota.t;
    const e = mascota.efecto;
    const lento = e ? Math.max(0, Math.min(ahora, e.fin) - Math.max(mascota.t, e.ini)) : 0; // ms con protección
    const perdida = tasa * ((total - lento) + lento * MASCOTA_CFG.factorEfecto);
    mascota.atencion = Math.min(100, Math.max(0, mascota.atencion - perdida));
    mascota.t = ahora;
    if (e && ahora >= e.fin) mascota.efecto = null;
}

function sumarAtencion(puntos) {
    actualizarAtencion();
    const antes = mascota.atencion;
    mascota.atencion = Math.min(100, Math.max(0, antes + puntos));
    if (antes <= 0 && mascota.atencion > 0) mascota.recuperando = Date.now() + MASCOTA_CFG.recuperandoMin * 60000;
    guardarMascota();
}

function elegirMascota(id) {
    if (!MASCOTA_CFG.nombres[id]) return;
    actualizarAtencion();
    if (!mascota.elegida) mascota.atencion = MASCOTA_CFG.inicial;
    mascota.elegida = id;
    mascota.t = Date.now();
    guardarMascota();
    pintarMascotas(true);
}

function textoTiempo(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const p = n => String(n).padStart(2, '0');
    return `${Math.floor(s / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`;
}

function usarAlimento(nombre) {
    const def = MASCOTA_CFG.alimentos[nombre];
    const mochilaGuardada = leer('allifocus_mochila', {});
    if (!mascota.elegida) { mostrarAviso('Primero elige a tu mascota en Inicio.'); return; }
    if (!def || !mochilaGuardada[nombre] || mochilaGuardada[nombre].cantidad < 1) {
        mostrarAviso('No tienes ese alimento. Puedes comprarlo en la tienda.'); return;
    }
    mochilaGuardada[nombre].cantidad -= 1;                      // se descuenta una sola vez
    if (mochilaGuardada[nombre].cantidad <= 0) delete mochilaGuardada[nombre];
    guardar('allifocus_mochila', mochilaGuardada);
    sumarAtencion(def.atencion);
    // Efecto temporal: se amplía la protección con un tope máximo (no se acumula sin límite)
    const ahora = Date.now(), e = mascota.efecto, activo = e && e.fin > ahora;
    const fin = Math.min((activo ? e.fin : ahora) + def.horas * 3600000, ahora + MASCOTA_CFG.efectoMaxHoras * 3600000);
    mascota.efecto = { ini: activo ? e.ini : ahora, fin };
    guardarMascota();
    mostrarEstado();
    (mascota.elegida === 'floppy' ? Floppy : Pacey).celebrar();
    soltarCorazones();
    mostrarAviso(`${nombre}: +${def.atencion} de atención · protección ${Math.round((fin - ahora) / 360000) / 10} h en total`, IMG_ITEM[nombre]);
}

function mensajePet(a) {
    if (a <= 0) return '¡Aquí estoy! Podemos recuperar nuestra atención poco a poco.';
    if (Date.now() < mascota.recuperando) return '¡Qué bien, nos vamos recuperando!';
    if (a < 40) return 'Un Pomodoro nos vendría genial, sin prisa.';
    return MASCOTA_CFG.frases[new Date().getHours() % MASCOTA_CFG.frases.length];
}

// Corazones que suben desde la mascota cuando come (no se muestran si las animaciones están desactivadas)
function soltarCorazones() {
    if (!prefs.animaciones || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const escena = document.querySelector('#vista-inicio .pet-escena');
    if (!escena) return;
    for (let i = 0; i < 10; i++) {
        const c = document.createElement('img');
        c.className = 'corazon';
        c.src = 'recursos/corazon.png';
        c.alt = '';
        c.style.width = (16 + Math.random() * 14) + 'px';
        c.style.left = (24 + Math.random() * 30) + '%';      // sobre la mascota, lejos de la mochila lateral
        c.style.bottom = (42 + Math.random() * 22) + '%';
        c.style.setProperty('--dx', (Math.random() * 70 - 35) + 'px');
        c.style.setProperty('--rot', (Math.random() * 50 - 25) + 'deg');
        c.style.animationDelay = (Math.random() * 0.45) + 's';
        c.onerror = () => c.remove();
        escena.appendChild(c);
        setTimeout(() => c.remove(), 2200);
    }
}

// Comida disponible junto a la mascota: un hueco por alimento, se ilumina cuando lo tienes
function pintarSlots() {
    const cont = $('mochila-slots');
    const m = leer('allifocus_mochila', {});
    if (!cont.children.length) {
        Object.keys(MASCOTA_CFG.alimentos).forEach(n => {
            const b = document.createElement('button');
            b.className = 'slot';
            b.dataset.comida = n;
            const img = document.createElement('img');
            img.src = IMG_ITEM[n]; img.alt = '';
            const q = document.createElement('b');
            b.append(img, q);
            b.addEventListener('click', () => usarAlimento(n));
            cont.appendChild(b);
        });
    }
    cont.querySelectorAll('.slot').forEach(b => {
        const n = b.dataset.comida, cant = (m[n] && m[n].cantidad) || 0;
        b.classList.toggle('tengo', cant > 0);
        b.disabled = cant <= 0;
        b.querySelector('b').textContent = cant;
        b.setAttribute('aria-label', cant > 0 ? `Dar ${n} a tu mascota (tienes ${cant})` : `${n}: no tienes. Cómpralo en la tienda`);
    });
}

function pintarComida() {
    const ul = $('mochila-lista');
    ul.innerHTML = '';
    const m = leer('allifocus_mochila', {});
    const tengo = Object.keys(MASCOTA_CFG.alimentos).filter(n => m[n] && m[n].cantidad > 0);
    if (!tengo.length) {
        const li = document.createElement('li');
        li.textContent = 'Tu mochila está vacía. Puedes comprar comida arriba cuando quieras.';
        ul.appendChild(li);
    }
    tengo.forEach(n => {
        const d = MASCOTA_CFG.alimentos[n];
        const li = document.createElement('li');
        li.className = 'comida-item';
        const info = document.createElement('div');
        const t = document.createElement('strong'); t.textContent = `${n} ×${m[n].cantidad}`;
        const s = document.createElement('span'); s.className = 'muted'; s.textContent = `+${d.atencion} de atención · ${d.horas} h de protección`;
        info.append(t, s);
        const b = document.createElement('button');
        b.className = 'btn principal'; b.textContent = 'Usar';
        b.setAttribute('aria-label', `Usar ${n} con tu mascota`);
        b.addEventListener('click', () => usarAlimento(n));
        li.append(iconoItem(n, m[n]), info, b);
        ul.appendChild(li);
    });
}

// completo=false: solo refresca barra, mensaje y efecto (se usa cada segundo)
function pintarMascotas(completo) {
    actualizarAtencion();
    const el = mascota.elegida;
    $('vista-inicio').dataset.elegida = el || '';
    document.querySelectorAll('.elegir').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mascota === el)));
    if (completo) { pintarComida(); pintarSlots(); }
    $('pet-panel').hidden = !el;
    if (!el) return;
    const a = Math.round(mascota.atencion);
    const e = mascota.efecto, activo = e && e.fin > Date.now();
    $('pet-nombre').textContent = MASCOTA_CFG.nombres[el];
    $('pet-modo').textContent = MASCOTA_CFG.modos[el];
    $('pet-mensaje').textContent = mensajePet(mascota.atencion);
    $('pet-porc').textContent = a + '%';
    $('pet-barra-fill').style.width = a + '%';
    $('pet-barra').setAttribute('aria-valuenow', a);
    const estado = a >= 70 ? ['Con ánimo', 'ok'] : a >= 40 ? ['Estable', 'ok'] : a > 0 ? ['Baja', 'naranja-suave'] : ['En cero', 'neutro'];
    $('pet-estado').textContent = estado[0];
    $('pet-estado').className = 'badge ' + estado[1];
    $('pet-efecto').hidden = !activo;
    if (activo) $('pet-efecto').textContent = `Protección activa · quedan ${textoTiempo(e.fin - Date.now())}`;
    document.querySelectorAll('.pet-floppy, .pet-pacey').forEach(x => x.classList.toggle('triste', mascota.atencion <= 0));
}

function iniciarMascotas() {
    document.querySelectorAll('[data-efecto]').forEach(p => {
        const d = MASCOTA_CFG.alimentos[p.dataset.efecto];
        if (d) p.textContent = `+${d.atencion} atención · ${d.horas} h de protección`;
    });
    document.querySelectorAll('.elegir').forEach(b => b.addEventListener('click', () => elegirMascota(b.dataset.mascota)));
    // La mochila se abre y se cierra al pulsarla; debajo aparece la barra con la comida del inventario
    $('btn-mochila').addEventListener('click', () => {
        const caja = document.querySelector('.mochila-lateral');
        const abierta = caja.classList.toggle('abierta');
        $('btn-mochila').setAttribute('aria-expanded', String(abierta));
        $('btn-mochila').setAttribute('aria-label', abierta ? 'Cerrar la mochila' : 'Abrir la mochila con tu comida');
    });
    setInterval(() => { actualizarAtencion(); if ($('vista-inicio').classList.contains('visible')) pintarMascotas(false); }, 1000);
    setInterval(guardarMascota, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pintarMascotas(false); });
    pintarMascotas(true);
}

// ================================
// GUÍAS INTERACTIVAS DE ESTUDIO (el avance de las actividades se guarda)
// ================================
const GUIAS = [
    { id: 'pomodoro', titulo: 'Pomodoro paso a paso', resumen: 'Cómo sacarle provecho a los bloques de estudio y a los descansos.',
      pasos: [
        ['Elige una sola tarea', 'Antes de empezar, decide qué vas a hacer en el bloque. «Resolver 5 ejercicios» funciona mejor que un simple «estudiar».'],
        ['Prepara tu espacio', 'Aleja el celular, ten agua a mano y cierra lo que no necesites. Así evitas interrupciones durante el bloque.'],
        ['Estudia sin cambiar de tarea', 'Durante el bloque, si se te ocurre algo más, anótalo en un papel y sigue con lo que estás haciendo.'],
        ['Descansa de verdad', 'En el descanso corto levántate, estírate o toma agua. Evita redes sociales para volver con la mente fresca.'],
        ['Cada 4 bloques, descanso largo', 'Después del cuarto bloque descansa más tiempo (15 a 30 minutos) antes de empezar otro ciclo.']
      ],
      actividades: ['Elegí una tarea concreta para mi primer bloque', 'Dejé el celular fuera de mi alcance', 'Completé un bloque de estudio', 'Hice un descanso sin pantallas'],
      accion: ['fokus', 'Ir al temporizador'] },
    { id: 'procrastinar', titulo: 'Cómo empezar cuando no tienes ganas', resumen: 'Estrategias sencillas para dejar de postergar.',
      pasos: [
        ['Divide la tarea', 'Una tarea grande asusta. Conviértela en pasos pequeños: leer el tema, hacer un resumen, resolver tres ejercicios.'],
        ['Empieza con cinco minutos', 'Prométete trabajar solo cinco minutos. Lo más difícil suele ser empezar; después es más fácil seguir.'],
        ['Quita las distracciones', 'Si algo te distrae con frecuencia (celular, notificaciones), ponlo lejos antes de empezar.'],
        ['Celebra el avance', 'Marca lo que terminas en Metas. Ver tu progreso ayuda a mantener la motivación.']
      ],
      actividades: ['Dividí una tarea grande en tres pasos', 'Trabajé cinco minutos en algo que estaba postergando', 'Marqué una meta como completada'],
      accion: ['metas', 'Ir a Metas'] },
    { id: 'examen', titulo: 'Prepararte para un examen', resumen: 'Un plan sencillo para llegar con más seguridad.',
      pasos: [
        ['Haz un plan por días', 'Cuenta cuántos días faltan y reparte los temas. Es mejor estudiar un poco cada día que todo la noche anterior.'],
        ['Practica recordando', 'Cierra el cuaderno y trata de explicar el tema con tus palabras o resolver preguntas. Recordar activamente ayuda más que solo releer.'],
        ['Repasa varias veces', 'Vuelve a los temas después de uno o dos días. Los repasos espaciados ayudan a que se queden en la memoria.'],
        ['Cuida tu descanso', 'Dormir bien la noche anterior ayuda a concentrarte y a recordar lo estudiado.']
      ],
      actividades: ['Repartí los temas del examen por días', 'Expliqué un tema sin mirar mis apuntes', 'Repasé un tema que estudié hace dos días', 'Planifiqué mi hora de dormir antes del examen'],
      accion: ['metas', 'Crear una meta para mi examen'] },
    { id: 'semana', titulo: 'Organiza tus tareas de la semana', resumen: 'Ten claro qué hacer primero y qué puede esperar.',
      pasos: [
        ['Anota todo', 'Escribe todas tus tareas y entregas, aunque parezcan pequeñas. Tenerlas a la vista reduce el estrés.'],
        ['Pon fechas límite', 'Agrega la fecha de entrega a cada una y empieza por las que vencen antes.'],
        ['Elige máximo tres prioridades por día', 'Si eliges demasiadas cosas, es difícil terminarlas. Tres tareas importantes por día es un buen límite.'],
        ['Revisa al final del día', 'Mira qué lograste y qué sigue. Ajusta el plan de mañana sin culparte.']
      ],
      actividades: ['Anoté todas mis tareas pendientes', 'Les puse fecha límite', 'Elegí mis tres prioridades de hoy', 'Revisé mi día antes de terminar'],
      accion: ['metas', 'Ir a Metas'] }
];

function progresoGuia(g) {
    const hechas = (leer('allifocus_guias', {})[g.id] || []).filter(Boolean).length;
    return { hechas, total: g.actividades.length };
}

function pintarGuias() {
    $('guia-detalle').hidden = true;
    $('guias-card').hidden = false;
    const cont = $('guias-lista');
    cont.innerHTML = '';
    GUIAS.forEach(g => {
        const p = progresoGuia(g);
        const b = document.createElement('button');
        b.className = 'guia-card';
        b.innerHTML = '<h3></h3><span class="muted resumen"></span><span class="muted prog"></span><div class="barra"><div class="guia-prog"></div></div>';
        b.querySelector('h3').textContent = g.titulo;
        b.querySelector('.resumen').textContent = g.resumen;
        b.querySelector('.prog').textContent = `${p.hechas} de ${p.total} actividades`;
        b.querySelector('.guia-prog').style.width = Math.round(p.hechas / p.total * 100) + '%';
        b.addEventListener('click', () => abrirGuia(g.id));
        cont.appendChild(b);
    });
}

function abrirGuia(id) {
    const g = GUIAS.find(x => x.id === id);
    if (!g) return;
    $('guias-card').hidden = true;
    const d = $('guia-detalle');
    d.hidden = false;
    d.innerHTML = '';
    const cab = document.createElement('div');
    cab.className = 'card-cab';
    const tit = document.createElement('div');
    const h = document.createElement('h2'); h.textContent = g.titulo;
    const r = document.createElement('p'); r.className = 'muted'; r.textContent = g.resumen;
    tit.append(h, r);
    const volver = document.createElement('button');
    volver.className = 'btn'; volver.textContent = 'Todas las guías';
    volver.addEventListener('click', pintarGuias);
    cab.append(tit, volver);
    d.appendChild(cab);

    const ol = document.createElement('ol');
    ol.className = 'pasos';
    g.pasos.forEach(([t, txt]) => {
        const li = document.createElement('li');
        const s = document.createElement('strong'); s.textContent = t;
        const p = document.createElement('span'); p.className = 'muted'; p.textContent = txt;
        li.append(s, p);
        ol.appendChild(li);
    });
    d.appendChild(ol);

    const h3 = document.createElement('h3'); h3.textContent = 'Actividades para practicar';
    const prog = document.createElement('p'); prog.className = 'muted';
    const barra = document.createElement('div'); barra.className = 'barra';
    const fill = document.createElement('div'); fill.className = 'guia-prog';
    barra.appendChild(fill);
    const ul = document.createElement('ul');
    ul.className = 'actividades';
    const guardadas = leer('allifocus_guias', {});
    const marcas = guardadas[g.id] || [];
    const actualizar = () => {
        const n = marcas.filter(Boolean).length;
        prog.textContent = `${n} de ${g.actividades.length} actividades completadas`;
        fill.style.width = Math.round(n / g.actividades.length * 100) + '%';
    };
    g.actividades.forEach((a, i) => {
        const li = document.createElement('li');
        const lab = document.createElement('label');
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.checked = !!marcas[i];
        cb.addEventListener('change', () => {
            marcas[i] = cb.checked;
            guardadas[g.id] = Array.from({ length: g.actividades.length }, (_, k) => !!marcas[k]);
            guardar('allifocus_guias', guardadas);
            actualizar();
        });
        const sp = document.createElement('span'); sp.textContent = a;
        lab.append(cb, sp);
        li.appendChild(lab);
        ul.appendChild(li);
    });
    actualizar();
    d.append(h3, prog, barra, ul);

    if (g.accion) {
        const fila = document.createElement('div');
        fila.className = 'fila';
        const b = document.createElement('button');
        b.className = 'btn principal'; b.textContent = g.accion[1];
        b.addEventListener('click', () => irAVista(g.accion[0]));
        fila.appendChild(b);
        d.appendChild(fila);
    }
    window.scrollTo({ top: 0 });
}

function iniciarGuias() { pintarGuias(); }

// ================================
// INICIALIZACIÓN
// ================================
document.addEventListener('DOMContentLoaded', () => {
    mostrarRacha();
    mostrarFecha();
    mostrarSaludo();
    mostrarMotivacion();
    mostrarEstado();
    pintarMetas();
    precargarSfx();
    // Sonido de clic en todos los botones (la compra y el inicio de sesión tienen sus propios sonidos)
    document.addEventListener('click', e => {
        if (e.target.closest('#carga')) return;     // en la pantalla de carga no suenan otros efectos
        const b = e.target.closest('button, .nav-item');
        if (!b || b.disabled || b.classList.contains('comprar')) return;
        if (b.id === 'btn-iniciar' && est.corriendo) return;
        sfx('click');
    });
    Floppy.iniciar();
    Pacey.iniciar();
    iniciarSonidos();
    iniciarPerfil();
    iniciarMascotas();
    iniciarMetas();
    iniciarGuias();
    cargarAjustesEnCampos();
    restaurarTimer();
    pintarTimer();

    document.querySelectorAll('.nav-item').forEach(h =>
        h.addEventListener('click', () => irAVista(h.dataset.vista)));
    document.querySelectorAll('[data-ir]').forEach(b =>
        b.addEventListener('click', () => irAVista(b.dataset.ir)));

    document.getElementById('btn-iniciar').addEventListener('click', alternarTimer);
    document.getElementById('btn-reiniciar').addEventListener('click', () => {
        if (est.restante < duracionFase(est.fase) && !confirm('¿Reiniciar esta fase? Perderás el progreso actual.')) return;
        reiniciarFase();
    });
    document.getElementById('btn-guardar-cfg').addEventListener('click', guardarAjustes);

    document.querySelectorAll('.comprar').forEach(b => b.addEventListener('click', () => comprar(b)));
});
