// トップページの動き。どれも無くても内容は読める。
import { compare } from '@/lib/unit-price.js';
import { setupHangingTags } from './hanging-tags';
import { setupName } from './name';
import { setupSelects } from './select';
import { setupFaq, setupNav } from './shared';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setupQuiz() {
  const quiz = document.querySelector<HTMLElement>('[data-quiz]');
  if (!quiz) return;
  const tags = [...quiz.querySelectorAll<HTMLButtonElement>('.tag')];

  const setState = (state: 'ask' | 'right' | 'wrong') => {
    quiz.dataset.state = state;
    for (const tag of tags) tag.setAttribute('aria-disabled', String(state !== 'ask'));
  };

  for (const tag of tags) {
    tag.addEventListener('click', () => {
      if (quiz.dataset.state !== 'ask') return;
      setState(tag.dataset.answer === 'right' ? 'right' : 'wrong');
      tag.classList.add('is-picked');
    });
  }

  // 次の組の商品に差し替える。文言と数字は Landing.astro で組み立て済み。
  const rounds = JSON.parse(quiz.dataset.rounds ?? '[]');
  let current = 0;
  const fill = (root: Element, name: string, text: string) => {
    for (const slot of root.querySelectorAll(`[data-slot="${name}"]`)) slot.textContent = text;
  };
  const showNextRound = () => {
    if (rounds.length < 2) return;
    current = (current + 1) % rounds.length;
    const round = rounds[current];
    for (const name of ['low', 'high', 'win']) fill(quiz, name, round[name]);
    // 「|」は折り返してよい位置(Phrases.astro と同じ)。
    const after = round.after
      .split('|')
      .flatMap((part: string, i: number) => (i ? [document.createElement('wbr'), part] : [part]));
    quiz.querySelector('[data-slot="after"]')?.replaceChildren(...after);
    tags.forEach((tag, i) => {
      const data = round.tags[i];
      for (const name of ['item', 'price', 'unit', 'per', 'code']) fill(tag, name, data[name]);
      tag.classList.toggle('tag--win', data.win);
      tag.classList.toggle('tag--lose', !data.win);
      tag.dataset.answer = data.win ? 'right' : 'wrong';
      // 100円以上の単価は桁が多いので、値札に収まる大きさにする。
      tag.querySelector('[data-slot="unit"]')?.classList.toggle('is-long', data.unit.length > 5);
    });
  };

  quiz.querySelector('[data-retry]')?.addEventListener('click', () => {
    for (const tag of tags) tag.classList.remove('is-picked');
    showNextRound();
    // 戻すときも裏返す(landing.css の flip-back)。
    quiz.classList.add('is-returning');
    setState('ask');
    // ボタン自身が消えるので、値札へ戻す。
    tags[0]?.focus({ preventScroll: true });
  });
}

function setupCalc() {
  const root = document.querySelector<HTMLElement>('[data-calc]');
  if (!root) return;
  const strings = JSON.parse(root.dataset.strings ?? '{}');
  const cards = {
    a: root.querySelector<HTMLElement>('[data-side="a"]')!,
    b: root.querySelector<HTMLElement>('[data-side="b"]')!,
  };
  const output = root.querySelector<HTMLElement>('[data-result]')!;

  const read = (card: HTMLElement) => {
    const value = (name: string) =>
      card.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)!.value;
    return { price: value('price'), amount: value('amount'), unit: value('unit') };
  };

  const update = () => {
    const result = compare(read(cards.a), read(cards.b));
    for (const side of ['a', 'b'] as const) {
      const card = cards[side];
      const unit = result[side];
      card.querySelector('[data-value]')!.textContent = unit ? unit.value.toFixed(2) : '—';
      card.querySelector<HTMLElement>('[data-yen]')!.hidden = !unit;
      card.querySelector('[data-per]')!.textContent = unit
        ? strings.per[unit.dimension]
        : '';
      card.classList.toggle('is-win', result.status === side);
    }

    if (result.status === 'a' || result.status === 'b') {
      output.textContent = strings.cheaper
        .replace('{name}', strings[result.status])
        .replace('{per}', strings.per[result[result.status]!.dimension])
        .replace('{diff}', result.diff!.toFixed(2));
    } else {
      output.textContent = strings[result.status];
    }
    output.dataset.status = result.status;
  };

  root.addEventListener('input', update);
  root.addEventListener('change', update);
  // 戻る操作で入力が復元されたときに、結果を合わせる。
  window.addEventListener('pageshow', update);
}

function setupStory() {
  const story = document.querySelector<HTMLElement>('[data-story]');
  if (!story) return;
  const steps = [...story.querySelectorAll<HTMLElement>('.story__step')];
  const shots = [...story.querySelectorAll<HTMLElement>('.story__shot')];

  const activate = (index: number) => {
    steps.forEach((step, i) => step.classList.toggle('is-active', i === index));
    shots.forEach((shot, i) => shot.classList.toggle('is-active', i === index));
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) activate(Number((entry.target as HTMLElement).dataset.step));
      }
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  steps.forEach((step) => observer.observe(step));
}

function setupReveal() {
  if (reducedMotion.matches) return;
  const targets = document.querySelectorAll<HTMLElement>('[data-reveal], [data-scatter]');
  const owners = new Map<Element, HTMLElement>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        owners.get(entry.target)?.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.15 },
  );
  for (const target of targets) {
    // 浮かぶ札の区画は、スマホでは最初の画面に少しのぞくので、札を置く場所で判断する。
    const watched = target.querySelector('.scatter__stage') ?? target;
    // 最初から見えているものは、隠さない。
    if (watched.getBoundingClientRect().top < window.innerHeight) continue;
    target.classList.add('is-armed');
    owners.set(watched, target);
    observer.observe(watched);
  }
}

function setupParallax() {
  const stage = document.querySelector<HTMLElement>('.scatter__stage');
  if (!stage || reducedMotion.matches) return;
  const chips = [...stage.querySelectorAll<HTMLElement>('.chip')];
  let queued = false;

  const render = () => {
    queued = false;
    const rect = stage.getBoundingClientRect();
    // 画面の中央を 0 として、-1 から 1 の位置にする。
    const progress = Math.max(
      -1,
      Math.min(1, (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight),
    );
    for (const chip of chips) {
      const depth = Number(chip.dataset.depth ?? 0.5);
      chip.style.setProperty('--shift', `${(progress * depth * 70).toFixed(1)}px`);
    }
  };

  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(render);
  };
  render();
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
}

setupNav();
setupQuiz();
setupHangingTags();
setupCalc();
setupSelects();
setupStory();
setupFaq();
setupReveal();
setupParallax();
setupName();
