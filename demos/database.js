// Database demos. Each demo computes its frames from the data declared here. The sample rows mirror the
// users / transactions tables of kien-thuc.html#database, and the SQL results were confirmed with sqlite3.
// Each demo also carries a code listing. Its statements were run on PostgreSQL (the dirty read itself on MySQL,
// since PostgreSQL never shows one) and gave the results drawn.
(() => {
  const { D } = Demo;
  const cx = (...parts) => parts.filter(Boolean).join(' ');
  const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const mono = (x, y, str, cls = '') => D.text(x, y, str, cx('mono', cls));
  const line = (x1, y1, x2, y2, cls = '') => `<line class="${cx('d-line', cls)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;

  // A code listing is written with a trailing "@tag" on the lines that steps refer to. listing() returns the clean
  // code and at(...tags): the 1-based numbers of the lines carrying those tags. Steps name lines by tag, never by
  // number, so editing a listing cannot silently shift the marks; a tag that no line carries throws.
  function listing(source) {
    const tagged = {};
    const code = source.split('\n').map((text, n) => {
      const match = text.match(/^(.*?)\s*@([\w-]+)$/);
      if (!match) return text;
      (tagged[match[2]] ??= []).push(n + 1);
      return match[1];
    }).join('\n');
    const at = (...tags) => tags.flatMap((tag) => {
      if (!tagged[tag]) throw new Error(`no code line is tagged @${tag}`);
      return tagged[tag];
    });
    return { code, at };
  }

  const users = [
    { id: 1, name: 'An', city: 'HCM' },
    { id: 2, name: 'Binh', city: 'Ha Noi' },
    { id: 3, name: 'Chi', city: 'HCM' },
    { id: 4, name: 'Dung', city: 'Da Nang' },
  ];
  const transactions = [
    { id: 1, user_id: 1, amount: 200000, status: 'success', created_at: '2026-12-01' },
    { id: 2, user_id: 1, amount: 350000, status: 'success', created_at: '2026-12-02' },
    { id: 3, user_id: 1, amount: 100000, status: 'failed', created_at: '2026-12-02' },
    { id: 4, user_id: 2, amount: 500000, status: 'success', created_at: '2026-12-01' },
    { id: 5, user_id: 2, amount: 500000, status: 'success', created_at: '2026-12-01' },
    { id: 6, user_id: 3, amount: 150000, status: 'success', created_at: '2026-12-03' },
    { id: 7, user_id: 3, amount: 80000, status: 'failed', created_at: '2026-12-04' },
    { id: 8, user_id: 2, amount: 90000, status: 'failed', created_at: '2026-12-05' },
  ];

  // A table drawn as rows of boxes. cols: [{ key, w, label, fmt }]. o.cls(row, key, i) and o.head(key) return modifiers.
  // A null value is drawn as a dashed NULL cell.
  function table(x, y, cols, rows, o = {}) {
    const { h = 24, title = '', cls = () => '', head = () => '', header = true } = o;
    let svg = title ? mono(x, y - 30, title, 'bold left') : '';
    const plain = [];
    const marked = []; // drawn last, so their thicker borders are not covered by neighbouring cells
    let left = x;
    for (const col of cols) {
      if (header) svg += D.text(left + col.w / 2, y - 10, col.label ?? col.key, cx('small', head(col.key)));
      rows.forEach((row, i) => {
        const value = row[col.key];
        const mark = value === null ? 'dim dash' : cls(row, col.key, i);
        (/hi|ok|bad/.test(mark) ? marked : plain).push(D.box(left, y + i * h, col.w, h, value === null ? 'NULL' : col.fmt ? col.fmt(value) : value, mark));
      });
      left += col.w;
    }
    return svg + plain.join('') + marked.join('');
  }

  // Two-column timeline: one actor on each side, the shared data in the middle, time running downwards.
  const TL = { aX: 12, bX: 416, w: 212, cX: 252, cW: 136, h: 28, pitch: 36 };
  const tlHead = (a, c, b, bottom, lifeTop = 40, centreLine = true) => [[TL.aX, TL.w, a, true], [TL.cX, TL.cW, c, centreLine], [TL.bX, TL.w, b, true]]
    .map(([x, w, label, life]) => (life ? line(x + w / 2, lifeTop, x + w / 2, bottom, 'dash dim') : '') + D.box(x, 10, w, 30, label)).join('');
  const tlEvent = (side, y, str, cls = '') => {
    const x = side === 'a' ? TL.aX : TL.bX;
    return D.box(x, y, TL.w, TL.h, '', cls) + mono(x + TL.w / 2, y + TL.h / 2, str, cls);
  };
  // Short arrow between a side column and the middle: a read flows to the side, a write flows to the middle.
  const tlArrow = (side, y, kind, cls = '') => {
    const [outer, inner] = side === 'a' ? [TL.aX + TL.w + 2, TL.cX - 2] : [TL.bX - 2, TL.cX + TL.cW + 2];
    return kind === 'read' ? D.arrow(inner, y, outer, y, cls) : D.arrow(outer, y, inner, y, cls);
  };
  // rows: [{ a, b, arrow: [side, kind], state, cls, after, stateCls }]. Rows from index `fresh` on are the ones that just happened.
  const tlRows = (rows, fresh, top, centre) => rows.map((row, i) => {
    const y = top + i * TL.pitch;
    const cls = i >= fresh ? (row.cls ?? 'hi') : (row.after ?? '');
    return (row.a ? tlEvent('a', y, row.a, cls) : '') + (row.b ? tlEvent('b', y, row.b, cls) : '')
      + (row.state === undefined ? '' : centre(row.state, y, row.stateCls ?? cls))
      + (row.arrow ? tlArrow(row.arrow[0], y + TL.h / 2, row.arrow[1], cls) : '');
  }).join('');

  // ---------------------------------------------------------------- index-btree
  Demo.register('index-btree', (() => {
    const target = 42;
    const LEAF_FILL = 3; // entries per leaf when the index is built; every leaf has room for one more
    const LEAF_ROOM = 4;
    const heap = [17, 55, 42, 8, 23, 61, 5, 30, 42, 12, 23, 48].map((userId, i) => ({ id: i + 1, userId }));
    const added = { id: 13, userId: 50 };
    const sql = `SELECT * FROM transactions WHERE user_id = ${target}`;
    const createSql = 'CREATE INDEX idx_tx_user ON transactions (user_id)';
    const insertSql = `INSERT INTO transactions (id, user_id) VALUES (${added.id}, ${added.userId})`;
    // The drawn tree has one key and two children per node, so the descent is written as left / right.
    const { code, at } = listing(`// ${sql}                                              @query
// No index: sequential scan, every row is read
for each row in transactions:                                          @scan
  if row.user_id == ${target}: output row                               @scan

// ${createSql}                                                        @create
node = index.root                                                      @root
while node is not a leaf:
  // one key per node here; a real node has hundreds
  if ${target} < node.key: node = node.left                             @left
  else: node = node.right                                              @right
for each entry in node with entry.key == ${target}:                     @leaf
  output the table row at entry.pointer                                @fetch

// ${insertSql}                                                        @insert
append the new row to the end of the table                             @insert
insert entry (key ${added.userId}, pointer to row ${added.id}) into its leaf  @insert`);

    // Four leaves under two inner nodes under one root. A separator is the smallest key of the subtree on its right.
    function buildIndex(rows) {
      const entries = [...rows].sort((a, b) => a.userId - b.userId || a.id - b.id);
      const leaves = [];
      for (let i = 0; i < entries.length; i += LEAF_FILL) leaves.push(entries.slice(i, i + LEAF_FILL));
      if (leaves.length !== 4) throw new Error('the drawing expects exactly four leaves');
      leaves.slice(1).forEach((leaf, i) => {
        if (leaves[i].at(-1).userId >= leaf[0].userId) throw new Error('a key must not span two leaves');
      });
      return { leaves, inner: [leaves[1][0].userId, leaves[3][0].userId], root: leaves[2][0].userId };
    }
    function descend(index, key) {
      const inner = key < index.root ? 0 : 1;
      return { inner, leaf: inner * 2 + (key < index.inner[inner] ? 0 : 1) };
    }

    const strip = { x: 16, y: 250, w: 43, h: 32, gap: 4 };
    const SLOT = 36;
    const NODE = 28;
    const Y = { root: 30, inner: 94, leaf: 158 };
    const leafX = (i) => 12 + i * 157;
    const leafMid = (i) => leafX(i) + LEAF_ROOM * SLOT / 2;
    const innerMid = (i) => (leafMid(i * 2) + leafMid(i * 2 + 1)) / 2;
    const rootMid = (innerMid(0) + innerMid(1)) / 2;

    // An edge from a node down to a child, with its condition written on the outer side of the line.
    function edge(x1, x2, yTop, label, cls) {
      const y1 = yTop + NODE;
      const y2 = yTop + 64;
      const out = x2 < x1 ? -22 : 22;
      return D.arrow(x1, y1, x2, y2, cls) + D.text((x1 + x2) / 2 + out, (y1 + y2) / 2 - 8, label, cx('small', cls));
    }

    // s: { rows, scanned, pointer, index, path, depth, key, hits, fetch, fetchCls, freshId, sql, counter }
    function draw(s) {
      const rowCls = (row, i) => (row.id === s.freshId ? 'hi'
        : s.fetch.some((e) => e.id === row.id) ? 'ok'
          : i < s.scanned ? (row.userId === target ? 'ok' : 'dim') : '');
      let svg = mono(12, 14, s.sql, 'left') + D.text(628, 14, s.counter, 'small bold right');
      svg += D.cells(s.rows.map((row) => row.userId), { ...strip, index: false, cls: (i) => rowCls(s.rows[i], i) });
      svg += s.rows.map((row, i) => D.text(D.cellX(i, strip), strip.y + strip.h + 12, `id ${row.id}`, 'small')).join('');
      svg += D.text(12, 314, 'Bảng transactions: mỗi ô là một dòng, số trong ô là user_id. Các dòng nằm theo thứ tự ghi vào.', 'small left');
      if (s.pointer) svg += D.pointer(D.cellX(s.scanned - 1, strip), strip.y - 2, s.pointer, 'hi', 'down');
      if (!s.index) return svg + D.text(320, 110, 'Chưa có index trên user_id', 'dim');

      const { index, path, depth } = s;
      const innerCls = (i) => (depth >= 1 && i !== path.inner ? 'dim' : depth >= 2 ? 'hi' : '');
      const leafCls = (j) => ((depth >= 1 && Math.floor(j / 2) !== path.inner) || (depth >= 2 && j !== path.leaf) ? 'dim' : depth >= 3 ? 'hi' : '');
      svg += D.box(rootMid - 32, Y.root, 64, NODE, index.root, depth >= 1 ? 'hi' : '');
      [0, 1].forEach((i) => {
        const cls = depth >= 1 ? (i === path.inner ? 'hi' : 'dim') : '';
        svg += edge(rootMid + (i ? 20 : -20), innerMid(i), Y.root, `${i ? '≥' : '<'} ${index.root}`, cls);
        svg += D.box(innerMid(i) - 32, Y.inner, 64, NODE, index.inner[i], innerCls(i));
      });
      index.leaves.forEach((leaf, j) => {
        const parent = Math.floor(j / 2);
        const right = j % 2;
        const cls = innerCls(parent) === 'dim' ? 'dim' : depth >= 2 ? (j === path.leaf ? 'hi' : 'dim') : '';
        svg += edge(innerMid(parent) + (right ? 16 : -16), leafMid(j), Y.inner, `${right ? '≥' : '<'} ${index.inner[parent]}`, cls);
        for (let slot = 0; slot < LEAF_ROOM; slot++) {
          const x = leafX(j) + slot * SLOT;
          const entry = leaf[slot];
          if (!entry) { svg += D.box(x, Y.leaf, SLOT, NODE, '', cx(leafCls(j) === 'dim' && 'dim', 'dash')); continue; }
          const entryCls = entry.id === s.freshId ? 'hi' : s.hits && entry.userId === s.key && j === path.leaf ? 'ok' : leafCls(j);
          svg += D.box(x, Y.leaf, SLOT, NODE, entry.userId, entryCls)
            + D.text(x + SLOT / 2, Y.leaf + NODE + 11, `id ${entry.id}`, cx('small', entryCls === 'ok' && 'ok', entryCls === 'hi' && 'hi'));
          if (s.fetch.includes(entry)) {
            svg += D.arrow(x + SLOT / 2, Y.leaf + NODE + 20, D.cellX(s.rows.findIndex((row) => row.id === entry.id), strip), strip.y - 3, s.fetchCls);
          }
        }
      });
      return svg;
    }

    const index = buildIndex(heap);
    const path = descend(index, target);
    const hits = index.leaves[path.leaf].filter((entry) => entry.userId === target);
    const firstHit = heap.findIndex((row) => row.userId === target) + 1;
    const matched = heap.filter((row) => row.userId === target);
    const hitIds = hits.map((entry) => `id ${entry.id}`).join(' và ');
    const base = { rows: heap, scanned: 0, pointer: '', index: null, path, depth: 0, key: target, hits: false, fetch: [], fetchCls: 'ok', freshId: null, sql, counter: '' };

    // INSERT: the row goes to the end of the table, and one entry goes into the leaf that the same descent reaches.
    const grown = { ...index, leaves: index.leaves.map((leaf) => [...leaf]) };
    const addPath = descend(grown, added.userId);
    const addEntry = { ...added };
    grown.leaves[addPath.leaf] = [...grown.leaves[addPath.leaf], addEntry].sort((a, b) => a.userId - b.userId || a.id - b.id);
    if (grown.leaves[addPath.leaf].length > LEAF_ROOM) throw new Error('the drawing has no room for a leaf split');

    const reads = 3 + hits.length;
    const turn = (goesRight) => (goesRight ? 'right' : 'left');
    const steps = [
      {
        line: at('query'),
        svg: draw(base),
        caption: `Bảng <code>transactions</code> có ${heap.length} dòng, nằm theo thứ tự ghi vào chứ không theo <code>user_id</code>. Cần tìm mọi giao dịch của user ${target}, trong khi bảng chưa có index (chỉ mục) nào.`,
      },
      {
        line: at('scan'),
        svg: draw({ ...base, scanned: firstHit, pointer: 'đang đọc', counter: `Đã đọc: ${firstHit}/${heap.length} dòng` }),
        caption: `Không có index, database phải đọc lần lượt từng dòng (quét tuần tự). Tới dòng id ${firstHit} thì gặp user ${target}, nhưng chưa được dừng: các dòng phía sau vẫn có thể là của người này.`,
      },
      {
        line: at('scan'),
        svg: draw({ ...base, scanned: heap.length, pointer: 'đọc hết', counter: `Đã đọc: ${heap.length}/${heap.length} dòng` }),
        caption: `Đọc hết cả ${heap.length} dòng mới chắc chắn: có ${matched.length} dòng khớp, ${heap.length - matched.length} dòng còn lại đọc xong rồi bỏ. Bảng 50 triệu dòng thì phải đọc đủ 50 triệu dòng.`,
      },
      {
        line: at('create'),
        svg: draw({ ...base, index, sql: createSql }),
        caption: 'Tạo index trên <code>user_id</code>, có dạng cây B-tree. Tầng lá (dưới cùng) giữ mọi <code>user_id</code> theo thứ tự tăng dần. Mỗi mục ở lá gồm một khoá (key), tức một giá trị <code>user_id</code>, và con trỏ tới dòng trong bảng (hình ghi con trỏ bằng id). Các nút phía trên chỉ ghi mốc để biết phải rẽ nhánh nào.',
      },
      {
        line: at('root', turn(path.inner === 1)),
        svg: draw({ ...base, index, depth: 1, counter: 'Đã đọc: 1 nút' }),
        caption: `Tìm ${target}, bắt đầu ở nút gốc có mốc ${index.root}: ${target} ≥ ${index.root} nên rẽ phải. Một phép so sánh đã loại cả nửa cây bên trái.`,
      },
      {
        line: at(turn(path.leaf % 2 === 1)),
        svg: draw({ ...base, index, depth: 2, counter: 'Đã đọc: 2 nút' }),
        caption: `Nút ở tầng giữa có mốc ${index.inner[path.inner]}: ${target} &lt; ${index.inner[path.inner]} nên rẽ trái, xuống tới đúng một lá.`,
      },
      {
        line: at('leaf'),
        svg: draw({ ...base, index, depth: 3, hits: true, counter: 'Đã đọc: 3 nút' }),
        caption: `Trong lá, các khoá đã nằm theo thứ tự nên ${hits.length} mục có khoá ${target} đứng liền nhau. Mỗi mục trỏ tới một dòng của bảng: ${hitIds}.`,
      },
      {
        line: at('fetch'),
        svg: draw({ ...base, index, depth: 3, hits: true, fetch: hits, counter: `Đã đọc: 3 nút + ${hits.length} dòng` }),
        caption: `Đi theo con trỏ, database lấy đúng ${hits.length} dòng. Tổng cộng ${reads} lần đọc (3 nút, ${hits.length} dòng) thay vì ${heap.length}. Trong database thật, mỗi nút chứa hàng trăm khoá, nên bảng 50 triệu dòng cũng chỉ cần khoảng 4 tầng: tìm kiếm tốn O(log n).`,
      },
      {
        line: at('insert'),
        svg: draw({ ...base, rows: [...heap, added], index: grown, path: addPath, depth: 2, key: added.userId, fetch: [addEntry], fetchCls: 'hi', freshId: added.id,
          sql: insertSql, counter: 'Ghi: 1 dòng + 1 mục index' }),
        caption: `Cái giá của index: khi <code>INSERT</code> dòng id ${added.id} của user ${added.userId}, database phải ghi dòng vào bảng <b>và</b> chèn một mục vào đúng chỗ trong lá. Bảng có 5 index thì mỗi <code>INSERT</code> phải thêm mục vào cả 5 cây. Quy tắc: chỉ tạo index cho cột hay dùng để lọc, nối bảng hoặc sắp xếp.`,
      },
    ];
    return { title: 'Index B-tree: tìm dòng mà không quét cả bảng', height: 326, lang: 'Pseudo code', code, steps };
  })());

  // ---------------------------------------------------------------- join-types
  Demo.register('join-types', (() => {
    const left = users.filter((u) => [1, 2, 4].includes(u.id));
    const right = [...transactions.filter((t) => [1, 2, 4].includes(t.id)), { id: 9, user_id: null, amount: 70000 }];
    // In SQL, NULL = anything is never true, so a NULL user_id matches nobody.
    const pairs = left.flatMap((u) => right.filter((t) => t.user_id !== null && t.user_id === u.id).map((t) => ({ u, t })));
    const leftOnly = left.filter((u) => !pairs.some((p) => p.u === u));
    const rightOnly = right.filter((t) => !pairs.some((p) => p.t === t));
    const keepsLeft = (type) => type === 'LEFT' || type === 'FULL OUTER';
    const keepsRight = (type) => type === 'RIGHT' || type === 'FULL OUTER';
    const result = (type) => [
      ...pairs,
      ...(keepsLeft(type) ? leftOnly.map((u) => ({ u, t: null })) : []),
      ...(keepsRight(type) ? rightOnly.map((t) => ({ u: null, t })) : []),
    ].map(({ u, t }) => ({ uid: u ? u.id : null, name: u ? u.name : null, tid: t ? t.id : null, amount: t ? t.amount : null, padded: !u || !t }));

    const UX = 12, TX = 170, RX = 396, Y = 68, h = 26;
    const uCols = [{ key: 'id', w: 36 }, { key: 'name', w: 58 }];
    const tCols = [{ key: 'id', w: 36 }, { key: 'user_id', w: 64 }, { key: 'amount', w: 76, fmt: money }];
    const rCols = [{ key: 'uid', w: 44, label: 'u.id' }, { key: 'name', w: 58, label: 'u.name' }, { key: 'tid', w: 44, label: 't.id' }, { key: 'amount', w: 78, label: 't.amount', fmt: money }];

    // type: null (only the two tables), 'MATCH' (the matching pairs), or a join type.
    function draw(type) {
      const joined = type && type !== 'MATCH';
      const side = (only, keeps) => (row) => (!only.includes(row) ? '' : !joined ? 'hi' : keeps(type) ? 'hi' : 'dim');
      let svg = mono(12, 14, joined ? `FROM users u ${type} JOIN transactions t ON t.user_id = u.id` : 'Điều kiện nối: t.user_id = u.id', cx('left', joined && 'hi'));
      svg += table(UX, Y, uCols, left, { h, title: 'users u', cls: side(leftOnly, keepsLeft) });
      svg += table(TX, Y, tCols, right, { h, title: 'transactions t', cls: side(rightOnly, keepsRight) });
      if (type) {
        svg += pairs.map(({ u, t }) => line(UX + 94 + 3, Y + left.indexOf(u) * h + h / 2, TX - 3, Y + right.indexOf(t) * h + h / 2, 'ok')).join('');
      }
      if (joined) {
        const rows = result(type);
        svg += D.arrow(352, Y + 2 * h, 390, Y + 2 * h)
          + table(RX, Y, rCols, rows, { h, title: `${type} JOIN: ${rows.length} dòng`, cls: (row) => (row.padded ? 'hi' : '') });
      }
      return svg;
    }

    const count = (type) => result(type).length;
    // The four queries differ only in the JOIN keyword; a frame marks the JOIN line it draws (tag = first word of the type).
    const joinLine = (type) => `${type} JOIN transactions t ON t.user_id = u.id;`;
    const { code, at } = listing(`-- All four queries join on: t.user_id = u.id          @on

-- INNER: only the pairs that match
SELECT u.id, u.name, t.id, t.amount FROM users u
${joinLine('INNER')}                                    @INNER

-- LEFT: also every user without a transaction
SELECT u.id, u.name, t.id, t.amount FROM users u
${joinLine('LEFT')}                                     @LEFT

-- RIGHT: also every transaction without a user
SELECT u.id, u.name, t.id, t.amount FROM users u
${joinLine('RIGHT')}                                    @RIGHT

-- FULL OUTER: the unmatched rows of both sides
SELECT u.id, u.name, t.id, t.amount FROM users u
${joinLine('FULL OUTER')}                               @FULL`);
    const steps = [
      {
        svg: draw(null),
        caption: `Hai bảng nhỏ: <code>users</code> bên trái, <code>transactions</code> bên phải. ${leftOnly[0].name} (id ${leftOnly[0].id}) chưa có giao dịch nào. Giao dịch ${rightOnly[0].id} có <code>user_id</code> là NULL nên không thuộc về ai. Vậy mỗi bảng có đúng một dòng lẻ, tức dòng không ghép được với bảng kia. Bốn kiểu JOIN chỉ khác nhau ở cách xử lý hai dòng lẻ này.`,
      },
      {
        line: at('on'),
        svg: draw('MATCH'),
        caption: `Điều kiện nối <code>t.user_id = u.id</code> ghép được ${pairs.length} cặp dòng (các đường nối trong hình). NULL không bằng bất kỳ giá trị nào nên giao dịch ${rightOnly[0].id} không khớp với ai. Không giao dịch nào có <code>user_id = ${leftOnly[0].id}</code> nên dòng của ${leftOnly[0].name} cũng lẻ.`,
      },
      {
        line: at('INNER'),
        svg: draw('INNER'),
        caption: `<code>INNER JOIN</code> chỉ giữ các cặp khớp: ${count('INNER')} dòng. An xuất hiện hai lần vì có hai giao dịch. ${leftOnly[0].name} và giao dịch ${rightOnly[0].id} không có mặt trong kết quả.`,
      },
      {
        line: at('LEFT'),
        svg: draw('LEFT'),
        caption: `<code>LEFT JOIN</code> giữ mọi dòng của bảng trái (<code>users</code>), nên kết quả có thêm dòng của ${leftOnly[0].name}. Trên dòng này, các cột lấy từ <code>transactions</code> không có gì để điền nên là NULL. Tổng ${count('LEFT')} dòng.`,
      },
      {
        line: at('RIGHT'),
        svg: draw('RIGHT'),
        caption: `<code>RIGHT JOIN</code> làm ngược lại: giữ mọi dòng của bảng phải (<code>transactions</code>). Giao dịch ${rightOnly[0].id} được giữ lại, các cột của <code>users</code> trên dòng này là NULL; còn ${leftOnly[0].name} thì không có mặt. Tổng ${count('RIGHT')} dòng.`,
      },
      {
        line: at('FULL'),
        svg: draw('FULL OUTER'),
        caption: `<code>FULL OUTER JOIN</code> giữ dòng lẻ của cả hai bên: ${pairs.length} cặp khớp + ${leftOnly.length} dòng lẻ trái + ${rightOnly.length} dòng lẻ phải = ${count('FULL OUTER')} dòng. PostgreSQL có sẵn kiểu JOIN này; MySQL không hỗ trợ, phải ghép kết quả của <code>LEFT JOIN</code> và <code>RIGHT JOIN</code> bằng <code>UNION</code>.`,
      },
    ];
    return { title: 'INNER, LEFT, RIGHT, FULL OUTER JOIN giữ lại dòng nào', height: 212, lang: 'SQL', code, steps };
  })());

  // ---------------------------------------------------------------- select-order
  Demo.register('select-order', (() => {
    const threshold = 500000;
    const limit = 1;
    const written = [
      'SELECT user_id, SUM(amount) AS total',
      'FROM transactions',
      "WHERE status = 'success'",
      'GROUP BY user_id',
      `HAVING SUM(amount) > ${threshold}`,
      'ORDER BY total DESC',
      `LIMIT ${limit}`,
    ];
    const order = [1, 2, 3, 4, 0, 5, 6]; // logical phase -> index of its line in `written`

    // The same pipeline the database runs logically.
    const from = transactions;
    const where = from.filter((t) => t.status === 'success');
    const groups = [...new Set(where.map((t) => t.user_id))].map((user_id) => {
      const rows = where.filter((t) => t.user_id === user_id);
      return { user_id, rows, total: rows.reduce((sum, t) => sum + t.amount, 0) };
    });
    const having = groups.filter((g) => g.total > threshold);
    const selected = having.map(({ user_id, total }) => ({ user_id, total }));
    const ordered = [...selected].sort((a, b) => b.total - a.total);
    const limited = ordered.slice(0, limit);
    const dropped = groups.filter((g) => !having.includes(g));

    const X = 340, Y = 58, h = 24;
    const rowCols = [{ key: 'id', w: 28 }, { key: 'user_id', w: 60 }, { key: 'amount', w: 72, fmt: money }, { key: 'status', w: 68 }];
    const outCols = [{ key: 'user_id', w: 70 }, { key: 'total', w: 100, fmt: money }];

    function query(phase) {
      return D.text(12, 22, 'Số đầu dòng: thứ tự database xử lý', 'small left') + written.map((text, i) => {
        const y = 56 + i * 28;
        const rank = order.indexOf(i);
        return (rank === phase ? D.box(34, y - 13, 298, 26, '', 'hi') : '')
          + (rank <= phase ? D.text(22, y, rank + 1, cx('bold', rank === phase ? 'hi' : 'ok')) : '')
          + mono(42, y, text, cx('left', rank > phase && 'dim'));
      }).join('');
    }
    // Rows gathered into groups, each with its SUM. passed: the groups kept by HAVING, or null before HAVING ran.
    function grouped(passed) {
      let y = Y;
      let svg = D.text(578, Y - 10, 'SUM(amount)', 'small');
      groups.forEach((g, i) => {
        const kept = !passed || passed.includes(g);
        const mid = y + g.rows.length * h / 2;
        svg += table(X, y, rowCols.slice(0, 3), g.rows, { h, header: i === 0, cls: () => (kept ? '' : 'dim') })
          + D.arrow(X + 164, mid, 524, mid, kept ? '' : 'dim')
          + D.box(528, mid - 13, 100, 26, money(g.total), !passed ? 'hi' : kept ? 'ok' : 'bad');
        y += g.rows.length * h + 12;
      });
      return svg;
    }
    // The listing is the query as written; a frame marks the clause that its phase applies.
    const frame = (phase, title, body, caption) => ({ svg: query(phase) + D.text(X, 22, title, 'bold left') + body, caption, line: order[phase] + 1 });

    const steps = [
      frame(0, `Sau FROM: ${from.length} dòng`, table(X, Y, rowCols, from, { h }),
        `Câu truy vấn viết <code>SELECT</code> đầu tiên, nhưng database xử lý theo thứ tự khác: con số đứng trước mỗi dòng của câu truy vấn. Bước 1 là <code>FROM</code>: lấy cả ${from.length} dòng của <code>transactions</code> làm dữ liệu đầu vào.`),
      frame(1, `Sau WHERE: ${where.length} dòng`,
        table(X, Y, rowCols, from, { h, cls: (row, key) => (where.includes(row) ? '' : key === 'status' ? 'bad' : 'dim') }),
        `Bước 2, <code>WHERE</code> lọc <b>từng dòng</b>: bỏ ${from.length - where.length} dòng <code>failed</code>, còn ${where.length} dòng. Lúc này chưa có nhóm nào, nên <code>WHERE</code> không dùng được hàm gộp như <code>SUM</code>.`),
      frame(2, `Sau GROUP BY: ${groups.length} nhóm`, grouped(null),
        `Bước 3, <code>GROUP BY user_id</code> gom ${where.length} dòng còn lại thành ${groups.length} nhóm, mỗi <code>user_id</code> một nhóm, và tính <code>SUM(amount)</code> cho từng nhóm.`),
      frame(3, `Sau HAVING: ${having.length} nhóm`, grouped(having),
        `Bước 4, <code>HAVING</code> lọc <b>từng nhóm</b>: chỉ giữ nhóm có tổng trên ${money(threshold)}. Nhóm của user ${dropped[0].user_id} (${money(dropped[0].total)}) bị loại, còn ${having.length} nhóm.`),
      frame(4, `Sau SELECT: ${selected.length} dòng`, table(X, Y, outCols, selected, { h, cls: () => 'hi' }),
        `Bước 5 mới tới <code>SELECT</code>: mỗi nhóm thành một dòng kết quả, và tới bước này mới có cột <code>total</code>, tên đặt (alias) cho <code>SUM(amount)</code>. Vì vậy <code>WHERE</code> (bước 2) không thể dùng alias <code>total</code>.`),
      frame(5, 'Sau ORDER BY: đã sắp xếp', table(X, Y, outCols, ordered, { h, cls: (row, key, i) => (i === 0 ? 'hi' : '') }),
        `Bước 6, <code>ORDER BY total DESC</code> sắp xếp kết quả theo <code>total</code> giảm dần: user ${ordered[0].user_id} (${money(ordered[0].total)}) đứng trên user ${ordered[1].user_id} (${money(ordered[1].total)}). Bước này chạy sau <code>SELECT</code> nên dùng được alias.`),
      frame(6, `Sau LIMIT: ${limited.length} dòng`, table(X, Y, outCols, ordered, { h, cls: (row) => (limited.includes(row) ? 'ok' : 'dim') }),
        `Bước 7, <code>LIMIT ${limit}</code> cắt lấy dòng đầu: user ${limited[0].user_id}, tổng ${money(limited[0].total)}. Thứ tự cần nhớ: <code>FROM</code> (và <code>JOIN</code>), <code>WHERE</code>, <code>GROUP BY</code>, <code>HAVING</code>, <code>SELECT</code>, <code>DISTINCT</code>, <code>ORDER BY</code>, <code>LIMIT</code>. Câu này không có <code>JOIN</code> và <code>DISTINCT</code> nên chỉ có 7 bước.`),
    ];
    return { title: 'Thứ tự xử lý logic của một câu SELECT', height: 262, lang: 'SQL', code: written.join('\n'), steps };
  })());

  // ---------------------------------------------------------------- lost-update
  Demo.register('lost-update', (() => {
    const start = 100;
    const debit = 80;
    const H = 288, top = 78;
    const centre = (value, y, cls) => D.box(TL.cX, y, TL.cW, TL.h, value, cls);
    const heads = tlHead(`Request A: trừ ${debit}`, 'balance của ví 1', `Request B: trừ ${debit}`, H - 36, top - 2);
    const fixSql = `UPDATE wallets SET balance = balance - ${debit} WHERE id = 1 AND balance >= ${debit}`;
    const draw = (banner, rows, fresh, note = '') => heads + banner
      + (rows.length ? tlRows(rows, fresh, top, centre) : centre(start, top, '')) + note;
    const summary = (str, cls) => D.text(320, H - 16, str, cx('bold', cls));

    // Buggy flow: each request reads, checks in application code, then writes the number it computed.
    const oldBanner = D.text(320, 58, 'Code hiện tại: đọc số dư, kiểm tra trong ứng dụng, rồi ghi số dư mới', 'small');
    let balance = start;
    let paid = 0;
    const readA = balance;
    const readB = balance;
    const bug = [
      { a: `SELECT balance → ${readA}`, arrow: ['a', 'read'], state: balance },
      { b: `SELECT balance → ${readB}`, arrow: ['b', 'read'], state: balance },
      { a: `${readA} >= ${debit}: đủ tiền`, b: `${readB} >= ${debit}: đủ tiền` },
    ];
    if (readA >= debit) {
      balance = readA - debit;
      paid += debit;
      bug.push({ a: `SET balance = ${balance}`, arrow: ['a', 'write'], state: balance });
    }
    if (readB >= debit) {
      balance = readB - debit;
      paid += debit;
      bug.push({ b: `SET balance = ${balance}`, arrow: ['b', 'write'], state: balance, cls: 'bad' });
    }
    const bugBalance = balance;
    const bugPaid = paid;

    // Fixed flow: the check and the write are one statement, so the second request sees the new balance.
    const newBanner = mono(320, 58, fixSql, 'hi');
    balance = start;
    paid = 0;
    const conditionalUpdate = () => {
      if (balance < debit) return 0;
      balance -= debit;
      paid += debit;
      return 1;
    };
    const changedA = conditionalUpdate();
    const fix = [{ a: `UPDATE → ${changedA} dòng đổi`, arrow: ['a', 'write'], state: balance, cls: 'ok', after: 'ok' }];
    const seenByB = balance;
    const changedB = conditionalUpdate();
    fix.push({ b: `UPDATE → ${changedB} dòng đổi`, arrow: ['b', 'write'], state: balance, cls: 'bad', stateCls: 'ok' });
    fix.push({ b: changedB ? 'trừ tiền thành công' : 'báo lỗi: không đủ số dư', cls: 'bad' });

    // Application code of one request. Both requests run the same function, so A and B mark the same lines.
    const { code, at } = listing(`// Buggy: read, check in the app, then write
async function debitBuggy(id: number, amount: number) {        @enter
  const { rows } = await db.query(                             @read
    'SELECT balance FROM wallets WHERE id = $1', [id]);        @read
  const balance: number = rows[0].balance;                     @read
  if (balance < amount) return false; // not enough            @check
  await db.query(                                              @write
    'UPDATE wallets SET balance = $1 WHERE id = $2',           @write
    [balance - amount, id]);                                   @write
  return true; // reported as paid                             @paid
}

// Fixed: one statement checks and writes
async function debit(id: number, amount: number) {
  const result = await db.query(                               @call
    \`UPDATE wallets SET balance = balance - $1                @sql
     WHERE id = $2 AND balance >= $1\`, [amount, id]);         @sql
  return result.rowCount === 1; // 0 rows: not enough          @result
}`);
    const steps = [
      {
        line: at('enter'),
        svg: draw(oldBanner, [], 0),
        caption: `Ví 1 có <b>${start}</b>. Hai request tới cùng lúc, mỗi request muốn trừ <b>${debit}</b>. Tiền chỉ đủ cho một request, nên kết quả đúng là: một request thành công, một request bị từ chối, ví còn ${start - debit}. Sơ đồ đọc từ trên xuống: việc ở trên xảy ra trước.`,
      },
      {
        line: at('read'),
        svg: draw(oldBanner, bug.slice(0, 1), 0),
        caption: `Request A đọc số dư bằng <code>SELECT balance FROM wallets WHERE id = 1</code> và nhận ${readA}. Từ lúc này con số đó nằm trong bộ nhớ của ứng dụng, tách khỏi database: số dư trong database có đổi thì con số đó vẫn vậy.`,
      },
      {
        line: at('read'),
        svg: draw(oldBanner, bug.slice(0, 2), 1),
        caption: `Request B chạy xen vào và cũng đọc được ${readB}, vì A chưa ghi gì. Hai bên đang cầm cùng một con số cũ.`,
      },
      {
        line: at('check'),
        svg: draw(oldBanner, bug.slice(0, 3), 2),
        caption: `Mỗi request tự kiểm tra trong code: ${readA} &gt;= ${debit}, đủ tiền. Cả hai phép kiểm tra đều đúng với con số mình đang cầm, nhưng không bên nào biết bên kia cũng sắp trừ.`,
      },
      {
        line: at('write'),
        svg: draw(oldBanner, bug.slice(0, 4), 3),
        caption: `A ghi kết quả mình đã tính: ${readA} - ${debit} = ${readA - debit}. Database nhận lệnh <code>SET balance = ${readA - debit}</code> và làm đúng như vậy.`,
      },
      {
        line: at('write', 'paid'),
        svg: draw(oldBanner, bug, 4, summary(`Đã chi ${bugPaid}, nhưng ví chỉ giảm ${start - bugBalance}`, 'bad')),
        caption: `B cũng ghi ${readB} - ${debit} = ${bugBalance}, đè lên kết quả của A. Cả hai request đều báo thành công, tức đã chi ${bugPaid}, trong khi ví chỉ giảm ${start - bugBalance}: một lần trừ bị mất, gọi là lost update. Nếu chỉ đổi lệnh ghi thành <code>balance = balance - ${debit}</code> mà vẫn kiểm tra trong ứng dụng thì ví thành ${start - bugPaid}, vẫn sai.`,
      },
      {
        line: at('sql'),
        svg: draw(newBanner, [], 0),
        caption: `Cách sửa: gộp kiểm tra và ghi vào <b>một câu lệnh</b>. Điều kiện <code>balance &gt;= ${debit}</code> nằm ngay trong <code>WHERE</code>, nên chính database kiểm tra trên số dư mới nhất, trong lúc đang giữ khoá (lock) của dòng ví: khi dòng bị khoá, câu lệnh khác muốn sửa dòng này phải chờ.`,
      },
      {
        line: at('call', 'sql', 'result'),
        svg: draw(newBanner, fix.slice(0, 1), 0),
        caption: `Câu <code>UPDATE</code> của A tới trước: database khoá dòng ví 1, thấy ${start} &gt;= ${debit}, trừ còn ${seenByB} và báo ${changedA} dòng bị ảnh hưởng. A thành công.`,
      },
      {
        line: at('call', 'sql', 'result'),
        svg: draw(newBanner, fix, 1, summary(`Đã chi ${paid}, ví giảm ${start - balance}: khớp nhau`, 'ok')),
        caption: `Câu <code>UPDATE</code> của B phải chờ A nhả khoá, rồi mới kiểm tra trên số dư mới: ${seenByB} &gt;= ${debit} là sai, nên ${changedB} dòng bị ảnh hưởng và ứng dụng báo không đủ số dư. Quy tắc: không tách đọc, kiểm tra, ghi thành ba bước rời; dùng một <code>UPDATE</code> có điều kiện, hoặc khoá dòng trước bằng <code>SELECT ... FOR UPDATE</code>.`,
      },
    ];
    return { title: 'Hai request cùng trừ tiền một ví (lost update)', height: H, lang: 'TypeScript', code, steps };
  })());

  // ---------------------------------------------------------------- dirty-read
  Demo.register('dirty-read', (() => {
    const start = 100;
    const debit = 80;
    const price = 50;
    const H = 268, top = 62;
    const box = { x: TL.cX + 18, w: 100, h: 30, committed: 64, pending: 130 };

    // Runs one interleaving at an isolation level for B and records a snapshot after every event.
    function play(level) {
      const db = { committed: start, pending: null };
      const events = [];
      const shots = [];
      const shot = () => shots.push({ level, events: [...events], ...db });
      shot();
      events.push({ side: 'a', text: 'BEGIN' });
      shot();
      db.pending = db.committed - debit;
      events.push({ side: 'a', text: `UPDATE … balance - ${debit}`, write: true });
      shot();
      const source = level === 'Read Uncommitted' && db.pending !== null ? 'pending' : 'committed';
      const seen = db[source];
      const verdict = source === 'pending' ? 'bad' : 'ok';
      events.push({ side: 'b', text: `SELECT balance → ${seen}`, read: source, cls: verdict });
      shot();
      events.push({ side: 'b', text: seen >= price ? `${seen} >= ${price}: cho trả ${price}` : `${seen} < ${price}: từ chối trả ${price}`, cls: verdict });
      shot();
      db.pending = null;
      events.push({ side: 'a', text: 'ROLLBACK' });
      shot();
      return { shots, seen, pending: start - debit };
    }

    function draw(shot, fresh, note = '') {
      let svg = tlHead('Transaction A', 'balance của ví 1', `B: ${shot.level}`, H - 36, 40, false);
      let readNow = null;
      shot.events.forEach((event, i) => {
        const y = top + i * TL.pitch;
        const mid = y + TL.h / 2;
        svg += tlEvent(event.side, y, event.text, event.cls ?? (i >= fresh ? 'hi' : ''));
        if (i < fresh) return;
        if (event.write) svg += D.arrow(TL.aX + TL.w + 2, mid, box.x - 2, box.pending + box.h / 2, 'hi');
        if (event.read) {
          readNow = event.read;
          svg += D.arrow(box.x + box.w + 2, box[event.read] + box.h / 2, TL.bX - 2, mid, event.cls);
        }
      });
      svg += D.text(320, box.committed - 10, 'đã commit', 'small')
        + D.box(box.x, box.committed, box.w, box.h, shot.committed, readNow === 'committed' ? 'ok' : '')
        + D.text(320, box.pending - 10, 'A chưa commit', 'small')
        + (shot.pending === null
          ? D.box(box.x, box.pending, box.w, box.h, '', 'dim dash') + D.text(320, box.pending + box.h / 2, 'không có', 'small')
          : D.box(box.x, box.pending, box.w, box.h, shot.pending, cx(readNow === 'pending' ? 'bad' : 'hi', 'dash')));
      return svg + note;
    }
    const note = (str, cls) => D.text(320, H - 16, str, cx('bold', cls));

    const dirty = play('Read Uncommitted');
    const clean = play('Read Committed');
    // One interleaving, run twice: only B's isolation level differs, so the two runs share the statements.
    const { code, at } = listing(`-- A: start a transaction and debit ${debit} (not committed)
BEGIN;                                                       @a-begin
UPDATE wallets SET balance = balance - ${debit} WHERE id = 1;      @a-update

-- B: read the balance before approving a payment of ${price}
--   at READ UNCOMMITTED (MySQL): ${dirty.seen}, a dirty read          @dirty
--   at READ COMMITTED: ${clean.seen}, the committed value             @clean
SELECT balance FROM wallets WHERE id = 1;                    @b-select

-- A: an error happened, undo the debit
ROLLBACK;                                                    @a-rollback`);
    const steps = [
      {
        svg: draw(dirty.shots[0], 0),
        caption: `Ví 1 có ${start}, đã commit, tức đã được lưu chính thức. Transaction A sắp trừ ${debit}; cùng lúc transaction B cần biết ví có đủ ${price} để thanh toán không. B đang chạy ở <b>Read Uncommitted</b>, mức thấp nhất trong các mức isolation (mức cô lập giữa các transaction).`,
      },
      {
        line: at('a-begin', 'a-update'),
        svg: draw(dirty.shots[2], 0),
        caption: `A mở transaction và trừ ${debit}. Số ${dirty.pending} mới chỉ là bản nháp của riêng A: chưa <code>COMMIT</code> thì A vẫn có thể huỷ. Giá trị đã commit vẫn là ${start}.`,
      },
      {
        line: at('dirty', 'b-select'),
        svg: draw(dirty.shots[3], 2),
        caption: `B đọc số dư và nhận ${dirty.seen}, tức đọc trúng bản nháp chưa commit của A. Hiện tượng này gọi là <b>dirty read</b>. PostgreSQL không để dirty read xảy ra ở bất kỳ mức isolation nào; MySQL InnoDB thì cho phép, nếu chủ động hạ xuống Read Uncommitted.`,
      },
      {
        line: at('dirty', 'b-select'),
        svg: draw(dirty.shots[4], 3),
        caption: `B quyết định theo con số vừa đọc: ${dirty.seen} &lt; ${price}, nên từ chối khoản thanh toán ${price}.`,
      },
      {
        line: at('a-rollback'),
        svg: draw(dirty.shots[5], 4, note(`B đã dùng số ${dirty.seen}, con số chưa từng được commit`, 'bad')),
        caption: `A gặp lỗi và <code>ROLLBACK</code>: bản nháp bị bỏ, số dư vẫn là ${start} như chưa có gì xảy ra. Vậy là B đã từ chối một khoản thanh toán hợp lệ vì một con số chưa từng được commit.`,
      },
      {
        line: at('clean', 'b-select'),
        svg: draw(clean.shots[3], 2),
        caption: `Chạy lại với B ở mức <b>Read Committed</b>. A vẫn có bản nháp ${clean.pending}, nhưng B chỉ được thấy giá trị đã commit: ${clean.seen}. B cũng không phải chờ A, vì PostgreSQL và MySQL InnoDB giữ sẵn bản đã commit để đọc (cơ chế MVCC). Với database chỉ dùng khoá (lock), như SQL Server ở cấu hình mặc định, thì B phải chờ A.`,
      },
      {
        line: at('a-rollback'),
        svg: draw(clean.shots[5], 4, note(`B chỉ thấy số đã commit: ${clean.seen}`, 'ok')),
        caption: `B thấy ${clean.seen} &gt;= ${price} nên cho thanh toán; sau đó A rollback cũng không ảnh hưởng gì tới B. Quy tắc: từ <b>Read Committed</b> trở lên là hết dirty read. Read Committed là mức mặc định của PostgreSQL; mức mặc định của MySQL InnoDB là Repeatable Read, cao hơn một bậc.`,
      },
    ];
    return { title: 'Dirty read: đọc phải dữ liệu chưa commit', height: H, lang: 'SQL', code, steps };
  })());

  // ---------------------------------------------------------------- phantom-read
  Demo.register('phantom-read', (() => {
    const H = 222, top = 76;
    const today = '2026-12-01';
    const note = (str) => D.text(320, H - 16, str, 'bold bad');
    const banner = (sqlText) => mono(320, 56, sqlText);

    // Part 1, phantom read: the same COUNT(*) twice, with a committed INSERT in between (Read Committed).
    const table1 = transactions.filter((t) => t.created_at === today).map((t) => t.id);
    const newId = 9;
    const count1 = table1.length;
    const table2 = [...table1, newId];
    const count2 = table2.length;
    const idCells = (ids, y, cls) => ids.map((id, i) => D.box(TL.cX + 2 + i * 34, y, 30, TL.h, id, id === newId ? cls : '')).join('');
    const phantomHead = tlHead('A: báo cáo cuối ngày', 'Dòng hôm nay', 'B: ghi giao dịch mới', H - 36, top - 2)
      + banner(`SELECT COUNT(*) FROM transactions WHERE created_at = '${today}'`);
    const phantom = [
      { a: `SELECT COUNT(*) → ${count1}`, arrow: ['a', 'read'], state: table1 },
      { b: `INSERT id ${newId}; COMMIT`, arrow: ['b', 'write'], state: table2 },
      { a: `SELECT COUNT(*) → ${count2}`, arrow: ['a', 'read'], state: table2, cls: 'bad' },
    ];

    // Part 2, non-repeatable read: the same row read twice, with a committed UPDATE in between.
    const balance1 = 100;
    const withdraw = 30;
    const balance2 = balance1 - withdraw;
    const valueCell = (value, y, cls) => D.box(TL.cX, y, TL.cW, TL.h, value, cls);
    const rereadHead = tlHead('A: báo cáo số dư', 'balance của ví 1', `B: rút ${withdraw}`, H - 36, top - 2)
      + banner('SELECT balance FROM wallets WHERE id = 1');
    const reread = [
      { a: `SELECT balance → ${balance1}`, arrow: ['a', 'read'], state: balance1 },
      { b: `UPDATE … - ${withdraw}; COMMIT`, arrow: ['b', 'write'], state: balance2 },
      { a: `SELECT balance → ${balance2}`, arrow: ['a', 'read'], state: balance2, cls: 'bad' },
    ];

    // Part 3: what each isolation level allows according to the SQL standard (true = the anomaly can happen).
    const levels = [
      { name: 'Read Uncommitted', dirty: true, nonRepeatable: true, phantom: true },
      { name: 'Read Committed', dirty: false, nonRepeatable: true, phantom: true },
      { name: 'Repeatable Read', dirty: false, nonRepeatable: false, phantom: true },
      { name: 'Serializable', dirty: false, nonRepeatable: false, phantom: false },
    ];
    const verdict = (value) => (value === true ? 'Có thể' : value === false ? 'Chặn' : value);
    const firstBlocking = (key) => levels.find((level) => !level[key]).name;
    const levelCols = [
      { key: 'name', w: 170, label: 'Mức isolation', fmt: verdict },
      { key: 'dirty', w: 110, label: 'Dirty read', fmt: verdict },
      { key: 'nonRepeatable', w: 170, label: 'Non-repeatable read', fmt: verdict },
      { key: 'phantom', w: 130, label: 'Phantom read', fmt: verdict },
    ];
    const levelTable = D.text(320, 16, 'Mức nào chặn hiện tượng nào (theo chuẩn SQL)', 'bold')
      + table(30, 52, levelCols, levels, { h: 28, cls: (row, key) => (key === 'name' ? '' : row[key] ? 'bad' : 'ok') })
      + D.text(320, 184, 'PostgreSQL mặc định Read Committed; MySQL InnoDB mặc định Repeatable Read.', 'small')
      + D.text(320, 202, 'Thực tế PostgreSQL và MySQL InnoDB: Repeatable Read đã chặn phantom read ở ví dụ trên.', 'small');

    // Both interleavings in the order the statements run. B sends single statements, which commit on their own.
    const { code, at } = listing(`-- A: one transaction at READ COMMITTED (PostgreSQL default)
BEGIN;                                                       @a-begin
SELECT COUNT(*) FROM transactions                            @count1
  WHERE created_at = '${today}';  -- ${count1}                      @count1
-- B: a single statement, committed at once (autocommit)      @insert
INSERT INTO transactions (id, created_at)                    @insert
  VALUES (${newId}, '${today}');                                  @insert
-- A: the same query in the same transaction
SELECT COUNT(*) FROM transactions                            @count2
  WHERE created_at = '${today}';  -- ${count2}: one phantom row     @count2
COMMIT;

-- A: read one row twice in one transaction
BEGIN;                                                       @a-begin-again
SELECT balance FROM wallets WHERE id = 1;  -- ${balance1}           @read1
-- B: withdraw ${withdraw}, committed at once                           @update
UPDATE wallets SET balance = balance - ${withdraw} WHERE id = 1;      @update
-- A: the same row again
SELECT balance FROM wallets WHERE id = 1;  -- ${balance2}            @read2
COMMIT;`);
    const steps = [
      {
        line: at('a-begin'),
        svg: phantomHead + idCells(table1, top, ''),
        caption: `Transaction A làm báo cáo cuối ngày: đếm số giao dịch hôm nay, và sẽ đếm lại lần nữa trước khi kết thúc. Hiện có ${count1} giao dịch hôm nay (id ${table1.join(', ')}). A chạy ở mức Read Committed, mặc định của PostgreSQL.`,
      },
      {
        line: at('count1'),
        svg: phantomHead + tlRows(phantom.slice(0, 1), 0, top, idCells),
        caption: `A đếm lần đầu: <code>COUNT(*)</code> trả về ${count1}. Transaction của A vẫn đang mở.`,
      },
      {
        line: at('insert'),
        svg: phantomHead + tlRows(phantom.slice(0, 2), 1, top, idCells),
        caption: `Trong lúc A chưa xong, B ghi thêm giao dịch id ${newId} của hôm nay rồi <code>COMMIT</code>. Dòng mới này là dữ liệu đã commit, hoàn toàn hợp lệ.`,
      },
      {
        line: at('count2'),
        svg: phantomHead + tlRows(phantom, 2, top, idCells) + note(`Cùng truy vấn, cùng transaction: ${count1} dòng rồi ${count2} dòng`),
        caption: `A chạy lại đúng câu truy vấn cũ, vẫn trong transaction đó, và nhận ${count2}: có thêm một dòng "ma". Đó là <b>phantom read</b>: cùng một truy vấn, hai lần chạy ra số dòng khác nhau. Báo cáo nào ghép số liệu của hai lần đếm thì số liệu sẽ không khớp nhau.`,
      },
      {
        line: at('a-begin-again', 'read1'),
        svg: rereadHead + tlRows(reread.slice(0, 1), 0, top, valueCell),
        caption: `Hiện tượng tương tự, nhưng chỉ trên <b>một dòng</b>: A đọc số dư ví 1, được ${balance1}, và sẽ đọc lại lần nữa trong cùng transaction.`,
      },
      {
        line: at('update'),
        svg: rereadHead + tlRows(reread.slice(0, 2), 1, top, valueCell),
        caption: `B rút ${withdraw} khỏi ví 1 rồi <code>COMMIT</code>. Số dư đã commit bây giờ là ${balance2}.`,
      },
      {
        line: at('read2'),
        svg: rereadHead + tlRows(reread, 2, top, valueCell) + note(`Cùng một dòng, hai lần đọc: ${balance1} rồi ${balance2}`),
        caption: `A đọc lại đúng dòng đó và nhận ${balance2} thay vì ${balance1}. Đó là <b>non-repeatable read</b>: cùng một dòng, hai lần đọc ra hai giá trị. Khác với phantom read: ở đây một dòng có sẵn bị sửa, chứ không phải có dòng mới xuất hiện.`,
      },
      {
        svg: levelTable,
        caption: `Bảng này là mức tối thiểu theo chuẩn SQL: dirty read hết từ ${firstBlocking('dirty')}, non-repeatable read hết từ <b>${firstBlocking('nonRepeatable')}</b>, còn phantom read chỉ <b>${firstBlocking('phantom')}</b> mới chặn. Thực tế, PostgreSQL và MySQL InnoDB ở Repeatable Read đọc theo snapshot (bản chụp dữ liệu), nên ví dụ trên đã không còn phantom.`,
      },
    ];
    return { title: 'Phantom read và non-repeatable read', height: H, lang: 'SQL', code, steps };
  })());

  // ---------------------------------------------------------------- db-deadlock
  Demo.register('db-deadlock', (() => {
    const H = 262;
    const owner = { 1: 'An', 2: 'Bình' };
    const transfers = { 1: { from: 1, to: 2, amount: 50 }, 2: { from: 2, to: 1, amount: 30 } };
    const other = (t) => 3 - t;

    // A minimal row-lock manager for two transactions.
    function world() {
      const w = { balance: { 1: 100, 2: 100 }, holder: {}, waiting: {}, status: { 1: '', 2: '' } };
      w.lock = (t, row) => {
        if (w.holder[row] === undefined || w.holder[row] === t) { w.holder[row] = t; return true; }
        w.waiting[t] = row;
        return false;
      };
      w.deadlocked = () => [1, 2].every((t) => w.waiting[t] !== undefined && w.holder[w.waiting[t]] === other(t));
      const finish = (t, status) => {
        for (const row of Object.keys(w.holder)) if (w.holder[row] === t) delete w.holder[row];
        delete w.waiting[t];
        w.status[t] = status;
        const row = w.waiting[other(t)];
        if (row !== undefined && w.holder[row] === undefined) { w.holder[row] = other(t); delete w.waiting[other(t)]; }
      };
      w.commit = (t) => {
        const { from, to, amount } = transfers[t];
        if (w.holder[from] !== t || w.holder[to] !== t) throw new Error('commit without both row locks');
        w.balance[from] -= amount;
        w.balance[to] += amount;
        finish(t, 'committed');
      };
      w.abort = (t) => finish(t, 'aborted');
      return w;
    }

    const T = { w: 190, h: 60, y: 90, x: { 1: 12, 2: 438 } };
    const R = { x: 250, w: 140, h: 36, y: { 1: 34, 2: 170 } };
    // Endpoints of the line between transaction t and row r: [point on the transaction box, point on the row box].
    const ends = (t, row) => [
      [t === 1 ? 150 : 490, row === 1 ? T.y : T.y + T.h],
      [t === 1 ? R.x : R.x + R.w, R.y[row] + R.h / 2],
    ];
    const labelAt = (t, row) => [t === 1 ? 172 : 468, row === 1 ? 58 : 182];

    function draw(w, sqlText = '', sqlCls = '') {
      let svg = '';
      for (const row of [1, 2]) {
        const held = w.holder[row] !== undefined;
        svg += D.box(R.x, R.y[row], R.w, R.h, `Ví ${row} (${owner[row]})`, held ? 'hi' : '')
          + D.text(320, R.y[row] + R.h + 12, `balance: ${w.balance[row]}`, 'small');
        if (held) {
          // A held lock points from the row to its holder, a wait points from the waiter to the row: a deadlock is a closed loop.
          const [onT, onRow] = ends(w.holder[row], row);
          svg += D.arrow(onRow[0], onRow[1], onT[0], onT[1], 'ok') + D.text(...labelAt(w.holder[row], row), `T${w.holder[row]} giữ`, 'small ok');
        }
      }
      for (const t of [1, 2]) {
        const { from, to, amount } = transfers[t];
        const row = w.waiting[t];
        const held = [1, 2].filter((r) => w.holder[r] === t);
        const [status, statusCls] = w.status[t] === 'committed' ? ['đã COMMIT', 'ok']
          : w.status[t] === 'aborted' ? ['bị huỷ, phải chạy lại', 'bad']
            : row !== undefined ? [`đang chờ ví ${row}`, 'bad']
              : held.length ? [`đang giữ khoá ví ${held.join(' và ví ')}`, 'ok'] : ['chưa giữ khoá nào', ''];
        const x = T.x[t];
        svg += D.box(x, T.y, T.w, T.h, '', w.status[t] === 'committed' ? 'ok' : w.status[t] === 'aborted' ? 'bad' : '')
          + D.text(x + T.w / 2, T.y + 14, `Transaction T${t}`, 'bold')
          + D.text(x + T.w / 2, T.y + 31, `${owner[from]} chuyển ${amount} cho ${owner[to]}`, 'small')
          + D.text(x + T.w / 2, T.y + 47, status, cx('small bold', statusCls));
        if (row !== undefined) {
          const [onT, onRow] = ends(t, row);
          svg += D.arrow(onT[0], onT[1], onRow[0], onRow[1], 'bad dash') + D.text(...labelAt(t, row), `T${t} chờ`, 'small bad');
        }
      }
      if (w.deadlocked()) svg += D.text(320, 112, 'Vòng chờ khép kín', 'bold bad') + D.text(320, 132, 'không bên nào đi tiếp được', 'small bad');
      return svg + (sqlText ? mono(12, H - 16, sqlText, cx('left', sqlCls)) : '');
    }
    const statement = (t, row) => {
      const { from, amount } = transfers[t];
      return `UPDATE wallets SET balance = balance ${row === from ? '-' : '+'} ${amount} WHERE id = ${row}`;
    };
    const update = (t, row) => `T${t}: ${statement(t, row)}`;
    const lockBoth = (who) => `${who}: SELECT ... FROM wallets WHERE id IN (1, 2) ORDER BY id FOR UPDATE`;

    const steps = [];
    const push = (w, sqlText, sqlCls, caption, line) => steps.push({ svg: draw(w, sqlText, sqlCls), caption, line });
    const [t1, t2] = [transfers[1], transfers[2]];
    // First the two transfers in the order that deadlocks, then the lock-in-id-order prefix that both use in the fix.
    const { code, at } = listing(`-- T1: An sends ${t1.amount} to Binh
BEGIN;                                                       @begin
${statement(1, t1.from)};                                     @t1-debit
-- T2: Binh sends ${t2.amount} to An
BEGIN;                                                       @begin
${statement(2, t2.from)};                                     @t2-debit
-- T1: waits for the lock T2 holds on wallet ${t1.to}
${statement(1, t1.to)};                                       @t1-credit
-- T2: waits for the lock T1 holds on wallet ${t2.to}
${statement(2, t2.to)};                                       @t2-credit
-- T1 gets ERROR: deadlock detected; T2 can go on            @error

-- Fix: T1 and T2 both lock the rows in id order first
BEGIN;                                                       @lock-begin
SELECT id, balance FROM wallets                              @lock
  WHERE id IN (1, 2) ORDER BY id FOR UPDATE;                 @lock
-- then the same two UPDATEs as above                        @then
COMMIT;                                                      @commit`);

    // Naive order: each transfer debits its own sender first, then credits the receiver.
    let w = world();
    push(w, '', '', `${owner[t1.from]} chuyển ${t1.amount} cho ${owner[t1.to]} (transaction T1) đúng lúc ${owner[t2.from]} chuyển ${t2.amount} cho ${owner[t2.to]} (T2). Mỗi lệnh chuyển tiền sửa hai dòng của <code>wallets</code>. Transaction <code>UPDATE</code> dòng nào thì giữ khoá (lock) của dòng đó tới khi kết thúc; trong lúc ấy transaction khác muốn sửa dòng đó phải chờ.`, at('begin'));
    w.lock(1, t1.from);
    push(w, update(1, t1.from), '', `T1 trừ tiền ví ${t1.from} của ${owner[t1.from]} trước, nên giữ khoá dòng ví ${t1.from}. Mũi tên nét liền chỉ từ một dòng tới transaction đang giữ khoá của dòng đó.`, at('t1-debit'));
    w.lock(2, t2.from);
    push(w, update(2, t2.from), '', `T2 trừ tiền ví ${t2.from} của ${owner[t2.from]} trước, nên giữ khoá dòng ví ${t2.from}. Tới đây chưa ai phải chờ ai.`, at('t2-debit'));
    w.lock(1, t1.to);
    push(w, update(1, t1.to), '', `T1 muốn cộng tiền vào ví ${t1.to}, nhưng dòng này T2 đang khoá. T1 phải chờ tới khi T2 kết thúc (mũi tên nét đứt).`, at('t1-credit'));
    w.lock(2, t2.to);
    if (!w.deadlocked()) throw new Error('the naive order was expected to deadlock');
    push(w, update(2, t2.to), '', `T2 muốn cộng tiền vào ví ${t2.to}, dòng mà T1 đang khoá. T1 chờ T2, T2 chờ T1: đi theo các mũi tên sẽ thấy một vòng khép kín, không bên nào tự thoát ra được. Đó là <b>deadlock</b>.`, at('t2-credit'));
    w.abort(1);
    push(w, 'T1: ERROR: deadlock detected', 'bad', `Database phát hiện vòng chờ và huỷ một transaction, trong ví dụ này là T1 (PostgreSQL báo lỗi <code>deadlock detected</code>). Khoá của T1 được nhả, nên T2 lấy được khoá ví ${t2.to} và chạy tiếp tới <code>COMMIT</code>. Ứng dụng phải chạy lại T1.`, at('error'));

    // Fixed order: both transactions lock the wallet with the smaller id first.
    w = world();
    const [low, high] = [t1.from, t1.to].sort((a, b) => a - b);
    w.lock(1, low);
    w.lock(2, low);
    push(w, lockBoth('T1, T2'), 'hi', `Làm lại từ đầu, lần này cả hai transaction luôn khoá ví có id nhỏ hơn trước. T1 khoá được ví ${low}. T2 cũng phải bắt đầu từ ví ${low} nên phải chờ ngay ở bước này, khi chưa giữ khoá nào.`, at('lock-begin', 'lock'));
    w.lock(1, high);
    push(w, lockBoth('T1'), 'hi', `T1 khoá tiếp ví ${high}. Không transaction nào giữ khoá ví ${high} nên T1 không phải chờ. Hình chỉ còn một mũi tên chờ, nên không thể khép thành vòng.`, at('lock'));
    w.commit(1);
    w.lock(2, high);
    push(w, 'T1: COMMIT', 'ok', `T1 trừ tiền, cộng tiền rồi <code>COMMIT</code> và nhả cả hai khoá: ${owner[1]} còn ${w.balance[1]}, ${owner[2]} có ${w.balance[2]}. Lúc này T2 mới lấy được khoá ví ${low}, rồi khoá ví ${high}.`, at('t1-debit', 't1-credit', 'then', 'commit'));
    w.commit(2);
    push(w, 'T2: COMMIT', 'ok', `T2 cũng <code>COMMIT</code>: ${owner[1]} có ${w.balance[1]}, ${owner[2]} có ${w.balance[2]}. Cả hai lệnh chuyển tiền đều thành công, không transaction nào bị huỷ. Quy tắc: mọi transaction khoá các dòng theo cùng một thứ tự (ví dụ id tăng dần), giữ transaction ngắn, và chạy lại transaction nếu bị huỷ.`, at('t2-debit', 't2-credit', 'then', 'commit'));

    return { title: 'Deadlock khi hai lệnh chuyển tiền ngược chiều', height: H, lang: 'SQL', code, steps };
  })());

  // ---------------------------------------------------------------- n-plus-one
  Demo.register('n-plus-one', (() => {
    const N = 5;
    const H = 316;
    const latest = [...transactions].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).slice(0, N);
    const nameOf = (id) => users.find((u) => u.id === id).name;
    const distinct = [...new Set(latest.map((t) => t.user_id))];
    const cols = [{ key: 'id', w: 36 }, { key: 'amount', w: 84, fmt: money }, { key: 'user_id', w: 64 }, { key: 'name', w: 66 }];
    const LX = 12, LY = 96, h = 30;
    const rowMid = (i) => LY + i * h + h / 2;
    const listSql = ['SELECT id, amount, user_id FROM transactions', `ORDER BY created_at DESC, id DESC LIMIT ${N}`];
    const nameSql = (id) => `SELECT name FROM users WHERE id = ${id}`;
    const listTrip = (cls) => ({ y: 48, label: `lần 1: lấy ${N} giao dịch`, cls });

    // s: { mode, trips, listed, named, fresh, arrows: [{ y, label, cls, all }], sql: [lines] }; `all` marks a lookup that serves every row.
    function draw(s) {
      const rows = latest.map((t, i) => (s.listed ? { ...t, name: i < s.named ? nameOf(t.user_id) : '?' } : { id: '', amount: '', user_id: '', name: '' }));
      const cls = (row, key, i) => (!s.listed ? 'dash' : key !== 'name' ? '' : i >= s.named ? 'dash' : i >= s.named - s.fresh ? 'hi' : 'ok');
      return D.text(12, 16, `Số lần đi về database: ${s.trips}`, 'bold left') + D.text(628, 16, s.mode, 'small bold right')
        + D.box(LX, 34, 250, 28, 'Ứng dụng: màn hình lịch sử')
        + D.box(510, 34, 118, LY + N * h - 34) + D.text(569, 52, 'Database', 'bold') + mono(569, 78, 'transactions', 'dim') + mono(569, 98, 'users', 'dim')
        + table(LX, LY, cols, rows, { h, cls })
        + s.arrows.map((a) => (a.all ? line(266, LY + 4, 266, LY + N * h - 4, a.cls) : '') + D.arrow(266, a.y, 506, a.y, a.cls, a.label)).join('')
        + s.sql.map((text, i) => mono(12, 266 + i * 18, text, 'left')).join('');
    }
    // The loop version after `named` rows got their name; the last `fresh` lookups happened in this frame.
    const loop = (named, fresh) => draw({
      mode: 'Lỗi N+1: truy vấn trong vòng lặp', trips: 1 + named, listed: true, named, fresh,
      arrows: [listTrip(named === 0 ? 'hi' : ''), ...latest.slice(0, named).map((t, i) => ({ y: rowMid(i), label: `lần ${i + 2}: tên của user ${t.user_id}`, cls: i >= named - fresh ? 'hi' : '' }))],
      sql: named === 0 ? listSql : latest.slice(named - fresh, named).map((t) => nameSql(t.user_id)),
    });
    const repeat = latest[1].user_id === latest[2].user_id
      ? `Hai dòng tiếp theo cùng là user ${latest[1].user_id}, nhưng vòng lặp không biết điều đó: vẫn hỏi database hai lần cho cùng một cái tên.`
      : `Hai dòng tiếp theo là user ${latest[1].user_id} và user ${latest[2].user_id}: thêm hai lần hỏi database.`;

    // Application code: the list query, the loop that causes N+1, then the two fixes. The SQL is the SQL drawn in the frames.
    const { code, at } = listing(`const { rows: txs } = await db.query(                         @list
  \`SELECT id, amount, user_id FROM transactions               @list
   ORDER BY created_at DESC, id DESC LIMIT ${N}\`);               @list

// N+1 bug: one more query for every row
for (const tx of txs) {                                       @loop
  const { rows } = await db.query(                            @loop
    'SELECT name FROM users WHERE id = $1', [tx.user_id]);    @loop
  tx.name = rows[0].name;                                     @loop
}

// Fix 1: a single JOIN replaces all of the above
const { rows: joined } = await db.query(                      @join
  \`SELECT t.id, t.amount, t.user_id, u.name                   @join
   FROM transactions t JOIN users u ON u.id = t.user_id       @join
   ORDER BY t.created_at DESC, t.id DESC LIMIT ${N}\`);          @join

// Fix 2: keep the list query, add one IN ($1, $2, $3)
const ids = [...new Set(txs.map((tx) => tx.user_id))];        @in
const marks = ids.map((_, i) => '$' + (i + 1)).join(', ');    @in
const { rows: users } = await db.query(                       @in
  \`SELECT id, name FROM users WHERE id IN (\${marks})\`, ids);  @in`);
    const steps = [
      {
        svg: draw({ mode: 'Lỗi N+1: truy vấn trong vòng lặp', trips: 0, listed: false, named: 0, fresh: 0, arrows: [], sql: [] }),
        caption: `Màn hình lịch sử cần ${N} giao dịch mới nhất, mỗi dòng kèm tên người dùng. Tên nằm ở bảng <code>users</code>, còn giao dịch chỉ có <code>user_id</code>. Mỗi mũi tên sắp vẽ là một lần đi về database: ứng dụng gửi truy vấn tới database rồi chờ kết quả trả về.`,
      },
      {
        line: at('list'),
        svg: loop(0, 0),
        caption: `Lần 1: lấy ${N} giao dịch mới nhất. Lúc này mỗi dòng chỉ có <code>user_id</code>, cột tên còn trống.`,
      },
      {
        line: at('loop'),
        svg: loop(1, 1),
        caption: `Code lặp qua từng dòng. Dòng đầu có <code>user_id = ${latest[0].user_id}</code>, nên code gửi thêm một truy vấn để lấy tên: đó là lần thứ 2 đi về database.`,
      },
      {
        line: at('loop'),
        svg: loop(3, 2),
        caption: `${repeat} Tới đây đã ${1 + 3} lần đi về.`,
      },
      {
        line: at('loop'),
        svg: loop(N, 2),
        caption: `Hết vòng lặp: 1 truy vấn lấy danh sách + ${N} truy vấn lấy tên = <b>${1 + N} lần</b> đi về. Danh sách 20 dòng thì 21 lần, 1.000 dòng thì 1.001 lần, và lần nào cũng tốn thời gian đi lại trên mạng.`,
      },
      {
        line: at('join'),
        svg: draw({
          mode: 'Cách sửa 1: một câu JOIN', trips: 1, listed: true, named: N, fresh: 0, arrows: [{ y: 48, label: 'lần 1: JOIN, trả về cả tên', cls: 'ok' }],
          sql: ['SELECT t.id, t.amount, t.user_id, u.name', 'FROM transactions t JOIN users u ON u.id = t.user_id', `ORDER BY t.created_at DESC, t.id DESC LIMIT ${N}`],
        }),
        caption: `Cách sửa 1: dùng một câu <code>JOIN</code> để database tự ghép tên vào từng dòng. Kết quả vẫn đủ ${N} dòng, ${N} cái tên, nhưng chỉ tốn <b>1 lần</b> đi về.`,
      },
      {
        line: at('list', 'in'),
        svg: draw({
          mode: 'Cách sửa 2: gom id rồi WHERE id IN (...)', trips: 2, listed: true, named: N, fresh: 0,
          arrows: [listTrip(''), { y: rowMid(2), label: `lần 2: tên của ${distinct.length} user một lượt`, cls: 'ok', all: true }],
          sql: [...listSql, `SELECT id, name FROM users WHERE id IN (${distinct.join(', ')})`],
        }),
        caption: `Cách sửa 2: lấy danh sách (lần 1), gom các <code>user_id</code> khác nhau (${distinct.join(', ')}), rồi lấy tên một lượt bằng <code>WHERE id IN (...)</code> (lần 2). Quy tắc: không đặt truy vấn trong vòng lặp; N + 1 lần đi về phải rút xuống còn 1 hoặc 2 lần, dù N lớn cỡ nào.`,
      },
    ];
    return { title: 'N+1 query: đếm số lần đi về database', height: H, lang: 'JavaScript', code, steps };
  })());

  // ---------------------------------------------------------------- normalization
  Demo.register('normalization', (() => {
    const H = 258;
    const raw = [
      { order_id: 1, city_id: 'C1', city_name: 'TP.HCM', items: [{ product_id: 'P1', product_name: 'Áo', quantity: 2 }, { product_id: 'P2', product_name: 'Mũ', quantity: 1 }] },
      { order_id: 2, city_id: 'C2', city_name: 'Hà Nội', items: [{ product_id: 'P1', product_name: 'Áo', quantity: 1 }] },
      { order_id: 3, city_id: 'C1', city_name: 'TP.HCM', items: [{ product_id: 'P2', product_name: 'Mũ', quantity: 3 }] },
    ];
    const pick = (row, keys) => Object.fromEntries(keys.map((key) => [key, row[key]]));
    const unique = (rows, key, keys) => [...new Map(rows.map((row) => [row[key], pick(row, keys)])).values()];

    // 1NF: one row per item. 2NF: columns move to the table whose whole key decides them. 3NF: city_name follows city_id.
    const nf1 = raw.flatMap((order) => order.items.map((item) => ({ order_id: order.order_id, ...item, city_id: order.city_id, city_name: order.city_name })));
    const orderItems = nf1.map((row) => pick(row, ['order_id', 'product_id', 'quantity']));
    const products = unique(nf1, 'product_id', ['product_id', 'product_name']);
    const orders2 = unique(nf1, 'order_id', ['order_id', 'city_id', 'city_name']);
    const orders3 = orders2.map((row) => pick(row, ['order_id', 'city_id']));
    const cities = unique(orders2, 'city_id', ['city_id', 'city_name']);

    const widths = { order_id: 64, product_id: 74, product_name: 96, quantity: 62, city_id: 56, city_name: 76, items: 230 };
    const listItems = (items) => items.map((item) => `${item.product_id} ${item.product_name} ×${item.quantity}`).join(', ');
    const Y = 68, h = 24;
    // One table; pk lists its primary key columns, mark(key) returns the modifier of a whole column.
    const tbl = (x, y, name, rows, pk, mark = () => '') => table(x, y, Object.keys(rows[0]).map((key) => ({ key, w: widths[key], fmt: key === 'items' ? listItems : undefined })), rows,
      { h, title: name, head: (key) => (pk.includes(key) ? 'bold hi' : ''), cls: (row, key) => mark(key) });
    const stage = (title) => D.text(12, 16, title, 'bold left') + D.text(628, 16, 'Tên cột tô đậm: khoá chính', 'small right');
    const bad = (...keys) => (key) => (keys.includes(key) ? 'bad' : '');
    const ok = () => 'ok';
    const remark = (lines) => lines.map((text, i) => D.text(12, 186 + i * 18, text, 'small bad left')).join('');
    const X = [12, 237, 432];
    const key2 = ['order_id', 'product_id'];

    const repeated = nf1.filter((row) => row.city_name === cities[0].city_name).length;
    // The shape of the tables at each stage. A table that changes shape is created again under the next heading.
    const { code, at } = listing(`-- Not normalized: a list of products inside one cell
CREATE TABLE orders_raw (order_id INT PRIMARY KEY,           @raw
  city_id TEXT, city_name TEXT, items TEXT);                 @raw

-- 1NF: one row per product of an order
CREATE TABLE order_items (order_id INT, product_id TEXT,     @nf1
  product_name TEXT, quantity INT, city_id TEXT,             @nf1
  city_name TEXT, PRIMARY KEY (order_id, product_id));       @nf1

-- 2NF: every column depends on the whole primary key
CREATE TABLE order_items (order_id INT, product_id TEXT,     @nf2
  quantity INT, PRIMARY KEY (order_id, product_id));         @nf2
CREATE TABLE products (product_id TEXT PRIMARY KEY,          @nf2
  product_name TEXT);                                        @nf2
CREATE TABLE orders (order_id INT PRIMARY KEY,               @nf2-orders
  city_id TEXT, city_name TEXT);                             @nf2-orders

-- 3NF: city_name moves out, it depends on city_id
CREATE TABLE orders (order_id INT PRIMARY KEY, city_id TEXT);  @nf3
CREATE TABLE cities (city_id TEXT PRIMARY KEY,               @nf3
  city_name TEXT);                                           @nf3`);
    const steps = [
      {
        line: at('raw'),
        svg: stage('Bảng gốc: chưa chuẩn hoá') + tbl(X[0], Y, 'orders_raw', raw.map((row) => pick(row, ['order_id', 'city_id', 'city_name', 'items'])), ['order_id'], bad('items')),
        caption: `Một bảng đơn hàng ghi kiểu sổ tay: mỗi đơn một dòng, cột <code>items</code> nhét cả danh sách sản phẩm vào một ô. SQL không lọc được theo sản phẩm, cũng không cộng được số lượng, vì dữ liệu nằm lẫn trong một chuỗi.`,
      },
      {
        line: at('nf1'),
        svg: stage('Đạt 1NF: mỗi ô một giá trị') + tbl(X[0], Y, 'order_items', nf1, key2, (key) => (['product_id', 'product_name', 'quantity'].includes(key) ? 'ok' : '')),
        caption: `<b>1NF (dạng chuẩn thứ nhất): mỗi ô chỉ chứa một giá trị.</b> Tách danh sách ra, mỗi sản phẩm của một đơn thành một dòng riêng: ${raw.length} dòng thành ${nf1.length} dòng. Khoá chính bây giờ là cặp <code>(order_id, product_id)</code>. Đổi lại, tên sản phẩm và thành phố bị lặp lại trên nhiều dòng.`,
      },
      {
        line: at('nf1'),
        svg: stage('Soi theo 2NF: phụ thuộc một phần khoá') + tbl(X[0], Y, 'order_items', nf1, key2, bad('product_name', 'city_id', 'city_name'))
          + remark(['product_name chỉ phụ thuộc product_id: một phần của khoá.', 'city_id và city_name chỉ phụ thuộc order_id: một phần của khoá.']),
        caption: `2NF yêu cầu mọi cột không khoá (cột nằm ngoài khoá chính) phải phụ thuộc vào <b>toàn bộ</b> khoá chính, tức phải biết cả khoá mới xác định được giá trị cột. Trong bảng này, <code>product_name</code> chỉ cần <code>product_id</code> là biết; <code>city_id</code> và <code>city_name</code> chỉ cần <code>order_id</code>. Chỉ <code>quantity</code> cần cả hai.`,
      },
      {
        line: at('nf2', 'nf2-orders'),
        svg: stage('Đạt 2NF: mỗi cột về đúng khoá của nó') + tbl(X[0], Y, 'order_items', orderItems, key2)
          + tbl(X[1], Y, 'products', products, ['product_id'], ok) + tbl(X[2], Y, 'orders', orders2, ['order_id'], ok),
        caption: `<b>2NF:</b> tách bảng, đưa mỗi nhóm cột về một bảng riêng có khoá chính là đúng cột quyết định nhóm đó: <code>products</code> theo <code>product_id</code>, <code>orders</code> theo <code>order_id</code>. Mỗi tên sản phẩm giờ chỉ ghi một lần, trong <code>products</code> (${products.length} dòng); ngoài khoá chính, <code>order_items</code> chỉ còn giữ <code>quantity</code>.`,
      },
      {
        line: at('nf2-orders'),
        svg: stage('Soi theo 3NF: phụ thuộc bắc cầu') + tbl(X[0], Y, 'order_items', orderItems, key2)
          + tbl(X[1], Y, 'products', products, ['product_id']) + tbl(X[2], Y, 'orders', orders2, ['order_id'], bad('city_name'))
          + remark(['orders: order_id quyết định city_id, rồi city_id quyết định city_name.', 'city_name phụ thuộc khoá chính qua một cột không khoá.']),
        caption: `3NF yêu cầu thêm: cột không khoá không được phụ thuộc vào một cột không khoá khác. Trong <code>orders</code>, <code>city_name</code> do <code>city_id</code> quyết định, chứ không do <code>order_id</code> quyết định trực tiếp. Hậu quả: tên thành phố vẫn bị lặp lại theo từng đơn.`,
      },
      {
        line: at('nf3'),
        svg: stage('Đạt 3NF: mỗi dữ kiện một nơi') + tbl(X[0], Y, 'order_items', orderItems, key2)
          + tbl(X[1], Y, 'products', products, ['product_id']) + tbl(X[2], Y, 'orders', orders3, ['order_id'])
          + tbl(X[2], Y + orders3.length * h + 56, 'cities', cities, ['city_id'], ok),
        caption: `<b>3NF:</b> tách tên thành phố ra bảng <code>cities</code>. Ở bảng 1NF, tên ${cities[0].city_name} nằm trên ${repeated} dòng; giờ chỉ còn 1 ô, nên khi cần đổi tên chỉ phải sửa một chỗ, không còn chuyện sửa chỗ này mà quên chỗ kia. Quy tắc: mỗi dữ kiện (như tên một thành phố) chỉ lưu ở một nơi, các bảng nối với nhau bằng khoá.`,
      },
    ];
    return { title: 'Chuẩn hoá một bảng qua 1NF, 2NF, 3NF', height: H, lang: 'SQL', code, steps };
  })());
})();
