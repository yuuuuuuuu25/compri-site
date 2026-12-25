// compare と price の値札が 1 枚になる動き。時刻から絵が決まるように作る。
import { ICON, TAG, WORD } from '@/lib/name-layout';

// cubic-bezier を、進み具合(0〜1)の関数にする。
const bezier = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
  const at = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (at(mid, x1, x2) < x) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, y1, y2);
};
const slide = bezier(0.6, 0, 0.2, 1);
const pop = bezier(0.34, 1.4, 0.64, 1);
const lift = bezier(0.23, 1, 0.32, 1);
const land = bezier(0.77, 0, 0.175, 1);
const mix = (from: number, to: number, p: number) => from + (to - from) * p;
const clamp = (p: number) => Math.max(0, Math.min(1, p));

// 各動きの始まり(秒)。
const MERGE = 0.9;
const GROW = 1.8;
const ICONIZE = 3;
const SPLASH = 3.1;
const END = SPLASH + 1;

// アプリのスプラッシュ(CompriLogoAnimation.swift)と同じばね。
const frequency = Math.sqrt(75);
const peakTime = Math.atan(frequency / 5) / frequency;
const normalization = Math.exp(-5 * peakTime) * Math.sin(frequency * peakTime);
const spring = (t: number) => (Math.exp(-5 * t) * Math.sin(frequency * t)) / normalization;

// [遅れ, 跳ねる高さ, 傾き, 中心x, 中心y]
const PRODUCTS = {
  carton: [0, 34, -7, 131, 98],
  round: [0.08, 26, 0, 76, 108],
  box: [0.14, 22, 8, 185, 115],
} as const;

const pose = (x: number, y: number, offset: number, rotate: number, sx: number, sy: number) =>
  `translate(0 ${offset}) translate(${x} ${y}) scale(${sx} ${sy}) rotate(${rotate}) translate(${-x} ${-y})`;

function productPose(name: keyof typeof PRODUCTS, elapsed: number) {
  const [delay, peak, tilt, x, y] = PRODUCTS[name];
  const t = elapsed - delay;
  let [offset, rotate, sx, sy] = [0, 0, 1, 1];
  if (elapsed < 1 && t > 0) {
    if (t < 0.42) {
      const up = t < 0.18 ? lift(t / 0.18) : 1 - land((t - 0.18) / 0.24);
      offset = -peak * up;
      rotate = tilt * up;
      sx = sy = 1 + 0.08 * up;
    } else {
      const rebound = spring((t - 0.42) * 3);
      offset = peak * 0.12 * rebound;
      rotate = -tilt * 0.12 * rebound;
      sx = 1 + 0.035 * rebound;
      sy = 1 - 0.035 * rebound;
    }
  }
  return pose(x, y, offset, rotate, sx, sy);
}

function basketPose(elapsed: number) {
  if (elapsed <= 0.42 || elapsed >= 1) return pose(128, 230, 0, 0, 1, 1);
  const lead = spring(Math.max(0, elapsed - 0.42) * 4);
  const round = spring(Math.max(0, elapsed - 0.5) * 4);
  const box = spring(Math.max(0, elapsed - 0.56) * 4);
  const impact = lead + 0.55 * round + 0.7 * box;
  return pose(128, 230, 3.2 * impact, 0.7 * (lead - box), 1 + 0.018 * impact, 1 - 0.025 * impact);
}

// 白(#fff)から青(#3659d9)へ。
// 1 のときに landing.css の .final__icon の影と同じになる。
const iconShadow = (p: number) =>
  `0 0 ${18 * p}px rgba(8, 16, 70, ${0.3 * p}), 0 ${18 * p}px ${36 * p}px ${-12 * p}px rgba(8, 16, 70, ${0.6 * p})`;

const paperColor = (p: number) => `rgb(${mix(255, 54, p)} ${mix(255, 89, p)} ${mix(255, 217, p)})`;

