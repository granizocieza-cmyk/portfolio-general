// Página de proyecto: scroll suave y entradas al aparecer
(() => {
  const doc = document.documentElement;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hayGsap = !!(window.gsap && window.ScrollTrigger);
  doc.classList.add('js');
  const $$ = (s) => [...document.querySelectorAll(s)];

  let lenis = null;
  if (!reducido && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    if (hayGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const destino = document.querySelector(a.getAttribute('href'));
    if (!destino || !lenis) return;
    e.preventDefault();
    lenis.scrollTo(destino, { duration: 1.2 });
  }));

  // El vídeo del cartel solo se reproduce cuando se ve
  const video = document.querySelector('.matriz__video');
  if (video) {
    if (reducido || !('IntersectionObserver' in window)) video.controls = true;
    else new IntersectionObserver(([e]) => {
      if (e.isIntersecting) video.play().catch(() => { video.controls = true; });
      else video.pause();
    }, { threshold: .25 }).observe(video);
  }

  if (!hayGsap || reducido) return;
  doc.classList.add('anima');
  gsap.registerPlugin(ScrollTrigger);

  gsap.from('.cartel__titulo .linea > span', { yPercent: 110, duration: .9, ease: 'power3.out', stagger: .08, delay: .1 });
  gsap.from('.cartel__cab .etq', { opacity: 0, y: 12, duration: .6, ease: 'power2.out', delay: .3 });
  gsap.fromTo('.matriz__marco', { clipPath: 'inset(14% 10% 14% 10% round 14px)', scale: .96 }, {
    clipPath: 'inset(0% 0% 0% 0% round 14px)', scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.matriz', start: 'top 92%', end: 'top 42%', scrub: true },
  });
  gsap.from('.cartel__texto > *', {
    opacity: 0, y: 24, duration: .8, ease: 'power3.out', stagger: .07,
    scrollTrigger: { trigger: '.cartel__texto', start: 'top 88%' },
  });

  // Cómo funciona: la línea avanza y cada paso entra a su paso
  gsap.fromTo('.como__avance', { scaleX: 0 }, {
    scaleX: 1, ease: 'none',
    scrollTrigger: { trigger: '.como__pasos', start: 'top 85%', end: 'bottom 60%', scrub: true },
  });
  gsap.from('.como__pasos li', {
    opacity: 0, y: 36, duration: .8, ease: 'power3.out', stagger: .1,
    scrollTrigger: { trigger: '.como__pasos', start: 'top 80%' },
  });

  // Cifras reales: cuentan al entrar
  $$('.cifras li').forEach((li, i) => {
    const n = li.querySelector('.cifra');
    const fin = parseFloat(n.dataset.cuenta);
    const dec = +(n.dataset.decimales || 0);
    const suf = n.dataset.sufijo || '';
    const o = { v: 0 };
    gsap.from(li, { opacity: 0, y: 20, duration: .7, ease: 'power3.out', delay: i * .06,
      scrollTrigger: { trigger: li, start: 'top 90%' } });
    gsap.to(o, {
      v: fin, duration: 1.4, ease: 'power3.out', delay: i * .06,
      scrollTrigger: { trigger: li, start: 'top 90%' },
      onUpdate: () => { n.textContent = o.v.toFixed(dec).replace('.', ',') + suf; },
    });
  });
  gsap.fromTo('.maqueta a', { clipPath: 'inset(10% 6% 10% 6% round 14px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 14px)', ease: 'none',
    scrollTrigger: { trigger: '.maqueta', start: 'top 95%', end: 'top 50%', scrub: true },
  });
  gsap.from('.codigo, .enlaces', {
    opacity: 0, y: 30, duration: .8, ease: 'power3.out', stagger: .1,
    scrollTrigger: { trigger: '.detalle__fila', start: 'top 80%' },
  });

  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
