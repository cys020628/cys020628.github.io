// 카드를 누르면 상세를 바텀시트로 연다. 내용은 projects/*.html 에서 읽으므로 글은 상세 페이지에서만 고치면 된다.
// 링크의 href 는 그대로라서 새 탭 열기와 JS 없는 환경에서는 상세 페이지로 이동한다.
(() => {
  const sheet = document.querySelector('.sheet');
  if (!sheet || typeof sheet.showModal !== 'function') return;
  const head = sheet.querySelector('.sheet-head');
  const title = sheet.querySelector('#sheet-title');
  const body = sheet.querySelector('.sheet-body');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const links = new Map();
  const texts = new Map();
  let wanted = null, current = null, closing = 0, backPending = false, backTimer = 0;

  const slugOf = a => a.getAttribute('href').split('/').pop().replace('.html', '');

  // 받은 HTML 글자를 보관하고 열 때마다 새로 해석한다 (fill 이 요소를 옮겨 가기 때문)
  function load(slug) {
    if (!texts.has(slug)) {
      texts.set(slug, fetch(links.get(slug).href)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .catch(e => { texts.delete(slug); throw e; }));
    }
    return texts.get(slug);
  }

  // 크게 보기: 시트 위에 한 겹 더 띄운다. 닫기 버튼, 아무 곳이나 누르기, Esc 로 닫힌다.
  const zoom = document.createElement('dialog');
  zoom.className = 'zoom';
  const zoomImage = document.createElement('img');
  const zoomClose = document.createElement('button');
  zoomClose.type = 'button';
  zoomClose.className = 'zoom-close';
  zoomClose.textContent = '닫기';
  zoom.append(zoomImage, zoomClose);
  document.body.append(zoom);
  zoom.addEventListener('click', () => zoom.close());

  function enlarge(img) {
    zoomImage.src = img.currentSrc || img.src;
    zoomImage.alt = img.alt;
    zoom.setAttribute('aria-label', img.alt);
    zoom.showModal();
  }

  function screens(card) {
    const box = document.createElement('div');
    box.className = 'sheet-screens';
    const lcd = card.querySelector('.lcd');
    if (lcd) {
      const copy = lcd.cloneNode(true);
      copy.classList.remove('arrived');
      copy.querySelector('.lcd-strip').removeAttribute('style');
      copy.querySelector('.lcd-state').textContent = '9층 등록';
      box.append(copy);
    } else {
      const images = [...card.querySelectorAll('.shots img')];
      if (card.querySelector('.shots-photo')) box.classList.add('photo');
      if (card.querySelector('.shots-store')) box.classList.add('store');
      if (images.length > 2) box.classList.add('three');
      box.append(...images.map(img => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'shot-zoom';
        button.setAttribute('aria-label', `${img.alt} 크게 보기`);
        button.append(img.cloneNode());
        button.addEventListener('click', () => enlarge(img));
        return button;
      }));
    }
    return box;
  }

  function fill(slug, source) {
    const link = links.get(slug);
    const article = document.createElement('article');
    article.className = 'case-content';
    for (const id of ['context', 'role', 'results', 'decisions', 'links']) {
      const section = source.querySelector(`#${id}`);
      if (section) { section.removeAttribute('id'); article.append(section); }
    }
    title.textContent = link.textContent;
    body.replaceChildren(...[source.querySelector('.detail-lead'), source.querySelector('.project-meta'), screens(link.closest('.card')), article, nextButton(slug)].filter(Boolean));
  }

  // 다음 프로젝트: 시트를 연 채 내용만 바꾼다. 기록은 늘리지 않아 뒤로가기 한 번이면 닫힌다.
  function nextButton(slug) {
    const order = [...links.keys()];
    const next = order[(order.indexOf(slug) + 1) % order.length];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sheet-next';
    button.textContent = `다음 프로젝트: ${links.get(next).textContent} →`;
    button.addEventListener('click', async () => {
      try { history.replaceState(history.state, '', `#${next}`); } catch { /* 주소를 바꿀 수 없어도 내용은 바꾼다 */ }
      await show(next);
      // 누른 버튼이 사라지므로 초점을 닫기 버튼으로 옮긴다
      if (current === next) sheet.querySelector('.sheet-close').focus({ preventScroll: true });
    });
    return button;
  }

  async function show(slug) {
    clearTimeout(closing);
    wanted = slug;
    if (current === slug && sheet.classList.contains('shown')) return;
    let page;
    try {
      page = new DOMParser().parseFromString(await load(slug), 'text/html');
      if (!page.querySelector('.detail-lead')) throw new Error('unexpected page');
    } catch {
      // 내용을 못 읽으면 상세 페이지로 이동한다
      if (wanted === slug) location.replace(links.get(slug).href);
      return;
    }
    // 읽는 동안 닫았거나 이미 열렸으면 그만둔다
    if (wanted !== slug || (current === slug && sheet.classList.contains('shown'))) return;
    current = slug;
    fill(slug, page);
    if (!sheet.open) sheet.showModal();
    document.documentElement.classList.add('sheet-open');
    body.scrollTop = 0;
    void sheet.offsetWidth;
    sheet.classList.add('shown');
  }

  function finish() {
    const link = links.get(current);
    current = null;
    if (sheet.open) sheet.close();
    document.documentElement.classList.remove('sheet-open');
    link?.focus({ preventScroll: true });
  }

  function hide() {
    wanted = null;
    if (zoom.open) zoom.close();
    if (!current || !sheet.classList.contains('shown')) return;
    sheet.classList.remove('shown', 'dragging');
    sheet.style.transform = '';
    closing = setTimeout(finish, reduced.matches ? 0 : 220);
  }

  const sync = () => {
    clearTimeout(backTimer);
    backPending = false;
    const slug = location.hash.slice(1);
    if (links.has(slug)) show(slug); else hide();
  };

  function clearHash() {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 주소를 바꿀 수 없으면 그대로 둔다 */ }
  }

  // 닫기: 카드에서 연 경우에는 뒤로가기로, 주소로 바로 들어온 경우에는 주소만 정리한다.
  function requestClose() {
    if (!current || backPending) return;
    if (history.state?.sheet) {
      backPending = true;
      history.back();
      // 감싸는 뷰어가 뒤로가기를 가로채 popstate 가 오지 않아도 닫히게 한다
      backTimer = setTimeout(() => {
        if (!backPending) return;
        backPending = false; clearHash(); hide();
      }, 400);
    }
    else { clearHash(); hide(); }
  }

  for (const link of document.querySelectorAll('.card h3 a')) {
    const slug = slugOf(link);
    links.set(slug, link);
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      // 주소를 바꿀 수 없는 환경에서도 시트는 열린다
      // 이미 프로젝트 주소면 기록을 늘리지 않는다
      const already = links.has(location.hash.slice(1));
      const state = !already || history.state?.sheet ? { sheet: slug } : null;
      try { history[already ? 'replaceState' : 'pushState'](state, '', `#${slug}`); sync(); } catch { show(slug); }
    });
  }

  addEventListener('popstate', sync);
  addEventListener('hashchange', sync);
  sheet.querySelector('.sheet-close').addEventListener('click', requestClose);
  sheet.addEventListener('cancel', e => { e.preventDefault(); requestClose(); });
  // 브라우저가 강제로 닫은 경우(Esc 연타)에도 주소와 화면 상태를 맞춘다.
  sheet.addEventListener('close', () => {
    if (!current) return;
    finish();
    sheet.classList.remove('shown');
    if (history.state?.sheet) history.back();
    else clearHash();
  });

  // 바깥(어두운 배경)을 누르면 닫는다
  let downOutside = false;
  sheet.addEventListener('pointerdown', e => { downOutside = e.target === sheet; });
  sheet.addEventListener('click', e => { if (downOutside && e.target === sheet) requestClose(); });

  // 머리 부분을 아래로 끌면 닫는다
  let startY = null, moved = 0;
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    startY = e.clientY; moved = 0;
    head.setPointerCapture(e.pointerId);
    sheet.classList.add('dragging');
  });
  head.addEventListener('pointermove', e => {
    if (startY === null) return;
    moved = Math.max(0, e.clientY - startY);
    sheet.style.transform = `translateY(${moved}px)`;
  });
  const release = () => {
    if (startY === null) return;
    startY = null;
    sheet.classList.remove('dragging');
    if (moved > 90) requestClose(); else sheet.style.transform = '';
  };
  head.addEventListener('pointerup', release);
  head.addEventListener('pointercancel', release);

  addEventListener('load', () => links.forEach((_, slug) => load(slug).catch(() => {})));
  sync();
})();