export function setupName() {
  const root = document.querySelector<HTMLElement>('[data-name]');
  // 動きを減らす設定では、アイコンのままにする。
  if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const get = <T extends Element = SVGElement>(selector: string) => root.querySelector<T>(selector)!;
  const tags = (['left', 'right'] as const).map((side) => {
    const tag = get(`[data-tag="${side}"]`);
    return {
      tag,
      paper: tag.querySelector('[data-paper]')!,
      hole: tag.querySelector('[data-hole]')!,
      bars: tag.querySelector('[data-bars]')!,
      x: side === 'left' ? TAG.leftX : TAG.rightX,
      tilt: side === 'left' ? -2 : 2.4,
    };
  });
  const words = (['left', 'right'] as const).map((side) => ({
    word: get(`[data-word="${side}"]`),
    x: side === 'left' ? WORD.split.leftX : WORD.split.rightX,
  }));
  const spares = [...root.querySelectorAll('[data-spare]')];
  const mark = get('[data-mark]');
  const parts = (['round', 'carton', 'box'] as const).map((name) => ({ name, part: get(`[data-part="${name}"]`) }));
  const basket = get('[data-part="basket"]');
  const shadow = get<HTMLElement>('[data-shadow]');

  const render = (time: number) => {
    const merge = slide(clamp((time - MERGE) / 0.85));
    const grow = pop(clamp((time - GROW) / 0.45));
    const iconize = slide(clamp((time - ICONIZE) / 0.4));

    tags.forEach(({ tag, paper, hole, bars, x, tilt }, index) => {
      const slid = mix(x, TAG.mergedX, merge);
      const width = mix(TAG.width, ICON.width, iconize);
      const left = mix(slid, ICON.x, iconize);
      // 2 枚が重なったあとは、左の 1 枚だけを残す。
      tag.setAttribute('opacity', index === 1 && time >= GROW ? '0' : '1');
      tag.setAttribute('transform', `rotate(${tilt * (1 - merge)} ${left + width / 2} ${TAG.height / 2})`);
      paper.setAttribute('x', String(left));
      paper.setAttribute('width', String(width));
      paper.setAttribute('rx', String(mix(18, 22, iconize)));
      paper.setAttribute('fill', paperColor(iconize));
      hole.setAttribute('cx', String(left + width / 2));
      hole.setAttribute('opacity', String(1 - iconize));
      bars.setAttribute('opacity', String(1 - clamp((time - MERGE) / 0.2)));
      bars.setAttribute('transform', `translate(${slid + TAG.width / 2 - 25} ${TAG.height - 20})`);
    });

    // 影は形が変わり始めたときから出て、商品が落ち着くまで伸び続ける。
    const paperLeft = mix(TAG.mergedX, ICON.x, iconize);
    shadow.style.transform = `translateX(${paperLeft}px)`;
    shadow.style.width = `${mix(TAG.width, ICON.width, iconize)}px`;
    shadow.style.borderRadius = `${mix(18, 22, iconize)}px`;
    shadow.style.boxShadow = iconShadow(lift(clamp((time - ICONIZE) / 0.9)));

    words.forEach(({ word, x }) => {
      const wordX = mix(mix(x, WORD.merged.x, merge), WORD.grown.x, grow);
      const wordY = mix(WORD.split.y, WORD.grown.y, grow);
      const scale = mix(WORD.split.scale, WORD.grown.scale, grow);
      word.setAttribute('transform', `translate(${wordX} ${wordY}) scale(${scale})`);
      word.setAttribute('opacity', String(1 - clamp((time - ICONIZE) / 0.2)));
    });
    // 重ならない文字は、寄っていく途中で消える。
    const spare = 1 - clamp((time - MERGE - 0.26) / 0.3);
    spares.forEach((element) => element.setAttribute('opacity', String(spare)));

    const elapsed = Math.max(0, Math.min(1, time - SPLASH));
    mark.setAttribute('opacity', String(clamp((time - ICONIZE - 0.05) / 0.25)));
    parts.forEach(({ name, part }) => part.setAttribute('transform', productPose(name, elapsed)));
    basket.setAttribute('transform', basketPose(elapsed));
  };

  let frame = 0;
  const reset = () => {
    render(0);
    root.classList.add('is-playing');
  };
  const play = () => {
    cancelAnimationFrame(frame);
    reset();
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const time = Math.min(END, (now - start) / 1000);
      render(time);
      // 終わったら、本物のアイコンに戻す。
      if (time < END) frame = requestAnimationFrame(tick);
      else root.classList.remove('is-playing');
    };
    frame = requestAnimationFrame(tick);
  };
  // アイコンを押すと、もう一度再生する。
  root.addEventListener('click', play);

  reset();
  // 画面の下端から少し上まで入ったら、一度だけ再生する。
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      play();
    },
    { threshold: 1, rootMargin: '0px 0px -12% 0px' },
  );
  observer.observe(root);
}
