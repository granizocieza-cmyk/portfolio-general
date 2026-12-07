(() => {
  const doc = document.documentElement;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hayGsap = !!(window.gsap && window.ScrollTrigger);
  doc.classList.add('js');

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Menú ---------- */
  const btn = $('#btn-menu');
  const menu = $('#menu');
  const abrir = (si) => {
    menu.dataset.abierto = si;
    btn.setAttribute('aria-expanded', si);
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    abrir(menu.dataset.abierto !== 'true');
  });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) abrir(false); });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.dataset.abierto === 'true') { abrir(false); btn.focus(); }
  });
  // Al hacer scroll se cierra: si no, tapa la web mientras bajas
  let yApertura = 0;
  btn.addEventListener('click', () => { yApertura = scrollY; });
  addEventListener('scroll', () => {
    if (menu.dataset.abierto === 'true' && Math.abs(scrollY - yApertura) > 8) abrir(false);
  }, { passive: true });

  /* ---------- Scroll nativo: la rueda responde al instante; lo que se suaviza son las animaciones (scrub) ---------- */
  const anima = hayGsap && !reducido;
  if (anima) doc.classList.add('anima');

  /* ---------- Fases del hero (fracción de su recorrido) ---------- */
  const F = {
    noche: .15,              // la luz lo inunda todo
    manifiesto: [.12, .15],  // aparece el texto
    palabras: [.15, .30],    // se enciende palabra a palabra
    revela: .31,             // aparece la miniatura
    crece: [.36, .52],       // la foto llena la pantalla
    sobre: .62,              // fotograma bueno de "Sobre mí"
    costura: .68,
    puertas: [.71, .90],
    webs: .93,               // fotograma bueno de "Mejores webs"
  };

  const hero = $('.hero');
  const recorrido = (el) => el.offsetHeight - innerHeight;
  const enHero = (f) => hero.offsetTop + f * recorrido(hero);

  // Anclas: en las escenas fijadas, cada destino cae en su mejor fotograma
  const destinos = {
    '#inicio': () => 0,
    '#sobre-mi': () => (anima ? enHero(F.sobre) : null),
    '#webs': () => (anima ? enHero(F.webs) : null),
    '#proceso': () => (anima ? $('#proceso').offsetTop + recorrido($('#proceso')) * .16 : null),
    '#proyectos': () => (anima ? $('#proyectos').offsetTop + recorrido($('#proyectos')) * .48 : null),
    '#tarifas': () => (anima ? $('#tarifas').offsetTop + recorrido($('#tarifas')) * .8 : null),
  };
  $$('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const destino = $(id);
      if (!destino && id !== '#inicio') return;
      e.preventDefault();
      let y = destinos[id] ? destinos[id]() : null;
      if (y == null) y = destino.getBoundingClientRect().top + scrollY;
      scrollTo({ top: y, behavior: reducido ? 'auto' : 'smooth' });
    })
  );

  /* ---------- Luz del hero ---------- */
  const canvas = $('.panel');
  const ctx = canvas.getContext('2d');
  const nombre = $('.capa-nombre');
  const meta = $('.meta');
  const manifiesto = $('.manifiesto');

  // El manifiesto se parte en palabras que se encienden con el scroll
  const palabras = [];
  const frase = $('.manifiesto p');
  frase.setAttribute('aria-label', frase.textContent.replace(/\s+/g, ' ').trim());
  $$('.m-linea').forEach((linea) => {
    linea.setAttribute('aria-hidden', 'true');
    const foto = $('.m-foto', linea);
    const trozos = linea.textContent.trim().split(/\s+/);
    linea.textContent = '';
    if (foto) linea.append(foto);
    trozos.forEach((t, i) => {
      const s = document.createElement('span');
      s.className = 'pal';
      s.textContent = t;
      linea.append(s);
      if (i < trozos.length - 1) linea.append(' ');
      palabras.push(s);
    });
  });

  const buf = document.createElement('canvas');
  const bctx = buf.getContext('2d');
  const ESC = 8; // la luz se calcula a baja resolución y se difumina
  const M = 6;   // margen en celdas para que el difuminado no aclare los bordes

  let W = 0, H = 0, dpr = 1, movil = false, img = null;
  // La luz se pinta a 1/4 de resolución y el navegador la estira suavizando (casi gratis).
  // En móvil, sin blur(); en escritorio, con un blur proporcional sobre ese lienzo pequeño.
  // El blur() a pantalla completa y a resolución real atascaba el scroll al principio.
  let RES = 1;
  let NOCHE, LUZ, HALO;

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const suave = (t) => t * t * (3 - 2 * t);
  const mezcla = (a, b, t) => a + (b - a) * t;
  const hex = (v) => {
    const h = getComputedStyle(doc).getPropertyValue(v).trim().replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };

  function medir() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    movil = W < 720 || matchMedia('(pointer: coarse)').matches;
    dpr = Math.min(devicePixelRatio || 1, 2);
    RES = .25;
    canvas.width = Math.round(W * RES); canvas.height = Math.round(H * RES);
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    buf.width = Math.ceil(W / ESC) + 2 * M; buf.height = Math.ceil(H / ESC) + 2 * M;
    img = bctx.createImageData(buf.width, buf.height);
    NOCHE = hex('--noche'); LUZ = hex('--luz'); HALO = hex('--halo');
    // La miniatura del manifiesto tiene la forma de la pantalla: así crece sin deformarse
    doc.style.setProperty('--aspecto', (innerWidth / innerHeight).toFixed(4));
  }

  // Altura de la superficie de luz en cada x
  function superficie(x, nivel, t, cx) {
    const base = H * (1 - nivel);
    const ancho = W * (movil ? .55 : .32);
    const colina = H * (.1 + .3 * Math.sin(Math.PI * clamp(nivel / 1.1)));
    const onda = 14 * Math.sin(x * .004 + t * .5) + 8 * Math.sin(x * .009 - t * .7);
    return base - colina * Math.exp(-(((x - cx) / ancho) ** 2)) + onda;
  }

  const raton = { x: 0, sx: 0, f: 0, objetivo: 0 };
  if (!reducido && matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (e) => { raton.x = e.clientX; raton.objetivo = 1; });
    document.addEventListener('pointerleave', () => { raton.objetivo = 0; });
  }

  let inicio = performance.now();

  function pintar(ahora, p) {
    const t = (ahora - inicio) / 1000;
    const arranque = reducido ? 1 : easeOut(clamp((t - .1) / 1.8));
    const reposo = .2 + .012 * Math.sin(t * .8);
    const nivel = reposo * arranque + Math.pow(clamp(p / F.noche), 1.5) * (1.3 - reposo);

    // la colina se desplaza un poco hacia el cursor, con inercia
    raton.sx += (raton.x - raton.sx) * .04;
    raton.f += (raton.objetivo - raton.f) * .03;
    const cx0 = W * (movil ? .5 : .64);
    const cx = cx0 + raton.f * (raton.sx - cx0) * .18;

    const halo = movil ? 170 : 240;   // neblina clara por encima
    const banda = movil ? 200 : 300;  // de color pleno a noche
    const d = img.data, bw = buf.width, bh = buf.height;
    for (let i = 0; i < bw; i++) {
      const ys = superficie((i - M) * ESC, nivel, t, cx);
      for (let j = 0; j < bh; j++) {
        const k = (j * bw + i) * 4;
        const dist = (j - M) * ESC - ys;
        let c = NOCHE, a = 1;
        if (dist < -halo) { a = 0; }
        else if (dist < 0) {
          const q = suave(1 + dist / halo);
          c = HALO; a = q * .55;
        } else if (dist < banda) {
          const q = dist / banda;
          if (q < .35) {
            const s = suave(q / .35);
            c = [mezcla(HALO[0], LUZ[0], s), mezcla(HALO[1], LUZ[1], s), mezcla(HALO[2], LUZ[2], s)];
            a = mezcla(.55, 1, s);
          } else {
            const s = suave((q - .35) / .65);
            c = [mezcla(LUZ[0], NOCHE[0], s), mezcla(LUZ[1], NOCHE[1], s), mezcla(LUZ[2], NOCHE[2], s)];
          }
        }
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = a * 255;
      }
    }
    bctx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = arranque;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (!movil) ctx.filter = `blur(${22 * RES}px)`;
    ctx.drawImage(buf, -M * ESC, -M * ESC, bw * ESC, bh * ESC);
    ctx.restore();
  }

  function progreso() {
    const r = hero.getBoundingClientRect();
    const total = hero.offsetHeight - innerHeight;
    return total > 0 ? clamp(-r.top / total) : 0;
  }

  function coreografia(p) {
    nombre.style.transform = `translate3d(0, ${-clamp(p / F.noche) * 90}px, 0)`;
    if (doc.classList.contains('listo')) meta.style.opacity = 1 - clamp(p / .07);
    // el manifiesto aparece cuando ya es de noche y se enciende palabra a palabra
    const [m0, m1] = F.manifiesto, [p0, p1] = F.palabras;
    manifiesto.style.opacity = clamp((p - m0) / (m1 - m0));
    const encendidas = clamp((p - p0) / (p1 - p0)) * palabras.length;
    palabras.forEach((el, i) => { el.style.opacity = .16 + .84 * clamp(encendidas - i); });
  }

  // Solo se trabaja mientras el hero se ve; en móvil, la luz se repinta a 30 fps como mucho
  let heroVisible = true, ultimoP = -1, ultimaLuz = 0, pSuave = -1;
  function bucle(ahora) {
    if (!heroVisible) return;
    // con scroll nativo la rueda avanza a saltos: se sigue con inercia para que no se note
    const real = progreso();
    pSuave = pSuave < 0 ? real : pSuave + (real - pSuave) * .14;
    if (Math.abs(real - pSuave) < .0004) pSuave = real;
    const p = pSuave;
    if (p < F.crece[1] && (!movil || ahora - ultimaLuz > 32)) { pintar(ahora, p); ultimaLuz = ahora; } // luego la foto lo tapa todo
    if (p !== ultimoP) { coreografia(p); ultimoP = p; }
    requestAnimationFrame(bucle);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      const antes = heroVisible;
      heroVisible = e.isIntersecting;
      if (heroVisible && !antes && anima) requestAnimationFrame(bucle);
    }).observe(hero);
  }

  /* ---------- Vídeo del cartel: solo se reproduce cuando se ve ---------- */
  const video = $('.matriz__video');
  if (video) {
    if (reducido || !('IntersectionObserver' in window)) {
      video.controls = true;
    } else {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) video.play().catch(() => { video.controls = true; });
        else video.pause();
      }, { threshold: .25 }).observe(video);
    }
  }

  /* ---------- Visor de mejores webs ---------- */
  visorWebs();

  function visorWebs() {
    const visor = $('#visor');
    const pila = $('.pila');
    const lista = $('.webs-lista');
    if (!visor || !pila || !lista || typeof visor.showModal !== 'function') {
      return;
    }
    const escenario = $('.visor__escenario', visor);
    const minis = $('.visor__miniaturas', visor);
    const cerrarBtn = $('.visor__cerrar', visor);
    const frente = $('.pila__carta--frente', pila);
    const webs = $$('.web', lista);
    let actual = 0;

    webs.forEach((w, i) => {
      escenario.append(w);
      // El póster de fondo evita el destello mientras carga la captura larga
      const fondo = $('.web__media', w);
      const poster = fondo.dataset.poster;
      fondo.style.backgroundImage = `url("${poster}")`;
      fondo.style.backgroundSize = 'cover';
      fondo.style.backgroundPosition = 'top';
      const larga = $('.web__recorrido img', w);
      // la pista se va en cuanto se empieza a recorrer la web
      $('.web__recorrido', w).addEventListener('scroll', () => fondo.classList.add('recorrida'), { once: true });
      pila.addEventListener('pointerenter', () => { larga.loading = 'eager'; }, { once: true });
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini';
      b.setAttribute('aria-label', $('h3', w).textContent);
      const im = document.createElement('img');
      im.src = poster;
      im.alt = '';
      b.append(im);
      b.addEventListener('click', () => activar(i));
      minis.append(b);
    });
    pila.hidden = false;

    function activar(i) {
      actual = i;
      webs.forEach((w, j) => {
        w.classList.toggle('activa', j === i);
        minis.children[j].setAttribute('aria-current', j === i);
        if (j !== i) return;
        $('.web__recorrido', w).scrollTop = 0;
        if (hayGsap && !reducido) gsap.fromTo($('.web__info', w).children, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .4, stagger: .04, ease: 'power2.out' });
      });
    }

    function abrirVisor() {
      visor.showModal();
      doc.style.overflow = 'hidden'; // la página de detrás no se mueve con el visor abierto
      activar(actual);
      if (!hayGsap || reducido) return;
      // La tarjeta de la pila vuela hasta su sitio en el visor
      const media = $('.web.activa .web__media', visor);
      const r0 = frente.getBoundingClientRect();
      const r1 = media.getBoundingClientRect();
      frente.style.visibility = 'hidden';
      gsap.fromTo(visor, { backgroundColor: 'rgba(239,237,232,0)' }, { backgroundColor: 'rgba(239,237,232,1)', duration: .35, ease: 'power1.out' });
      gsap.fromTo(media,
        { x: r0.left - r1.left, y: r0.top - r1.top, scaleX: r0.width / r1.width, scaleY: r0.height / r1.height, transformOrigin: '0 0' },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: .75, ease: 'power3.inOut', clearProps: 'transform' });
      gsap.fromTo([...minis.children, cerrarBtn], { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: .45, delay: .4, stagger: .05, ease: 'power2.out' });
    }

    function cerrarVisor() {
      const fin = () => {
        visor.close();
        visor.style.opacity = '';
        frente.style.visibility = '';
        doc.style.overflow = '';
      };
      if (!hayGsap || reducido) return fin();
      gsap.to(visor, { opacity: 0, duration: .2, ease: 'power1.in', onComplete: fin });
    }

    pila.addEventListener('click', abrirVisor);
    cerrarBtn.addEventListener('click', cerrarVisor);
    visor.addEventListener('cancel', (e) => { e.preventDefault(); cerrarVisor(); });
  }

  /* ---------- Escenas de scroll ---------- */
  if (anima) escenas();

  function escenas() {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const vh = () => innerHeight;
    const vw = () => innerWidth;

    /* 1 · Hero: miniatura → foto a pantalla completa → Sobre mí → puertas */
    const izq = $('.hoja--izq');
    const der = $('.hoja--der');
    const copia = $('.hoja__lienzo', izq).cloneNode(true);
    copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    copia.querySelectorAll('a').forEach((n) => n.setAttribute('tabindex', '-1'));
    copia.querySelectorAll('img').forEach((n) => n.setAttribute('alt', ''));
    der.append(copia);

    const ph = $('.m-foto');
    const fraseM = $('.manifiesto p');
    const escenario = $('.escenario');
    // Posición de la miniatura dentro de la escena, sin el empujón que se da al texto
    const mini = () => {
      const r = ph.getBoundingClientRect();
      const e = escenario.getBoundingClientRect();
      const s = r.width / vw();
      return { x: r.left - e.left - (gsap.getProperty(fraseM, 'x') || 0), y: r.top - e.top, s, r: 5 / s };
    };
    const papel = getComputedStyle(doc).getPropertyValue('--papel').trim();

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero, start: 'top top', end: 'bottom bottom', scrub: .5, invalidateOnRefresh: true,
        onUpdate: (st) => { escenario.style.pointerEvents = st.progress > F.puertas[1] - .02 ? 'none' : ''; },
      },
    });
    const [c0, c1] = F.crece;
    tl
      // la miniatura se descubre junto a "Estudio"
      .fromTo('.sobre',
        { x: () => mini().x, y: () => mini().y, scale: () => mini().s, borderRadius: () => mini().r, clipPath: 'inset(0% 100% 0% 0%)', autoAlpha: 0 },
        { x: () => mini().x, y: () => mini().y, scale: () => mini().s, borderRadius: () => mini().r, clipPath: 'inset(0% 0% 0% 0%)', autoAlpha: 1, duration: .04, ease: 'power2.out' }, F.revela)
      // crece hasta llenar la pantalla y empuja el texto
      .fromTo('.sobre',
        { x: () => mini().x, y: () => mini().y, scale: () => mini().s, borderRadius: () => mini().r },
        { x: 0, y: 0, scale: 1, borderRadius: 0, duration: c1 - c0, ease: 'power2.inOut', immediateRender: false }, c0)
      .fromTo('.manifiesto p', { x: 0 }, { x: () => vw() - mini().x - ph.offsetWidth, duration: c1 - c0, ease: 'power2.inOut' }, c0)
      .fromTo('.hoja__foto', { scale: 1.18 }, { scale: 1, duration: c1 - c0 + .04 }, c0)
      // con la foto entera ya no hace falta lo de debajo
      .fromTo(['.panel', '.grano', '.manifiesto', '.capa-nombre', '.meta'], { visibility: 'inherit' }, { visibility: 'hidden', duration: .001 }, c1 + .005)
      .fromTo(escenario, { backgroundColor: papel }, { backgroundColor: 'rgba(239,237,232,0)', duration: .001 }, c1 + .005)
      // Sobre mí
      .fromTo('.hoja__velo', { opacity: 0 }, { opacity: 1, duration: .05 }, c1 - .02)
      .fromTo('.hoja__texto > *', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .05, stagger: .008, ease: 'power2.out' }, c1)
      // las puertas se abren y dejan ver las webs
      .fromTo('.costura', { scaleY: 0 }, { scaleY: 1, duration: .03, ease: 'power2.out' }, F.costura)
      .fromTo('.hoja--izq', { x: 0 }, { x: () => -vw() * .55, duration: F.puertas[1] - F.puertas[0], ease: 'power2.inOut' }, F.puertas[0])
      .fromTo('.hoja--der', { x: 0 }, { x: () => vw() * .55, duration: F.puertas[1] - F.puertas[0], ease: 'power2.inOut' }, F.puertas[0])
      .fromTo('.costura', { opacity: 1 }, { opacity: 0, duration: .02 }, F.puertas[0])
      .fromTo('.mejores__titulo span', { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: .1, stagger: .02, ease: 'power2.out' }, F.puertas[0] + .03)
      .fromTo('.pila', { y: 80, scale: .9 }, { y: 0, scale: 1, duration: .14, ease: 'power2.out' }, F.puertas[0] + .03)
      .fromTo('.mejores .aviso', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .06, ease: 'power2.out' }, F.puertas[1] - .04)
      .to({}, { duration: .01 }, .99);

    /* 1b · Mejores webs: al seguir bajando, la pila se abre en abanico como una mano de cartas.
       No va pegada a la rueda: al pasar el punto se reproduce sola (siempre fluida) y al subir se cierra. */
    const cartas = $$('.pila__carta');
    // hueco de cada carta de izquierda a derecha (orden del HTML: SkyLux, Arvelo, Ambrola, Boina y Copa)
    const hueco = [0, 3, 1, 2];
    const capa = [1, 2, 3, 4];
    const abanico = gsap.timeline({
      paused: true,
      scrollTrigger: {
        trigger: '.mejores', start: 'bottom 190%', invalidateOnRefresh: true,
        onEnter: () => abanico.timeScale(1).play(),
        onLeaveBack: () => abanico.timeScale(1.4).reverse(),
      },
    });
    cartas.forEach((c, i) => {
      c.style.zIndex = capa[i];
      const k = hueco[i] - 1.5;
      const movil = () => innerWidth < 700;
      abanico.to(c, {
        rotation: () => k * (movil() ? 9 : 12),
        x: () => k * c.offsetWidth * (movil() ? .2 : .32),
        y: () => Math.abs(k) * c.offsetHeight * .08,
        scale: () => (movil() ? .7 : .94),
        // arranque con velocidad (sin el inicio lento que se veía a saltos) y en 3D para moverse por subpíxeles
        transformOrigin: '50% 120%', duration: 1, ease: 'expo.out', force3D: true,
      }, i * .03);
    });
    abanico.to('.pila__pista', { opacity: 0, duration: .3 }, 0);
    // Calcula y pinta los dos extremos ya al cargar: el primer fotograma del abanico no tiene que medir nada
    const precalcular = () => abanico.progress(1, true).progress(0, true);
    precalcular();
    ScrollTrigger.addEventListener('refresh', () => { if (!abanico.isActive() && abanico.progress() === 0) precalcular(); });

    /* 2 · Proceso: la línea avanza, la fila se desplaza y los pasos aparecen */
    const pasos = $$('.paso');
    const fila = $('.pasos');
    const ventana = $('.pasos__ventana');
    const linea = $('.proceso__linea');
    const desplaza = () => Math.max(0, fila.scrollWidth - ventana.clientWidth);
    // x de la fila para que el paso i quede entero dentro de la ventana (con aire a la derecha)
    const xPara = i => () => -Math.min(desplaza(), Math.max(0, pasos[i].offsetLeft + pasos[i].offsetWidth - ventana.clientWidth * .9));

    gsap.fromTo('.proceso__titulo', { opacity: 0, y: 24 }, {
      opacity: 1, y: 0, duration: .9, ease: 'power3.out',
      scrollTrigger: { trigger: '.proceso', start: 'top 75%', toggleActions: 'play none none reverse' },
    });

    // Todo atado al scroll: cada paso tiene su tramo y su imagen crece de abajo arriba, uno detrás de otro
    const TRAMO = 1;
    const totalProc = pasos.length * TRAMO + .4;
    const tlProc = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.proceso', start: 'top 20%', end: 'bottom bottom', scrub: .6, invalidateOnRefresh: true },
    });
    tlProc
      .fromTo('.proceso__avance', { scaleX: 0 }, { scaleX: 1, duration: totalProc }, 0)
      .fromTo('.proceso__punto', { x: 0 }, { x: () => linea.offsetWidth, duration: totalProc }, 0);
    pasos.forEach((p, i) => {
      const t = i * TRAMO;
      const tile = p.querySelector('.paso__tile');
      if (i > 0) tlProc.to(fila, { x: xPara(i), duration: .8, ease: 'power2.inOut' }, t - .5);
      tlProc
        .fromTo(tile, { clipPath: 'inset(100% 0% 0% 0% round 10px)' }, { clipPath: 'inset(0% 0% 0% 0% round 10px)', duration: 1, ease: 'power2.out' }, t)
        .fromTo(tile.querySelectorAll(':scope > img, .paso__movil img, .dominio, .tent'), { yPercent: 20, scale: 1.15 }, { yPercent: 0, scale: 1, duration: 1.2, ease: 'power2.out' }, t)
        .fromTo(p.querySelector('.paso__etq'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .4, ease: 'power2.out' }, t + .55)
        .fromTo(p.querySelectorAll('.num, p'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .45, stagger: .08, ease: 'power2.out' }, t + .45);
    });
    tlProc.to({}, { duration: .01 }, totalProc);

    /* 3 · Proyectos: palabra gigante y ficha que la cruza (scrub suavizado) */
    const fichas = $$('.ficha-p');
    gsap.set(fichas, { xPercent: -50, yPercent: -50 });
    const fuera = () => vh() * .62 + 200;
    const total = 2 + fichas.length * 2.6 + .6;
    const tlIndice = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.indice', start: 'top top', end: 'bottom bottom', scrub: .5, invalidateOnRefresh: true },
    });
    tlIndice.fromTo('.gigante span', { scale: 1.06 }, { scale: .92, duration: total }, 0);
    fichas.forEach((f, i) => {
      const t0 = 1.4 + i * 2.6;
      tlIndice
        .fromTo(f, { y: fuera, rotation: 3 }, { y: 0, rotation: 0, ease: 'power2.out', duration: 1.2, immediateRender: i === 0 }, t0)
        .fromTo(f, { y: 0, rotation: 0 }, { y: () => -fuera(), rotation: -3, ease: 'power2.in', duration: 1.2, immediateRender: false }, t0 + 2);
    });
    // El siguiente proyecto (futbolín) aparece cuando la última ficha se va, no antes
    tlIndice.fromTo('.indice__mas', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: .5 }, 1.4 + (fichas.length - 1) * 2.6 + 3);

    /* 4 · Tarifas: las palabras se apartan, la imagen llena la pantalla y aparece el precio */
    gsap.fromTo('.tarifas__palabra, .tarifas__marco', { yPercent: 40 }, {
      yPercent: 0, stagger: .08, ease: 'none',
      scrollTrigger: { trigger: '.tarifas', start: 'top 85%', end: 'top 15%', scrub: .5 },
    });
    const marcoT = $('.tarifas__marco');
    const centroT = () => ({
      x: vw() / 2 - (marcoT.offsetLeft + marcoT.offsetWidth / 2),
      y: vh() / 2 - (marcoT.offsetTop + marcoT.offsetHeight / 2),
      s: Math.max(vw() / marcoT.offsetWidth, vh() / marcoT.offsetHeight) * 1.02,
    });
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.tarifas', start: 'top top', end: 'bottom bottom', scrub: .5, invalidateOnRefresh: true },
    })
      .fromTo('.tarifas__palabra--izq', { x: 0 }, { x: () => -vw() * .45, ease: 'power2.in', duration: .4 }, .08)
      .fromTo('.tarifas__palabra--der', { x: 0 }, { x: () => vw() * .45, ease: 'power2.in', duration: .4 }, .08)
      // se apagan antes de que la imagen las alcance: nada queda flotando encima
      .fromTo('.tarifas__palabra', { opacity: 1 }, { opacity: 0, ease: 'power1.in', duration: .16 }, .1)
      .fromTo(marcoT, { x: 0, y: 0, scale: 1, borderRadius: 14 },
        { x: () => centroT().x, y: () => centroT().y, scale: () => centroT().s, borderRadius: 0, ease: 'power2.inOut', duration: .5 }, .08)
      .fromTo('.tarifas__velo', { opacity: 0 }, { opacity: 1, duration: .14 }, .46)
      .fromTo('.tarifas__panel', { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, ease: 'power3.out', duration: .16 }, .56)
      .to({}, { duration: .28 }, .72);

    // El panel cabe siempre con aire arriba y abajo: así el arco de Contacto no lo corta al subir
    const panelT = $('.tarifas__panel');
    const encajarPanel = () => {
      gsap.set(panelT, { xPercent: -50, yPercent: -50, scale: 1 });
      gsap.set(panelT, { scale: Math.min(1, (vh() * .78) / panelT.offsetHeight) });
    };
    encajarPanel();
    ScrollTrigger.addEventListener('refreshInit', encajarPanel);

    /* 5 · Contacto: la hoja sube con el borde en arco, que se aplana al llegar; el pie se descubre debajo */
    const arco = () => Math.min(90, vw() * .07);
    gsap.fromTo('.contacto', { borderTopLeftRadius: () => `50% ${arco()}px`, borderTopRightRadius: () => `50% ${arco()}px` }, {
      borderTopLeftRadius: () => `50% ${arco() * .25}px`, borderTopRightRadius: () => `50% ${arco() * .25}px`, ease: 'none',
      scrollTrigger: { trigger: '.contacto', start: 'top bottom', end: 'top 15%', scrub: .5, invalidateOnRefresh: true },
    });
    gsap.from('.contacto__gigante', {
      yPercent: 30, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: '.contacto', start: 'top 80%', end: 'top 10%', scrub: .5 },
    });
    gsap.from('.tarjeta-contacto', {
      y: 60, opacity: 0, duration: .9, ease: 'power3.out',
      scrollTrigger: { trigger: '.tarjeta-contacto', start: 'top 88%' },
    });
    // El pie está fijado abajo: su recorrido es el último tramo de la página
    const pie = $('.pie');
    gsap.fromTo('.pie__marca', { yPercent: 35, opacity: .2 }, {
      yPercent: 0, opacity: 1, ease: 'none',
      scrollTrigger: {
        start: () => ScrollTrigger.maxScroll(window) - pie.offsetHeight,
        end: () => ScrollTrigger.maxScroll(window) - 2,
        scrub: .5, invalidateOnRefresh: true,
      },
    });

    // Las fuentes cambian medidas: recalcular cuando estén listas
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  medir();
  addEventListener('resize', () => { medir(); if (!anima) pintar(performance.now(), 0); });

  if (!anima) {
    pintar(performance.now(), 0);
    coreografia(1);
    nombre.style.transform = '';
    doc.classList.add('listo');
  } else {
    requestAnimationFrame(() => {
      doc.classList.add('listo');
      inicio = performance.now();
      requestAnimationFrame(bucle);
    });
  }
})();
