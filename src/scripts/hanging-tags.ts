// 値札を「上の棒からひもで吊るした板」として動かす。
// 触れる・つかむと揺れて、重力で元の位置に戻る。動かさないときは計算を止める。

const GRAVITY = 3000; // px/s²
const STEP = 1 / 240;
const HOLE_Y = 20; // 値札の上端から穴の中心まで(landing.css の .tag::before)
const DRAG_START = 6; // これより動いたら、タップではなく引っぱったとみなす
// 強く引いたりぶつけたりしても、紙の値札らしくない勢いにはしない。
const MAX_SPEED = 750; // px/s
const MAX_SPIN = 6; // rad/s
const MAX_TILT = 1.2; // rad
// 引っぱるとひもがゴムのように伸びる。伸びるほど重くなり、この長さより先には伸びない。
const MAX_STRETCH = 48; // px

interface Body {
  el: HTMLElement;
  string: SVGPathElement;
  // 重心の位置と、傾き(静止からのずれ)。座標は .shelf の左上が原点。
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
  rest: number; // CSS で付けている静止時の傾き(ラジアン)
  w: number;
  h: number;
  px: number; // ひもを結ぶ位置
  py: number;
  length: number;
  // ひもの伸びと、その縮む速さ。
  stretch: number;
  vs: number;
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const rotate = (x: number, y: number, a: number) => {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [x * cos - y * sin, x * sin + y * cos] as const;
};
/** 重心から穴までの距離。 */
const arm = (body: Body) => body.h / 2 - HOLE_Y;
const inertia = (body: Body) => (body.w ** 2 + body.h ** 2) / 12;
const hole = (body: Body) => {
  const [x, y] = rotate(0, -arm(body), body.a);
  return [body.x + x, body.y + y] as const;
};
/** 画面に出ている値札の中心と傾き。 */
const shown = (body: Body) => {
  const [hx, hy] = hole(body);
  const angle = body.rest + body.a;
  const [x, y] = rotate(0, arm(body), angle);
  return { x: hx + x, y: hy + y, angle };
};

/** body の上の点(重心からの位置 rx, ry)を、目標へ引き寄せる。 */
function pull(body: Body, rx: number, ry: number, dx: number, dy: number, compliance: number) {
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-4) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const turn = rx * ny - ry * nx;
  const lambda = distance / (1 + turn ** 2 / inertia(body) + compliance / STEP ** 2);
  body.x += nx * lambda;
  body.y += ny * lambda;
  body.a += (turn * lambda) / inertia(body);
}

/** 傾いた2枚の値札が重なっていたら、押し返して勢いを渡す。 */
function collide(one: Body, two: Body, held: Body | undefined) {
  const p = shown(one);
  const q = shown(two);
  const axes = [p.angle, p.angle + Math.PI / 2, q.angle, q.angle + Math.PI / 2];
  let depth = Infinity;
  let nx = 0;
  let ny = 0;
  for (const axis of axes) {
    const ax = Math.cos(axis);
    const ay = Math.sin(axis);
    const reach = (body: Body, angle: number) =>
      (Math.abs(Math.cos(angle - axis)) * body.w + Math.abs(Math.sin(angle - axis)) * body.h) / 2;
    const gap = (q.x - p.x) * ax + (q.y - p.y) * ay;
    const overlap = reach(one, p.angle) + reach(two, q.angle) - Math.abs(gap);
    if (overlap <= 0) return;
    if (overlap < depth) {
      depth = overlap;
      nx = gap < 0 ? -ax : ax;
      ny = gap < 0 ? -ay : ay;
    }
  }
  // つかんでいる値札はあまり動かさず、主に相手を押す。
  const share = one === held ? 0.2 : two === held ? 0.8 : 0.5;
  one.x -= nx * depth * share;
  one.y -= ny * depth * share;
  two.x += nx * depth * (1 - share);
  two.y += ny * depth * (1 - share);
  const closing = (two.vx - one.vx) * nx + (two.vy - one.vy) * ny;
  if (closing >= 0) return;
  const impulse = -1.5 * closing;
  one.vx -= nx * impulse * share;
  one.vy -= ny * impulse * share;
  two.vx += nx * impulse * (1 - share);
  two.vy += ny * impulse * (1 - share);
}

