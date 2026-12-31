const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const theme = $('#theme');
theme.onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('bento-theme', next); } catch {}
};

const menu = $('#menu-toggle');
function toggleMenu(open: boolean) {
  menu.setAttribute('aria-expanded', String(open));
  $('#navigation').classList.toggle('visible', open);
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => {
  if (!(e.target as Element).closest('#menu-toggle')) toggleMenu(false);
});

const notice = $('#toast');
let clearToast: number;
function toast(message: string) {
  clearTimeout(clearToast);
  notice.textContent = message;
  notice.classList.add('active');
  clearToast = window.setTimeout(() => notice.classList.remove('active'), 2000);
}

document.addEventListener('click', async e => {
  const target = (e.target as Element).closest<HTMLElement>('[data-copy-code], [data-copy], [data-markdown]');
  if (!target) return;
  try {
    let text = target.dataset.copy || target.closest('.snippet')?.querySelector('code')?.textContent;
    if (target.dataset.markdown) {
      const res = await fetch(target.dataset.markdown);
      if (!res.ok) throw new Error('Could not fetch Markdown');
      text = await res.text();
    }
    if (!text) throw new Error('Missing copy target');
    await navigator.clipboard.writeText(text);
    toast(target.dataset.markdown ? 'Page copied as Markdown' : 'Copied to clipboard');
    target.dataset.copied = 'true';
    setTimeout(() => delete target.dataset.copied, 1750);
  } catch {
    toast('Copy unavailable. Select the text to copy it.');
  }
});

const modal = $<HTMLDialogElement>('#search-modal');
const query = $<HTMLInputElement>('#search-query');
const results = $('#results');
const label = $('.search-label');
const initial = results.innerHTML;
let selected = 0;
let search: Promise<typeof import('./search')> | undefined;
function move(next: number) {
  const items = results.querySelectorAll('a');
  if (!items.length) return;
  selected = (next + items.length) % items.length;
  items.forEach((item, index) => item.classList.toggle('selected', index === selected));
  items[selected].scrollIntoView({ block: 'nearest' });
}
async function renderResults() {
  const value = query.value.trim();
  if (!value) {
    label.textContent = 'Jump to';
    results.innerHTML = initial;
    move(0);
    return;
  }
  label.textContent = 'Searching…';
  results.replaceChildren();
  try {
    const { find } = await (search ??= import('./search'));
    if (query.value.trim() !== value) return;
    const matches = find(value);
    label.textContent = matches.length ? 'Results' : 'No results. Try a route, field, or command.';
    for (const item of matches) {
      const a = document.createElement('a');
      a.href = item.url;
      const name = document.createElement('strong');
      name.textContent = item.heading || item.title;
      const group = document.createElement('small');
      group.textContent = item.section + (item.heading ? ' / ' + item.title : '');
      a.append(name, group);
      results.append(a);
    }
    move(0);
  } catch {
    label.textContent = 'Search could not load. Reload the page to retry.';
  }
}
function openSearch() {
  toggleMenu(false);
  modal.showModal();
  query.focus();
  query.select();
  renderResults();
  search ??= import('./search');
  search.catch(() => {});
}
if (!/Mac|iPhone|iPad/.test(navigator.userAgent)) $('.search-trigger kbd').textContent = 'Ctrl K';
document.querySelectorAll<HTMLElement>('[data-search]').forEach(button => button.onclick = openSearch);
$('#close-search').onclick = () => modal.close();
modal.addEventListener('click', event => {
  if (event.target === modal || (event.target as Element).closest('a')) modal.close();
});
query.oninput = renderResults;
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    toggleMenu(false);
    if (modal.open) {
      // Search inputs normally consume the first Escape to clear their value.
      event.preventDefault();
      modal.close();
    }
    return;
  }
  const typing = (event.target as Element)?.closest('input, textarea, [contenteditable]');
  if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) ||
      (event.key === '/' && !typing && !event.altKey && !event.metaKey && !event.ctrlKey)) {
    event.preventDefault();
    if (!modal.open) openSearch();
    return;
  }
  if (!modal.open) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    move(selected + (event.key === 'ArrowDown' ? 1 : -1));
    query.focus();
  }
  if (event.key === 'Enter' && event.target === query) results.querySelector<HTMLAnchorElement>('a.selected')?.click();
});
