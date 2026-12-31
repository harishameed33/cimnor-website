const b=document.querySelector('[data-menu]');const n=document.querySelector('[data-nav]');if(b&&n){b.addEventListener('click',()=>{const open=n.classList.toggle('open');b.setAttribute('aria-expanded',String(open));});n.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{n.classList.remove('open');b.setAttribute('aria-expanded','false')}));}document.querySelectorAll('[data-year]').forEach(x=>x.textContent=new Date().getFullYear());
/* Enhance the primary navigation. Original anchors remain available without JS. */
(() => {
  const nav = document.querySelector('body > header nav');
  const links = nav?.querySelector('.links');
  const menu = nav?.querySelector('.menu');
  if (!menu || !links || links.querySelector('.cn-group')) return;
  const mobile = matchMedia('(max-width:980px)');
  const groups = {
    Capabilities: [
      ['AI and machine learning','/ai-machine-learning.html'],
      ['Digitalization and automation','/capabilities.html#automation'],
      ['Computational mechanics','/computational-mechanics.html'],
      ['Data management','/capabilities.html#data'],
      ['Modelling and optimization','/capabilities.html#modelling'],
      ['Research software','/capabilities.html#software']
    ],
    Industries: [
      ['Energy and infrastructure','/demos/energy.html'],
      ['Manufacturing','/demos/manufacturing.html'],
      ['Maritime','/demos/maritime.html'],
      ['Healthcare and medical research','/demos/healthcare.html'],
      ['Transport and logistics','/demos/transport.html'],
      ['Aerospace','/demos/aerospace.html']
    ],
    Research: [['Projects','/projects.html'],['Publications','/publications.html'],
      ['Software','/products.html'],['Labs','/labs.html']],
    About: [['People','/people.html'],['News','/updates.html'],['Blog','/blog/'],['Contact','/contact.html']]
  };
  const collaborate = links.querySelector('a[href="/collaborate.html"]');
  if (collaborate) collaborate.textContent = 'Collaborate';
  if (!links.querySelector('a[href="/health.html"]')) {
    const health = document.createElement('a');
    health.href = '/health.html';
    health.textContent = 'Health';
    health.className = 'cn-link';
    if (['/health.html','/sepsis-alarms.html','/seizure-sensors.html'].includes(location.pathname)) health.setAttribute('aria-current','page');
    links.insertBefore(health,collaborate);
  }
  if (!links.querySelector('a[href="/gallery.html"]')) {
    const gallery = document.createElement('a');
    gallery.href = '/gallery.html';
    gallery.textContent = 'Gallery';
    gallery.className = 'cn-link';
    if (location.pathname === '/gallery.html') gallery.setAttribute('aria-current','page');
    links.insertBefore(gallery,collaborate);
  }
  const menuLabel = menu.textContent;
  let active;
  function expand(group) {
    if (active) {
      active.firstElementChild.setAttribute('aria-expanded','false');
      active.lastElementChild.hidden = true;
    }
    active = group;
    if (active) {
      active.firstElementChild.setAttribute('aria-expanded','true');
      active.lastElementChild.hidden = false;
    }
  }
  function close() {
    expand();
    nav.classList.remove('open');
    menu.textContent = menuLabel;
    menu.setAttribute('aria-expanded','false');
  }
  nav.setAttribute('aria-label','Main navigation');
  links.id = 'cn-links';
  menu.setAttribute('aria-controls',links.id);
  menu.onclick = () => {
    if (nav.classList.contains('open')) return close();
    nav.classList.add('open');
    menu.textContent = 'Close ×';
    menu.setAttribute('aria-expanded','true');
  };
  const path = location.pathname.replace(/index\.html$/, '');
  for (const link of [...links.children]) {
    const title = link.textContent.trim();
    if (!Object.hasOwn(groups,title)) continue;
    const group = document.createElement('div');
    group.className = 'cn-group';
    const panel = document.createElement('div');
    panel.className = 'cn-panel';
    panel.id = 'cn-' + title.toLowerCase();
    panel.hidden = true;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = title;
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls',panel.id);
    const items = [[title === 'About' ? 'About CiMNor' : title + ' overview',link.pathname],...groups[title]];
    for (const [name,url] of items) {
      const a = document.createElement('a');
      a.href = url;
      a.textContent = name;
      if (url === path) a.setAttribute('aria-current','page');
      if (url === path || (url === '/blog/' && path.startsWith(url)) ||
          (url === '/products.html' && (path.startsWith('/cimflow') || path.startsWith('/floating-platform') || path.startsWith('/shared-mooring') || path.startsWith('/street-heat')))) group.classList.add('cn-current');
      panel.append(a);
    }
    group.append(toggle,panel);
    link.replaceWith(group);
    toggle.onclick = () => expand(active === group ? null : group);
    toggle.onkeydown = event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      expand(group);
      (event.key === 'ArrowDown' ? panel.firstElementChild : panel.lastElementChild).focus();
    };
    panel.onkeydown = event => {
      if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const i = [...panel.children].indexOf(event.target), count = panel.children.length;
      panel.children[event.key === 'Home' ? 0 : event.key === 'End' ? count-1 :
        (i + count + (event.key === 'ArrowDown' ? 1 : -1)) % count].focus();
    };
  }
  nav.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (active) { active.firstElementChild.focus(); expand(); }
    else if (mobile.matches) { close(); menu.focus(); }
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) close(); });
  document.addEventListener('click', event => { if (!nav.contains(event.target)) close(); });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target)) close();
    else if (!mobile.matches && active && !active.contains(event.target)) expand();
  });
  mobile.addEventListener('change',close);
})();
