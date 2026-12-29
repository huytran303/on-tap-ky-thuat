// Demos for the backend, operating-system and frontend topics. Each one runs a small simulation and draws its state,
// so the numbers in a frame always come from the code above it.
(() => {
  const { D } = Demo;
  const mono = (x, y, str, cls = '') => D.text(x, y, str, ('mono ' + cls).trim());
  const small = (x, y, str, cls = '') => D.text(x, y, str, ('small ' + cls).trim());
  const line = (x1, y1, x2, y2, cls = '') => `<line class="${('d-line ' + cls).trim()}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  // Looks up the lines of a listing by their text, so that editing a listing cannot silently shift a step's mark.
  // at('a', 'b'): the lines containing a and b, each of which must match exactly one line.
  // at.in('anchor', 'a', 'b'): the first lines containing a and b below the one line that contains the anchor.
  const lineFinder = (code) => {
    const source = code.split('\n');
    const find = (needle, start = 0) => {
      const hits = source.flatMap((text, n) => (n >= start && text.includes(needle) ? [n + 1] : []));
      if (!hits.length || (start === 0 && hits.length > 1)) throw new Error(`listing: "${needle}" matches ${hits.length} lines`);
      return hits[0];
    };
    const at = (...needles) => needles.map((needle) => find(needle));
    at.in = (anchor, ...needles) => needles.map((needle) => find(needle, find(anchor)));
    return at;
  };
  // A box with a title and an optional small second line.
  const node = (x, y, w, h, title, sub = '', cls = '') => D.box(x, y, w, h, '', cls)
    + D.text(x + w / 2, y + h / 2 - (sub ? 9 : 0), title, cls.replace('dash', ''))
    + (sub ? small(x + w / 2, y + h / 2 + 10, sub, cls.replace('dash', '')) : '');

  // Two actors side by side, time flowing down, and the shared value between them after each step.
  // rows: [{ l, r, value, from }]; l and r are { code, note, cls }; `from` names the side that touched the value.
  function timeline({ title, left, right, shared, start, rows, footer = '', footerCls = '', extra = '' }) {
    const last = rows.length - 1;
    let svg = D.text(320, 16, title, 'bold') + D.box(12, 30, 244, 28, left) + D.box(384, 30, 244, 28, right)
      + mono(320, 44, shared, 'bold') + line(320, 56, 320, 96 + Math.max(rows.length, 1) * 46, 'dim dash')
      + D.box(296, 64, 48, 30) + mono(320, 79, start, 'bold') + small(288, 79, 'lúc đầu', 'right')
      + (rows.length ? '' : small(320, 158, 'thời gian chạy từ trên xuống', 'dim'));
    rows.forEach((row, i) => {
      const y = 104 + i * 46;
      const tone = (o) => o.cls || (i === last ? 'hi' : '');
      const side = (o, x) => D.box(x, y, 244, 38, '', tone(o)) + mono(x + 122, y + 12, o.code, tone(o)) + small(x + 122, y + 28, o.note, tone(o));
      if (row.l) svg += side(row.l, 12);
      if (row.r) svg += side(row.r, 384);
      if (row.value !== undefined) {
        const cls = tone(row[row.from]);
        svg += D.box(296, y + 4, 48, 30, '', cls) + mono(320, y + 19, row.value, 'bold')
          + (row.from === 'l' ? (row.read ? D.arrow(293, y + 19, 259, y + 19, cls) : D.arrow(256, y + 19, 293, y + 19, cls)) : (row.read ? D.arrow(347, y + 19, 381, y + 19, cls) : D.arrow(384, y + 19, 347, y + 19, cls)));
      }
    });
    return svg + extra + (footer ? D.text(320, 303, footer, 'bold ' + footerCls) : '');
  }

  // ---------------------------------------------------------------- event-loop
  Demo.register('event-loop', (() => {
    // The drawing already shows the four-line script, so the listing is the other half: the loop that runs it.
    const code = `// The runtime (browser or Node.js) runs this, not your code
on timer expired:     macrotasks.push(callback)
on promise resolved:  microtasks.push(callback)

run(script)                        // 1. sync code, to the end
while (true) {
  while (microtasks.length > 0) {  // 2. ALL microtasks
    run(microtasks.shift())
  }
  if (macrotasks.length > 0) {     // 3. then ONE macrotask
    run(macrotasks.shift())
  }
}`;
    const at = lineFinder(code);
    const task = (n) => ({ label: `() => console.log(${n})`, run: (rt) => rt.out.push(n) });
    const program = [
      { src: 'console.log(1);', call: 'console.log(1)', run: (rt) => rt.out.push(1), line: at('run(script)') },
      { src: 'setTimeout(() => console.log(2), 0);', call: 'setTimeout(cb, 0)', run: (rt) => rt.macro.push(task(2)), line: at('on timer expired', 'run(script)') },
      { src: 'Promise.resolve().then(() => console.log(3));', call: '.then(cb)', run: (rt) => rt.micro.push(task(3)), line: at('on promise resolved', 'run(script)') },
      { src: 'console.log(4);', call: 'console.log(4)', run: (rt) => rt.out.push(4), line: at('run(script)') },
    ];
    const rt = { stack: [], micro: [], macro: [], out: [] };
    const phases = ['1. Chạy code đồng bộ', '2. Chạy hết microtask', '3. Lấy một macrotask'];
    const columns = [
      { x: 12, name: 'Call stack', items: () => rt.stack },
      { x: 222, name: 'Hàng microtask (Promise)', items: () => rt.micro.map((t) => t.label) },
      { x: 432, name: 'Hàng macrotask (timer)', items: () => rt.macro.map((t) => t.label) },
    ];
    const steps = [];

    function snap(current, phase, caption, marked) {
      const done = phase === -1;
      let svg = D.text(12, 13, 'Mã nguồn', 'small bold left') + D.text(416, 13, 'Console', 'small bold left')
        + D.box(12, 24, 392, 88) + D.box(416, 24, 212, 88, '', done ? 'ok' : '');
      program.forEach((p, i) => {
        const y = 38 + i * 20;
        if (i === current) svg += D.box(18, y - 10, 380, 20, '', 'hi');
        svg += mono(26, y, p.src, i === current ? 'left bold' : 'left');
      });
      rt.out.forEach((value, i) => { svg += mono(430, 38 + i * 20, value, done ? 'left bold ok' : 'left bold'); });
      columns.forEach((col, k) => {
        const items = col.items();
        svg += D.text(col.x + 98, 128, col.name, 'small bold') + D.box(col.x, 138, 196, 78, '', 'dim dash');
        if (items.length === 0) svg += small(col.x + 98, 177, 'trống', 'dim');
        items.forEach((label, i) => {
          // The stack grows upward and its top frame is the one running; queues are served from the top.
          const y = k === 0 ? 180 - i * 34 : 146 + i * 34;
          const cls = k === 0 && i === items.length - 1 ? 'hi' : '';
          svg += D.box(col.x + 8, y, 180, 30, '', cls) + mono(col.x + 98, y + 15, label, cls);
        });
      });
      phases.forEach((name, k) => {
        const x = 12 + k * 213;
        svg += D.box(x, 236, 190, 32, name, k === phase ? 'hi' : '');
        if (k < 2) svg += D.arrow(x + 192, 252, x + 211, 252);
      });
      steps.push({ svg, caption, line: marked });
    }

    const lineCaptions = [
      () => `<code>console.log(1)</code> là code đồng bộ: vào call stack, chạy ngay và in <b>${rt.out.at(-1)}</b>.`,
      () => '<code>setTimeout</code> giao callback cho môi trường chạy (trình duyệt hoặc Node.js) giữ hộ. Hết 0 ms, callback được đưa vào hàng macrotask và nằm chờ ở đó: <b>0 ms không có nghĩa là chạy ngay</b>.',
      () => 'Promise đã resolve sẵn, nên callback của <code>.then</code> được xếp vào hàng microtask. Callback này cũng chưa chạy, vì call stack còn đang bận chạy script.',
      () => `<code>console.log(4)</code> đồng bộ nên chạy ngay và in <b>${rt.out.at(-1)}</b>. Console đang có ${rt.out.join(', ')}, còn hai callback vẫn nằm chờ.`,
    ];
    snap(-2, 0, 'JavaScript chỉ chạy một luồng, với một call stack (ngăn xếp các hàm đang chạy). Có hai hàng chờ: callback của Promise xếp vào hàng microtask, callback của timer xếp vào hàng macrotask. Thử đoán thứ tự in của bốn dòng code này.', at('on timer expired', 'on promise resolved'));
    rt.stack.push('script');
    program.forEach((p, i) => {
      rt.stack.push(p.call);
      p.run(rt);
      snap(i, 0, lineCaptions[i](), p.line);
      rt.stack.pop();
    });
    rt.stack.pop();
    snap(-2, 1, 'Script chạy xong, call stack trống. Event loop là vòng lặp lấy việc từ hai hàng chờ ra chạy; chỉ khi call stack trống, event loop mới được lấy việc, và luôn xét hàng microtask trước.', at('while (true)', 'while (microtasks'));
    // The loop itself: drain every microtask, then take exactly one macrotask, and repeat.
    while (rt.micro.length || rt.macro.length) {
      while (rt.micro.length) {
        const job = rt.micro.shift();
        rt.stack.push(job.label);
        job.run(rt);
        snap(-2, 1, `Event loop chạy <b>hết</b> hàng microtask: callback của Promise lên call stack và in <b>${rt.out.at(-1)}</b>. Callback của timer được đăng ký trước nhưng vẫn phải chờ.`, at('while (microtasks', 'run(microtasks.shift())'));
        rt.stack.pop();
      }
      if (rt.macro.length) {
        const job = rt.macro.shift();
        rt.stack.push(job.label);
        job.run(rt);
        snap(-2, 2, `Hàng microtask đã trống nên event loop lấy <b>một</b> macrotask: callback của timer lên call stack và in <b>${rt.out.at(-1)}</b>.`, at('if (macrotasks', 'run(macrotasks.shift())'));
        rt.stack.pop();
      }
    }
    if (rt.out.join() !== '1,4,3,2') throw new Error('event-loop demo: unexpected order ' + rt.out.join());
    snap(-2, -1, `Kết quả: <b>${rt.out.join(', ')}</b>. Quy tắc: code đồng bộ chạy hết trước, rồi tới toàn bộ microtask (callback của Promise, phần code sau <code>await</code>), sau đó mới tới macrotask, mỗi lượt một cái (timer, sự kiện).`, at('run(script)', 'while (microtasks', 'if (macrotasks'));
    return { title: 'Event loop: vì sao in ra 1, 4, 3, 2', height: 280, lang: 'Pseudo code', code, steps };
  })());

  // ---------------------------------------------------------------- cache-aside
  Demo.register('cache-aside', (() => {
    const TTL = '10 phút';
    const db = { banks: 39, selects: 0 };
    const cache = new Map();
    const steps = [];
    const code = `// redis: an ioredis client, db: a mysql2/promise pool
const TTL = 600; // seconds = 10 minutes

async function getBanks() {
  const cached = await redis.get('banks');
  if (cached !== null) return JSON.parse(cached); // cache hit
  // cache miss: read the database, then fill the cache
  const [banks] = await db.query('SELECT * FROM banks');
  await redis.set('banks', JSON.stringify(banks), 'EX', TTL);
  return banks;
}

async function addBank(name) {
  await db.query(
    'INSERT INTO banks (name) VALUES (?)', [name]);
  await redis.del('banks'); // the next read is a cache miss
}`;
    const at = lineFinder(code);

    // arrows: [store, slot, back, label, cls]. Each store has two arrow slots; `back` draws a dashed reply to the API.
    // mark: { cache, db } are the classes of the two stores, line is the code the step executes.
    function shot(title, arrows, caption, mark = {}) {
      const cached = cache.get('banks');
      const stale = cached !== undefined && cached !== db.banks;
      const cacheCls = stale ? 'bad' : mark.cache || '';
      let svg = D.text(320, 16, title, 'bold') + D.box(12, 34, 130, 212, 'API')
        + D.box(396, 34, 232, 84, '', cacheCls) + D.text(512, 52, 'Cache (Redis)', 'bold')
        + (cached === undefined
          ? small(512, 86, 'chưa có khoá banks', 'dim')
          : D.text(512, 76, `banks: ${cached} ngân hàng`, cacheCls) + small(512, 98, stale ? 'bản cũ: database đã khác' : `tự hết hạn sau ${TTL}`, cacheCls))
        + D.box(396, 162, 232, 84, '', mark.db || '') + D.text(512, 180, 'Database', 'bold')
        + D.text(512, 204, `bảng banks: ${db.banks} dòng`) + small(512, 226, `số lần bị hỏi (SELECT): ${db.selects}`);
      for (const [store, slot, back, label, cls] of arrows) {
        const y = (store === 'cache' ? 60 : 188) + slot * 34;
        svg += back ? D.arrow(392, y, 146, y, (cls + ' dash').trim(), label) : D.arrow(146, y, 392, y, cls, label);
      }
      steps.push({ svg, caption, line: mark.line });
    }

    shot('Màn hình chọn ngân hàng gọi GET /banks', [],
      `Danh sách ngân hàng liên kết được đọc vài chục lần mỗi giây nhưng cả tuần mới đổi một lần, nên đáng lưu vào cache (bộ nhớ tạm, đọc nhanh hơn database). Với cache-aside, chính API tự đọc và ghi cả cache lẫn database. Lúc đầu cache chưa có gì.`);
    shot('Lần đọc 1', [['cache', 0, false, 'GET banks', 'hi'], ['cache', 1, true, 'không có (cache miss)', 'bad']],
      'Lần đọc 1: API hỏi cache trước. Cache chưa có khoá (key) <code>banks</code>: trường hợp này gọi là <b>cache miss</b>.', { line: at('redis.get') });
    db.selects++;
    const fresh = db.banks;
    shot('Lần đọc 1', [['cache', 0, false, 'GET banks', 'dim'], ['cache', 1, true, 'không có (cache miss)', 'dim'], ['db', 0, false, 'SELECT * FROM banks', 'hi'], ['db', 1, true, `${fresh} ngân hàng`, 'hi']],
      `Vì cache miss, API phải hỏi database, nơi giữ dữ liệu gốc, và nhận về ${fresh} ngân hàng. Đường này chậm hơn đọc cache.`, { db: 'hi', line: at('SELECT * FROM banks') });
    cache.set('banks', fresh);
    shot('Lần đọc 1', [['cache', 0, false, `SET banks, TTL ${TTL}`, 'hi']],
      `Trước khi trả lời, API ghi kết quả vào cache kèm thời hạn (TTL) ${TTL}. Hết hạn thì khoá tự bị xoá, nên dữ liệu trong cache không thể cũ mãi.`, { cache: 'hi', line: at('redis.set') });
    shot('Lần đọc 2', [['cache', 0, false, 'GET banks', 'ok'], ['cache', 1, true, `${cache.get('banks')} ngân hàng (cache hit)`, 'ok']],
      `Lần đọc 2: cache đã có khoá <code>banks</code>, gọi là <b>cache hit</b>. API trả lời ngay từ bộ nhớ, không phải hỏi database: bộ đếm số lần database bị hỏi vẫn là ${db.selects}.`, { cache: 'ok', db: 'dim', line: at('redis.get', 'cache hit') });
    db.banks++;
    shot('Quản trị viên thêm một ngân hàng', [['db', 0, false, 'INSERT INTO banks ...', 'hi']],
      `Quản trị viên thêm một ngân hàng: database có ${db.banks} dòng, nhưng cache vẫn giữ bản cũ ${cache.get('banks')} ngân hàng. Request nào đọc lúc này sẽ nhận dữ liệu cũ.`, { db: 'hi', line: at.in('function addBank', 'await db.query(', 'INSERT INTO banks') });
    cache.delete('banks');
    shot('Quản trị viên thêm một ngân hàng', [['cache', 0, false, 'DEL banks', 'hi']],
      'Vì vậy ngay sau khi ghi database, API <b>xoá khoá</b> <code>banks</code> trong cache. Cache lại trống, nên không request nào còn đọc được bản cũ.', { line: at('redis.del') });
    db.selects++;
    cache.set('banks', db.banks);
    shot('Lần đọc 3', [['cache', 0, false, '1. GET banks: miss', ''], ['db', 0, false, '2. SELECT * FROM banks', ''], ['db', 1, true, `${db.banks} ngân hàng`, ''], ['cache', 1, false, `3. SET banks, TTL ${TTL}`, 'ok']],
      `Lần đọc 3 gặp cache miss, nên API hỏi database và nạp vào cache bản mới ${db.banks} ngân hàng. Quy tắc: đọc cache trước; miss thì đọc database rồi ghi vào cache kèm TTL; dữ liệu đổi thì xoá khoá.`, { cache: 'ok', line: at('redis.get', 'SELECT * FROM banks', 'redis.set') });
    return { title: 'Cache-aside: miss, hit, rồi xoá khoá khi dữ liệu đổi', height: 258, lang: 'JavaScript', code, steps };
  })());

  // ---------------------------------------------------------------- message-queue
  Demo.register('message-queue', (() => {
    const consumers = ['Thông báo đẩy', 'Email', 'Điểm thưởng'].map((name) => ({ name, up: true, queue: [], done: [] }));
    const publish = (tx) => consumers.forEach((c) => c.queue.push(tx));   // every consumer gets its own copy
    const work = () => consumers.forEach((c) => { if (c.up) c.done.push(...c.queue.splice(0)); });
    const steps = [];
    const code = `// Producer: the transfer API
app.post('/transfers', async (req, res) => {
  const tx = await saveTransfer(req.body);
  await queue.publish('transfer.done', { id: tx.id });
  res.status(201).json(tx); // respond now, do not wait
});

// Consumer: the reward-points service
const SQL = 'INSERT INTO reward_points'
  + ' (transaction_id, points) VALUES (?, 10)';
queue.subscribe('transfer.done', async (msg) => {
  try {
    await db.query(SQL, [msg.body.id]);
  } catch (err) { // MySQL: transaction_id already there
    if (err.code !== 'ER_DUP_ENTRY') throw err;
  }
  msg.ack(); // not acknowledged = delivered again later
});`;
    const at = lineFinder(code);

    function fanOut(apiNote, fresh, caption, marked) {
      let svg = small(293, 20, 'Hàng chờ riêng của từng consumer', 'bold') + small(505, 20, 'Consumer', 'bold')
        + mono(77, 106, 'POST /transfers', 'small') + node(12, 122, 130, 60, 'API', 'chuyển tiền') + small(77, 198, apiNote, 'ok bold');
      consumers.forEach((c, i) => {
        const y = 76 + i * 80;
        const cls = !c.up ? 'bad' : c.done.length && !c.queue.length ? 'ok' : '';
        svg += D.arrow(142, 152, 204, y, fresh.length ? 'hi' : '') + D.box(208, y - 22, 170, 44, '', 'dim dash');
        c.queue.forEach((tx, k) => { svg += D.box(322 - k * 52, y - 14, 46, 28, tx, fresh.includes(tx) ? 'hi' : ''); });
        svg += D.arrow(378, y, 426, y, c.up ? '' : 'dim') + node(430, y - 22, 150, 44, c.name, c.up ? '' : 'đang sập', cls)
          + small(505, y + 35, c.done.length ? `đã xử lý: ${c.done.join(', ')}` : 'chưa xử lý tin nào', cls === 'ok' ? 'ok' : '');
      });
      steps.push({ svg, caption, line: marked });
    }

    fanOut('', [], 'Chuyển tiền xong còn ba việc chậm: gửi thông báo đẩy, gửi email, cộng điểm thưởng. Nếu API tự làm cả ba, người dùng phải chờ cả ba việc xong, và chỉ cần một dịch vụ sập là lệnh chuyển tiền lỗi theo.');
    publish(991);
    fanOut('991: trả lời ngay', [991], 'API chỉ ghi giao dịch 991, gửi một tin (message) vào queue rồi <b>trả lời ngay</b>. Tin được chép vào hàng chờ riêng của từng consumer (dịch vụ nhận tin để xử lý), mỗi bên một bản: đây là kiểu publish/subscribe. Nếu ba consumer đọc chung một hàng chờ thì mỗi tin chỉ tới một bên.', at('saveTransfer', 'queue.publish', 'res.status'));
    work();
    fanOut('991: trả lời ngay', [], 'Mỗi consumer tự lấy bản của mình và xử lý sau, theo tốc độ riêng. Người dùng thì đã nhận kết quả chuyển tiền từ bước trước.', at('queue.subscribe'));
    consumers[1].up = false;
    publish(992);
    publish(993);
    work();
    const waiting = consumers[1].queue.length;
    fanOut('992, 993: vẫn trả lời', [992, 993], `Dịch vụ email sập. Giao dịch 992 và 993 vẫn chạy bình thường: hai consumer kia xử lý như cũ, còn ${waiting} tin dành cho email thì <b>nằm chờ</b> trong hàng chờ.`, at('queue.publish', 'res.status'));
    consumers[1].up = true;
    work();
    fanOut('', [], `Dịch vụ email chạy lại và xử lý nốt ${waiting} tin đang chờ: không mất email nào. Queue tách rời các dịch vụ, nên dịch vụ này sập không kéo sập dịch vụ kia.`, at('queue.subscribe'));

    // Second part: at-least-once delivery against a unique constraint.
    const POINTS = 10;
    const table = new Map();   // transaction_id -> points; the Map key plays the unique constraint
    const insert = (tx, points) => (table.has(tx) ? 0 : (table.set(tx, points), 1));   // rows written
    const pending = [991, 991];
    function zoom(result, caption, marked) {
      const total = [...table.values()].reduce((sum, p) => sum + p, 0);
      let svg = D.text(320, 18, 'Tin 991 bị giao hai lần cho consumer điểm thưởng', 'bold')
        + D.box(24, 84, 170, 44, '', 'dim dash') + small(109, 142, pending.length ? `${pending.length} bản đang chờ` : 'hàng chờ trống');
      pending.forEach((tx, k) => { svg += D.box(138 - k * 52, 92, 46, 28, tx, pending.length === 2 && k === 1 ? 'bad' : ''); });
      svg += D.arrow(194, 106, 232, 106) + D.box(236, 84, 150, 44, 'Điểm thưởng') + D.arrow(386, 106, 424, 106, result ? result.cls : '')
        + small(628, 46, 'Bảng reward_points, unique trên transaction_id', 'right')
        + D.box(428, 58, 124, 26, '', 'dim') + mono(490, 71, 'transaction_id') + D.box(556, 58, 72, 26, '', 'dim') + mono(592, 71, 'points');
      if (table.size === 0) svg += small(528, 106, 'chưa có dòng nào', 'dim');
      [...table].forEach(([tx, points], r) => { svg += D.box(428, 92 + r * 32, 124, 28, tx, 'ok') + D.box(556, 92 + r * 32, 72, 28, `+${points}`, 'ok'); });
      if (result) {
        svg += mono(320, 172, `INSERT INTO reward_points (transaction_id, points) VALUES (${result.tx}, ${POINTS})`)
          + D.text(320, 198, result.text, result.cls);
      }
      svg += D.box(170, 226, 300, 40, `Điểm thưởng của người dùng: ${total}`, total === POINTS ? 'ok' : '');
      steps.push({ svg, caption, line: marked });
    }
    zoom(null, 'Đa số queue chỉ bảo đảm giao mỗi tin <b>ít nhất một lần</b>: nếu consumer xử lý xong mà lời xác nhận bị mất thì queue giao lại tin đó. Trong ví dụ này, tin 991 tới consumer điểm thưởng hai lần.', at('msg.ack()'));
    let tx = pending.shift();
    let written = insert(tx, POINTS);
    zoom({ tx, cls: 'ok', text: `${written} dòng được thêm: cộng ${POINTS} điểm` },
      `Lần giao thứ nhất: consumer ghi ${written} dòng vào bảng điểm thưởng, người dùng được cộng ${POINTS} điểm. Bảng có ràng buộc unique trên <code>transaction_id</code>: không được có hai dòng trùng <code>transaction_id</code>.`, at('await db.query'));
    tx = pending.shift();
    written = insert(tx, POINTS);
    zoom({ tx, cls: 'bad', text: `Trùng transaction_id: database từ chối, ${written} dòng được thêm` },
      `Lần giao thứ hai: trùng <code>transaction_id</code> nên database từ chối. Lần ghi này không đổi gì, tổng vẫn là ${[...table.values()][0]} điểm. Quy tắc: tin có thể tới hai lần, nên consumer phải idempotent, tức xử lý một tin nhiều lần vẫn cho kết quả như xử lý một lần.`, at('await db.query', 'catch (err)', 'ER_DUP_ENTRY'));
    return { title: 'Message queue: trả lời ngay, xử lý sau, chịu được tin lặp', height: 290, lang: 'JavaScript', code, steps };
  })());

  // ---------------------------------------------------------------- token-bucket
  Demo.register('token-bucket', (() => {
    const CAPACITY = 10;
    const RATE = 1;   // tokens added per second
    const END = 15;
    let level = CAPACITY;
    let now = 0;
    let passed = 0;
    let rejected = 0;
    const history = [[0, level]];
    const steps = [];
    // The same arithmetic as wait() and hit() below, written the way a server does it: no timer, refill on arrival.
    const code = `const CAPACITY = 10; // the bucket holds at most 10 tokens
const RATE = 1; // tokens added per second
let tokens = CAPACITY; // the bucket starts full
let last = Date.now();

// One bucket here; real code keeps one per user or IP
function rateLimit(req, res, next) {
  const now = Date.now();
  // refill for the time passed since the last request
  const elapsed = (now - last) / 1000; // in seconds
  tokens = Math.min(CAPACITY, tokens + elapsed * RATE);
  last = now;
  if (tokens < 1) return res.status(429).end(); // empty
  tokens -= 1; // this request pays one token
  next();
}`;
    const at = lineFinder(code);
    const wait = (seconds) => {
      for (let i = 0; i < seconds; i++) { now++; level = Math.min(CAPACITY, level + RATE); history.push([now, level]); }
    };
    const hit = (count) => {
      const codes = [];
      for (let i = 0; i < count; i++) {
        if (level >= 1) { level--; passed++; codes.push(200); } else { rejected++; codes.push(429); }
      }
      history.push([now, level]);
      return codes;
    };
    const px = (t) => 216 + t * 26;
    const py = (v) => 246 - v * 6;

    function shot(codes, caption, marked) {
      let svg = D.pointer(90, 58, `+${RATE} token mỗi giây`, '', 'down') + '<polyline class="d-line" points="34,58 34,248 146,248 146,58"/>';
      for (let i = 0; i < CAPACITY; i++) svg += D.box(40, 64 + (CAPACITY - 1 - i) * 18, 100, 16, '', i < level ? 'ok' : 'dim dash');   // slot 0 is the bottom
      svg += D.text(90, 264, `${level}/${CAPACITY} token`, level === 0 ? 'bold bad' : 'bold')
        + D.text(200, 20, `Giây thứ ${now}`, 'bold left')
        + small(200, 44, codes.length ? `${codes.length} request vừa tới, mỗi request cần 1 token` : 'Không có request nào tới', 'left');
      codes.forEach((code, i) => { svg += D.box(200 + i * 38, 56, 34, 30, code, code === 200 ? 'small ok' : 'small bad'); });
      svg += D.text(200, 110, `Đã cho qua: ${passed}`, 'left ok') + D.text(400, 110, `Đã trả 429: ${rejected}`, rejected ? 'left bad' : 'left');
      // Bucket level over time, drawn as steps because the refill is one whole token per second.
      const points = [];
      history.forEach(([t, v], i) => {
        if (i && history[i - 1][0] !== t) points.push(`${px(t)},${py(history[i - 1][1])}`);
        points.push(`${px(t)},${py(v)}`);
      });
      svg += small(200, 152, 'Mức token theo thời gian', 'left bold')
        + line(px(0), py(CAPACITY), px(END), py(CAPACITY), 'dim dash') + line(px(0), py(0), px(END), py(0), 'dim')
        + small(208, py(CAPACITY), CAPACITY, 'right') + small(208, py(0), 0, 'right');
      for (let t = 0; t <= END; t += 5) svg += line(px(t), py(0), px(t), py(0) + 5, 'dim') + small(px(t), py(0) + 16, `${t} s`);
      svg += `<polyline class="d-line hi" points="${points.join(' ')}"/><circle class="d-head hi" cx="${px(now)}" cy="${py(level)}" r="4"/>`;
      steps.push({ svg, caption, line: marked });
    }

    shot([], `Rate limiting (giới hạn tốc độ gửi request) bằng token bucket: một cái thùng chứa tối đa ${CAPACITY} token, lúc đầu đang đầy, và mỗi giây được thêm ${RATE} token. Mỗi request phải lấy 1 token mới được đi qua.`, at('const CAPACITY', 'const RATE', 'let tokens'));
    let codes = hit(7);
    shot(codes, `Một loạt ${codes.length} request tới cùng lúc. Thùng còn đủ token nên cả ${codes.length} đều qua, còn lại ${level} token. Thùng đầy cho phép gửi <b>dồn</b> nhiều request trong chốc lát.`, at('tokens -= 1', 'next();'));
    let before = level;
    codes = hit(5);
    shot(codes, `Thêm ${codes.length} request nữa tới trong cùng giây đó: ${before} request lấy ${before} token cuối, ${codes.length - before} request tới sau gặp thùng rỗng nên bị từ chối với mã <code>429 Too Many Requests</code>.`, at('status(429)', 'tokens -= 1'));
    wait(1);
    before = level;
    codes = hit(3);
    shot(codes, `Sang giây thứ ${now}, thùng được thêm đúng ${RATE} token. Có ${codes.length} request tới: ${before} request qua, ${codes.length - before} request nhận 429. Khi thùng đã cạn, tốc độ cho qua bị ép về ${RATE} request mỗi giây.`, at('const elapsed', 'Math.min', 'status(429)', 'tokens -= 1'));
    wait(4);
    shot([], `Client ngừng gửi trong 4 giây. Mỗi giây thùng được thêm ${RATE} token nên lên ${level} token: client dần có lại quyền gửi dồn.`, at('const elapsed', 'Math.min'));
    before = level;
    codes = hit(2);
    shot(codes, `Ở giây thứ ${now} có ${codes.length} request tới: cả hai đều qua vì thùng đang có ${before} token, sau đó thùng còn ${level} token.`, at('tokens -= 1', 'next();'));
    before = level;
    wait(10);
    shot([], `Client nghỉ thêm 10 giây: ${before} + 10 = ${before + 10}, nhưng thùng chỉ chứa được ${CAPACITY} token nên phần thừa bị bỏ. Quy tắc: gửi dồn được tối đa ${CAPACITY} request một lúc, nhưng tính về lâu dài thì không quá ${RATE} request mỗi giây.`, at('Math.min'));
    return { title: 'Token bucket: thùng 10 token, mỗi giây thêm 1', height: 280, lang: 'JavaScript', code, steps };
  })());

  // ---------------------------------------------------------------- race-condition
  Demo.register('race-condition', (() => {
    const SQL = 'UPDATE vouchers SET remaining = remaining - 1 WHERE id = 9 AND remaining > 0';
    const START = 1;
    const voucher = { remaining: START };
    const seen = {};
    const steps = [];
    const code = `// db: a mysql2/promise pool
// Way 1 (wrong): read, check in code, then write
async function useVoucherUnsafe() {
  const [rows] = await db.query(
    'SELECT remaining FROM vouchers WHERE id = 9');
  const remaining = rows[0].remaining;
  if (remaining <= 0) return 'sold out';
  await db.query('UPDATE vouchers SET remaining = ?' +
    ' WHERE id = 9', [remaining - 1]);
  return 'used';
}

// Way 2 (right): the database checks and subtracts at once
async function useVoucher() {
  const [result] = await db.query(
    'UPDATE vouchers SET remaining = remaining - 1' +
    ' WHERE id = 9 AND remaining > 0');
  if (result.affectedRows === 0) return 'sold out';
  return 'used';
}`;
    const at = lineFinder(code);
    const select = at('const [rows]', 'SELECT remaining', 'const remaining');
    const checkWrite = at.in('function useVoucherUnsafe', 'if (remaining <= 0)', 'SET remaining = ?', '[remaining - 1]', "return 'used'");
    const update = at('const [result]', 'remaining = remaining - 1', 'AND remaining > 0');
    let rows = [];
    let used = 0;
    let frame = {};
    const push = (marked, caption, more = {}) => steps.push({ caption, line: marked, svg: timeline({ left: 'Request A', right: 'Request B', shared: 'remaining', start: START, rows, ...frame, ...more }) });

    // Way 1: read, decide in application code, then write.
    const read = (side) => {
      seen[side] = voucher.remaining;
      rows.push({ [side]: { code: 'SELECT remaining', note: `đọc được: còn ${seen[side]} lượt` }, value: voucher.remaining, from: side, read: true });
    };
    const checkThenWrite = (side) => {
      if (seen[side] <= 0) return;
      voucher.remaining = seen[side] - 1;
      used++;
      rows.push({ [side]: { code: `UPDATE … SET remaining = ${voucher.remaining}`, note: `${seen[side]} > 0 nên cho dùng mã`, cls: used > START ? 'bad' : '' }, value: voucher.remaining, from: side });
    };
    frame = { title: 'Cách 1: đọc, kiểm tra trong code, rồi mới ghi' };
    push([], `Mã giảm giá còn đúng ${START} lượt (<code>remaining = ${START}</code>). Hai người bấm dùng gần như cùng lúc, nên hai request A và B chạy song song. Thời gian chạy từ trên xuống.`);
    read('l');
    push(select, `A đọc <code>remaining</code> và thấy còn ${seen.l} lượt. A chưa kịp ghi gì.`);
    read('r');
    push(select, `Ngay lúc đó B cũng đọc. A chưa trừ nên B <b>cũng thấy còn ${seen.r}</b>. Từ đây cả hai request cùng dựa vào một con số sắp không còn đúng.`);
    checkThenWrite('l');
    push(checkWrite, `A kiểm tra ${seen.l} &gt; 0, cho dùng mã và ghi <code>remaining = ${voucher.remaining}</code>.`);
    checkThenWrite('r');
    push(checkWrite, `B kiểm tra con số <b>đã đọc từ trước</b> (${seen.r} &gt; 0), nên cũng cho dùng mã và ghi ${voucher.remaining}. Mã còn ${START} lượt mà được dùng ${used} lần. Đó là race condition: giữa bước kiểm tra và bước ghi của một request, request khác đã đổi dữ liệu.`,
      { footer: `Mã còn ${START} lượt nhưng đã được dùng ${used} lần`, footerCls: 'bad' });

    // Way 2: one conditional UPDATE; the database runs the two statements one after the other.
    voucher.remaining = START;
    rows = [];
    used = 0;
    const conditionalUpdate = (side) => {
      const changed = voucher.remaining > 0 ? 1 : 0;
      voucher.remaining -= changed;
      used += changed;
      rows.push({ [side]: { code: 'UPDATE … WHERE remaining > 0', note: changed ? `${changed} dòng bị đổi: cho dùng mã` : `${changed} dòng bị đổi: báo hết lượt`, cls: changed ? 'ok' : 'bad' }, value: voucher.remaining, from: side });
      return changed;
    };
    frame = { title: 'Cách 2: database kiểm tra và trừ trong một câu lệnh', extra: D.box(12, 216, 616, 34, '', 'hi') + mono(320, 233, SQL) };
    push(update.slice(1), 'Cách sửa: gộp kiểm tra và trừ vào <b>một</b> câu <code>UPDATE</code> có điều kiện. Database khoá dòng trong lúc cập nhật, nên hai câu lệnh phải chạy lần lượt, không xen vào nhau được.');
    let changed = conditionalUpdate('l');
    push([...update, ...at.in('function useVoucher()', "return 'used'")], `Câu lệnh của A chạy trước: điều kiện <code>remaining &gt; 0</code> đúng, <b>${changed} dòng</b> bị đổi, <code>remaining</code> về ${voucher.remaining}. A cho dùng mã.`);
    changed = conditionalUpdate('r');
    push([...update, ...at('affectedRows === 0')], `Câu lệnh của B chạy sau và thấy <code>remaining = ${voucher.remaining}</code>: điều kiện sai, <b>${changed} dòng</b> bị đổi, B báo hết lượt. Quy tắc: không tách kiểm tra và ghi thành hai bước; để database vừa kiểm tra vừa ghi trong một câu lệnh.`,
      { footer: `Mã được dùng đúng ${used} lần`, footerCls: 'ok' });
    return { title: 'Race condition: hai request cùng dùng một mã giảm giá', height: 320, lang: 'JavaScript', code, steps };
  })());

  // ---------------------------------------------------------------- scale-out
  Demo.register('scale-out', (() => {
    const SMALL = 1000;   // requests per second one small machine can serve
    const BIG = 2000;
    const steps = [];
    const code = `servers = [api1]                    // 1,000 req/s
// Vertical scaling: swap it for a bigger machine
servers = [biggest]                 // 2,000 req/s: ceiling
// Horizontal scaling: more machines, a load balancer
servers = [api1, api2, api3, api4]  // 4 x 1,000 req/s
next = 0
function pickServer() {             // round robin
  server = servers[next]
  next = (next + 1) % servers.length
  return server
}

// Session, in the code of every API server
user = memory[sessionId]            // this machine only
user = redis.get(sessionId)         // shared by all machines

// Database
db = primary                        // one database for all
db = isWrite(sql) ? primary : pickReplica()`;
    const at = lineFinder(code);
    const percent = (load, capacity) => Math.round(load / capacity * 100);
    const bar = (x, y, w, h, ratio, cls) => `<rect class="d-cell" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`
      + `<rect class="d-cell solid ${cls}" x="${x}" y="${y}" width="${Math.round(w * Math.min(1, ratio))}" height="${h}" rx="3"/>`;
    const users = (load) => node(12, 118, 108, 64, 'Người dùng', `${fmt(load)} req/giây`);
    const database = (cls = '', sub = '') => node(470, 124, 158, 52, 'Database', sub, cls);

    const headline = (text) => D.text(12, 28, text, 'bold left');
    function single(head, load, capacity, name, big) {
      const [x, y, w, h] = big ? [226, 76, 198, 148] : [240, 106, 170, 88];
      const cls = load > capacity ? 'bad' : 'ok';
      const ceiling = load > capacity ? 'bad' : '';
      return headline(head) + users(load) + D.arrow(120, 150, x - 4, 150)
        + (big ? line(196, 64, 454, 64, (ceiling + ' dash').trim()) + small(325, 50, 'trần: không có máy nào lớn hơn', ceiling) : '')
        + D.box(x, y, w, h, '', cls) + D.text(x + w / 2, 128, `${name}: ${percent(load, capacity)}%`, 'bold ' + cls)
        + small(x + w / 2, 150, `${fmt(load)} / ${fmt(capacity)} req/giây`) + bar(x + 14, 164, w - 28, 10, load / capacity, cls)
        + D.arrow(x + w, 150, 466, 150) + database();
    }

    function cluster(head, load, count, { notes = {}, hot = [], redis = false, db = 'one' } = {}) {
      const each = load / count;
      let svg = headline(head) + users(load) + D.arrow(120, 150, 152, 150) + D.box(156, 118, 84, 64) + D.text(198, 141, 'Load') + D.text(198, 159, 'balancer')
        + D.box(276, 22, 158, 250, '', 'dash') + small(355, 36, `${count} máy × ${fmt(SMALL)} req/giây`);
      for (let i = 0; i < count; i++) {
        const y = 50 + i * 54;
        const cls = notes[i] ? notes[i].cls : each > SMALL ? 'bad' : 'ok';
        svg += D.arrow(240, 150, 284, y + 22, hot.includes(i) ? 'hi' : '') + D.box(288, y, 134, 44, '', cls)
          + (notes[i]
            ? D.text(355, y + 14, `Máy ${i + 1}`, cls) + small(355, y + 31, notes[i].text, cls)
            : D.text(355, y + 14, `Máy ${i + 1}: ${percent(each, SMALL)}%`, cls) + bar(300, y + 27, 110, 8, each / SMALL, cls));
      }
      if (redis) svg += D.arrow(434, 50, 466, 50, 'ok') + node(470, 24, 158, 52, 'Redis', 'session dùng chung', 'ok');
      if (db === 'one') svg += D.arrow(434, 150, 466, 150) + database();
      if (db === 'hot') svg += D.arrow(434, 150, 466, 150, 'bad') + database('bad', `quá tải: ${count} máy cùng hỏi`);
      if (db === 'replicas') {
        svg += D.arrow(434, 127, 466, 127, '', 'ghi') + node(470, 104, 158, 46, 'DB chính', 'nhận lệnh ghi')
          + D.arrow(507, 150, 507, 187, 'dash') + D.arrow(591, 150, 591, 187, 'dash') + small(549, 168, 'sao chép')
          + D.arrow(434, 213, 466, 213, 'ok', 'đọc');
        [470, 554].forEach((x, i) => { svg += D.box(x, 190, 74, 46, '', 'ok') + small(x + 37, 205, `Replica ${i + 1}`, 'bold ok') + small(x + 37, 222, 'chỉ đọc', 'ok'); });
      }
      return svg;
    }
    const push = (svg, caption, marked) => steps.push({ svg, caption, line: marked });

    push(single('Ngày thường', 600, SMALL, '1 máy API'),
      `Ngày thường: 600 request mỗi giây đổ vào một máy chạy API, máy này chịu được ${fmt(SMALL)}. Máy chỉ mới dùng ${percent(600, SMALL)}% sức, mọi thứ ổn.`, at('[api1] '));
    push(single('Ngày khuyến mãi', 1500, SMALL, '1 máy API'),
      `Ngày khuyến mãi, tải tăng lên ${fmt(1500)} request mỗi giây, bằng ${percent(1500, SMALL)}% sức của máy. Request phải xếp hàng chờ, phản hồi chậm dần rồi timeout (quá thời gian chờ).`, at('[api1] '));
    push(single('Chiều dọc: máy mạnh hơn', 1500, BIG, 'Máy lớn nhất', true),
      `<b>Mở rộng chiều dọc:</b> đổi sang một máy mạnh hơn, chịu được ${fmt(BIG)}, tải còn ${percent(1500, BIG)}%. Cách này làm nhanh, không phải sửa code. Nhưng giả sử đây đã là máy lớn nhất mua được.`, at('[biggest]'));
    push(single('Chiều dọc: đụng trần', 3000, BIG, 'Máy lớn nhất', true),
      `Tải tăng tiếp lên ${fmt(3000)}: máy lại quá tải (${percent(3000, BIG)}%) mà không còn máy nào lớn hơn để đổi. Mở rộng chiều dọc có <b>trần</b>. Hơn nữa hệ thống chỉ có máy duy nhất này, máy hỏng là cả hệ thống ngừng.`, at('[biggest]'));
    push(cluster('Chiều ngang: thêm máy', 3000, 4),
      `<b>Mở rộng chiều ngang:</b> đặt 4 máy nhỏ sau một load balancer (bộ cân bằng tải), thành phần chia đều request cho các máy. Mỗi máy nhận ${3000 / 4} (${percent(3000 / 4, SMALL)}%). Cần thêm sức thì thêm máy, hết cao điểm thì bớt máy đi.`, at('[api1, api2', 'server = servers[next]', 'next = (next + 1)', 'return server'));
    push(cluster('Session nằm trong máy?', 3000, 4, { hot: [0, 2], notes: { 0: { text: 'giữ session của An', cls: 'ok' }, 2: { text: 'An là ai?', cls: 'bad' } } }),
      'Điều kiện để chia request như vậy: ứng dụng không được giữ trạng thái (như session đăng nhập) trong bộ nhớ của riêng từng máy. Ví dụ An đăng nhập ở Máy 1, request kế tiếp của An bị chia sang Máy 3, mà Máy 3 không có session của An.', at('memory[sessionId]'));
    push(cluster('Session ra kho dùng chung', 3000, 4, { hot: [0, 2], redis: true }),
      'Cách sửa: đưa session ra một kho dùng chung (Redis hoặc database). Máy nào cũng đọc được session nên máy nào cũng phục vụ được An. Các máy trở thành <b>stateless</b> (không giữ trạng thái riêng): một máy hỏng thì các máy còn lại vẫn chạy.', at('redis.get(sessionId)'));
    push(cluster('Nút thắt mới: database', 3000, 4, { redis: true, db: 'hot' }),
      'Giờ nút thắt (bottleneck) chuyển sang database: 4 máy API cùng dồn truy vấn vào một database duy nhất, và thêm máy API không giúp gì cho database.', at('db = primary'));
    push(cluster('Database: thêm replica', 3000, 4, { redis: true, db: 'replicas' }),
      'Thêm các bản sao chỉ đọc của database (replica): lệnh ghi đi vào database chính, lệnh đọc chia cho các replica. Quy tắc: chiều dọc làm nhanh nhưng có trần; chiều ngang cần ứng dụng stateless; khi tải ghi quá lớn thì tính tới sharding (chia dữ liệu ra nhiều database).', at('isWrite(sql)'));
    return { title: 'Mở rộng hệ thống: chiều dọc, chiều ngang, rồi tới database', height: 284, lang: 'Pseudo code', code, steps };
  })());

  // ---------------------------------------------------------------- process-thread
  Demo.register('process-thread', (() => {
    const steps = [];
    const code = `counter = 0              // shared by every thread

// No lock: both threads run this
function increment() {
  tmp = counter          // read (tmp is private to a thread)
  tmp = tmp + 1          // add
  counter = tmp          // write
}

// With a mutex: one thread at a time
function safeIncrement() {
  mutex.lock()           // waits while another thread has it
  tmp = counter
  tmp = tmp + 1
  counter = tmp
  mutex.unlock()
}`;
    const at = lineFinder(code);
    const locked = at.in('function safeIncrement', 'tmp = counter', 'tmp = tmp + 1', 'counter = tmp');
    const proc = (x, w, title) => D.box(x, 44, w, 204, '', 'dash') + D.text(x + w / 2, 62, title, 'bold');
    const memory = (x, title, value, cls) => D.box(x, 162, 200, 64, '', cls) + small(x + 100, 180, title, cls) + mono(x + 100, 204, value, 'bold');

    steps.push({
      svg: D.text(320, 18, 'Hai process: mỗi bên một vùng nhớ riêng', 'bold')
        + proc(24, 270, 'Process A: ứng dụng ví') + D.box(59, 84, 200, 36, 'Thread') + D.arrow(159, 120, 159, 159, 'ok') + memory(59, 'Bộ nhớ riêng của A', 'balance = 500000', 'ok')
        + proc(346, 270, 'Process B: trình duyệt') + D.box(381, 84, 200, 36, 'Thread') + D.arrow(481, 120, 481, 159, 'ok') + memory(381, 'Bộ nhớ riêng của B', 'tabs = 12', 'ok')
        + D.arrow(381, 112, 263, 172, 'bad dash')
        + D.text(320, 280, 'Hệ điều hành chặn: B không đọc được bộ nhớ của A', 'bad'),
      caption: 'Process là một chương trình đang chạy, có vùng nhớ riêng. Hệ điều hành ngăn process này đọc bộ nhớ của process kia, nên một process bị treo không kéo sập process còn lại.',
    });
    steps.push({
      svg: D.text(320, 18, 'Một process, hai thread: chung một vùng nhớ', 'bold')
        + proc(24, 592, 'Process: ứng dụng ví') + D.box(44, 84, 200, 36, 'Thread 1') + D.box(396, 84, 200, 36, 'Thread 2')
        + D.arrow(160, 120, 254, 159, 'hi') + D.arrow(480, 120, 386, 159, 'hi') + memory(220, 'Bộ nhớ dùng chung', 'counter = 0', 'hi')
        + D.text(320, 280, 'Cả hai thread cùng đọc và ghi được counter', 'hi'),
      caption: 'Thread là một luồng thực thi bên trong process. Hai thread của cùng một process <b>dùng chung bộ nhớ</b> (heap và biến toàn cục) nên trao đổi dữ liệu nhanh, nhưng cả hai cũng cùng sửa được biến <code>counter</code>. Chỉ stack, cùng các biến cục bộ như <code>tmp</code>, là mỗi thread có riêng.',
      line: at('counter = 0'),
    });

    const shared = { counter: 0 };
    const tmp = {};
    let rows = [];
    let frame = {};
    const push = (marked, caption, more = {}) => steps.push({ caption, line: marked, svg: timeline({ left: 'Thread 1', right: 'Thread 2', shared: 'counter', start: 0, rows, ...frame, ...more }) });

    // Without a lock: counter++ is read, add, write, and the scheduler may switch threads between any two of them.
    const read = (side) => {
      tmp[side] = shared.counter;
      rows.push({ [side]: { code: 'tmp = counter', note: `đọc được ${tmp[side]}` }, value: shared.counter, from: side, read: true });
    };
    const write = (side) => {
      const overwrites = shared.counter !== tmp[side];   // someone else wrote since this thread read
      shared.counter = tmp[side] + 1;
      rows.push({ [side]: { code: 'counter = tmp + 1', note: `ghi ${tmp[side]} + 1 = ${shared.counter}`, cls: overwrites ? 'bad' : '' }, value: shared.counter, from: side });
    };
    frame = { title: 'Không khoá: counter++ là ba bước đọc, cộng, ghi' };
    read('l');
    push(at.in('function increment', 'tmp = counter'), `Mỗi thread muốn tăng <code>counter</code> một lần, kết quả đúng phải là 2. Nhưng <code>counter++</code> gồm ba bước: đọc, cộng, ghi. Thread 1 vừa đọc được ${tmp.l}.`);
    read('r');
    push(at.in('function increment', 'tmp = counter'), `Hệ điều hành chuyển quyền chạy sang Thread 2 trước khi Thread 1 kịp ghi. Thread 2 cũng đọc được ${tmp.r}.`);
    write('l');
    push(at.in('function increment', 'tmp = tmp + 1', 'counter = tmp'), `Thread 1 chạy tiếp: cộng ${tmp.l} + 1 và ghi ${shared.counter} vào <code>counter</code>.`);
    write('r');
    push(at.in('function increment', 'tmp = tmp + 1', 'counter = tmp'), `Thread 2 vẫn giữ số ${tmp.r} đã đọc từ trước, nên cũng ghi ${tmp.r} + 1 = ${shared.counter}, đè lên kết quả của Thread 1. Tăng hai lần mà <code>counter</code> chỉ là ${shared.counter}: mất một lần cập nhật.`,
      { footer: `Tăng 2 lần nhưng counter = ${shared.counter}: mất một lần cập nhật`, footerCls: 'bad' });

    // With a mutex: only the owner may run the three steps.
    shared.counter = 0;
    rows = [];
    let owner = null;
    const lock = (side) => (owner === null ? ((owner = side), true) : false);
    const unlock = () => { owner = null; };
    const increment = (side, cls = '') => {
      if (owner !== side) throw new Error('process-thread demo: increment without the lock');
      const old = shared.counter;
      shared.counter = old + 1;
      rows.push({ [side]: { code: 'counter = counter + 1', note: `đọc ${old}, ghi ${shared.counter}`, cls }, value: shared.counter, from: side });
    };
    const lockNote = (got) => (got ? 'lấy được khoá' : 'khoá đang bận: phải chờ');
    frame = { title: 'Có mutex: mỗi lúc chỉ một thread được vào' };
    const first = lock('l');
    const second = lock('r');
    rows.push({ l: { code: 'lock()', note: lockNote(first) }, r: { code: 'lock()', note: lockNote(second), cls: second ? '' : 'bad' } });
    push(at('mutex.lock()'), 'Cách sửa: dùng mutex, một cái khoá mà mỗi lúc chỉ một thread giữ được. Thread nào muốn đụng vào <code>counter</code> phải giữ khoá trước. Thread 1 lấy được khoá; Thread 2 gọi <code>lock()</code> thì phải chờ.');
    increment('l');
    push(locked, `Thread 1 làm trọn cả ba bước đọc, cộng, ghi mà không bị xen ngang: <code>counter</code> = ${shared.counter}.`);
    unlock();
    rows.push({ l: { code: 'unlock()', note: 'nhả khoá' }, r: { code: 'lock()', note: 'tới lượt: ' + lockNote(lock('r')) } });
    increment('r', 'ok');
    unlock();
    push([...at('mutex.unlock()', 'mutex.lock()'), ...locked], `Thread 1 nhả khoá, Thread 2 mới được vào: đọc ${shared.counter - 1}, ghi ${shared.counter}. Quy tắc: các thread dùng chung bộ nhớ, nên đoạn code sửa dữ liệu dùng chung phải được bảo vệ bằng khoá, để mỗi lúc chỉ một thread chạy đoạn đó.`,
      { footer: `Tăng 2 lần, counter = ${shared.counter}: đúng`, footerCls: 'ok' });
    return { title: 'Process, thread và vì sao cần mutex', height: 320, lang: 'Pseudo code', code, steps };
  })());

  // ---------------------------------------------------------------- debounce-throttle
  Demo.register('debounce-throttle', (() => {
    const DEBOUNCE = 300;
    const THROTTLE = 200;
    const END = 1500;
    const keys = 'nguyenvu';
    const events = [0, 100, 200, 300, 400, 500, 1000, 1100];
    // Debounce: every event restarts the timer, so only an event followed by DEBOUNCE ms of silence leads to a call.
    const debounced = events.filter((t, i) => i === events.length - 1 || events[i + 1] - t > DEBOUNCE).map((t) => t + DEBOUNCE);
    // Throttle (leading edge): call at once, then ignore every event for THROTTLE ms.
    let lastCall = -Infinity;
    const throttled = events.filter((t) => (t - lastCall >= THROTTLE ? ((lastCall = t), true) : false));
    const px = (t) => 142 + t * 0.305;
    const steps = [];
    const code = `function debounce(fn, wait) { // here wait = 300
  let timer;
  return function (...args) {
    clearTimeout(timer); // each event restarts the countdown
    timer = setTimeout(() => {
      fn.apply(this, args); // after wait ms without an event
    }, wait);
  };
}

function throttle(fn, wait) { // here wait = 200
  let last = -Infinity; // time of the last call
  return function (...args) {
    const now = Date.now();
    if (now - last < wait) return; // still locked: skip
    last = now;
    fn.apply(this, args); // leading edge: run at once
  };
}`;
    const at = lineFinder(code);
    const restart = at('clearTimeout(timer)', 'timer = setTimeout');
    const fire = at.in('function debounce', 'fn.apply');
    const gate = [...at('if (now - last < wait)', 'last = now'), ...at.in('function throttle', 'fn.apply')];

    // dNow and tNow: how far each track has been played (-1 = not started). cursor: the moment being looked at.
    function push(dNow, tNow, cursor, caption, marked) {
      const label = (y, name, note, cls = '') => D.text(12, y - 9, name, 'small bold left ' + cls) + small(12, y + 9, note, 'left');
      const calls = (list, until) => list.filter((t) => t <= until).length;
      let svg = (cursor === null ? '' : D.text(12, 16, `Thời điểm: ${cursor} ms`, 'small bold left hi') + line(px(cursor), 78, px(cursor), 244, 'hi dash'))
        + line(px(0), 244, px(END), 244, 'dim');
      for (let t = 0; t <= END; t += 100) svg += line(px(t), 244, px(t), t % 500 ? 248 : 252, 'dim') + (t % 500 ? '' : small(px(t), 264, `${t} ms`));

      svg += label(58, 'Sự kiện gõ phím', `${events.length} lần gõ`);
      events.forEach((t, i) => { svg += mono(px(t), 34, keys[i]) + D.box(px(t) - 8, 46, 16, 24, '', cursor !== null && t > cursor ? 'dim' : ''); });

      svg += label(128, `debounce ${DEBOUNCE} ms`, dNow < 0 ? 'chưa xét' : `đã gọi ${calls(debounced, dNow)} lần`, dNow >= 0 && tNow < 0 ? 'hi' : '');
      events.forEach((t, i) => {
        if (t > dNow) return;
        const next = events[i + 1] ?? Infinity;
        const fire = t + DEBOUNCE;
        svg += line(px(t), 121, px(t), 135);
        if (next < fire && next <= dNow) { svg += line(px(t), 128, px(next), 128, 'dash'); return; }   // cleared by the next key
        const fired = fire <= dNow;
        svg += line(px(t), 128, px(fire) - 10, 128, fired ? 'ok' : 'hi dash') + D.box(px(fire) - 10, 116, 20, 24, '', fired ? 'ok' : 'hi dash')
          + (fire === cursor ? small(px(fire) + 6, 152, `${fire} ms`, 'left ok') : small(px(fire), 152, `${fire} ms`, fired ? 'ok' : 'hi'));   // keep clear of the cursor line
      });

      svg += label(198, `throttle ${THROTTLE} ms`, tNow < 0 ? 'chưa xét' : `đã gọi ${calls(throttled, tNow)} lần`, tNow >= 0 && cursor !== null ? 'hi' : '');
      events.forEach((t) => {
        if (t > tNow) return;
        if (!throttled.includes(t)) { svg += D.box(px(t) - 6, 190, 12, 16, '', 'dim'); return; }   // inside the locked window
        svg += line(px(t) + 10, 198, px(t + THROTTLE), 198, 'dash') + line(px(t + THROTTLE), 191, px(t + THROTTLE), 205)
          + D.box(px(t) - 10, 186, 20, 24, '', 'ok') + small(px(t), 222, `${t} ms`, 'ok');
      });
      steps.push({ svg, caption, line: marked });
    }

    const burst = events.filter((t) => t <= 500).length;
    push(-1, -1, null, `Người dùng gõ <code>nguyen</code> (${burst} phím, cách nhau 100 ms), nghỉ một chút rồi gõ thêm <code>vu</code>. Nếu mỗi phím gọi API tìm kiếm một lần thì có ${events.length} lần gọi, phần lớn là thừa.`);
    push(500, -1, 500, `<b>Debounce ${DEBOUNCE} ms:</b> mỗi lần gõ phím, đồng hồ đếm ${DEBOUNCE} ms được đặt lại từ đầu, và hàm chỉ chạy khi đồng hồ đếm hết. Sáu phím đầu cách nhau 100 ms nên đồng hồ chưa lần nào đếm hết. Sau phím cuối của đợt này, ở 500 ms, đồng hồ sẽ đếm hết lúc ${debounced[0]} ms.`, restart);
    push(debounced[0], -1, debounced[0], `Tới ${debounced[0]} ms vẫn không có phím mới nên đồng hồ đếm hết: hàm chạy <b>một lần</b> cho cả ${burst} phím, với nội dung mới nhất là <code>nguyen</code>.`, fire);
    push(debounced[1], -1, debounced[1], `Hai phím <code>vu</code> lại đặt lại đồng hồ, nên lần gọi thứ hai rơi vào ${debounced[1]} ms. Tổng kết debounce: ${events.length} sự kiện gõ phím nhưng chỉ ${debounced.length} lần gọi, và lần gọi nào cũng xảy ra <b>sau khi người dùng ngừng</b> gõ.`, [...restart, ...fire]);
    push(END, 100, 100, `<b>Throttle ${THROTTLE} ms:</b> hàm chạy ngay với sự kiện đầu tiên, ở ${throttled[0]} ms, rồi bị khoá ${THROTTLE} ms. Phím gõ ở 100 ms rơi vào lúc hàm đang bị khoá nên bị bỏ qua (ô mờ).`, gate);
    push(END, 500, 500, `Hết thời gian khoá, hàm chạy với sự kiện ở ${throttled[1]} ms rồi lại bị khoá; lặp lại như vậy ở ${throttled[2]} ms. Dù sự kiện tới dồn dập, hàm vẫn chạy <b>đều đặn</b>, tối đa một lần mỗi ${THROTTLE} ms.`, gate);
    push(END, END, null, `Cùng ${events.length} sự kiện: debounce gọi ${debounced.length} lần, throttle gọi ${throttled.length} lần. Quy tắc: debounce chờ sự kiện ngừng rồi mới chạy (hợp với ô tìm kiếm); throttle chạy tối đa một lần mỗi khoảng thời gian (hợp với cuộn, kéo). Khoảng ${THROTTLE} ms tức tối đa ${1000 / THROTTLE} lần mỗi giây.`);
    return { title: 'Debounce 300 ms và throttle 200 ms trên cùng chuỗi sự kiện', height: 276, lang: 'JavaScript', code, steps };
  })());

  // ---------------------------------------------------------------- react-key-index
  Demo.register('react-key-index', (() => {
    const people = [
      { id: 'u1', name: 'An', typed: '100.000' },
      { id: 'u2', name: 'Bình', typed: '200.000' },
      { id: 'u3', name: 'Chi', typed: '300.000' },
    ];
    const steps = [];
    // The drawing shows the <Row> line of each way; the listing adds where the state lives and what a deletion does.
    const code = `function Row({ person }: { person: Person }) {
  const [amount, setAmount] = useState(''); // state of a row
  return (
    <li>
      {person.name}
      <input value={amount}
        onChange={(e) => setAmount(e.target.value)} />
    </li>
  );
}

// Way 1: the key is the position in the array
people.map((person, index) => (
  <Row key={index} person={person} />
));
// Way 2: the key is the stable id of the person
people.map((person) => (
  <Row key={person.id} person={person} />
));

// The user deletes An: the first item leaves the array
setPeople(people.filter((person) => person.id !== 'u1'));`;
    const at = lineFinder(code);
    const state = at("useState('')");
    const remove = at('setPeople(');
    // What React does with a list: a new element reuses the old row, and its state, that has the same key.
    const render = (list, keyOf, previous = []) => list.map((person, i) => {
      const key = keyOf(person, i);
      const old = previous.find((row) => row.key === key);
      return { key, person, state: old ? old.state : '', from: previous.indexOf(old) };
    });
    const rowY = (i) => 74 + i * 48;

    // cells: per row { key, name, state } with a class for each of the three cells.
    function panel(x, title, cells) {
      let svg = small(x + 140, 42, title, 'bold') + small(x + 22, 62, 'key') + small(x + 88, 62, 'người nhận') + small(x + 206, 62, 'số tiền đã gõ');
      cells.forEach((c, i) => {
        svg += D.box(x, rowY(i), 44, 36, '', c.keyCls) + mono(x + 22, rowY(i) + 18, c.key, c.keyCls.replace('dash', ''))
          + D.box(x + 52, rowY(i), 72, 36, c.name, c.nameCls) + D.box(x + 132, rowY(i), 148, 36, c.state, c.stateCls);
      });
      return svg;
    }
    const push = (svg, caption, marked) => steps.push({ svg, caption, line: marked });
    const head = (text) => mono(320, 18, text, 'bold');

    const plain = people.map((p) => ({ key: '?', name: p.name, state: p.typed, keyCls: 'dim', nameCls: '', stateCls: 'hi' }));
    push(head('<Row key={?} person={person} />') + panel(12, 'Danh sách đang hiển thị', plain)
      + D.text(320, 232, 'Số tiền đã gõ là state của từng dòng, không nằm trong mảng dữ liệu'),
    'Màn hình chuyển tiền cho ba người, mỗi người một dòng. Số tiền vừa gõ nằm trong state của từng dòng, tức dữ liệu riêng React giữ cho dòng đó (ở đây là nội dung ô nhập), không nằm trong mảng dữ liệu. Giờ người dùng xoá An khỏi danh sách.', state);

    const modes = [
      { code: 'key={index}', keyOf: (person, i) => String(i), map: at('(person, index) =>', 'key={index}'), result: [...state, ...at('{person.name}', 'key={index}')] },
      { code: 'key={person.id}', keyOf: (person) => person.id, map: at('people.map((person) =>', 'key={person.id}'), result: [...state, ...at('key={person.id}')] },
    ];
    const result = {};
    for (const mode of modes) {
      const before = render(people, mode.keyOf).map((row) => ({ ...row, state: row.person.typed }));   // the user types an amount into every row
      const after = render(people.slice(1), mode.keyOf, before);   // An, the first person, is deleted
      const lost = before.filter((row) => !after.some((a) => a.key === row.key));
      const title = head(`<Row ${mode.code} person={person} />`);
      const left = (matched) => panel(12, 'Lần render trước', before.map((row) => {
        const gone = matched && lost.includes(row);
        return { key: row.key, name: row.person.name, state: row.state, keyCls: gone ? 'dim' : 'hi', nameCls: matched && row.person === people[0] ? 'bad dash' : '', stateCls: gone ? 'dim' : '' };
      }));
      const right = (filled) => panel(348, 'Lần render sau khi xoá An', after.map((row) => {
        const cls = row.state === row.person.typed ? 'ok' : 'bad';
        const shown = cls === 'ok' ? row.state : `${row.state} của ${before[row.from].person.name}`;
        return { key: row.key, name: row.person.name, state: filled ? shown : '', keyCls: 'hi', nameCls: '', stateCls: filled ? cls : 'dash' };
      }));
      const links = (cls) => after.map((row, i) => D.arrow(296, rowY(row.from) + 18, 344, rowY(i) + 18, cls)).join('');
      const wrong = after.filter((row) => row.state !== row.person.typed);
      result[mode.code] = { before, after, lost, wrong };

      push(title + left(false) + D.text(320, 232, `Key của ba dòng: ${before.map((row) => row.key).join(', ')}`, 'hi'), mode === modes[0]
        ? `Cách 1: <code>key={index}</code>. Key là nhãn để React nhận ra từng dòng giữa hai lần render. Với cách này, key của mỗi dòng là vị trí của dòng trong mảng: ${before.map((row) => row.key).join(', ')}. Key gắn với <b>vị trí</b>, không gắn với người.`
        : `Cách 2: <code>key={person.id}</code>. Key là id ổn định của từng người trong dữ liệu (không đổi theo vị trí): ${before.map((row) => row.key).join(', ')}. Key gắn với <b>người</b>: người chuyển tới vị trí nào thì key đi theo tới đó.`, mode.map);
      push(title + left(true) + right(false) + links('hi')
        + D.text(320, 232, `React giữ dòng có key trùng, gỡ dòng có key ${lost[0].key}`, 'hi'), mode === modes[0]
        ? `Sau khi xoá An, mảng còn Bình và Chi, và hai người này nhận key ${after.map((row) => row.key).join(' và ')}. React so sánh theo key: hai key đó vẫn còn nên React <b>giữ lại</b> hai dòng đầu, kèm state của hai dòng đó; key ${lost[0].key} biến mất nên dòng cuối bị gỡ.`
        : `Sau khi xoá An, mảng còn ${after.map((row) => row.key).join(' và ')}. React thấy key ${lost[0].key} biến mất nên gỡ đúng dòng của An. Hai key kia vẫn còn nên hai dòng tương ứng được giữ nguyên state và dời lên trên.`, [...remove, ...mode.map]);
      push(title + left(true) + right(true) + links(wrong.length ? 'bad' : 'ok')
        + D.text(320, 232, wrong.length ? `${wrong.length} dòng mang số tiền của người khác; ${lost[0].state} của ${lost[0].person.name} bị mất` : `Số tiền ${lost[0].state} của ${lost[0].person.name} bị gỡ cùng dòng; các dòng còn lại đúng`, wrong.length ? 'bad' : 'ok'), mode === modes[0]
        ? `Kết quả: dòng có key 0 chỉ đổi tên thành ${after[0].person.name} nhưng vẫn giữ số ${after[0].state} đã gõ cho An; dòng của ${after[1].person.name} nhận ${after[1].state} đã gõ cho Bình; còn ${lost[0].state} của ${lost[0].person.name} bị mất. Tiền sắp bị chuyển nhầm người.`
        : `Số tiền đi theo đúng người: ${after.map((row) => `${row.person.name} ${row.state}`).join(', ')}. Quy tắc: với danh sách có thể bị chèn, xoá hoặc sắp xếp lại, dùng id ổn định làm <code>key</code>, không dùng index.`, mode.result);
    }
    if (result['key={index}'].wrong.length !== 2 || result['key={person.id}'].wrong.length !== 0) throw new Error('react-key-index demo: unexpected reconciliation');
    return { title: 'React key: index làm số tiền dính nhầm người', height: 250, lang: 'TSX', code, steps };
  })());
})();
