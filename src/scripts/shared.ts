// トップと下層ページで共通の動き。

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export function setupNav() {
  const nav = document.querySelector<HTMLElement>('[data-nav]');
  if (!nav) return;
  const update = () => nav.classList.toggle('is-solid', window.scrollY > 24);
  update();
  window.addEventListener('scroll', update, { passive: true });
}

// 質問の開閉を、高さを伸び縮みさせて見せる。動きを減らす設定では、そのまま開閉する。
export function setupFaq() {
  if (reducedMotion.matches) return;
  for (const details of document.querySelectorAll<HTMLDetailsElement>('.faq details')) {
    const summary = details.querySelector('summary')!;
    let animation: Animation | undefined;
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      const opening = !details.open || details.classList.contains('is-closing');
      // 動いている途中で押されたら、今の高さから折り返す。
      const from = details.offsetHeight;
      animation?.cancel();
      details.classList.toggle('is-closing', !opening);
      if (opening) details.open = true;
      const border = details.offsetHeight - details.clientHeight;
      const to = opening ? details.offsetHeight : summary.offsetHeight + border;
      details.style.overflow = 'hidden';
      animation = details.animate(
        { height: [`${from}px`, `${to}px`] },
        { duration: 300, easing: 'cubic-bezier(.2, .7, .2, 1)' },
      );
      animation.onfinish = () => {
        details.style.overflow = '';
        if (opening) return;
        details.open = false;
        details.classList.remove('is-closing');
      };
    });
  }
}
