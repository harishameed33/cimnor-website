/* Turbine structure page: loads the 3D model when it comes near the screen and connects the buttons. */
const $ = id => document.getElementById(id), box = $('ts-v'), msg = $('ts-m');
const views = {
  'ts-angle': [48, 4, [0, 0, 78], [104, 164]],
  'ts-side': [90, 0, [3, 0, 78], [40, 164]],
  'ts-back': [205, 6, [0, 0, 78], [116, 164]],
};

async function start() {
  const { Turbine, FIELDS, bands } = await import('./turbine-scene.min.js');
  const res = await fetch('/assets/turbine-structure.json');
  if (!res.ok) throw new Error('model ' + res.status);
  const m = await res.json(), I = m.info, t = new Turbine(box, m);
  const part = n => m.parts.find(p => p.name === n), tower = part('tower'), blade = part('blade0');
  msg.hidden = true;

  // Up and down swipes and the mouse wheel scroll the page; turning and pinching move the model.
  t.renderer.domElement.style.touchAction = 'pan-y';
  box.addEventListener('wheel', e => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  const zoom = k => {
    const { target, minDistance, maxDistance } = t.controls, d = t.camera.position.clone().sub(target);
    d.setLength(Math.min(maxDistance, Math.max(minDistance, d.length() * k)));
    t.camera.position.copy(target).add(d);
    t.controls.update();
    t.draw();
  };
  $('ts-in').onclick = () => zoom(0.8);
  $('ts-out').onclick = () => zoom(1.25);

  const tags = [
    ['displacement', `${I.blade0.tip_total.toFixed(1)} m, blade tip`, u => u.point(blade.start + (blade.rows - 1) * blade.cols)],
    ['displacement', `${I.tower.top.toFixed(2)} m, tower top`, u => u.point(tower.start + (tower.rows - 5) * tower.cols)],
    ['stress', `${I.blade0.max_stress.toFixed(0)} MPa, blade`, u => u.point(blade.start + I.blade0.max_vertex)],
    ['stress', `${I.tower.max_stress.toFixed(0)} MPa, tower base`, u => u.point(tower.start + 3 * tower.cols)],
  ].map(([field, text, anchor]) => {
    const el = document.createElement('div');
    el.className = 'ts-pt';
    el.innerHTML = `<i></i><b>${text}</b>`;
    box.append(el);
    t.label(el, anchor);
    t.labels.at(-1).place = (x, y, w) => el.classList.toggle('l', x > w - 175);
    return { field, el };
  });

  let field = 'displacement', scale = 1;
  const show = () => {
    const f = FIELDS[field];
    t.set(field, scale);
    $('ts-name').textContent = field === 'stress'
      ? 'Stress (MPa): blades as if glass fibre, tower as steel'
      : 'Displacement from the unloaded position (m)' + (scale > 1 ? '. Colours show true values' : '');
    $('ts-cells').innerHTML = bands(field).map(c => `<i style="background:rgb(${c})"></i>`).join('');
    $('ts-ticks').innerHTML = Array.from({ length: f.max / f.tick + 1 }, (_, i) => `<span style="left:${i * f.tick / f.max * 100}%">${i * f.tick}</span>`).join('');
    for (const g of tags) g.el.hidden = g.field !== field;
    $('ts-displacement').setAttribute('aria-pressed', field === 'displacement');
    $('ts-stress').setAttribute('aria-pressed', field === 'stress');
    $('ts-x3').setAttribute('aria-pressed', scale === 3);
  };
  for (const f of ['displacement', 'stress']) $('ts-' + f).onclick = () => { field = f; show(); };
  $('ts-x3').onclick = () => { scale = scale === 3 ? 1 : 3; show(); };
  for (const id in views) $(id).onclick = () => t.view(...views[id]);
  show();
  t.resize();
  t.view(...views['ts-angle']);
  $('ts-tool').dataset.ready = '';
}

new IntersectionObserver((entries, seen) => {
  if (!entries.some(e => e.isIntersecting)) return;
  seen.disconnect();
  start().catch(e => {
    console.error(e);
    msg.hidden = false;
    msg.textContent = 'The 3D model could not be shown here. The pictures below show the same result.';
  });
}, { rootMargin: '300px' }).observe(box);
