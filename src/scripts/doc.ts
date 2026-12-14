// 下層ページの動き。どれも無くても内容は読める。
import { setupFaq, setupNav } from './shared';

// 規約の見出し「1. 適用」の番号を、トップの手順と同じ四角にする。
function numberHeading(heading: HTMLElement) {
  const text = heading.textContent!.trim();
  const match = text.match(/^(\d+)\.\s*(.+)$/);
  if (!match) return;
  const badge = document.createElement('span');
  badge.className = 'doc-no';
  badge.textContent = match[1];
  heading.setAttribute('aria-label', text);
  heading.replaceChildren(badge, match[2]);
}

setupNav();
setupFaq();
for (const heading of document.querySelectorAll<HTMLElement>('.legal-content > section > h2')) numberHeading(heading);
