// Step-by-step demos for the data-structure topics. Every frame is a snapshot taken while the real algorithm runs.
(() => {
  const { D } = Demo;
  const n1 = (v) => Number(v.toFixed(1));
  const join = (base, extra) => (extra ? base + ' ' + extra : base);
  const noDash = (cls) => cls.replace(/\bdash\b/, '').trim();
  const code = (s) => `<code>${D.esc(s)}</code>`;
  // Line numbers of a listing, looked up by their text so that they follow the listing when it is edited.
  // linesIn(src)('a', 'b') is the 1-based numbers of the lines containing 'a' and 'b'; each must match exactly one line.
  const linesIn = (src, offset = 0) => (...needles) => needles.map((needle) => {
    const hits = src.split('\n').flatMap((text, k) => (text.includes(needle) ? [k + 1] : []));
    if (hits.length !== 1) throw new Error(`"${needle}" matches ${hits.length} lines of the listing`);
    return hits[0] + offset;
  });
  const circle = (x, y, r, label, cls = '') => `<circle class="${join('d-cell', cls)}" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>` + D.text(x, y, label, noDash(cls));
  const line = (x1, y1, x2, y2, cls = '') => `<line class="${join('d-line', cls)}" x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}"/>`;
  // The segment (x1, y1)-(x2, y2) cut back by `a` at its start and `b` at its end, so it stops at a node's border.
  const shorten = (x1, y1, x2, y2, a, b = a) => {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / d;
    const uy = (y2 - y1) / d;
    return [x1 + ux * a, y1 + uy * a, x2 - ux * b, y2 - uy * b];
  };
  // A curved arrow; its control point is lifted by `lift` above the middle (negative bends downwards).
  const arc = (x1, y1, x2, y2, lift, cls = '') => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - lift;
    const angle = Math.atan2(y2 - my, x2 - mx);
    const corner = (delta) => `${n1(x2 - 9 * Math.cos(angle + delta))},${n1(y2 - 9 * Math.sin(angle + delta))}`;
    return `<path class="${join('d-line', cls)}" d="M${n1(x1)} ${n1(y1)}Q${n1(mx)} ${n1(my)} ${n1(x2)} ${n1(y2)}"/>`
      + `<polygon class="${join('d-head', noDash(cls))}" points="${n1(x2)},${n1(y2)} ${corner(0.4)} ${corner(-0.4)}"/>`;
  };

  // 1. Bracket matching with a stack.
  Demo.register('stack-parentheses', (() => {
    const pair = { ')': '(', ']': '[', '}': '{' };
    const row = { x: 40, y: 44, w: 44, h: 40, gap: 6, index: false };
    const slot = { x: 500, w: 72, h: 34 };
    const slotY = (k) => 196 - (k + 1) * (slot.h + 4);
    const steps = [];
    // The listing shown beside the drawing: isValidBrackets from the page.
    const src = `function isValidBrackets(s) {
  const pair = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const c of s) {
    if (c in pair) {
      if (stack.pop() !== pair[c]) return false;
    } else {
      stack.push(c);
    }
  }
  return stack.length === 0;
}`;
    const L = linesIn(src);
    const lineOf = (e) => L(e.kind === 'push' ? 'stack.push(c)' : e.kind === 'pop' ? 'stack.pop() !== pair[c]' : 'return stack.length === 0');

    // The checker from the page. onStep fires after every character and once at the end of the string.
    function check(s, onStep = () => {}) {
      const stack = [];
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c in pair) {
          const top = stack.pop();
          const match = top === pair[c];
          onStep({ i, c, kind: 'pop', top, match, stack: [...stack] });
          if (!match) return { valid: false, at: i, need: pair[c], top, left: stack.length };
        } else {
          stack.push(c);
          onStep({ i, c, kind: 'push', stack: [...stack] });
        }
      }
      onStep({ i: s.length, kind: 'end', stack: [...stack] });
      return { valid: stack.length === 0, at: -1, left: stack.length };
    }

    function draw(name, s, e) {
      const at = e ? e.i : -1;
      const stack = e ? e.stack : [];
      const tone = !e || e.kind === 'push' ? 'hi' : e.kind === 'end' ? (stack.length ? 'bad' : 'ok') : e.match ? 'ok' : 'bad';
      const charCls = (k) => (e && e.kind === 'end' ? tone : k < at ? 'dim' : k === at ? tone : '');
      let svg = D.text(row.x, 22, name, 'bold left') + D.cells([...s], { ...row, cls: charCls })
        + '<path class="d-line" d="M494 66V200H578V66"/>' + D.text(536, 214, 'stack', 'small');
      stack.forEach((c, k) => { svg += D.box(slot.x, slotY(k), slot.w, slot.h, c, e.kind === 'push' && k === stack.length - 1 ? 'hi' : ''); });
      if (stack.length) svg += D.arrow(622, slotY(stack.length - 1) + 17, 584, slotY(stack.length - 1) + 17, '', 'đỉnh');
      else svg += D.text(536, slotY(0) + 17, 'rỗng', 'small');
      if (!e) return svg;
      if (e.kind !== 'end') svg += D.pointer(D.cellX(at, row), row.y + row.h + 2, 'đang xét', tone);
      if (e.kind === 'push') {
        const y = slotY(stack.length - 1) + 17;
        svg += D.arrow(452, y, 490, y, 'hi', 'push') + D.text(40, 162, 'Ngoặc mở: đẩy vào stack', 'left');
      } else if (e.kind === 'pop') {
        const y = slotY(stack.length) + 17;
        svg += D.box(388, y - 17, 60, slot.h, e.top, tone + ' dash') + D.arrow(490, y, 452, y, tone, 'pop')
          + D.text(40, 152, `Ngoặc đóng ${e.c} cần ngoặc mở ${pair[e.c]}`, 'left')
          + D.text(40, 176, `Đỉnh stack lấy ra: ${e.top} → ${e.match ? 'khớp' : 'không khớp'}`, 'left ' + tone);
        if (!e.match) svg += D.text(40, 204, 'Kết quả: không hợp lệ', 'left bold bad');
      } else {
        svg += D.text(40, 152, 'Hết chuỗi, kiểm tra stack', 'left')
          + D.text(40, 176, stack.length ? `Stack còn ${stack.length} phần tử` : 'Stack rỗng: không còn ngoặc mở nào chờ', 'left ' + tone)
          + D.text(40, 204, stack.length ? 'Kết quả: không hợp lệ' : 'Kết quả: hợp lệ', 'left bold ' + tone);
      }
      return svg;
    }

    const first = '{[]}';
    const second = '([)]';
    let pops = 0;
    steps.push({
      svg: draw('Chuỗi 1', first, null),
      caption: `Kiểm tra chuỗi ngoặc ${code(first)} bằng stack (ngăn xếp). Quy tắc: gặp ngoặc mở thì đẩy vào stack (push); gặp ngoặc đóng thì lấy phần tử ở đỉnh stack ra (pop), và phần tử đó phải là ngoặc mở cùng loại.`,
      line: L('const pair', 'const stack'),
    });
    check(first, (e) => {
      let caption;
      if (e.kind === 'push') {
        caption = `Gặp ${code(e.c)} là ngoặc mở: đẩy vào stack. Ngoặc này nằm trong stack để chờ ngoặc đóng tương ứng; stack đang có ${e.stack.length} phần tử.`;
      } else if (e.kind === 'pop') {
        pops++;
        caption = `Gặp ${code(e.c)} là ngoặc đóng, cần ngoặc mở ${code(pair[e.c])}. Lấy đỉnh stack ra được ${code(e.top)}: khớp. `
          + (pops === 1 ? 'Ngoặc mở sau cùng phải được đóng trước tiên, đúng với cách stack hoạt động: vào sau thì ra trước (LIFO).' : (e.stack.length ? `Stack còn ${e.stack.length} phần tử.` : 'Stack đã rỗng.'));
      } else {
        caption = `Hết chuỗi và stack rỗng: mọi ngoặc mở đều đã gặp ngoặc đóng đúng loại, đúng thứ tự. Chuỗi ${code(first)} hợp lệ.`;
      }
      steps.push({ svg: draw('Chuỗi 1', first, e), caption, line: lineOf(e) });
    });
    check(second, (e) => {
      let caption;
      if (e.kind === 'push') {
        caption = (e.i === 0 ? `Chuỗi thứ hai ${code(second)}: mỗi loại ngoặc có số ngoặc mở bằng số ngoặc đóng, nhưng các ngoặc lồng nhau sai thứ tự. ` : '')
          + `Gặp ${code(e.c)} là ngoặc mở: đẩy vào stack, stack có ${e.stack.length} phần tử.`;
      } else {
        caption = `Gặp ${code(e.c)} là ngoặc đóng, cần ngoặc mở ${code(pair[e.c])}. Nhưng đỉnh stack lấy ra lại là ${code(e.top)}: không khớp, trả về ${code('false')} ngay. Nếu chỉ đếm số ngoặc thì không phát hiện được lỗi này; stack phát hiện được vì stack giữ đúng thứ tự các ngoặc đã mở.`;
      }
      steps.push({ svg: draw('Chuỗi 2', second, e), caption, line: lineOf(e) });
    });

    // Summary: one row per string, each verdict computed by the same checker.
    const small = { x: 40, w: 34, h: 32, gap: 4, index: false };
    let summary = '';
    [first, second, '(()', '())'].forEach((s, r) => {
      const result = check(s);
      const y = 24 + r * 50;
      const verdict = result.valid ? 'hợp lệ: hết chuỗi thì stack rỗng'
        : result.at < 0 ? `thừa ngoặc mở: hết chuỗi, stack còn ${result.left} phần tử`
          : result.top === undefined ? 'thừa ngoặc đóng: stack rỗng, không có gì để lấy'
            : `sai cặp: cần ${result.need} nhưng đỉnh stack là ${result.top}`;
      summary += D.cells([...s], { ...small, y, cls: (k) => (result.valid ? 'ok' : k === result.at ? 'bad' : '') })
        + D.text(212, y + 16, verdict, 'left ' + (result.valid ? 'ok' : 'bad'));
    });
    steps.push({
      svg: summary,
      caption: 'Quy tắc: chuỗi hợp lệ khi mọi ngoặc đóng đều khớp với đỉnh stack và khi hết chuỗi thì stack rỗng. Có ba kiểu sai: sai cặp, thừa ngoặc mở, thừa ngoặc đóng. Mỗi ký tự vào và ra stack nhiều nhất một lần nên chi phí là O(n).',
      line: L('stack.pop() !== pair[c]', 'return stack.length === 0'),
    });
    return { title: 'Kiểm tra ngoặc bằng stack', height: 230, lang: 'JavaScript', code: src, steps };
  })());

  // 2. Reversing a singly linked list in place.
  Demo.register('linked-list-reverse', (() => {
    const values = [1, 2, 3, 4];
    const count = values.length;
    const box = { w: 64, h: 40, y: 74 };
    const mid = box.y + box.h / 2;
    // Index -1 is the null on the left (where prev starts), index `count` is the null after the last node.
    const X = (i) => (i < 0 ? 44 : i >= count ? 600 : 160 + i * 120);
    const nodes = values.map((val, i) => ({ val, i, next: null }));
    nodes.forEach((node, i) => { node.next = nodes[i + 1] || null; });
    const flipped = new Set();
    const steps = [];
    // reverseList from the page, with the walking pointer named cur as in the captions.
    const src = `function reverseList(head) {
  let prev = null;
  let cur = head;
  while (cur) {
    const next = cur.next; // keep the way forward
    cur.next = prev; // turn the arrow around
    prev = cur;
    cur = next;
  }
  return prev; // the new head
}`;
    const L = linesIn(src);

    function snap(s, caption, marks) {
      const prevAt = s.prev ? s.prev.i : -1;
      const curAt = s.cur ? s.cur.i : count;
      let svg = D.text(X(-1), mid, 'null', 'mono dim') + D.text(X(count), mid, 'null', 'mono dim');
      nodes.forEach((node, i) => {
        svg += D.box(X(i) - box.w / 2, box.y, box.w, box.h, node.val, i === curAt ? 'hi' : flipped.has(i) ? 'ok' : '');
        const cls = s.just === i ? 'hi' : flipped.has(i) ? 'ok' : '';
        if (flipped.has(i)) svg += D.arrow(X(i) - 35, mid, i > 0 ? X(i - 1) + 36 : X(-1) + 22, mid, cls);
        else svg += D.arrow(X(i) + 35, mid, i + 1 < count ? X(i + 1) - 36 : X(count) - 22, mid, cls);
      });
      const below = box.y + box.h + 2;
      svg += D.pointer(X(prevAt), below, 'prev', 'ok') + D.pointer(X(curAt), below, 'cur', 'hi');
      if (s.next !== undefined) svg += D.pointer(X(s.next ? s.next.i : count), below, 'next', '');
      if (s.head !== undefined) svg += D.pointer(X(s.head), box.y - 2, s.headLabel, s.headLabel === 'head' ? '' : 'ok', 'down');
      svg += D.text(320, 178, s.code, 'mono');
      steps.push({ svg, caption, line: marks });
    }

    const name = (node) => (node ? `nút ${node.val}` : code('null'));
    let prev = null;
    let cur = nodes[0];
    snap({ prev, cur, head: 0, headLabel: 'head', code: 'prev = null;  cur = head' },
      `Linked list (danh sách liên kết) ${values.join(' → ')}: mỗi nút có một con trỏ ${code('next')} chỉ tới nút kế tiếp. Cần đảo chiều mọi mũi tên ${code('next')} mà không tạo nút mới. ${code('prev')} trỏ vào đầu phần đã đảo (lúc đầu chưa có nút nào), ${code('cur')} trỏ vào nút đang xử lý; code mẫu trên trang dùng luôn biến ${code('head')} làm ${code('cur')}.`, L('let prev = null', 'let cur = head'));
    while (cur) {
      const next = cur.next;
      const detailed = cur.i === 0;
      if (detailed) {
        snap({ prev, cur, next, code: 'next = cur.next' },
          `${code('next = cur.next')}: lưu ${name(next)} vào biến ${code('next')} trước khi sửa mũi tên của ${name(cur)}. Nếu không lưu, đảo chiều mũi tên xong sẽ không còn đường tới phần còn lại của danh sách.`, L('const next = cur.next'));
      }
      cur.next = prev;
      flipped.add(cur.i);
      const state = { prev, cur, next, just: cur.i, code: detailed ? 'cur.next = prev' : 'next = cur.next;  cur.next = prev' };
      const flip = detailed ? L('cur.next = prev') : L('const next = cur.next', 'cur.next = prev');
      if (detailed) {
        snap(state, `${code('cur.next = prev')}: mũi tên của ${name(cur)} quay ngược lại, chỉ vào ${name(prev)}. Nút này thành nút cuối của danh sách mới. Giữa nút này và ${name(next)} không còn mũi tên nào; chỉ biến ${code('next')} còn giữ đường đi tiếp.`, flip);
      } else if (next) {
        snap(state, `Lặp lại với ${name(cur)}: lưu ${name(next)} vào ${code('next')}, rồi cho ${code('cur.next')} chỉ ngược về ${code('prev')} (${name(prev)}). Đã có ${flipped.size} mũi tên được đảo chiều.`, flip);
      } else {
        snap(state, `Tới ${name(cur)}: ${code('next')} là ${code('null')} vì đây là nút cuối. Cho ${code('cur.next')} chỉ ngược về ${name(prev)}. Cả ${flipped.size} mũi tên đã được đảo chiều.`, flip);
      }
      prev = cur;
      cur = next;
      if (cur) {
        snap({ prev, cur, code: 'prev = cur;  cur = next' },
          `${code('prev = cur')} rồi ${code('cur = next')}: hai con trỏ cùng tiến sang phải một nút. Phần đã đảo dài ${flipped.size} nút và ${code('prev')} luôn trỏ vào đầu phần đó; còn ${count - flipped.size} nút chưa đảo.`, L('prev = cur', 'cur = next'));
      } else {
        snap({ prev, cur, head: prev.i, headLabel: 'head mới', code: 'return prev' },
          `Tiến thêm một bước nữa (${code('prev = cur')}, ${code('cur = next')}) thì ${code('cur')} là ${code('null')} nên vòng lặp dừng. ${code('prev')} đang trỏ vào ${name(prev)}, nút đầu của danh sách mới: trả về ${code('prev')}. Mỗi nút được xử lý đúng một lần và chỉ cần ba con trỏ: thời gian O(n), bộ nhớ O(1).`, L('while (cur)', 'return prev'));
      }
    }
    return { title: 'Đảo linked list bằng ba con trỏ prev, cur, next', height: 200, lang: 'JavaScript', code: src, steps };
  })());

  // 3. Level-order traversal with a queue.
  Demo.register('tree-bfs', (() => {
    const mk = (val, x, y, left = null, right = null) => ({ val, x, y, left, right });
    const root = mk(8, 330, 40, mk(3, 230, 100, mk(1, 170, 160), mk(6, 290, 160)), mk(10, 430, 100, null, mk(14, 490, 160)));
    const R = 18;
    const all = [];
    (function collect(node) { if (node) { all.push(node); collect(node.left); collect(node.right); } })(root);
    const steps = [];
    // Level order as animated: one queue, and a count of how many nodes belong to the current level.
    const src = `function levelOrder(root) {
  const levels = [];
  const queue = root ? [root] : [];
  while (queue.length) {
    const size = queue.length; // nodes of this level
    const level = [];
    for (let k = 0; k < size; k++) {
      const node = queue.shift(); // take from the front
      level.push(node.val); // visit it
      if (node.left) queue.push(node.left);
      if (node.right) queue.push(node.right);
    }
    levels.push(level);
  }
  return levels;
}`;
    const L = linesIn(src);

    function snap(s, caption, marks) {
      let svg = '';
      [0, 1, 2].forEach((k) => { svg += D.text(24, 40 + 60 * k, `Tầng ${k}`, 'small left' + (k === s.level ? ' bold hi' : '')); });
      for (const node of all) {
        for (const kid of [node.left, node.right]) {
          if (kid) svg += line(...shorten(node.x, node.y, kid.x, kid.y, R), node === s.current ? 'hi' : '');
        }
      }
      for (const node of all) {
        const cls = node === s.current ? 'hi' : s.visited.has(node) ? 'ok' : s.queue.includes(node) ? 'dash' : '';
        svg += circle(node.x, node.y, R, node.val, cls);
      }
      const q = { x: 170, y: 212, w: 44, h: 36, index: false };
      svg += D.text(24, 230, 'Queue', 'bold left');
      if (s.current) {
        svg += D.text(112, 198, 'vừa lấy ra', 'small') + D.box(90, q.y, q.w, q.h, s.current.val, 'hi dash') + D.arrow(166, 230, 138, 230, 'hi');
      }
      if (s.queue.length) {
        svg += D.cells(s.queue.map((node) => node.val), { ...q, cls: (i) => (s.added.includes(s.queue[i]) ? 'hi' : '') });
        if (s.queue.length === 1) svg += D.text(D.cellX(0, q), 198, 'đầu = cuối', 'small');
        else svg += D.text(D.cellX(0, q), 198, 'đầu', 'small') + D.text(D.cellX(s.queue.length - 1, q), 198, 'cuối', 'small');
      } else {
        svg += D.text(D.cellX(0, q), 230, 'rỗng', 'small');
      }
      svg += D.text(24, 280, 'Thứ tự thăm', 'bold left');
      let i = 0;
      s.levels.forEach((level, k) => {
        const x0 = 170 + i * 44 + k * 16;
        level.forEach((val, j) => { svg += D.box(x0 + j * 44, 264, 40, 32, val, 'ok'); });
        svg += D.text(x0 + (level.length * 44 - 4) / 2, 308, `tầng ${k}`, 'small');
        i += level.length;
      });
      steps.push({ svg, caption, line: marks });
    }

    const queue = [root];
    const visited = new Set();
    const levels = [];
    const vals = (nodes) => nodes.map((node) => node.val).join(', ');
    snap({ queue: [...queue], visited, added: [root], levels: [], level: -1 },
      `BFS duyệt cây theo từng tầng, từ trên xuống, và dùng queue (hàng đợi): phần tử vào trước thì ra trước. Đầu tiên đưa nút gốc ${root.val} vào queue. Sau đó lặp: lấy nút ở đầu queue ra thăm, rồi thêm các nút con của nút đó vào cuối queue. Nút viền đứt nét là nút đang nằm trong queue.`, L('const queue = root'));
    while (queue.length) {
      const size = queue.length; // the nodes of one level
      levels.push([]);
      for (let k = 0; k < size; k++) {
        const node = queue.shift();
        visited.add(node);
        levels[levels.length - 1].push(node.val);
        const kids = [node.left, node.right].filter(Boolean);
        queue.push(...kids);
        const level = levels.length - 1;
        const marks = L('queue.shift()', 'level.push(node.val)');
        if (node.left) marks.push(...L('queue.push(node.left)'));
        if (node.right) marks.push(...L('queue.push(node.right)'));
        if (!queue.length) marks.push(...L('while (queue.length)', 'return levels'));
        else if (k === size - 1) marks.push(...L('levels.push(level)'));
        marks.sort((x, y) => x - y);
        let caption = `Lấy ${node.val} ở đầu queue ra thăm. `
          + (kids.length ? `Thêm ${kids.length === 2 ? 'hai nút con' : 'nút con'} của nó vào cuối queue: ${vals(kids)}. ` : 'Nút này là lá, không có con để thêm. ');
        if (!queue.length) {
          caption += `Queue rỗng nên dừng. Thứ tự thăm ${levels.flat().join(', ')} đi hết tầng trên mới xuống tầng dưới. Mỗi nút vào và ra queue đúng một lần: ${visited.size} nút là ${visited.size} lượt, tức O(n). Code mẫu trên trang tách mỗi tầng ra một mảng riêng; thứ tự thăm giống hệt.`;
        } else if (k === size - 1) {
          caption += `Tầng ${level} đã thăm hết, và queue lúc này chứa đúng các nút của tầng ${level + 1}: ${vals(queue)}.`;
        } else if (kids.length) {
          caption += `Queue lúc này là ${vals(queue)}: nút chưa thăm của tầng ${level} vẫn đứng trước, các nút con vừa thêm xếp sau.`;
        } else {
          caption += `Queue còn ${vals(queue)}.`;
        }
        snap({ current: node, queue: [...queue], visited, added: kids, levels: levels.map((l) => [...l]), level }, caption, marks);
      }
    }
    return { title: 'BFS duyệt cây theo tầng bằng queue', height: 324, lang: 'JavaScript', code: src, steps };
  })());

  // 4. Counting islands with an iterative DFS (flood fill).
  Demo.register('grid-islands', (() => {
    const land = ['110001', '100011', '100000', '000110'];
    const m = land.length;
    const n = land[0].length;
    const g = { x: 76, y: 44, w: 42, h: 38, gap: 3 };
    const cellLeft = (c) => g.x + c * (g.w + g.gap);
    const cellTop = (r) => g.y + r * (g.h + g.gap);
    const key = (r, c) => r * n + c;
    const at = ([r, c]) => `(${r},${c})`;
    const steps = [];
    // numIslands from the page; the neighbour test is split over two lines to fit the listing.
    const src = `function numIslands(grid) {
  const m = grid.length, n = grid[0].length;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let count = 0;
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] !== '1') continue; // water or visited
      count++;
      const stack = [[r, c]];
      grid[r][c] = '0'; // mark visited when pushed
      while (stack.length) {
        const [y, x] = stack.pop();
        for (const [dy, dx] of dirs) {
          const ny = y + dy, nx = x + dx;
          const out = ny < 0 || ny >= m || nx < 0 || nx >= n;
          if (out || grid[ny][nx] !== '1') continue;
          grid[ny][nx] = '0';
          stack.push([ny, nx]);
        }
      }
    }
  }
  return count;
}`;
    const L = linesIn(src);

    // The raster path of the scan from linear index `from` to `to`, drawn in the lower part of the cells.
    function scanPath(from, to) {
      let svg = '';
      for (let r = Math.floor(from / n); r <= Math.floor(to / n); r++) {
        const c1 = r === Math.floor(from / n) ? from % n : 0;
        const c2 = r === Math.floor(to / n) ? to % n : n - 1;
        const y = cellTop(r) + g.h - 4;
        if (r === Math.floor(to / n)) svg += D.arrow(cellLeft(c1) + 4, y, cellLeft(c2) + g.w / 2 + 8, y, 'hi dash');
        else svg += line(cellLeft(c1) + 4, y, cellLeft(c2) + g.w - 4, y, 'hi dash');
      }
      return svg;
    }

    function snap(s, caption, marks) {
      let svg = '';
      for (let c = 0; c < n; c++) svg += D.text(cellLeft(c) + g.w / 2, 30, `cột ${c}`, 'small');
      for (let r = 0; r < m; r++) {
        svg += D.text(68, cellTop(r) + g.h / 2, `hàng ${r}`, 'small right');
        for (let c = 0; c < n; c++) {
          const k = key(r, c);
          const inStack = s.stack.some(([y, x]) => key(y, x) === k);
          const cls = land[r][c] === '0' ? 'dim' : k === s.current ? 'hi' : s.visited.has(k) ? (inStack ? 'ok dash' : 'ok') : '';
          svg += D.box(cellLeft(c), cellTop(r), g.w, g.h, land[r][c], cls);
        }
      }
      if (s.path) svg += scanPath(s.path[0], s.path[1]);
      svg += D.text(384, 30, 'Số đảo đã đếm', 'small left') + D.box(384, 42, 60, 40, s.count, s.counted ? 'hi' : '')
        + D.text(384, 108, 'Stack của DFS (đỉnh ở bên phải)', 'small left');
      if (s.stack.length) svg += D.cells(s.stack.map(at), { x: 384, y: 120, w: 62, h: 34, index: false, cls: (i) => (s.pushed.includes(i) ? 'hi' : '') });
      else svg += D.text(384, 137, 'rỗng', 'small left');
      svg += D.box(384, 190, 24, 16, '', 'ok') + D.text(414, 198, 'đất đã thăm', 'small left')
        + D.box(496, 190, 24, 16, '') + D.text(526, 198, 'đất chưa thăm', 'small left');
      steps.push({ svg, caption, line: marks });
    }

    // numIslands from the page: an explicit stack, cells are marked when pushed.
    const grid = land.map((row) => [...row]);
    const visited = new Set();
    let count = 0;
    let lastStart = -1;
    snap({ stack: [], visited, count, pushed: [] },
      `Lưới ${m} × ${n}: ${code('1')} là đất, ${code('0')} là nước. Một đảo là một vùng gồm các ô đất kề nhau theo bốn hướng lên, xuống, trái, phải. Cách đếm: quét từng ô, mỗi hàng đi từ trái sang phải, hết hàng trên rồi tới hàng dưới.`, L('for (let r = 0', 'for (let c = 0'));
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] !== '1') continue;
        count++;
        const detailed = count === 1;
        const stack = [[r, c]];
        grid[r][c] = '0';
        visited.add(key(r, c));
        let size = 1;
        if (detailed) {
          snap({ stack: [...stack], visited, count, counted: true, current: key(r, c), pushed: [0] },
            `Ô ${at([r, c])}, tức hàng ${r} cột ${c}, là đất chưa thăm: gặp một đảo mới, bộ đếm tăng lên ${count}. Đánh dấu ô này là đã thăm rồi đẩy vào stack. Từ ô này, DFS (duyệt theo chiều sâu) sẽ loang ra hết các ô đất của đảo.`, L('count++', 'const stack = [[r, c]]', "grid[r][c] = '0'"));
        }
        let popsDone = 0;
        while (stack.length) {
          const cell = stack.pop();
          const [y, x] = cell;
          const pushed = [];
          for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ny = y + dy;
            const nx = x + dx;
            if (ny >= 0 && ny < m && nx >= 0 && nx < n && grid[ny][nx] === '1') {
              grid[ny][nx] = '0';
              visited.add(key(ny, nx));
              stack.push([ny, nx]);
              pushed.push([ny, nx]);
              size++;
            }
          }
          if (!detailed) continue;
          popsDone++;
          let caption = `Lấy ${at(cell)} ra khỏi stack và xét bốn ô kề. `;
          if (pushed.length) {
            caption += `${pushed.map(at).join(' và ')} là đất chưa thăm: đánh dấu rồi đẩy vào stack.`;
            if (popsDone === 1) caption += ' Vì đánh dấu ngay lúc đẩy vào nên không ô nào bị đẩy vào stack hai lần. Ô viền đứt nét là ô đã đánh dấu nhưng còn chờ trong stack.';
          } else {
            caption += 'Các ô kề này hoặc là nước, hoặc nằm ngoài lưới, hoặc đã thăm, nên không đẩy thêm gì.';
          }
          if (!stack.length) caption += ` Stack rỗng: cả đảo thứ nhất (${size} ô) đã được đánh dấu, bộ đếm vẫn là ${count}.`;
          else if (!pushed.length) caption += ` Stack còn ${stack.map(at).join(', ')}.`;
          snap({ stack: [...stack], visited, count, current: key(y, x), pushed: pushed.map((_, i) => stack.length - pushed.length + i) }, caption,
            L('stack.pop()', ...(pushed.length ? ["grid[ny][nx] = '0'", 'stack.push([ny, nx])'] : ['if (out ||'])));
        }
        if (!detailed) {
          let skipped = 0;
          for (let k = lastStart + 1; k < key(r, c); k++) if (land[Math.floor(k / n)][k % n] === '1') skipped++;
          snap({ stack: [], visited, count, counted: true, current: key(r, c), pushed: [], path: [lastStart + 1, key(r, c)] },
            `Quét tiếp. Trên đường gặp ${skipped} ô đất đã được đánh dấu nên bỏ qua, không đếm lại. Tới ${at([r, c])} mới gặp ô đất chưa thăm: đây là đảo thứ ${count}. DFS loang ra và đánh dấu cả ${size} ô của đảo này.`, L("if (grid[r][c] !== '1') continue", 'count++', 'while (stack.length)'));
        }
        lastStart = key(r, c);
      }
    }
    snap({ stack: [], visited, count, pushed: [], path: [lastStart + 1, m * n - 1] },
      `Quét hết lưới: có ${count} đảo. Quy tắc: số đảo bằng số lần phải bắt đầu một lượt DFS mới. Mỗi ô chỉ được đánh dấu một lần nên tổng chi phí là O(số hàng × số cột), ở đây là ${m * n} ô.`, L('return count'));
    return { title: 'Đếm đảo trên lưới bằng DFS loang', height: 232, lang: 'JavaScript', code: src, steps };
  })());

  // 5. A min-heap as a tree and as its array: push (sift up), then pop (sift down).
  Demo.register('heap-insert-extract', (() => {
    const P = [[320, 44], [190, 104], [450, 104], [125, 164], [255, 164], [385, 164], [515, 164]];
    const R = 19;
    const row = { x: 126, y: 236, w: 52, h: 38, gap: 4 };
    const steps = [];
    const a = [1, 2, 6, 4, 5, 8];
    // MinHeap.push and MinHeap.pop from the page, as two functions over the array a.
    const src = `function push(a, value) {
  a.push(value); // new leaf at the end
  let i = a.length - 1;
  while (i > 0) { // sift up
    const p = (i - 1) >> 1; // parent of i
    if (a[i] >= a[p]) break; // heap rule holds
    [a[i], a[p]] = [a[p], a[i]];
    i = p;
  }
}
function pop(a) {
  const top = a[0], last = a.pop();
  if (a.length) a[0] = last; // last leaf replaces the root
  let i = 0;
  for (;;) { // sift down
    const l = 2 * i + 1, r = 2 * i + 2; // children of i
    let s = i; // index of the smallest of the three
    if (l < a.length && a[l] < a[s]) s = l;
    if (r < a.length && a[r] < a[s]) s = r;
    if (s === i) return top; // heap rule holds
    [a[i], a[s]] = [a[s], a[i]];
    i = s;
  }
}`;
    const L = linesIn(src);

    function snap(s, caption, marks) {
      const cls = s.cls || {};
      const edges = s.edges || {};
      let svg = D.text(24, 22, s.op, 'bold left');
      if (s.taken !== undefined) svg += D.text(616, 22, `Đã lấy ra: ${s.taken}`, 'bold right ok');
      for (let i = 1; i < a.length; i++) {
        const p = (i - 1) >> 1;
        svg += line(...shorten(P[p][0], P[p][1], P[i][0], P[i][1], R), edges[i] || '');
      }
      a.forEach((value, i) => {
        const side = i === 0 || i % 2 === 1 ? -1 : 1; // index label on the outer side, away from the edge to the parent
        svg += circle(P[i][0], P[i][1], R, value, cls[i] || '') + D.text(P[i][0] + side * 30, P[i][1] - 14, `[${i}]`, 'small');
      });
      svg += D.text(116, row.y + row.h / 2, 'mảng', 'small right') + D.text(116, row.y + row.h + 12, 'chỉ số', 'small right')
        + D.cells(a, { ...row, cls: (i) => cls[i] || '' });
      for (const [from, to, tone] of s.arcs || []) {
        svg += arc(D.cellX(from, row), row.y - 3, D.cellX(to, row), row.y - 3, 24 + 8 * Math.abs(from - to), tone);
      }
      svg += D.text(320, 314, s.formula, 'mono');
      steps.push({ svg, caption, line: marks });
    }

    snap({ op: 'Min-heap có 6 phần tử', formula: 'cha ≤ con ở mọi nút; a[0] là nhỏ nhất' },
      'Min-heap là một cây trong đó nút cha luôn nhỏ hơn hoặc bằng hai nút con, nên giá trị nhỏ nhất nằm ở gốc. Cây này không cần con trỏ: các nút được lưu trong một mảng, lần lượt từng tầng, mỗi tầng từ trái sang phải. Số trong ngoặc vuông cạnh mỗi nút là chỉ số của nút đó trong mảng.');

    // MinHeap.push from the page.
    const value = 3;
    a.push(value);
    let i = a.length - 1;
    let swaps = 0;
    while (i > 0) {
      const p = (i - 1) >> 1;
      const smaller = a[i] < a[p];
      const tone = smaller ? 'bad' : 'ok';
      const parent = `Nút cha ${swaps ? 'mới ' : 'của nó '}ở chỉ số ${code(`(${i} - 1) >> 1 = ${p}`)}, giá trị ${a[p]}. `;
      snap({ op: `Thêm ${value} (sift up)`, cls: { [i]: 'hi', [p]: tone }, edges: { [i]: tone }, arcs: [[i, p, tone]], formula: `cha của ${i}:  (${i} − 1) >> 1 = ${p}` },
        (swaps ? `Sau khi đổi chỗ, ${value} lên chỉ số ${i}. ` : `Thêm ${value}: đặt vào cuối mảng, chỉ số ${i}, tức là vị trí lá kế tiếp của cây. `) + parent
        + (smaller ? `Con ${a[i]} nhỏ hơn cha ${a[p]}: sai quy tắc heap, phải đổi chỗ hai nút.`
          : `${a[i]} không nhỏ hơn ${a[p]} nên dừng: thêm xong sau ${swaps} lần đổi chỗ. Quá trình đưa nút mới đi lên như vậy gọi là sift up.`),
        [...(swaps ? [] : L('a.push(value)', 'let i = a.length - 1')), ...L('const p = (i - 1) >> 1', smaller ? '[a[i], a[p]] =' : 'if (a[i] >= a[p]) break')]);
      if (!smaller) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
      swaps++;
    }

    // MinHeap.pop from the page.
    const top = a[0];
    const lastIndex = a.length - 1;
    snap({ op: 'Lấy phần tử nhỏ nhất', cls: { 0: 'ok', [lastIndex]: 'hi' }, arcs: [[lastIndex, 0, 'hi dash']], formula: `nhỏ nhất = a[0] = ${top};  a[0] ← a[${lastIndex}]` },
      `Lấy phần tử nhỏ nhất: phần tử này luôn ở gốc, chỉ số 0, giá trị ${top}. Lấy ra thì gốc bị trống, nên đưa phần tử cuối mảng (${a[lastIndex]}, chỉ số ${lastIndex}) lên thế chỗ; mảng ngắn đi một ô.`, L('const top = a[0]', 'a[0] = last'));
    const last = a.pop();
    a[0] = last;
    i = 0;
    for (;;) {
      let s = i;
      const l = 2 * i + 1;
      const r = l + 1;
      const marks = L('const l = 2 * i + 1');
      if (l < a.length && a[l] < a[s]) { s = l; marks.push(...L('s = l;')); }
      if (r < a.length && a[r] < a[s]) { s = r; marks.push(...L('s = r;')); }
      marks.push(...L(s === i ? 'if (s === i)' : '[a[i], a[s]] ='));
      const cls = { [i]: s === i ? 'ok' : 'hi' };
      const edges = {};
      const arcs = [];
      for (const kid of [l, r]) {
        if (kid >= a.length) continue;
        edges[kid] = kid === s ? 'bad' : 'hi';
        arcs.push([i, kid, kid === s ? 'bad' : 'hi']);
        if (kid === s) cls[kid] = 'bad';
      }
      const where = i === 0 ? `${last} đã lên gốc nhưng đang đứng sai chỗ. Hai con của chỉ số 0` : `${last} xuống chỉ số ${i}. Hai con của nó`;
      let caption;
      if (l >= a.length) {
        caption = `${last} xuống chỉ số ${i}. Hai con của nó lẽ ra ở chỉ số ${l} và ${r}, nhưng hai chỉ số này nằm ngoài mảng dài ${a.length}: nút này là lá nên dừng. Quá trình đưa nút đi xuống như vậy gọi là sift down. Gốc mới là ${a[0]}, phần tử nhỏ nhất trong các phần tử còn lại.`;
      } else if (s === i) {
        caption = `${where} ở chỉ số ${l} và ${r} đều không nhỏ hơn ${last}: đúng quy tắc heap nên dừng. Gốc mới là ${a[0]}.`;
      } else {
        caption = `${where} ở chỉ số ${code(`2·${i} + 1 = ${l}`)} và ${code(`2·${i} + 2 = ${r}`)}, giá trị ${a[l]} và ${a[r]}. `
          + (i === 0 ? `Chọn con nhỏ hơn (${a[s]}), để khi lên làm cha thì nút đó vẫn không lớn hơn con còn lại. ${a[s]} nhỏ hơn ${last}: đổi chỗ.`
            : `Con nhỏ hơn là ${a[s]}, vẫn nhỏ hơn ${last}: đổi chỗ tiếp.`);
      }
      snap({ op: 'Lấy phần tử nhỏ nhất (sift down)', taken: top, cls, edges, arcs, formula: `con của ${i}:  2·${i} + 1 = ${l},  2·${i} + 2 = ${r}` }, caption, marks);
      if (s === i) break;
      [a[i], a[s]] = [a[s], a[i]];
      i = s;
    }

    const j = 1;
    const jp = (j - 1) >> 1;
    const jl = 2 * j + 1;
    snap({ op: 'Công thức chỉ số, lấy ví dụ nút [1]', cls: { [j]: 'hi', [jp]: 'ok', [jl]: 'ok', [jl + 1]: 'ok' }, edges: { [j]: 'ok', [jl]: 'ok', [jl + 1]: 'ok' }, arcs: [[j, jp, 'ok'], [j, jl, 'ok'], [j, jl + 1, 'ok']], formula: `i = ${j}:  cha (${j} − 1) >> 1 = ${jp};  con 2·${j} + 1 = ${jl} và 2·${j} + 2 = ${jl + 1}` },
      `Quy tắc chỉ số: cha của ${code('i')} ở ${code('(i - 1) >> 1')}, hai con ở ${code('2i + 1')} và ${code('2i + 2')}. Thao tác thêm đi từ lá lên, thao tác lấy phần tử nhỏ nhất đi từ gốc xuống. Cả hai chỉ đi dọc một đường, dài tối đa bằng chiều cao của cây, nên tốn O(log n).`, L('const p = (i - 1) >> 1', 'const l = 2 * i + 1'));
    return { title: 'Min-heap: thêm (sift up) và lấy phần tử nhỏ nhất (sift down)', height: 332, lang: 'JavaScript', code: src, steps };
  })());

  // 6. Coin change: the dp table filled left to right.
  Demo.register('dp-coin-change', (() => {
    const coins = [1, 3, 4];
    const amount = 6;
    const row = { x: 92, y: 112, w: 60, h: 40, gap: 6 };
    const steps = [];
    const dp = new Array(amount + 1).fill(Infinity);
    const pick = new Array(amount + 1).fill(0); // the coin chosen for each amount, for the walk back
    dp[0] = 0;
    // coinChange from the page.
    const src = `// dp[a] = fewest coins that make amount a
function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}`;
    const L = linesIn(src);

    // s = { a: cell being filled, filled: last cell with a value, links: [[from, to, cls]], cls: per-cell override, lines: [[text, cls]] }
    function snap(s, caption, marks) {
      const cellCls = (i) => (s.cls && s.cls[i] !== undefined ? s.cls[i] : i === s.a ? 'hi' : i > s.filled ? 'dim' : '');
      let svg = D.text(320, 18, `Mệnh giá xu: ${coins.join(', ')} · Số tiền cần trả: ${amount}`, 'bold')
        + D.text(84, row.y + row.h / 2, 'dp[a]', 'small right') + D.text(84, row.y + row.h + 12, 'số tiền a', 'small right')
        + D.cells(dp.map((v) => (v === Infinity ? '∞' : v)), { ...row, cls: cellCls });
      const ends = s.links.filter((link) => link[1] === s.a).length;
      s.links.forEach(([from, to, cls], k) => {
        const shift = to === s.a ? (k - (ends - 1) / 2) * 14 : 0; // spread arrowheads that land on the same cell
        svg += arc(D.cellX(from, row), row.y - 3, D.cellX(to, row) + shift, row.y - 3, 20 + 30 * (to - from), cls);
      });
      s.lines.forEach(([text, cls], k) => { svg += D.text(150, 200 + 22 * k, text, 'mono left ' + cls); });
      steps.push({ svg, caption, line: marks });
    }

    snap({ a: 0, filled: 0, links: [], lines: [['dp[0] = 0: trả 0 đồng thì không cần xu nào', '']] },
      `Bài toán: trả ${amount} đồng bằng ít xu nhất, với các mệnh giá ${coins.join(', ')}. Lập bảng dp (quy hoạch động), trong đó ${code('dp[a]')} là số xu ít nhất để trả đúng ${code('a')} đồng. Trường hợp gốc là ${code('dp[0] = 0')}; các ô khác chưa tính nên tạm ghi vô cực (∞).`, L('fill(Infinity)', 'dp[0] = 0'));

    const notes = {
      1: 'Xu 3 và xu 4 lớn hơn số tiền nên không dùng được.',
      3: 'Đây là lần đầu có hai lựa chọn để so sánh.',
      6: 'Cách dùng xu 3 (lấy ô 3) cho kết quả nhỏ nhất, dù xu 4 mới là xu lớn nhất.',
    };
    for (let a = 1; a <= amount; a++) {
      const cands = [];
      for (const c of coins) {
        if (c <= a) {
          const viaC = dp[a - c] + 1;
          cands.push({ c, from: a - c, value: viaC });
          if (viaC < dp[a]) { dp[a] = viaC; pick[a] = c; }
        }
      }
      const best = (cand) => cand.value === dp[a];
      const cls = {};
      cands.forEach((cand) => { if (best(cand)) cls[cand.from] = 'ok'; });
      const lines = coins.map((c) => {
        const cand = cands.find((item) => item.c === c);
        if (!cand) return [`xu ${c}: lớn hơn ${a}, không dùng được`, 'dim'];
        return [`xu ${c}: dp[${cand.from}] + 1 = ${dp[cand.from]} + 1 = ${cand.value}${best(cand) ? '  ← nhỏ nhất' : ''}`, best(cand) ? 'ok' : ''];
      });
      snap({ a, filled: a, cls, links: cands.map((cand) => [cand.from, a, best(cand) ? 'ok' : '']), lines },
        `Ô ${a}: thử từng mệnh giá làm xu cuối cùng${a === 1 ? '; phần tiền còn lại sau khi trừ xu đó đã có đáp án ở một ô bên trái' : ''}. ${cands.map((cand) => `Dùng xu ${cand.c} thì lấy ô ${cand.from} cộng một xu, được ${cand.value} xu`).join('. ')}. Lấy kết quả nhỏ nhất: ${code(`dp[${a}] = ${dp[a]}`)}.${notes[a] ? ' ' + notes[a] : ''}`, L('for (const c of coins)', 'if (c <= a)'));
    }

    // Walk back through the chosen coins, and compare with always taking the largest coin first.
    const used = [];
    const links = [];
    const cls = { [amount]: 'ok' };
    for (let a = amount; a > 0; a -= pick[a]) {
      used.push(pick[a]);
      links.push([a - pick[a], a, 'ok']);
      cls[a - pick[a]] = 'ok';
    }
    const greedy = [];
    let rest = amount;
    for (const c of [...coins].sort((x, y) => y - x)) {
      while (rest >= c) { greedy.push(c); rest -= c; }
    }
    snap({ a: -1, filled: amount, cls, links, lines: [[`dp: ${amount} = ${used.join(' + ')}  →  ${used.length} xu`, 'ok'], [`tham lam: ${amount} = ${greedy.join(' + ')}  →  ${greedy.length} xu`, 'bad']] },
      `Đáp án là ${code(`dp[${amount}] = ${dp[amount]}`)}. Lần ngược theo các ô đã chọn thì ${amount} = ${used.join(' + ')}. Cách tham lam (greedy), tức luôn lấy xu lớn nhất trước, cho ${greedy.join(' + ')}, tốn ${greedy.length} xu. Mỗi ô chỉ xem lại nhiều nhất ${coins.length} ô bên trái, mỗi mệnh giá một ô, nên chi phí là O(số tiền × số mệnh giá).`, L('return dp[amount]'));
    return { title: 'Coin Change: điền bảng dp từ trái sang phải', height: 262, lang: 'JavaScript', code: src, steps };
  })());

  // 7. The call tree of fib(5), without and with memoization.
  Demo.register('recursion-memo', (() => {
    const N = 5;
    const box = { w: 54, h: 26 };
    const all = [];
    let leaves = 0;
    // The plain recursion, recorded as a tree. Leaves take successive columns; a parent sits above the middle of its calls.
    function build(n, depth) {
      const node = { n, depth, kids: [], y: 34 + 52 * depth };
      all.push(node);
      if (n < 2) {
        node.value = n;
        node.x = 54 + 76 * leaves++;
      } else {
        node.kids = [build(n - 1, depth + 1), build(n - 2, depth + 1)];
        node.value = node.kids[0].value + node.kids[1].value;
        node.x = (node.kids[0].x + node.kids[1].x) / 2;
      }
      return node;
    }
    const root = build(N, 0);
    const size = (node) => 1 + node.kids.reduce((sum, kid) => sum + size(kid), 0);

    // The same recursion with a memo table, replayed on the tree: a hit returns without visiting its subtree.
    const memo = new Map();
    const called = [];
    const hits = [];
    const stores = [];
    function run(node) {
      called.push(node);
      if (node.n < 2) return node.n;
      if (memo.has(node.n)) { hits.push(node); return memo.get(node.n); }
      const value = run(node.kids[0]) + run(node.kids[1]);
      memo.set(node.n, value);
      stores.push({ node, calls: called.length, memo: new Map(memo), hits: [...hits] });
      return value;
    }
    run(root);
    const wasted = new Set();
    (function mark(nodes) { for (const node of nodes) { wasted.add(node); mark(node.kids); } })(hits);
    const times = (n) => all.filter((node) => node.n === n).length;

    // One listing with both versions; P and M look lines up in the plain and in the memoized function.
    const plain = `function fib(n) { // plain: O(2^n) calls
  if (n < 2) return n; // base cases: fib(0), fib(1)
  return fib(n - 1) + fib(n - 2);
}`;
    const memoized = `function fibMemo(n, memo = {}) { // fib with memo: O(n) calls
  if (n < 2) return n;
  if (n in memo) return memo[n]; // computed before
  memo[n] = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
  return memo[n];
}`;
    const src = plain + '\n\n' + memoized;
    const P = linesIn(plain);
    const M = linesIn(memoized, plain.split('\n').length + 1);

    const steps = [];
    function tree(clsOf) {
      let svg = '';
      for (const node of all) {
        for (const kid of node.kids) svg += line(node.x, node.y + box.h / 2, kid.x, kid.y - box.h / 2, clsOf(kid).includes('dim') ? 'dim' : '');
      }
      for (const node of all) svg += D.box(node.x - box.w / 2, node.y - box.h / 2, box.w, box.h, `fib(${node.n})`, clsOf(node));
      return svg;
    }

    steps.push({
      svg: tree((node) => (node === root ? 'hi' : node.depth === 1 ? '' : 'dim dash')),
      caption: `${code('fib(n) = fib(n - 1) + fib(n - 2)')}, với ${code('fib(0) = 0')} và ${code('fib(1) = 1')}. Muốn tính ${code(`fib(${N})`)} thì phải gọi ${code(`fib(${N - 1})`)} và ${code(`fib(${N - 2})`)}; mỗi lời gọi đó lại sinh thêm hai lời gọi nữa, cho tới khi gặp trường hợp gốc (base case), nơi kết quả đã cho sẵn.`,
      line: P('if (n < 2) return n', 'return fib(n - 1) + fib(n - 2)'),
    });
    steps.push({
      svg: tree(() => '') + D.text(320, 296, `Số lời gọi: ${all.length}`, 'bold'),
      caption: `Cây lời gọi đầy đủ của ${code(`fib(${N})`)}: cần ${all.length} lời gọi để ra một đáp số. Mỗi ô là một lần hàm thật sự chạy, và lần chạy đó chiếm một khung (stack frame) trên call stack cho tới khi hàm trả về.`,
      line: P('function fib(n)', 'return fib(n - 1) + fib(n - 2)'),
    });
    steps.push({
      svg: tree((node) => (wasted.has(node) ? 'bad' : '')) + D.text(320, 296, `Số lời gọi: ${all.length}, trong đó ${wasted.size} lời gọi là tính lại`, 'bold'),
      caption: `Các ô tô màu là phần việc bị làm lại: ${code('fib(3)')} được tính ${times(3)} lần, ${code('fib(2)')} được tính ${times(2)} lần, lần nào cũng ra cùng một kết quả. Có ${wasted.size} trong ${all.length} lời gọi nằm trong những cây con lặp lại này.`,
      line: P('return fib(n - 1) + fib(n - 2)'),
    });

    const keys = [];
    for (let n = 2; n <= N; n++) keys.push(n);
    stores.forEach((s, index) => {
      const done = new Set(called.slice(0, s.calls));
      const justCalled = called[s.calls - 1];
      const usedHit = s.hits.includes(justCalled) ? justCalled : null;
      let svg = tree((node) => (!done.has(node) ? 'dim dash' : node === s.node ? 'hi' : s.hits.includes(node) ? 'ok' : ''))
        + D.text(140, 294, 'Bảng memo', 'small right') + D.text(616, 294, `Đã gọi: ${s.calls} lần`, 'bold right');
      keys.forEach((n, k) => {
        const x = 150 + k * 68;
        const cls = n === s.node.n ? 'hi' : usedHit && usedHit.n === n ? 'ok' : s.memo.has(n) ? '' : 'dim dash';
        svg += D.box(x, 278, 60, 32, s.memo.has(n) ? s.memo.get(n) : '', cls) + D.text(x + 30, 322, `memo[${n}]`, 'small');
      });
      const self = code(`fib(${s.node.n})`);
      const store = code(`memo[${s.node.n}] = ${s.node.value}`);
      let caption;
      if (index === 0) {
        caption = `Chạy lại, lần này có bảng memo (memoization: ghi nhớ kết quả đã tính): tính xong giá trị nào thì ghi vào bảng. Đi theo nhánh trái xuống tận ${code('fib(1)')} và ${code('fib(0)')}, tính được ${self} và ghi ${store}. Ô viền đứt nét là lời gọi chưa xảy ra.`;
      } else if (usedHit) {
        caption = `${self} cần ${code(`fib(${usedHit.n})`)}: giá trị này đã có trong bảng nên trả về ${memo.get(usedHit.n)} ngay, không gọi tiếp. Nhờ vậy ${size(usedHit) - 1} lời gọi bên dưới ô đó không xảy ra. Ghi ${store}.`;
      } else {
        caption = `${self} cần thêm ${code(`fib(${justCalled.n})`)}: đây là trường hợp gốc, trả về ngay. Cộng hai kết quả rồi ghi ${store}.`;
      }
      if (s.node === root) caption += ` Xong sau ${s.calls} lời gọi thay vì ${all.length}. Hai ô xanh vẫn là lời gọi thật (tra bảng rồi trả về), nên chỉ bớt được ${all.length - s.calls} lời gọi chứ không phải cả ${wasted.size} ô tô màu ở bước 3.`;
      steps.push({ svg, caption, line: M(usedHit ? 'if (n in memo)' : 'if (n < 2) return n', 'memo[n] = fibMemo') });
    });

    // Call counts for larger n, measured by running both versions.
    const countPlain = (n) => (n < 2 ? 1 : 1 + countPlain(n - 1) + countPlain(n - 2));
    const countMemo = (n) => {
      const table = new Map();
      let calls = 0;
      const fib = (k) => {
        calls++;
        if (k < 2) return k;
        if (!table.has(k)) table.set(k, fib(k - 1) + fib(k - 2));
        return table.get(k);
      };
      fib(n);
      return calls;
    };
    const dots = (v) => String(v).replace(/\B(?=(\d{3})+$)/g, '.');
    const cols = [[95, 90], [185, 180], [365, 180]];
    const sizes = [N, 10, 20, 30];
    let table = D.text(320, 24, 'Số lời gọi để tính fib(n)', 'bold');
    ['n', 'Không memo', 'Có memo'].forEach((head, k) => {
      table += D.box(cols[k][0], 44, cols[k][1], 36, '', 'dim') + D.text(cols[k][0] + cols[k][1] / 2, 62, head, 'bold');
    });
    sizes.forEach((n, r) => {
      const y = 80 + 36 * r;
      table += D.box(cols[0][0], y, cols[0][1], 36, n) + D.box(cols[1][0], y, cols[1][1], 36, dots(countPlain(n)), 'bad') + D.box(cols[2][0], y, cols[2][1], 36, dots(countMemo(n)), 'ok');
    });
    table += D.text(320, 262, 'Không memo: số lời gọi tăng theo cấp số nhân, O(2ⁿ)', 'bad') + D.text(320, 290, 'Có memo: 2n − 1 lời gọi, O(n)', 'ok');
    const big = sizes[sizes.length - 1];
    steps.push({
      svg: table,
      caption: `Không memo, số lời gọi tăng theo cấp số nhân. O(2ⁿ) là chặn trên thường dùng; thực tế n tăng 1 thì số lời gọi nhân lên khoảng 1,6 lần. Có memo, mỗi giá trị chỉ tính một lần: 2n − 1 lời gọi, tức O(n). Với n = ${big}: không memo tốn ${dots(countPlain(big))} lời gọi, có memo tốn ${countMemo(big)}. Đổi lại, bảng memo tốn O(n) bộ nhớ.`,
      line: [...P('function fib(n)'), ...M('function fibMemo')],
    });
    return { title: 'Đệ quy fib(5): không memo và có memo', height: 336, lang: 'JavaScript', code: src, steps };
  })());

  // 8. Kahn's algorithm on a package dependency graph.
  Demo.register('topo-sort', (() => {
    const pos = { core: [90, 60], log: [90, 160], http: [260, 50], db: [260, 140], auth: [420, 95], app: [560, 95] };
    const names = Object.keys(pos);
    const deps = [['core', 'db'], ['log', 'db'], ['core', 'http'], ['db', 'auth'], ['http', 'auth'], ['auth', 'app']]; // [before, after]
    const box = { w: 84, h: 32 };
    const steps = [];
    // Kahn's algorithm as animated: canFinish from the page, on package names, returning the order.
    const src = `function topoSort(names, deps) {
  const adj = {}, indegree = {};
  for (const name of names) {
    adj[name] = [];
    indegree[name] = 0;
  }
  for (const [before, after] of deps) {
    adj[before].push(after); // arrow before -> after
    indegree[after]++;
  }
  const queue = names.filter((name) => indegree[name] === 0);
  const order = [];
  for (let head = 0; head < queue.length; head++) {
    const u = queue[head]; // take from the front
    order.push(u);
    for (const v of adj[u]) {
      if (--indegree[v] === 0) queue.push(v);
    }
  }
  return order.length === names.length ? order : null;
}`;
    const L = linesIn(src);

    // The arrow between two boxes, clipped where the centre line leaves and enters them.
    function link(from, to, cls) {
      const [x1, y1] = pos[from];
      const [x2, y2] = pos[to];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const t = Math.min((box.w / 2 + 3) / Math.abs(dx), dy === 0 ? Infinity : (box.h / 2 + 3) / Math.abs(dy));
      return D.arrow(x1 + dx * t, y1 + dy * t, x2 - dx * t, y2 - dy * t, cls);
    }

    function snap(s, caption, marks) {
      let svg = '';
      for (const [from, to] of deps) svg += link(from, to, from === s.current ? 'hi' : s.order.includes(from) ? 'dim' : '');
      for (const name of names) {
        const [x, y] = pos[name];
        const cls = name === s.current ? 'hi' : s.order.includes(name) ? 'ok' : s.queue.includes(name) ? 'dash' : '';
        const degree = s.indegree[name];
        svg += D.box(x - box.w / 2, y - box.h / 2, box.w, box.h, name, cls)
          + D.text(x + 14, y - 26, `bậc vào ${degree}`, 'small' + (s.changed.includes(name) ? ' bold' : '') + (degree === 0 ? ' ok' : s.changed.includes(name) ? ' hi' : ''));
      }
      const q = { x: 170, w: 68, h: 32, gap: 6, index: false };
      svg += D.text(24, 206, 'Hàng đợi (bậc vào 0)', 'small left');
      if (s.queue.length) svg += D.cells(s.queue, { ...q, y: 190, cls: (i) => (s.ready.includes(s.queue[i]) ? 'hi' : '') });
      else svg += D.text(170, 206, 'rỗng', 'small left');
      svg += D.text(24, 256, 'Thứ tự cài', 'small left');
      if (s.order.length) svg += D.cells(s.order, { ...q, y: 240, cls: (i) => (s.order[i] === s.current ? 'hi' : 'ok') });
      steps.push({ svg, caption, line: marks });
    }

    // Kahn's algorithm as on the page (canFinish), keeping the order instead of only counting.
    const adj = Object.fromEntries(names.map((name) => [name, []]));
    const indegree = Object.fromEntries(names.map((name) => [name, 0]));
    for (const [before, after] of deps) {
      adj[before].push(after);
      indegree[after]++;
    }
    const queue = names.filter((name) => indegree[name] === 0);
    const order = [];
    const list = (items) => items.map((name) => code(name)).join(' và ');
    snap({ queue: [...queue], order: [], indegree: { ...indegree }, changed: [], ready: [...queue] },
      `Có ${names.length} gói phụ thuộc nhau: mũi tên ${code('core → db')} nghĩa là phải cài ${code('core')} trước ${code('db')}. Topological sort tìm một thứ tự cài thoả mọi mũi tên. Bậc vào (indegree) của một gói là số gói mà gói đó còn phải chờ. Gói có bậc vào 0 không phải chờ gói nào nên cài được ngay: đưa ${list(queue)} vào hàng đợi (queue).`, L('indegree[after]++', 'const queue = names.filter'));
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      order.push(u);
      const ready = [];
      for (const v of adj[u]) {
        if (--indegree[v] === 0) { queue.push(v); ready.push(v); }
      }
      const waiting = queue.slice(head + 1);
      let caption = `Lấy ${code(u)} ra khỏi hàng đợi và cài. `;
      if (adj[u].length) {
        caption += `Xoá các mũi tên đi ra từ gói này: bậc vào của ${adj[u].map((v) => `${code(v)} còn ${indegree[v]}`).join(', của ')}. `
          + (ready.length ? `${list(ready)} không còn phải chờ gói nào nên vào hàng đợi.` : 'Chưa có thêm gói nào về bậc vào 0, nên không có gì vào hàng đợi.');
      } else {
        caption += `Không gói nào phụ thuộc vào gói này, và hàng đợi đã rỗng nên dừng. Đã lấy ra ${order.length} trên ${names.length} gói.`;
      }
      snap({ current: u, queue: waiting, order: [...order], indegree: { ...indegree }, changed: adj[u], ready }, caption,
        L('const u = queue[head]', 'order.push(u)', adj[u].length ? '--indegree[v]' : 'for (let head = 0').sort((x, y) => x - y));
    }

    // The same graph laid out in the order found: every arrow points to the right.
    const at = (name) => 70 + order.indexOf(name) * 100;
    const yMid = 136;
    let svg = D.text(320, 30, 'Xếp các gói theo thứ tự tìm được', 'bold');
    const above = []; // long arrows go above the row unless they would cross one already there
    for (const [from, to] of deps) {
      const i = order.indexOf(from);
      const j = order.indexOf(to);
      if (j - i === 1) { svg += D.arrow(at(from) + 41, yMid, at(to) - 41, yMid, 'ok'); continue; }
      const up = !above.some(([k, l]) => (k < i && i < l && l < j) || (i < k && k < j && j < l));
      if (up) above.push([i, j]);
      const y = yMid + (up ? -19 : 19);
      const off = j - i > 2 ? -10 : 10; // the outer of two arrows sharing a box takes the outer side of it
      svg += arc(at(from) + off, y, at(to) - off, y, (up ? 30 : -30) * (j - i), 'ok');
    }
    for (const name of order) svg += D.box(at(name) - 38, yMid - 16, 76, 32, name, 'ok');
    svg += D.text(320, 250, `Lấy ra đủ ${order.length}/${names.length} gói: không có vòng phụ thuộc`, 'bold ok');
    steps.push({
      svg,
      caption: `Một thứ tự cài hợp lệ: ${order.join(', ')}. Thường có nhiều thứ tự topo hợp lệ (đổi chỗ ${code('core')} và ${code('log')} vẫn đúng). Xếp theo thứ tự này thì mọi mũi tên đều chỉ sang phải. Lấy ra đủ ${order.length} trên ${names.length} gói nghĩa là không có vòng phụ thuộc; nếu có vòng, các gói trong vòng không bao giờ về bậc vào 0.`,
      line: L('return order.length'),
    });
    return { title: 'Topological sort bằng thuật toán Kahn', height: 280, lang: 'JavaScript', code: src, steps };
  })());
})();
