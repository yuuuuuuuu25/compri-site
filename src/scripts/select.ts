// プルダウンをサイトの見た目に置き換える。値は元の select が持つので、計算はそのまま動く。
// JavaScript が無ければ、元の select がそのまま出る。

export function setupSelects() {
  for (const select of document.querySelectorAll<HTMLSelectElement>('select[data-custom]')) enhance(select);
}

function enhance(select: HTMLSelectElement) {
  const label = select.labels?.[0];
  const root = document.createElement('div');
  const button = document.createElement('button');
  const value = document.createElement('span');
  const list = document.createElement('ul');

  root.className = 'select';
  button.type = 'button';
  button.className = 'select__button';
  button.setAttribute('role', 'combobox');
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', `${select.id}-list`);
  list.className = 'select__list';
  list.id = `${select.id}-list`;
  list.setAttribute('role', 'listbox');
  if (label) {
    label.id = `${select.id}-label`;
    button.setAttribute('aria-labelledby', label.id);
    list.setAttribute('aria-labelledby', label.id);
  }

  const options = [...select.options].map((option, i) => {
    const item = document.createElement('li');
    item.className = 'select__option';
    item.id = `${select.id}-option-${i}`;
    item.setAttribute('role', 'option');
    item.textContent = option.text;
    return item;
  });
  list.append(...options);
  button.append(value);
  root.append(button, list);
  select.after(root);
  select.hidden = true;

  let active = 0;
  const isOpen = () => root.classList.contains('is-open');

  const sync = () => {
    value.textContent = select.options[select.selectedIndex]?.text ?? '';
    options.forEach((item, i) => item.setAttribute('aria-selected', String(i === select.selectedIndex)));
  };

  const activate = (index: number) => {
    active = (index + options.length) % options.length;
    options.forEach((item, i) => item.classList.toggle('is-active', i === active));
    button.setAttribute('aria-activedescendant', options[active].id);
  };

  const setOpen = (open: boolean) => {
    root.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    if (open) activate(select.selectedIndex);
    else button.removeAttribute('aria-activedescendant');
  };

  const choose = (index: number) => {
    const changed = index !== select.selectedIndex;
    select.selectedIndex = index;
    sync();
    setOpen(false);
    if (!changed) return;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  button.addEventListener('click', () => {
    // Safari はクリックでボタンにフォーカスが移らない。
    button.focus();
    setOpen(!isOpen());
  });

  button.addEventListener('keydown', (event) => {
    const { key } = event;
    const typed = options.findIndex((item) => item.textContent!.toLowerCase().startsWith(key.toLowerCase()));
    if (key === 'Tab') {
      if (isOpen()) choose(active);
      return;
    }
    if (key === 'Escape') {
      if (isOpen()) event.preventDefault();
      setOpen(false);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) {
      event.preventDefault();
      if (!isOpen()) {
        setOpen(true);
        if (key === 'Home') activate(0);
        if (key === 'End') activate(options.length - 1);
      } else if (key === 'ArrowDown') activate(active + 1);
      else if (key === 'ArrowUp') activate(active - 1);
      else if (key === 'Home') activate(0);
      else if (key === 'End') activate(options.length - 1);
      else choose(active);
    } else if (key.length === 1 && typed >= 0 && !event.metaKey && !event.ctrlKey) {
      if (isOpen()) activate(typed);
      else choose(typed);
    }
  });
  // Firefox はスペースを離したときにもクリックが起きる。
  button.addEventListener('keyup', (event) => {
    if (event.key === ' ') event.preventDefault();
  });
  button.addEventListener('blur', () => setOpen(false));

  list.addEventListener('pointerdown', (event) => event.preventDefault());
  options.forEach((item, i) => {
    item.addEventListener('pointermove', () => activate(i));
    item.addEventListener('click', () => choose(i));
  });
  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target as Node)) setOpen(false);
  });
  label?.addEventListener('click', (event) => {
    event.preventDefault();
    button.focus();
  });

  // 戻る操作で入力が復元されたときに、表示を合わせる。
  window.addEventListener('pageshow', sync);
  sync();
}