export function setupHangingTags() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const shelf = document.querySelector<HTMLElement>('.shelf');
  const rail = shelf?.querySelector<HTMLElement>('.shelf__rail');
  if (!shelf || !rail) return;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('shelf__strings');
  svg.setAttribute('aria-hidden', 'true');
  shelf.append(svg);

  const bodies: Body[] = [...shelf.querySelectorAll<HTMLElement>('.tag')].map((el) => {
    const string = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.append(string);
    return { el, string, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, rest: 0, w: 0, h: 0, px: 0, py: 0, length: 0, stretch: 0, vs: 0 };
  });

  let drag:
    | { body: Body; id: number; x: number; y: number; rx: number; ry: number; from: number; moved: boolean }
    | undefined;
  let frame = 0;
  let last = 0;
  let spare = 0;

  const draw = (body: Body) => {
    const [hx, hy] = hole(body);
    const restX = body.px;
    const restY = body.py + body.length;
    body.el.style.translate = `${(hx - restX).toFixed(2)}px ${(hy - restY).toFixed(2)}px`;
    body.el.style.rotate = `${(body.rest + body.a).toFixed(4)}rad`;
    // ひもがたるんだ分だけ、横にふくらませる。
    const slack = Math.max(0, body.length + body.stretch - Math.hypot(hx - body.px, hy - body.py));
    const sag = Math.sqrt(slack * body.length) * 0.6 * (hx < body.px ? -1 : 1);
    body.string.setAttribute(
      'd',
      `M${body.px} ${body.py}Q${(body.px + hx) / 2 + sag} ${(body.py + hy) / 2} ${hx} ${hy}`,
    );
  };

  const settle = (body: Body) => {
    body.x = body.px;
    body.y = body.py + body.length + arm(body);
    body.a = body.vx = body.vy = body.va = body.stretch = body.vs = 0;
  };

  const measure = () => {
    const railY = rail.offsetTop + rail.offsetHeight / 2;
    for (const body of bodies) {
      const { el } = body;
      el.style.translate = el.style.rotate = '';
      body.rest = (parseFloat(getComputedStyle(el).rotate) || 0) * (Math.PI / 180);
      body.w = el.offsetWidth;
      body.h = el.offsetHeight;
      body.px = el.offsetLeft + body.w / 2;
      body.py = railY;
      body.length = el.offsetTop + HOLE_Y - railY;
      settle(body);
      draw(body);
    }
  };

  const step = () => {
    for (const body of bodies) {
      const from = { x: body.x, y: body.y, a: body.a };
      body.vy += GRAVITY * STEP;
      const air = Math.exp(-1.1 * STEP);
      body.vx *= air;
      body.vy *= air;
      body.va *= Math.exp(-1.9 * STEP);
      body.x += body.vx * STEP;
      body.y += body.vy * STEP;
      body.a += body.va * STEP;

      const held = drag?.body === body && drag.moved ? drag : undefined;
      if (held) {
        // つかんだ所から遠くへ引いた分だけ伸ばす。
        const pulled = Math.max(0, Math.hypot(held.x - body.px, held.y - body.py) - held.from);
        const target = MAX_STRETCH * (1 - Math.exp((-pulled * 0.6) / MAX_STRETCH));
        body.stretch += (target - body.stretch) * 18 * STEP;
        body.vs = 0;
      } else if (body.stretch > 0) {
        // 離すと、ばねのように縮む。
        body.vs += (-140 * body.stretch - 11 * body.vs) * STEP;
        body.stretch = Math.max(0, body.stretch + body.vs * STEP);
      }
      if (held) {
        const [rx, ry] = rotate(held.rx, held.ry, body.a);
        pull(body, rx, ry, held.x - body.x - rx, held.y - body.y - ry, 0.0002);
      }
      // ひもは引っぱるだけ。たるんでいるときは自由に落ちる。
      const [hx, hy] = hole(body);
      const distance = Math.hypot(hx - body.px, hy - body.py);
      const reach = body.length + body.stretch;
      if (distance > reach) {
        const back = (reach - distance) / distance;
        pull(body, hx - body.x, hy - body.y, (hx - body.px) * back, (hy - body.py) * back, 0.00002);
      }

      body.vx = clamp((body.x - from.x) / STEP, MAX_SPEED);
      body.vy = clamp((body.y - from.y) / STEP, MAX_SPEED);
      body.va = clamp((body.a - from.a) / STEP, MAX_SPIN);
      if (Math.abs(body.a) > MAX_TILT) {
        body.a = clamp(body.a, MAX_TILT);
        body.va = 0;
      }
    }
    for (let i = 1; i < bodies.length; i++) collide(bodies[i - 1], bodies[i], drag?.body);
  };

  const still = (body: Body) =>
    Math.abs(body.vx) < 4 &&
    Math.abs(body.vy) < 4 &&
    Math.abs(body.va) < 0.03 &&
    Math.abs(body.a) < 0.004 &&
    body.stretch < 0.5 &&
    Math.abs(body.x - body.px) < 0.6;

  const tick = (now: number) => {
    spare += Math.min(0.05, (now - last) / 1000);
    last = now;
    while (spare >= STEP) {
      step();
      spare -= STEP;
    }
    const rested = !drag?.moved && bodies.every(still);
    if (rested) bodies.forEach(settle);
    bodies.forEach(draw);
    frame = rested ? 0 : requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame) return;
    last = performance.now();
    spare = 0;
    frame = requestAnimationFrame(tick);
  };

  /** 画面上の位置を、.shelf の中の位置にする。 */
  const local = (event: PointerEvent) => {
    const rect = shelf.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top] as const;
  };

  for (const body of bodies) {
    const { el } = body;
    let previous: readonly [number, number] | undefined;
    let dragged = false;

    el.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      const [x, y] = local(event);
      const [rx, ry] = rotate(x - body.x, y - body.y, -body.a);
      drag = { body, id: event.pointerId, x, y, rx, ry, from: Math.hypot(x - body.px, y - body.py), moved: false };
      dragged = false;
    });

    el.addEventListener('pointermove', (event) => {
      const [x, y] = local(event);
      if (drag?.id === event.pointerId) {
        if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < DRAG_START) return;
        if (!drag.moved) {
          drag.moved = dragged = true;
          el.setPointerCapture(event.pointerId);
          el.classList.add('is-held');
        }
        // 画面の外まで引っぱれないようにする。
        drag.x = body.px + clamp(x - body.px, body.w * 0.9);
        drag.y = Math.min(y, body.py + body.length + body.h);
        wake();
        return;
      }
      // 触れて通り過ぎると、動かした向きに押される。
      if (event.pointerType === 'touch' || !previous) {
        previous = [x, y];
        return;
      }
      const dx = clamp(x - previous[0], 60);
      const dy = clamp(y - previous[1], 60);
      previous = [x, y];
      const rx = x - body.x;
      const ry = y - body.y;
      body.vx = clamp(body.vx + dx * 1.2, 600);
      body.vy = clamp(body.vy + dy * 1.2, 600);
      body.va = clamp(body.va + ((rx * dy - ry * dx) / inertia(body)) * 1.4, 2.4);
      wake();
    });

    el.addEventListener('pointerleave', () => {
      previous = undefined;
      // しきい値まで動かさずに外へ出たら、つかんでいないことにする。
      if (drag?.body === body && !drag.moved) drag = undefined;
    });

    const release = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      el.classList.remove('is-held');
      // 続けて来る click を止めたあとで戻す。
      setTimeout(() => (dragged = false));
      wake();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    // 引っぱって離しただけでは、クイズに答えたことにしない。
    el.addEventListener(
      'click',
      (event) => {
        if (dragged) event.stopImmediatePropagation();
      },
      { capture: true },
    );
  }

  shelf.classList.add('is-physics');
  measure();
  new ResizeObserver(measure).observe(shelf);
  // 開いた直後は、少し揺れてから止まる。
  setTimeout(() => {
    bodies.forEach((body, i) => {
      body.vx = i % 2 ? -110 : 140;
      body.va = i % 2 ? 0.25 : -0.3;
    });
    wake();
  }, 300);
}
