// Step-by-step visual demos. A demo is registered once with Demo.register(id, def) and is mounted into
// every <div class="demo" data-demo="id"> on the page. def = { title, height, lang, code, steps: [{ caption, svg, line }] }:
// caption is HTML, svg is the inner markup of a 640-wide drawing whose height is def.height. code is the
// source shown next to the drawing (lang names its language) and step.line is the 1-based line, or array
// of lines, of that source which the step is executing.
(() => {
  const W = 640;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const join = (base, extra) => (extra ? base + ' ' + extra : base);
  const n1 = (v) => Number(v.toFixed(1));

  // Drawing helpers: each returns an SVG string. Class modifiers: hi, ok, bad, dim (plus dash for boxes and lines).
  const D = {
    W,
    esc,
    text: (x, y, str, cls = '') => `<text class="${join('d-text', cls)}" x="${n1(x)}" y="${n1(y)}">${esc(str)}</text>`,
    box(x, y, w, h, label = '', cls = '') {
      const rect = `<rect class="${join('d-cell', cls)}" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="6"/>`;
      return label === '' ? rect : rect + D.text(x + w / 2, y + h / 2, label, cls.replace(/\bdash\b/, '').trim());
    },
    // A row of array cells with their indexes underneath. o = { x, y, w, h, gap, index, cls: (i, value) => modifier }.
    cells(values, o = {}) {
      const { x = 20, y = 60, w = 48, h = 40, gap = 4, index = true, cls = () => '' } = o;
      return values.map((v, i) => {
        const left = x + i * (w + gap);
        return D.box(left, y, w, h, v, cls(i, v)) + (index ? D.text(left + w / 2, y + h + 12, i, 'small') : '');
      }).join('');
    },
    // Centre x of cell i for the same options as cells().
    cellX: (i, o = {}) => (o.x ?? 20) + i * ((o.w ?? 48) + (o.gap ?? 4)) + (o.w ?? 48) / 2,
    // A straight arrow from (x1, y1) to (x2, y2) with an optional label above its middle.
    arrow(x1, y1, x2, y2, cls = '', label = '') {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const corner = (delta) => `${n1(x2 - 9 * Math.cos(angle + delta))},${n1(y2 - 9 * Math.sin(angle + delta))}`;
      return `<line class="${join('d-line', cls)}" x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}"/>`
        + `<polygon class="${join('d-head', cls.replace(/\bdash\b/, '').trim())}" points="${n1(x2)},${n1(y2)} ${corner(0.4)} ${corner(-0.4)}"/>`
        + (label === '' ? '' : D.text((x1 + x2) / 2, (y1 + y2) / 2 - 10, label, join('small', cls.replace(/\bdash\b/, '').trim())));
    },
    // A named pointer aimed at (x, y). dir 'up': drawn below the point, aiming up. dir 'down': drawn above, aiming down.
    pointer(x, y, label, cls = 'hi', dir = 'up') {
      const sign = dir === 'up' ? 1 : -1;
      return D.arrow(x, y + sign * 24, x, y + sign * 3, cls) + D.text(x, y + sign * 34, label, join('small bold', cls));
    },
    // Participants of a sequence diagram: a box per name on top and a dashed lifeline down to `height`.
    laneX: (i, count) => Math.round(W * (i + 0.5) / count),
    lanes(names, height, top = 8) {
      const w = Math.min(130, W / names.length - 14);
      return names.map((name, i) => {
        const x = D.laneX(i, names.length);
        return D.box(x - w / 2, top, w, 30, name) + `<line class="d-line dash dim" x1="${x}" y1="${top + 30}" x2="${x}" y2="${height - 6}"/>`;
      }).join('');
    },
  };

  const registry = {};
  const frame = (def, i) => `<g>${def.steps[i].svg}</g>`;
  const linesOf = (step) => [].concat(step.line ?? []);
  // The source listing: one span per line so the player can mark the lines a step executes.
  const codeBlock = (def) => (def.code ? `<div class="demo-code"><div class="demo-lang">${esc(def.lang || 'Code')}</div><pre tabindex="0">${
    def.code.split('\n').map((text) => `<span class="demo-line">${esc(text) || ' '}</span>`).join('')}</pre></div>` : '');

  function mount(el) {
    const def = registry[el.dataset.demo];
    if (!def || el.dataset.mounted) return;
    el.dataset.mounted = '1';
    el.innerHTML = `<figure class="demo-frame">
      <figcaption>Minh hoạ: ${esc(def.title)}</figcaption>
      <div class="demo-body">
        <div class="demo-main">
          <div class="demo-stage"><svg viewBox="0 0 ${W} ${def.height || 220}" role="img" aria-label="${esc(def.title)}"></svg></div>
          <p class="demo-caption" aria-live="polite"></p>
          <div class="demo-controls">
            <button type="button" data-act="prev">Lùi</button>
            <button type="button" data-act="next">Tiếp</button>
            <button type="button" data-act="play">Tự chạy</button>
            <span class="demo-count"></span>
          </div>
        </div>
        ${codeBlock(def)}
      </div>
    </figure>`;
    const lines = [...el.querySelectorAll('.demo-line')];
    const svg = el.querySelector('svg');
    const caption = el.querySelector('.demo-caption');
    const count = el.querySelector('.demo-count');
    const button = (act) => el.querySelector(`[data-act="${act}"]`);
    const last = def.steps.length - 1;
    let step = 0;
    let timer = null;

    function show(i) {
      step = Math.max(0, Math.min(last, i));
      svg.innerHTML = frame(def, step);
      caption.innerHTML = def.steps[step].caption;
      count.textContent = `Bước ${step + 1}/${def.steps.length}`;
      const active = linesOf(def.steps[step]);
      lines.forEach((line, n) => line.classList.toggle('on', active.includes(n + 1)));
      button('prev').disabled = step === 0;
      button('next').disabled = step === last;
    }
    function stop() {
      clearInterval(timer);
      timer = null;
      button('play').textContent = 'Tự chạy';
    }
    button('prev').addEventListener('click', () => { stop(); show(step - 1); });
    button('next').addEventListener('click', () => { stop(); show(step + 1); });
    button('play').addEventListener('click', () => {
      if (timer) { stop(); return; }
      if (step === last) show(0);
      button('play').textContent = 'Dừng';
      timer = setInterval(() => { show(step + 1); if (step === last) stop(); }, 3500);
    });
    show(0);
  }

  const mountAll = () => document.querySelectorAll('.demo[data-demo]').forEach(mount);
  window.Demo = {
    D,
    registry,
    frame,
    linesOf,
    codeBlock,
    register(id, def) {
      registry[id] = def;
      if (document.readyState !== 'loading') mountAll();
    },
  };
  document.addEventListener('DOMContentLoaded', mountAll);
})();
