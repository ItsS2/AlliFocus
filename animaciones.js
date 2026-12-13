// ================================
// ANIMACIONES WEB de AlliFocus
// 1) Scroll reveal  2) Ripple en botones  3) Transición entre secciones  4) Texto letra por letra
// (los efectos hover y de rebote/desvanecido están en allifocusstyle.css)
// ================================
(function () {
    const reducir = false;   // las animaciones se muestran siempre, aunque el sistema tenga activado "reducir movimiento"

    // ---------- 1) SCROLL REVEAL ----------
    const SELECTORES = '.dos-col > *, .stats-grid > *, .tienda-grid > *, .fokus-grid > *, .metas-grid > *, .guias-grid > *';
    let observador = null;
    if (!reducir && 'IntersectionObserver' in window) {
        observador = new IntersectionObserver(entradas => {
            entradas.forEach(en => {
                if (!en.isIntersecting) return;
                en.target.classList.add('on');
                observador.unobserve(en.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
    }
    function preparar(raiz) {
        if (!observador) return;
        raiz.querySelectorAll(SELECTORES).forEach(el => {
            if (el.classList.contains('rev')) return;
            const hermanos = Array.from(el.parentElement.children);
            const i = hermanos.indexOf(el);
            el.classList.add('rev');
            el.style.setProperty('--d', Math.min(i, 6) * 0.09 + 's');
            if (el.parentElement.classList.contains('dos-col') || el.parentElement.classList.contains('fokus-grid') || el.parentElement.classList.contains('metas-grid'))
                el.dataset.rev = i % 2 === 0 ? 'izq' : 'der';
            else if (el.classList.contains('stat') || el.classList.contains('comida')) el.dataset.rev = 'zoom';
            observador.observe(el);
        });
    }
    function iniciarReveal() {
        preparar(document);
        // elementos que la app crea después (estadísticas del perfil, guías)
        ['perfil-stats', 'guias-lista'].forEach(id => {
            const c = document.getElementById(id);
            if (c) new MutationObserver(() => preparar(c.parentElement || document)).observe(c, { childList: true });
        });
    }

    // ---------- 2) RIPPLE en botones ----------
    document.addEventListener('pointerdown', e => {
        if (reducir) return;
        const b = e.target.closest('.btn');
        if (!b || b.disabled) return;
        const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height);
        const o = document.createElement('span');
        o.className = 'ripple';
        o.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
        b.appendChild(o);
        setTimeout(() => o.remove(), 650);
    });

    // ---------- 3) TRANSICIÓN ENTRE SECCIONES ----------
    const ORDEN = ['inicio', 'fokus', 'tienda', 'metas', 'guias', 'perfil'];
    const irOriginal = window.irAVista;
    let pendiente = null;
    if (typeof irOriginal === 'function' && !reducir) {
        window.irAVista = function (nombre) {
            const actual = document.querySelector('.vista.visible');
            const destino = document.getElementById('vista-' + nombre);
            if (!destino || !actual || actual === destino) return irOriginal(nombre);
            clearTimeout(pendiente);
            document.querySelectorAll('.vista.saliendo').forEach(v => v.classList.remove('saliendo'));
            const de = ORDEN.indexOf(actual.id.replace('vista-', '')), a = ORDEN.indexOf(nombre);
            actual.classList.add('saliendo');
            pendiente = setTimeout(() => {
                actual.classList.remove('saliendo');
                irOriginal(nombre);
                destino.classList.remove('desde-der', 'desde-izq');
                destino.classList.add(a >= de ? 'desde-der' : 'desde-izq');
                if (nombre === 'inicio') animarLetras(document.getElementById('saludo'));
            }, 190);
        };
    }

    // ---------- 4) TEXTO letra por letra ----------
    function animarLetras(el, paso) {
        if (!el || reducir) return;
        const texto = el.textContent;
        if (!texto.trim()) return;
        el.setAttribute('aria-label', texto);
        el.textContent = '';
        let n = 0;
        texto.split(/(\s+)/).forEach(parte => {
            if (/^\s+$/.test(parte)) { el.append(' '); return; }
            const p = document.createElement('span');
            p.className = 'palabra'; p.setAttribute('aria-hidden', 'true');
            Array.from(parte).forEach(ch => {
                const l = document.createElement('span');
                l.className = 'letra'; l.textContent = ch;
                l.style.setProperty('--i', n++);
                if (paso) l.style.animationDelay = (n * paso) + 'ms';
                p.appendChild(l);
            });
            el.appendChild(p);
        });
        el.classList.add('listo');
    }
    window.animarLetras = animarLetras;

    document.addEventListener('DOMContentLoaded', () => {
        iniciarReveal();
        // Al pulsar "Empezar", se anima el saludo y el mensaje de la pantalla de inicio
        const empezar = document.getElementById('carga-entrar');
        if (empezar) empezar.addEventListener('click', () => {
            setTimeout(() => { animarLetras(document.getElementById('saludo')); }, 350);
        });
    });
})();
