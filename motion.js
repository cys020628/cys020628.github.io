// 카드의 앱 화면 펼치기와 엘리베이터 층 표시 그림. '동작 줄이기'가 켜져 있으면 움직이지 않는다.
(() => {
  const root = document.documentElement;
  if (!('IntersectionObserver' in window)) { root.classList.remove('motion'); return; }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const shots = [...document.querySelectorAll('.project-grid .shots')];
  // 층 표시 그림은 실물 사진으로 바꾸면 없어질 수 있다
  const lcd = document.querySelector('.project-grid .lcd');
  const strip = lcd?.querySelector('.lcd-strip');
  const state = lcd?.querySelector('.lcd-state');
  let timer = 0, running = false;

  const floor = n => { strip.style.transform = `translateY(-${n - 1}em)`; };
  const label = arrived => {
    lcd.classList.toggle('arrived', arrived);
    state.textContent = arrived ? '9층 도착' : '9층 등록';
  };

  // 1층에서 9층까지 한 번 올라가고 멈춘다 (약 4초)
  function ride() {
    clearTimeout(timer);
    running = true;
    label(false);
    floor(1);
    let n = 1;
    const step = () => {
      if (n < 9) { floor(++n); timer = setTimeout(step, 420); }
      else { label(true); running = false; }
    };
    timer = setTimeout(step, 600);
  }

  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    setTimeout(() => {
      e.target.classList.add('in');
      if (lcd && e.target.contains(lcd) && !reduced.matches) ride();
    }, 150);
  }), { threshold: .45 });

  function start() {
    clearTimeout(timer);
    running = false;
    seen.disconnect();
    const off = reduced.matches;
    root.classList.toggle('motion', !off);
    if (lcd) { label(false); floor(off ? 5 : 1); }
    if (off) return;
    shots.forEach(s => { s.classList.remove('in'); seen.observe(s); });
  }

  lcd?.closest('.card').addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse' && !running && !reduced.matches) ride();
  });

  reduced.addEventListener('change', start);
  start();
})();
