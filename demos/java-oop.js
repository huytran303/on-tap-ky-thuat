// Java, OOP, Git and Docker demos. Every behaviour drawn here was checked against a real run:
// javac/java 25 for the Java frames, a scratch repository for the git graphs, docker build/run for the layers.
(() => {
  const { D } = Demo;
  const cx = (...names) => names.filter(Boolean).join(' ');
  const code = (x, y, str, cls = '') => D.text(x, y, str, cx('mono left', cls));
  const title = (x, y, str, cls = '') => D.text(x, y, str, cx('bold left', cls));
  const line = (x1, y1, x2, y2, cls = '') => `<line class="${cx('d-line', cls)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const dot = (x, y, cls = '') => `<circle class="${cx('d-head', cls)}" cx="${x}" cy="${y}" r="3.5"/>`;
  // A reference: a dot inside a variable cell and an arrow from it to the object.
  const ref = (x1, y1, x2, y2, cls = '') => dot(x1, y1, cls) + D.arrow(x1, y1, x2, y2, cls);
  const noDash = (cls) => cls.replace(/\bdash\b/, '').trim();
  const commit = (x, y, label, cls = '') => `<circle class="${cx('d-cell', cls)}" cx="${x}" cy="${y}" r="16"/>` + D.text(x, y, label, cx('bold', noDash(cls)));
  // A line between two commit circles, stopping at their edges.
  function edge(a, b, cls = '') {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    const r = (v) => Number(v.toFixed(1));
    return line(r(a.x + ux * 16), r(a.y + uy * 16), r(b.x - ux * 16), r(b.y - uy * 16), cls);
  }
  // Marks listing lines by their text instead of by number, so editing a listing cannot silently shift the marks:
  // marker(listing)('n *= 2', 'resize()') gives the 1-based numbers of the only lines containing each text.
  const marker = (listing) => (...needles) => needles.map((needle) => {
    const hits = listing.split('\n').flatMap((text, i) => (text.includes(needle) ? [i + 1] : []));
    if (hits.length !== 1) throw new Error(`"${needle}" is on ${hits.length} lines of the listing, expected exactly 1`);
    return hits[0];
  }).sort((a, b) => a - b);

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('java-hashmap', (() => {
    // The same arithmetic as java.lang.String.hashCode() and java.util.HashMap.hash().
    const hashCode = (s) => [...s].reduce((h, ch) => (Math.imul(31, h) + ch.charCodeAt(0)) | 0, 0);
    const spread = (h) => h ^ (h >>> 16);
    const col = (i) => 18 + i * 76;
    const steps = [];
    let n = 4;
    let size = 0;
    let buckets = Array.from({ length: n }, () => []);
    const threshold = () => n * 0.75;
    const find = (key) => buckets.flat().find((e) => e.key === key);

    function put(key, value) {
      const hash = spread(hashCode(key));
      buckets[hash & (n - 1)].push({ key, value, hash });
      size++;
    }
    function resize() {
      const entries = buckets.flat();
      n *= 2;
      buckets = Array.from({ length: n }, () => []);
      entries.forEach((e) => buckets[e.hash & (n - 1)].push(e));
    }
    function calc(key) {
      const h = hashCode(key);
      const hash = spread(h);
      return [
        `h = "${key}".hashCode() = ${h}`,
        `hash = h ^ (h >>> 16) = ${h} ^ ${h >>> 16} = ${hash}`,
        `index = hash & (n - 1) = ${hash} & ${n - 1} = ${hash & (n - 1)}`,
      ];
    }

    // marks: key -> modifier of its node. notes: { key, lines, cls, below } written next to a node.
    function draw({ head, mono = true, lines = [], bucket = -1, marks = {}, notes = [], over = false }) {
      let svg = mono ? code(16, 16, head, 'bold') : title(16, 16, head);
      lines.forEach((text, i) => { svg += [].concat(text).map((part, column) => code(16 + column * 192, 38 + i * 18, part)).join(''); });
      svg += D.text(624, 16, `số bucket n = ${n}`, 'small right')
        + D.text(624, 34, over ? `số phần tử = ${size} > ${threshold()}` : `số phần tử = ${size}`, over ? 'small right bold bad' : 'small right')
        + D.text(624, 52, `ngưỡng = 0,75 × ${n} = ${threshold()}`, 'small right');
      buckets.forEach((chain, i) => {
        svg += D.box(col(i), 92, 72, 28, i, i === bucket ? 'hi' : '');
        chain.forEach((e, depth) => {
          const y = 138 + depth * 60;
          const cls = marks[e.key] || '';
          svg += D.arrow(col(i) + 36, y - 17, col(i) + 36, y - 1, i === bucket ? 'hi' : '')
            + D.box(col(i), y, 72, 42, '', cls)
            + D.text(col(i) + 36, y + 14, `${e.key}=${e.value}`, cx('mono bold', cls))
            + D.text(col(i) + 36, y + 30, e.hash, cx('small', cls));
          const note = notes.find((item) => item.key === e.key);
          if (!note) return;
          note.lines.forEach((text, row) => {
            svg += note.below
              ? D.text(col(i) + 36, y + 58 + row * 16, text, cx('small bold', note.cls))
              : D.text(col(i) - 8, y + 14 + row * 16, text, cx('small bold right', note.cls));
          });
        });
      });
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });

    // What put, get and resize do, as runnable JavaScript. hashCode(key) stands for Java's key.hashCode().
    const listing = `let n = 4, size = 0; // n = number of buckets
let table = Array.from({ length: n }, () => []);
const spread = (h) => h ^ (h >>> 16); // h = key.hashCode()
function find(key, hash) {
  const index = hash & (n - 1); // keeps the low bits
  for (const e of table[index]) { // this bucket only
    if (e.hash !== hash) continue; // cheap test first
    if (e.key === key) return e; // Java: key.equals(e.key)
  }
}
function put(key, value) {
  const hash = spread(hashCode(key));
  const e = find(key, hash);
  if (e) { e.value = value; return; } // key already there
  table[hash & (n - 1)].push({ key, value, hash });
  if (++size > n * 0.75) resize();
}
const get = (key) => find(key, spread(hashCode(key)))?.value;
function resize() {
  const old = table.flat(); // entries keep their hash
  n *= 2;
  table = Array.from({ length: n }, () => []);
  for (const e of old) table[e.hash & (n - 1)].push(e);
}`;
    const at = marker(listing);
    const putLines = at('const spread', 'const hash = spread', 'push({ key');
    const growLines = at('push({ key', '++size');

    push({ head: 'Map<String, Integer> count = new HashMap<>(4);' },
      'Bên trong HashMap là một mảng bucket (dãy ô đánh số). Để hình gọn, ví dụ tạo bảng 4 bucket bằng <code>new HashMap&lt;&gt;(4)</code>; mặc định là 16. Hệ số tải (load factor) là 0,75, nên ngưỡng tăng bảng là 0,75 × 4 = 3 phần tử.', at('let n = 4', 'let table'));

    let lines = calc('visa');
    put('visa', 5);
    push({ head: 'count.put("visa", 5);', lines, bucket: find('visa').hash & (n - 1), marks: { visa: 'hi' } },
      `<code>put</code> không duyệt bảng mà tính thẳng ra vị trí: lấy <code>hashCode()</code> của key, trộn 16 bit cao xuống bit thấp, rồi dùng phép <code>&amp; (n - 1)</code> để giữ lại mấy bit cuối, ra index ${find('visa').hash & (n - 1)}. Entry <code>visa</code> (một cặp key, value) nằm ở bucket đó, kèm hash đã tính (số nhỏ bên dưới).`, putLines);

    lines = calc('momo');
    put('momo', 9);
    push({ head: 'count.put("momo", 9);', lines, bucket: find('momo').hash & (n - 1), marks: { momo: 'hi' } },
      `<code>momo</code> có hash khác nên rơi vào bucket ${find('momo').hash & (n - 1)}. Mỗi lần <code>put</code> chỉ là vài phép tính số học, không phụ thuộc bảng đang có bao nhiêu phần tử: đó là lý do <code>put</code> trung bình chỉ tốn O(1).`, putLines);

    lines = calc('zalo');
    put('zalo', 4);
    const shared = find('zalo').hash & (n - 1);
    push({ head: 'count.put("zalo", 4);', lines, bucket: shared, marks: { zalo: 'hi' } },
      `<code>zalo</code> cũng ra index ${shared}, dù hash khác <code>visa</code> (chỉ trùng 2 bit cuối). Đây là va chạm (collision): entry mới được nối vào cuối danh sách liên kết của bucket ${shared}. Số phần tử là ${size}, chưa vượt ngưỡng ${threshold()}.`, growLines);

    const visa = find('visa');
    const zalo = find('zalo');
    push({ head: 'count.get("zalo");', lines, bucket: shared, marks: { visa: 'bad' }, notes: [{ key: 'visa', cls: 'bad', lines: [`${visa.hash} ≠ ${zalo.hash}`, 'khác hash: bỏ qua'] }] },
      `<code>get("zalo")</code> tính lại đúng công thức đó, tới thẳng bucket ${shared} và chỉ tìm trong bucket này. Entry đầu là <code>visa</code>: so hash trước, ${visa.hash} khác ${zalo.hash} nên bỏ qua <code>visa</code> mà không cần gọi <code>equals</code>.`, at('const get', 'const index', 'e.hash !== hash'));
    push({ head: 'count.get("zalo");', lines, bucket: shared, marks: { visa: 'dim', zalo: 'ok' }, notes: [{ key: 'zalo', cls: 'ok', lines: ['hash bằng nhau', `đúng key: trả về ${zalo.value}`] }] },
      `Entry kế tiếp có hash trùng với hash đang tìm. Lúc này mới so key (<code>==</code> hoặc <code>equals</code>): đúng là <code>zalo</code>, trả về ${zalo.value}. Vì thế hai key <code>equals</code> nhau bắt buộc phải cùng <code>hashCode</code>, nếu không <code>get</code> sẽ tìm nhầm bucket.`, at('e.key === key'));

    lines = calc('cash');
    put('cash', 7);
    push({ head: 'count.put("cash", 7);', lines, bucket: find('cash').hash & (n - 1), marks: { cash: 'hi' }, over: true },
      `<code>cash</code> vào bucket ${find('cash').hash & (n - 1)}. Số phần tử thành ${size}, vượt ngưỡng ${threshold()} (0,75 × ${n}). Bảng càng đầy thì danh sách trong bucket càng dài và <code>get</code> càng chậm, nên HashMap tăng bảng (resize) ngay trong lần <code>put</code> này.`, growLines);

    const before = Object.fromEntries(buckets.flat().map((e) => [e.key, e.hash & (n - 1)]));
    resize();
    const recalc = (key) => `${key} ${find(key).hash} & ${n - 1} = ${find(key).hash & (n - 1)}`;
    const now = (key) => find(key).hash & (n - 1);
    push({ head: `Tăng bảng: ${n / 2} bucket thành ${n} bucket`, mono: false, lines: ['index = hash & (n - 1)', [recalc('visa'), recalc('zalo')], [recalc('momo'), recalc('cash')]], marks: { visa: 'hi', zalo: 'hi', momo: 'hi', cash: 'hi' } },
      `Bảng tăng gấp đôi lên ${n} bucket, ngưỡng mới là ${threshold()}. Mọi entry được tính lại index với <code>n - 1 = ${n - 1}</code>, tức dùng thêm một bit của hash: <code>zalo</code> ở lại bucket ${now('zalo')}, <code>visa</code> chuyển từ bucket ${before.visa} sang bucket ${now('visa')}, hai key hết va chạm. Hash đã lưu sẵn trong entry nên không cần gọi lại <code>hashCode()</code>.`, at('n *= 2', '  table = Array.from', 'for (const e of old)'));

    push({ head: 'count.get("visa");', lines: calc('visa'), bucket: now('visa'), marks: { visa: 'ok' }, notes: [{ key: 'visa', cls: 'ok', below: true, lines: ['hash bằng, đúng key', `trả về ${visa.value}`] }] },
      'Quy tắc: <code>put</code> và <code>get</code> tính index từ <code>hashCode()</code> rồi chỉ so trong một bucket (hash trước, <code>equals</code> sau), nên trung bình O(1). Khi số phần tử vượt 0,75 × số bucket, bảng tự tăng gấp đôi để danh sách trong mỗi bucket luôn ngắn.', at('const get', 'e.hash !== hash', 'e.key === key'));

    return { title: 'HashMap: từ hashCode tới bucket, va chạm và tăng bảng', height: 256, lang: 'Pseudo code', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('string-pool', (() => {
    const steps = [];
    const varY = { a: 78, b: 128, c: 194 };
    const target = { a: 102, b: 112, c: 193 };
    const chars = { x: 290, w: 34, h: 30, gap: 4, index: false };
    const rows = [['a == b', 'true'], ['a == c', 'false'], ['a.equals(c)', 'true']];

    // vars: name -> modifier of its box and arrow. results: how many result rows are known, active: the row being evaluated.
    function draw({ head, mono = true, vars = {}, pooled = '', fresh = '', results = 0, active = -1, compare = false }) {
      let svg = (mono ? code(16, 16, head, 'bold') : title(16, 16, head))
        + D.text(72, 46, 'Stack: biến', 'small')
        + D.box(200, 34, 270, 194, '', 'dash dim') + D.text(212, 47, 'Heap', 'small left')
        + D.box(226, 58, 226, 88, '', 'dash') + D.text(238, 72, 'String pool', 'small left')
        + D.text(556, 46, 'Kết quả', 'small');
      if ('a' in vars) svg += D.cells(['p', 'a', 'y'], { ...chars, y: 92, cls: () => pooled });
      if ('c' in vars) svg += D.cells(['p', 'a', 'y'], { ...chars, y: 178, cls: () => fresh }) + D.text(345, 218, 'tạo bằng new', cx('small', fresh));
      for (const name of Object.keys(vars)) {
        svg += D.box(40, varY[name] - 16, 64, 32, name, vars[name]) + D.arrow(104, varY[name], 286, target[name], vars[name]);
      }
      if (compare) for (let i = 0; i < 3; i++) svg += line(D.cellX(i, chars), 124, D.cellX(i, chars), 176, 'ok dash');
      rows.slice(0, results).forEach(([expr, value], i) => {
        const cls = i === active ? (value === 'true' ? 'ok' : 'bad') : '';
        svg += code(486, 84 + i * 40, expr, cls) + D.text(626, 84 + i * 40, value, cx('bold right', cls));
      });
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });

    // The whole program (the body of main), with what each line prints.
    const listing = `String a = "pay";             // literal: goes to the pool
String b = "pay";             // same literal: same object
String c = new String("pay"); // new: a second object
System.out.println(a == b);      // true: one object
System.out.println(a == c);      // false: two objects
System.out.println(a.equals(c)); // true: same characters
// In JavaScript, "pay" === "pay" compares the characters.
// The trap is Java only: == on objects compares references.`;
    const at = marker(listing);

    push({ head: 'String a = "pay"; String b = "pay"; String c = new String("pay");' },
      'Đoạn code có ba biến, rồi ba phép so sánh. Bên trái là stack chứa các biến: mỗi biến chỉ giữ một tham chiếu, vẽ bằng mũi tên trỏ tới đối tượng. Bên phải là heap, nơi các đối tượng <code>String</code> thật sự nằm. Thử đoán ba kết quả trước khi bấm Tiếp.');
    push({ head: 'String a = "pay";', vars: { a: 'hi' }, pooled: 'hi' },
      '<code>"pay"</code> là một literal (chuỗi viết thẳng trong code). JVM đặt một đối tượng <code>String</code> chứa p, a, y vào string pool, nơi giữ các literal để dùng chung, và <code>a</code> giữ tham chiếu (mũi tên) tới đối tượng đó.', at('String a ='));
    push({ head: 'String b = "pay";', vars: { a: '', b: 'hi' }, pooled: 'hi' },
      'Literal <code>"pay"</code> đã có trong pool nên JVM không tạo đối tượng mới: <code>b</code> nhận đúng tham chiếu mà <code>a</code> đang giữ. Dùng chung được vì String bất biến (immutable): không code nào sửa được nội dung của đối tượng.', at('String b ='));
    push({ head: 'String c = new String("pay");', vars: { a: '', b: '', c: 'hi' }, fresh: 'hi' },
      '<code>new</code> luôn tạo một đối tượng mới trên heap, nằm ngoài pool. Nội dung vẫn là p, a, y nhưng đây là đối tượng thứ hai, và <code>c</code> trỏ tới nó.', at('String c ='));
    push({ head: 'System.out.println(a == b);', vars: { a: 'ok', b: 'ok', c: '' }, pooled: 'ok', results: 1, active: 0 },
      'Với đối tượng, <code>==</code> chỉ hỏi: hai mũi tên có trỏ tới cùng một đối tượng không? <code>a</code> và <code>b</code> cùng trỏ một đối tượng trong pool, nên in ra <code>true</code>.', at('println(a == b)'));
    push({ head: 'System.out.println(a == c);', vars: { a: 'bad', b: '', c: 'bad' }, pooled: 'bad', fresh: 'bad', results: 2, active: 1 },
      '<code>a</code> và <code>c</code> trỏ tới hai đối tượng khác nhau, nên <code>a == c</code> là <code>false</code> dù hai chuỗi giống hệt nhau. <code>==</code> không hề nhìn vào nội dung.', at('println(a == c)'));
    push({ head: 'System.out.println(a.equals(c));', vars: { a: '', b: '', c: '' }, pooled: 'ok', fresh: 'ok', results: 3, active: 2, compare: true },
      '<code>equals</code> của String so nội dung: cùng độ dài và từng ký tự p, a, y đều khớp, nên in ra <code>true</code> dù đây là hai đối tượng khác nhau.', at('println(a.equals(c))'));
    push({ head: 'Hai mũi tên cùng chỗ thì == đúng; cùng nội dung thì equals đúng', mono: false, vars: { a: '', b: '', c: '' }, results: 3 },
      'Quy tắc: <code>==</code> so tham chiếu, <code>equals</code> so nội dung. So chuỗi luôn dùng <code>equals</code>; <code>==</code> chỉ đúng tình cờ với literal trong pool và sẽ sai với chuỗi đọc từ request hay database.', at('println(a == b)', 'println(a == c)', 'println(a.equals(c))'));

    return { title: 'String pool: vì sao a == b đúng mà a == c sai', height: 240, lang: 'Java', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('pass-by-value', (() => {
    const steps = [];
    const source = [
      'static void change(int[] arr, int n) {',
      '    arr[0] = 99;',
      '    n = 99;',
      '    arr = new int[] { 7 };',
      '}',
      'int[] data = { 1 };',
      'int n = 1;',
      'change(data, n);',
      'System.out.println(data[0] + " " + n);',
    ];
    const lineY = (i) => 26 + i * 19;

    // A stack frame with two variables. rows: [{ name, value, cls }]; value null means "a reference", drawn by the caller.
    function frame(y, name, rows) {
      let svg = D.box(334, y, 144, 84, '', 'dash') + D.text(344, y + 13, name, 'small bold left');
      rows.forEach((row, i) => {
        const cy = y + 36 + i * 28;
        svg += D.text(398, cy, row.name, 'mono right') + D.box(406, cy - 12, 60, 24, row.value ?? '', row.cls || '');
      });
      return svg;
    }
    // active: source line being executed. callee: { arr: 'old' | 'new', n, cls: { arr, n } } while change() is on the stack.
    function draw({ active, first, firstCls = '', callee = null, calleeCls = {}, fresh = null, mainCls = {}, output = false }) {
      let svg = D.box(12, lineY(active) - 9.5, 304, 19, '', output ? 'ok' : 'hi');
      // Leading spaces collapse inside SVG text, so the indent becomes an x offset.
      source.forEach((text, i) => { svg += code(16 + (text.length - text.trimStart().length) * 7.8, lineY(i), text.trim(), i === active ? 'bold' : ''); });
      svg += D.text(406, 18, 'Stack', 'small') + D.text(558, 18, 'Heap', 'small');
      svg += frame(142, 'main', [{ name: 'data', cls: mainCls.data }, { name: 'n', value: 1, cls: mainCls.n }])
        + ref(454, 178, 530, 133, mainCls.data || '')
        + D.box(532, 110, 52, 32, first, firstCls) + D.text(590, 126, 'int[]', 'small left');
      if (fresh) {
        svg += D.box(532, 54, 52, 32, 7, fresh === 'dim' ? 'dim dash' : fresh) + D.text(590, 70, 'int[]', 'small left');
        if (fresh === 'dim') svg += D.text(558, 40, 'chờ GC thu hồi', 'small');
      }
      if (callee) {
        svg += frame(34, 'change', [{ name: 'arr', cls: calleeCls.arr }, { name: 'n', value: callee.n, cls: calleeCls.n }]);
        svg += callee.arr === 'old' ? ref(454, 70, 530, 119, calleeCls.arr || '') : ref(454, 70, 530, 70, calleeCls.arr || '');
      }
      if (output) svg += title(16, 216, 'In ra:') + D.box(72, 201, 84, 30, '99 1', 'ok mono');
      return svg;
    }
    // The drawing shows the Java source, so the listing is the same program in TypeScript: it behaves the same way.
    const listing = `// TypeScript passes arguments the same way as Java.
function change(arr: number[], n: number) {
  arr[0] = 99;
  n = 99;
  arr = [7]; // Java: arr = new int[] { 7 };
} // returns: the local arr and n are dropped
const data = [1];
let n = 1;
change(data, n);
console.log(data[0] + " " + n); // 99 1`;
    const at = marker(listing);
    const push = (frameState, caption, mark) => steps.push({ svg: draw(frameState), caption, line: mark });

    push({ active: 6, first: 1 },
      'Đề: chương trình in ra gì? Trước lời gọi, frame của <code>main</code> (phần stack dành cho một lần gọi hàm) có hai biến: <code>data</code> giữ tham chiếu tới mảng <code>{1}</code> nằm trên heap, còn <code>n</code> giữ thẳng giá trị 1.', at('const data', 'let n = 1'));
    push({ active: 7, first: 1, callee: { arr: 'old', n: 1 }, calleeCls: { arr: 'hi', n: 'hi' } },
      'Gọi <code>change(data, n)</code>: một frame mới được đẩy lên stack. Java chép giá trị của từng đối số vào tham số: <code>arr</code> nhận bản sao của tham chiếu (nên trỏ cùng mảng), <code>n</code> nhận bản sao của số 1.', at('function change', 'change(data, n)'));
    push({ active: 1, first: 99, firstCls: 'hi', callee: { arr: 'old', n: 1 }, calleeCls: { arr: 'hi' } },
      '<code>arr[0] = 99</code> đi theo tham chiếu tới mảng và sửa ô 0. Chỉ có một mảng, và <code>data</code> cũng đang trỏ tới mảng đó, nên <code>main</code> sẽ thấy 99.', at('arr[0] = 99'));
    push({ active: 2, first: 99, callee: { arr: 'old', n: 99 }, calleeCls: { n: 'hi' } },
      '<code>n = 99</code> chỉ ghi vào biến <code>n</code> trong frame của <code>change</code>. Biến <code>n</code> của <code>main</code> là một ô nhớ khác, vẫn bằng 1.', at('  n = 99'));
    push({ active: 3, first: 99, callee: { arr: 'new', n: 99 }, calleeCls: { arr: 'hi' }, fresh: 'hi' },
      '<code>arr = new int[] { 7 }</code> tạo mảng mới và cho <code>arr</code> trỏ sang đó. Chỉ bản sao tham chiếu trong <code>change</code> đổi hướng; <code>data</code> vẫn trỏ mảng cũ đang chứa 99.', at('arr = [7]'));
    push({ active: 4, first: 99, fresh: 'dim' },
      '<code>change</code> kết thúc: frame của <code>change</code> bị bỏ khỏi stack, hai biến cục bộ <code>arr</code> và <code>n</code> biến mất. Mảng <code>{7}</code> không còn biến nào trỏ tới, chờ GC (bộ thu gom rác của JVM) thu hồi. Hai biến của <code>main</code> thì chưa hề bị gán lại.', at('} // returns'));
    push({ active: 8, first: 99, firstCls: 'ok', mainCls: { data: 'ok', n: 'ok' }, output: true },
      'In ra <code>99 1</code>. Quy tắc: Java luôn truyền theo giá trị (pass by value); với đối tượng, giá trị được chép là tham chiếu. Sửa nội dung qua tham chiếu thì bên ngoài thấy; gán lại tham số thì bên ngoài không đổi.', at('console.log'));

    return { title: 'Truyền tham số: bản sao của tham chiếu, không phải biến gốc', height: 244, lang: 'TypeScript', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('stack-heap-gc', (() => {
    const steps = [];
    const orderX = (k) => 316 + k * 100;
    const slotX = (k) => 331 + k * 32;

    // call: locals of handle() while its frame is on the stack. orders: modifier per Order on the heap.
    // links: how many list slots hold a reference. validator: modifier of the Validator object, or null when absent.
    function draw({ head, mono = true, call = null, validator = null, validatorNote = '', orders = [], links = 0, linkCls = '', listCls = '', note = null }) {
      let svg = (mono ? code(16, 16, head, 'bold') : title(16, 16, head))
        + D.text(104, 40, 'Stack của luồng main', 'small')
        + D.box(286, 40, 342, 256, '', 'dash dim') + D.text(298, 54, 'Heap (dùng chung)', 'small left')
        + D.box(16, 184, 176, 32, 'main()')
        + D.box(16, 228, 176, 60, '', 'dash') + D.text(104, 241, 'Static: ngoài stack, gốc GC', 'small')
        + D.text(100, 266, 'history', 'mono right') + D.box(108, 254, 70, 24, '', listCls)
        + ref(166, 266, 314, 264, listCls)
        + D.cells(['', '', '', ''], { x: 316, y: 250, w: 30, h: 26, gap: 2, index: false, cls: () => listCls })
        + D.text(452, 263, 'ArrayList', cx('small left', listCls));
      if (call) {
        svg += D.box(16, 52, 176, 124, '', 'dash hi') + D.text(26, 65, `handle(${call.id})`, 'small bold left hi')
          + D.text(100, 88, 'id', 'mono right') + D.box(108, 76, 70, 24, call.id, call.cls?.id || '')
          + D.text(100, 118, 'check', 'mono right') + D.box(108, 106, 70, 24, '', call.cls?.check || '')
          + D.text(100, 148, 'order', 'mono right') + D.box(108, 136, 70, 24, '', call.cls?.order || '');
        if (call.check) svg += ref(166, 118, 318, 118, call.cls?.check || '');
        if (call.order) svg += ref(166, 148, 314, 164, call.cls?.order || '');
      }
      if (validator !== null) svg += D.box(320, 102, 120, 32, 'Validator', validator) + D.text(450, 118, validatorNote, cx('small bold left', noDash(validator) === 'dim' ? '' : 'bad'));
      orders.forEach((cls, k) => {
        svg += D.box(orderX(k), 150, 86, 32, `Order #${k + 1}`, cls);
        if (k < links) svg += ref(slotX(k), 263, orderX(k) + 43, 184, linkCls);
      });
      if (note) svg += D.text(457, 124, note.text, cx('small bold', note.cls));
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });

    // The frames show the Java statements; the listing is the same program in TypeScript, where reachability
    // decides what the garbage collector frees in exactly the same way.
    const listing = `const history: Order[] = []; // module level: a GC root
function handle(id: number) {
  const check = new Validator();
  const order = new Order(id);
  history.push(order); // Java: history.add(order)
} // returns: the locals id, check and order are dropped
handle(1);
// GC can run here: frees the Validator, keeps Order #1
handle(2);
handle(3); // three Orders stay reachable: a memory leak
history.length = 0; // Java: history.clear()`;
    const at = marker(listing);

    push({ head: 'static List<Order> history = new ArrayList<>();' },
      'Mỗi luồng (thread) có một stack chứa frame của các hàm đang chạy (frame là phần nhớ cho một lần gọi hàm); đối tượng nằm trên heap dùng chung. Lúc đầu stack chỉ có <code>main</code>, và biến static <code>history</code> trỏ tới một <code>ArrayList</code> rỗng trên heap.', at('const history'));
    push({ head: 'handle(1);', call: { id: 1, cls: { id: 'hi' } } },
      'Gọi <code>handle(1)</code>: một frame mới được đẩy lên đỉnh stack, chứa tham số và biến cục bộ của hàm. <code>id</code> là kiểu nguyên thuỷ nên giá trị 1 nằm ngay trong frame.', at('function handle', 'handle(1)'));
    push({ head: 'Validator check = new Validator();', call: { id: 1, check: true, cls: { check: 'hi' } }, validator: 'hi' },
      '<code>new Validator()</code> tạo đối tượng trên heap. Biến cục bộ <code>check</code> trong frame không chứa đối tượng, chỉ giữ tham chiếu tới nó.', at('new Validator()'));
    push({ head: 'Order order = new Order(id);', call: { id: 1, check: true, order: true, cls: { order: 'hi' } }, validator: '', orders: ['hi'] },
      'Tương tự, <code>Order #1</code> nằm trên heap và biến <code>order</code> giữ tham chiếu tới nó. Lúc này mỗi đối tượng vừa tạo có đúng một đường tham chiếu dẫn tới nó, và các đường này đều xuất phát từ frame của <code>handle</code>.', at('new Order(id)'));
    push({ head: 'history.add(order);', call: { id: 1, check: true, order: true }, validator: '', orders: ['hi'], links: 1, linkCls: 'hi', listCls: 'hi' },
      '<code>history.add(order)</code> chép tham chiếu vào danh sách. <code>Order #1</code> giờ có hai đường tới: từ biến cục bộ <code>order</code> và từ biến static <code>history</code>.', at('history.push'));
    push({ head: 'handle(1) trả về: frame bị lấy khỏi stack', mono: false, validator: 'bad', validatorNote: 'không còn ai trỏ tới', orders: [''], links: 1 },
      '<code>handle</code> trả về: frame của <code>handle</code> bị lấy khỏi stack, ba biến <code>id</code>, <code>check</code>, <code>order</code> biến mất. Không còn đường tham chiếu nào dẫn tới <code>Validator</code>. <code>Order #1</code> thì vẫn tới được qua <code>history</code>.', at('} // returns'));
    push({ head: 'GC chạy: đánh dấu từ các gốc, thu hồi phần còn lại', mono: false, validator: 'dim dash', validatorNote: 'đã bị thu hồi', orders: ['ok'], links: 1, linkCls: 'ok', listCls: 'ok' },
      'GC (garbage collector, bộ thu gom rác) đi từ các gốc (biến cục bộ đang sống, biến static) và đánh dấu mọi đối tượng tới được: <code>ArrayList</code>, rồi <code>Order #1</code>. <code>Validator</code> không được đánh dấu nên bị thu hồi, bộ nhớ của <code>Validator</code> được trả lại.', at('// GC can run here'));
    push({ head: 'handle(2); handle(3);', orders: ['bad', 'bad', 'bad'], links: 3, linkCls: 'bad', listCls: 'bad', note: { text: 'không dùng nữa, nhưng GC không thu hồi được', cls: 'bad' } },
      'Gọi tiếp <code>handle(2)</code>, <code>handle(3)</code>: mỗi lần để lại một <code>Order</code> trong <code>history</code>. Các <code>Order</code> này không còn được dùng nhưng vẫn tới được từ gốc static, nên GC không thu hồi. Đó là rò rỉ bộ nhớ (memory leak); chương trình chạy đủ lâu sẽ gặp <code>OutOfMemoryError</code>.', at('handle(2)', 'handle(3)'));
    push({ head: 'history.clear();', orders: ['dim dash', 'dim dash', 'dim dash'], note: { text: 'hết đường tới: lần GC sau sẽ thu hồi', cls: 'ok' } },
      'Quy tắc: GC chỉ thu hồi đối tượng không còn đường tham chiếu nào từ gốc. Biến cục bộ tự mất khi hàm trả về; collection static thì sống mãi, nên code phải tự gỡ phần tử (trong ví dụ là <code>history.clear()</code>) hoặc giới hạn kích thước.', at('history.length = 0'));

    return { title: 'Stack, heap và GC: cái gì được thu hồi, cái gì rò rỉ', height: 308, lang: 'TypeScript', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('dynamic-dispatch', (() => {
    const steps = [];
    const payments = [
      { label: 'PaymentMethod.pay()', y: 44, dash: true },
      { label: 'Wallet.pay()', y: 96 },
      { label: 'Card.pay()', y: 146 },
    ];
    const animals = [
      { label: 'Animal.speak()', y: 44 },
      { label: 'static Animal.kind()', y: 80 },
      { label: 'Dog.speak()', y: 132 },
      { label: 'static Dog.kind()', y: 168 },
    ];

    // variable: { type, name, cls }. object: { name, cls }. marks: label -> modifier of a method box.
    // compile / run: { to: label, cls, note } arrows from the variable (declared type) and from the object (real type).
    function draw({ head, methods, variable = null, object = null, marks = {}, compile = null, run = null, result = null }) {
      const centre = (label) => methods.find((m) => m.label === label).y + 15;
      let svg = code(16, 16, head, 'bold');
      for (const m of methods) {
        const cls = cx(marks[m.label], m.dash && 'dash');
        svg += D.box(452, m.y, 170, 30, '', cls) + D.text(537, m.y + 15, m.label, cx('mono', marks[m.label]));
      }
      if (variable) {
        svg += D.box(20, 74, 150, 52, '', variable.cls) + D.text(95, 90, variable.type, cx('mono', variable.cls)) + D.text(95, 110, variable.name, cx('bold', variable.cls))
          + D.text(95, 140, 'biến: kiểu khai báo', 'small');
      }
      if (object) {
        svg += D.box(250, 134, 124, 52, '', object.cls) + D.text(312, 150, 'đối tượng', cx('small', object.cls)) + D.text(312, 170, object.name, cx('bold', object.cls))
          + D.text(312, 199, 'heap: kiểu thật', 'small')
          + D.arrow(170, 112, 248, 150, object.arrow ?? '');
      }
      if (compile) svg += D.arrow(170, 90, 450, centre(compile.to), compile.cls) + D.text(310, (90 + centre(compile.to)) / 2 - 15, compile.note, cx('small', noDash(compile.cls)));
      if (run) svg += D.arrow(374, 160, 450, centre(run.to), run.cls) + D.text(412, 180, 'lúc chạy', cx('small', run.cls));
      if (result) svg += D.box(20, 212, 354, 30, '', result.cls) + D.text(197, 227, result.text, cx('mono', result.cls));
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });

    // The payment part in TypeScript (it dispatches the same way), then the Java lines of the static contrast,
    // which TypeScript cannot express: a static method is not reachable through an instance there.
    const listing = `interface PaymentMethod { pay(amount: number): string; }
class Wallet implements PaymentMethod {
  pay(amount: number) { return "wallet " + amount; }
}
class Card implements PaymentMethod {
  pay(amount: number) { return "card " + amount; }
}
let method: PaymentMethod = new Wallet();
method.pay(100); // "wallet 100": the object decides
method = new Card();
method.pay(100); // "card 100": same call, other object

// Java: a static call is bound to the declared type at
// compile time. TS cannot call a static through an instance.
Animal pet = new Dog();
pet.speak(); // woof: instance method, real type Dog
pet.kind(); // animal: static method, declared type Animal`;
    const at = marker(listing);

    const method = { type: 'PaymentMethod', name: 'method', cls: '' };
    const pet = { type: 'Animal', name: 'pet', cls: '' };
    push({ head: 'interface PaymentMethod { String pay(int amount); }', methods: payments },
      'Interface <code>PaymentMethod</code> chỉ khai báo <code>pay(amount)</code>. Hai class <code>Wallet</code> và <code>Card</code> cùng implement nó, mỗi class có bản <code>pay</code> riêng. Câu hỏi: gặp <code>method.pay(100)</code> thì bản nào chạy?', at('interface PaymentMethod', 'class Wallet', 'class Card'));
    push({ head: 'PaymentMethod method = new Wallet();', methods: payments, variable: { ...method, cls: 'hi' }, object: { name: 'Wallet', cls: 'hi', arrow: 'hi' } },
      'Biến <code>method</code> được khai báo kiểu <code>PaymentMethod</code>, nhưng đối tượng mà biến trỏ tới trên heap là một <code>Wallet</code>. Kiểu khai báo (của biến) và kiểu thật (của đối tượng) là hai thứ khác nhau.', at('new Wallet()'));
    push({ head: 'method.pay(100);', methods: payments, variable: { ...method, cls: 'hi' }, object: { name: 'Wallet', cls: '' }, marks: { 'PaymentMethod.pay()': 'hi' }, compile: { to: 'PaymentMethod.pay()', cls: 'hi dash', note: 'lúc biên dịch' } },
      'Lúc biên dịch, trình biên dịch chỉ nhìn kiểu khai báo: <code>PaymentMethod</code> có <code>pay(int)</code> nên dòng này hợp lệ. Trình biên dịch chưa quyết định bản <code>pay</code> nào sẽ chạy.', at('interface PaymentMethod', '"wallet 100"'));
    push({ head: 'method.pay(100);', methods: payments, variable: method, object: { name: 'Wallet', cls: 'hi', arrow: 'hi' }, marks: { 'Wallet.pay()': 'ok' }, run: { to: 'Wallet.pay()', cls: 'hi' }, result: { text: 'method.pay(100) trả về "wallet 100"', cls: 'ok' } },
      'Lúc chạy, JVM đi theo tham chiếu tới đối tượng, thấy class thật là <code>Wallet</code> và chạy <code>Wallet.pay</code>: kết quả là <code>wallet 100</code>. Việc chọn phương thức lúc chạy, theo kiểu thật của đối tượng, gọi là dynamic dispatch.', at('"wallet " + amount', '"wallet 100"'));
    push({ head: 'method = new Card(); method.pay(100);', methods: payments, variable: method, object: { name: 'Card', cls: 'hi', arrow: 'hi' }, marks: { 'Card.pay()': 'ok' }, run: { to: 'Card.pay()', cls: 'hi' }, result: { text: 'method.pay(100) trả về "card 100"', cls: 'ok' } },
      'Gán <code>method = new Card()</code> rồi gọi lại đúng dòng <code>method.pay(100)</code>: lần này đối tượng là <code>Card</code> nên <code>Card.pay</code> chạy, ra <code>card 100</code>. Cùng một lời gọi nhưng hành vi thay đổi theo đối tượng: đó là đa hình (polymorphism).', at('"card " + amount', 'method = new Card()', '"card 100"'));
    push({ head: 'Animal pet = new Dog(); pet.speak();', methods: animals, variable: pet, object: { name: 'Dog', cls: 'hi', arrow: 'hi' }, marks: { 'Dog.speak()': 'ok' }, run: { to: 'Dog.speak()', cls: 'hi' }, result: { text: 'pet.speak() in ra woof', cls: 'ok' } },
      'Bài đoán output Java số 3 (trang lịch ôn): <code>Animal pet = new Dog()</code>. <code>speak()</code> là phương thức thường (không static) và <code>Dog</code> đã override, tức viết lại bản của riêng mình, nên JVM chọn theo kiểu thật của đối tượng: in ra <code>woof</code>.', at('Animal pet', 'pet.speak()'));
    push({ head: 'pet.kind();', methods: animals, variable: { ...pet, cls: 'hi' }, object: { name: 'Dog', cls: 'dim', arrow: 'dim' }, marks: { 'static Animal.kind()': 'ok', 'static Dog.kind()': 'dim' }, compile: { to: 'static Animal.kind()', cls: 'hi', note: 'gắn lúc biên dịch, theo kiểu khai báo' }, result: { text: 'pet.kind() in ra animal', cls: 'ok' } },
      '<code>kind()</code> là <code>static</code> nên thuộc về class, không thuộc về đối tượng. Ngay lúc biên dịch, lời gọi đã được gắn với <code>Animal.kind</code> theo kiểu khai báo của <code>pet</code>, không hề hỏi đối tượng: in ra <code>animal</code>. <code>Dog.kind</code> chỉ che (hide) <code>Animal.kind</code>, không override.', at('pet.kind()'));
    push({ head: 'pet.speak(); pet.kind();', methods: animals, variable: pet, object: { name: 'Dog', cls: '' }, marks: { 'Dog.speak()': 'ok', 'static Animal.kind()': 'ok' }, compile: { to: 'static Animal.kind()', cls: 'dash', note: 'static: theo kiểu khai báo' }, run: { to: 'Dog.speak()', cls: '' }, result: { text: 'woof, rồi animal', cls: 'ok' } },
      'Quy tắc: phương thức thường được chọn lúc chạy theo kiểu thật của đối tượng (override, đa hình). Phương thức <code>static</code> được chọn lúc biên dịch theo kiểu khai báo của biến, nên không override được.', at('pet.speak()', 'pet.kind()'));

    return { title: 'Dynamic dispatch: cùng một lời gọi, đối tượng quyết định', height: 256, lang: 'TypeScript, then Java', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('dependency-injection', (() => {
    const steps = [];

    // slot: the repository field inside the service. direct: the arrow of a service that owns its MySQL repository.
    // impls: { mysql, memory } each { cls, arrow, note } or absent. stores: { mysql: { label, cls, w }, memory: cls }.
    function draw({ head, caller = null, service = '', slot, direct = null, impls = null, stores = {}, result = null }) {
      let svg = code(16, 16, head, 'bold')
        + D.box(200, 50, 250, 100, '', service) + D.text(325, 70, 'OrderService', cx('bold', service))
        + D.box(212, 96, 226, 36, '', slot.cls) + D.text(325, 114, slot.text, cx(slot.plain ? '' : 'mono', noDash(slot.cls)));
      if (caller) svg += D.box(16, 82, 120, 36, caller.label, caller.cls || '') + D.arrow(136, 100, 198, 100, caller.cls || '', 'place()');
      if (direct !== null) svg += D.arrow(255, 133, 136, 262, direct);
      if (impls?.mysql) {
        const m = impls.mysql;
        svg += D.box(30, 196, 200, 34, '', m.cls) + D.text(130, 213, 'MySqlOrderRepository', cx('mono', m.cls))
          + D.arrow(170, 195, 285, 134, m.arrow) + D.text(188, 172, m.note, cx('small right', noDash(m.arrow)))
          + D.arrow(130, 231, 130, 262, m.cls);
      }
      if (impls?.memory) {
        const m = impls.memory;
        svg += D.box(416, 196, 200, 34, '', m.cls) + D.text(516, 213, 'InMemoryOrderRepository', cx('mono', m.cls))
          + D.arrow(480, 195, 365, 134, m.arrow) + D.text(462, 172, m.note, cx('small left', noDash(m.arrow)))
          + D.arrow(516, 231, 516, 262, m.cls);
      }
      if (stores.mysql) {
        const w = stores.mysql.w || 100;
        svg += D.box(130 - w / 2, 264, w, 32, stores.mysql.label, stores.mysql.cls);
      }
      if (stores.memory !== undefined) svg += D.box(466, 264, 100, 32, 'ArrayList', stores.memory);
      if (result) result.lines.forEach((text, i) => { svg += D.text(543, 90 + i * 18, text, cx('small bold', result.cls)); });
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });
    const mysqlStore = { label: 'MySQL', cls: '' };
    const field = { text: 'OrderRepository repo', cls: 'dash' };
    // Both designs in TypeScript. The coupled service has its own name only so that the listing runs as one file.
    const listing = `// Way 1: this OrderService creates its own repository
class CoupledOrderService {
  private repo = new MySqlOrderRepository();
  place(order: Order) { this.repo.save(order); }
}
new CoupledOrderService().place(order); // test needs MySQL

// Way 2: the repository is passed in as an interface
interface OrderRepository { save(order: Order): void; }
class OrderService {
  private repo: OrderRepository;
  constructor(repo: OrderRepository) { this.repo = repo; }
  place(order: Order) { this.repo.save(order); }
}
class InMemoryOrderRepository implements OrderRepository {
  saved: Order[] = [];
  save(order: Order) { this.saved.push(order); }
}
new OrderService(new MySqlOrderRepository()).place(order);
const fake = new InMemoryOrderRepository();
new OrderService(fake).place(order); // test: no database
console.log(fake.saved.length); // 1`;
    const at = marker(listing);

    push({ head: 'class OrderService { void place(Order order) { ... } }', slot: { text: 'repository: lấy từ đâu?', cls: 'dash hi', plain: true }, stores: { mysql: mysqlStore } },
      '<code>OrderService.place(order)</code> phải lưu đơn hàng vào database qua một repository (class lo việc đọc ghi database). Câu hỏi thiết kế: service lấy repository đó từ đâu? Có hai cách, khác nhau rõ nhất lúc viết test.');
    push({ head: 'private final MySqlOrderRepository repo = new MySqlOrderRepository();', slot: { text: 'new MySqlOrderRepository()', cls: 'bad' }, direct: 'bad', stores: { mysql: mysqlStore } },
      'Cách 1: service tự tạo repository bằng <code>new MySqlOrderRepository()</code> ngay bên trong. Hai class dính chặt vào nhau (coupling cao): cứ có <code>OrderService</code> là có kết nối tới MySQL, code bên ngoài không thay được repository khác.', at('private repo = new MySql'));
    push({ head: 'new OrderService().place(order);', caller: { label: 'Test' }, slot: { text: 'new MySqlOrderRepository()', cls: 'bad' }, direct: 'bad dash', stores: { mysql: { label: 'không có MySQL', cls: 'bad dash', w: 136 } }, result: { lines: ['Test đỏ:', 'không kết nối được MySQL'], cls: 'bad' } },
      'Viết test cho <code>place</code>: test tạo service, service tự tạo repository MySQL, repository đòi một database thật. Máy chạy test không có MySQL thì test thất bại (đỏ) dù logic của service không sai. Muốn đổi database cũng phải sửa service.', at('private repo = new MySql', 'new CoupledOrderService()'));
    push({ head: 'OrderService(OrderRepository repo) { this.repo = repo; }', service: 'hi', slot: { ...field, cls: 'dash hi' }, impls: { mysql: { cls: '', arrow: 'dash', note: 'implements' }, memory: { cls: '', arrow: 'dash', note: 'implements' } }, stores: { mysql: mysqlStore, memory: '' } },
      'Cách 2, dependency injection: phụ thuộc (thứ service cần để chạy, trong ví dụ là repository) được truyền từ ngoài vào. Service chỉ khai báo mình cần một <code>OrderRepository</code> (interface) và nhận qua constructor. Bản cài đặt nào cũng lắp vừa ô này; service không biết và không cần biết đó là bản nào.', at('interface OrderRepository', 'private repo: OrderRepository', 'constructor(repo'));
    push({ head: 'new OrderService(new MySqlOrderRepository());', caller: { label: 'Production' }, slot: field, impls: { mysql: { cls: 'hi', arrow: 'hi', note: 'truyền vào' }, memory: { cls: 'dim', arrow: 'dim dash', note: '' } }, stores: { mysql: { label: 'MySQL', cls: 'hi' }, memory: 'dim' }, result: { lines: ['Chạy thật:', 'lưu vào MySQL'], cls: 'hi' } },
      'Production: đoạn code khởi động ứng dụng tạo <code>MySqlOrderRepository</code> rồi truyền vào service. Service chạy với MySQL thật như ở cách 1, nhưng việc chọn dùng bản nào giờ nằm bên ngoài service.', at('new OrderService(new MySql'));
    push({ head: 'new OrderService(new InMemoryOrderRepository());', caller: { label: 'Test', cls: 'ok' }, slot: field, impls: { mysql: { cls: 'dim', arrow: 'dim dash', note: '' }, memory: { cls: 'ok', arrow: 'ok', note: 'truyền vào' } }, stores: { mysql: { label: 'MySQL', cls: 'dim' }, memory: 'ok' }, result: { lines: ['Test xanh:', 'không cần database'], cls: 'ok' } },
      'Test: truyền vào <code>InMemoryOrderRepository</code>, một bản giả lưu đơn vào <code>ArrayList</code>. Không cần database, test chạy được ở mọi máy và kiểm tra được đơn đã lưu. Code của <code>OrderService</code> không đổi một dòng.', at('const fake', 'new OrderService(fake)', 'fake.saved.length'));
    push({ head: 'OrderService(OrderRepository repo)', service: 'ok', slot: { ...field, cls: 'dash ok' }, impls: { mysql: { cls: '', arrow: 'dash', note: 'production' }, memory: { cls: '', arrow: 'dash', note: 'test' } }, stores: { mysql: mysqlStore, memory: '' } },
      'Quy tắc: không <code>new</code> phụ thuộc bên trong class mà nhận qua constructor dưới dạng interface. Coupling giảm, test thay được bản giả, đổi database không sửa service. Dựa vào interface thay vì class cụ thể là chữ D trong SOLID (Dependency Inversion); dependency injection là cách thực hiện nguyên tắc đó.', at('interface OrderRepository', 'constructor(repo'));

    return { title: 'Dependency injection: tự tạo phụ thuộc hay nhận từ ngoài', height: 310, lang: 'TypeScript', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('git-merge-rebase', (() => {
    const steps = [];
    // Short hashes copied from the scratch repository built for this demo (fixed author and dates).
    const all = {
      A: { x: 56, y: 196, hash: '8156770' },
      B: { x: 146, y: 196, hash: '710f569' },
      E: { x: 256, y: 196, hash: 'acd74df' },
      C: { x: 226, y: 112, hash: '1f97517' },
      D: { x: 316, y: 112, hash: 'da6b06f' },
      M: { x: 406, y: 196, hash: 'f39d8d1' },
      'C′': { x: 346, y: 196, hash: '63a5c85' },
      'D′': { x: 436, y: 196, hash: '25699cc' },
    };
    const base = [['A', 'B'], ['B', 'E'], ['B', 'C'], ['C', 'D']];

    // cls: commit -> modifier. edges: [from, to, modifier]. copies: [from, to] dashed "replayed" arrows.
    function draw({ head, mono = true, doing = '', edges, cls = {}, main, mainCls = '', feature, featureCls = '', copies = [], note = null }) {
      let svg = (mono ? code(16, 16, head, 'bold') : title(16, 16, head)) + D.text(624, 16, doing, 'small right');
      const names = [...new Set(edges.flatMap(([from, to]) => [from, to]))];
      for (const [from, to, mod = ''] of edges) svg += edge(all[from], all[to], mod);
      for (const name of names) {
        const c = all[name];
        const mod = cls[name] || '';
        svg += commit(c.x, c.y, name, mod) + D.text(c.x, c.y === 196 ? 224 : 84, c.hash, cx('mono', noDash(mod)));
      }
      for (const [from, to] of copies) {
        svg += D.arrow(all[from].x + 14.8, all[from].y + 10.3, all[to].x - 15.6, all[to].y - 10.9, 'hi dash')
          + D.text((all[from].x + all[to].x) / 2 - 38, (all[from].y + all[to].y) / 2 + 12, 'chép lại', 'small hi');
      }
      svg += D.pointer(all[main].x, 234, 'main', mainCls, 'up');
      svg += all[feature].y === 196 ? D.pointer(all[feature].x, 176, 'feature', featureCls, 'down') : D.pointer(all[feature].x, 74, 'feature', featureCls, 'down');
      if (note) note.lines.forEach((text, i) => { svg += D.text(note.x, note.y + i * 16, text, cx('small bold left', note.cls)); });
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });
    const merged = [...base, ['E', 'M'], ['D', 'M']];
    const old = { C: 'dim dash', D: 'dim dash' };
    const oldEdges = [['A', 'B'], ['B', 'E'], ['B', 'C', 'dim dash'], ['C', 'D', 'dim dash']];
    const linear = [['A', 'B'], ['B', 'E'], ['E', 'C′'], ['C′', 'D′']];
    // The commands in the order they are run. The reset is what "going back to before the merge" is in a real repository.
    const listing = `git log --graph --oneline --all  # two branches fork at B
git switch main                  # way 1: merge
git merge feature                # commit M, parents E and D
git log --graph --oneline        # C, D, E keep their hashes
git reset --hard HEAD~1          # undo the merge: main at E
git switch feature               # way 2: rebase
git rebase main                  # copies C, D on top of E
git log --graph --oneline        # one line: A B E C' D'
git switch main                  # main is still at E
git merge feature                # fast-forward to D'`;
    const at = marker(listing);

    push({ head: 'Hai nhánh đã rẽ đôi từ B', mono: false, edges: base, main: 'E', feature: 'D' },
      'Hình là đồ thị commit: thời gian đi từ trái sang phải, cạnh mỗi commit là mã hash thật của commit đó. Nhánh <code>feature</code> tách ra từ B và có thêm C, D. Trong lúc đó <code>main</code> có thêm E. Có hai cách đưa C, D vào <code>main</code>.', at('--all'));
    push({ head: 'git switch main && git merge feature', edges: [...base, ['E', 'M', 'hi'], ['D', 'M', 'hi']], cls: { M: 'hi' }, main: 'M', mainCls: 'hi', feature: 'D', note: { x: 432, y: 188, cls: 'hi', lines: ['merge commit', 'hai cha: E và D'] } },
      `Cách 1, merge: đứng ở <code>main</code> và chạy <code>git merge feature</code>. Git tạo một merge commit M (${all.M.hash}) có hai commit cha là E và D, rồi dời <code>main</code> tới đó. <code>feature</code> vẫn đứng ở D.`, at('way 1: merge', 'commit M'));
    push({ head: 'git log --graph', edges: merged, cls: { A: 'ok', B: 'ok', C: 'ok', D: 'ok', E: 'ok', M: 'ok' }, main: 'M', feature: 'D', note: { x: 432, y: 188, cls: 'ok', lines: ['không hash nào đổi', 'thêm 1 merge commit'] } },
      'Sau merge, C, D và E giữ nguyên hash: không commit nào bị viết lại. Lịch sử ghi đúng chuyện đã xảy ra, kể cả chỗ rẽ nhánh rồi nhập lại, nên merge an toàn cho nhánh nhiều người dùng chung.', at('keep their hashes'));
    push({ head: 'git switch feature && git rebase main', edges: base, cls: { C: 'hi', D: 'hi' }, main: 'E', feature: 'D', featureCls: 'hi' },
      'Quay lại lúc chưa merge để thử cách 2, rebase: đứng ở <code>feature</code> và chạy <code>git rebase main</code>. Git sẽ lấy lần lượt C rồi D và áp lại từng commit lên trên đỉnh <code>main</code>, tức là sau E.', at('undo the merge', 'way 2: rebase', 'copies C, D'));
    push({ head: 'git rebase main', doing: 'đang áp lại C', edges: [['A', 'B'], ['B', 'E'], ['B', 'C', 'dim dash'], ['C', 'D'], ['E', 'C′', 'hi']], cls: { C: 'dim dash', 'C′': 'hi' }, main: 'E', feature: 'D', copies: [['C', 'C′']] },
      `Git áp lại C lên trên E. Nội dung thay đổi vẫn như C, nhưng commit cha giờ là E chứ không phải B, nên kết quả là một commit mới C′ với hash mới: ${all['C′'].hash} thay cho ${all.C.hash}.`, at('copies C, D'));
    push({ head: 'git rebase main', doing: 'đang áp lại D', edges: [...oldEdges, ['E', 'C′'], ['C′', 'D′', 'hi']], cls: { ...old, 'D′': 'hi' }, main: 'E', feature: 'D′', featureCls: 'hi', copies: [['D', 'D′']] },
      `Git áp lại D thành D′ (${all['D′'].hash}) rồi dời <code>feature</code> sang D′. C và D cũ không còn nhánh nào trỏ tới và sẽ bị dọn. Người đã kéo C, D cũ về máy sẽ có lịch sử lệch với nhánh mới; vì vậy không rebase nhánh đang dùng chung.`, at('copies C, D'));
    push({ head: 'git log --graph', edges: linear, cls: { A: 'ok', B: 'ok', E: 'ok', 'C′': 'ok', 'D′': 'ok' }, main: 'E', feature: 'D′', note: { x: 470, y: 188, cls: 'ok', lines: ['một đường thẳng', 'không có merge commit'] } },
      'Kết quả: lịch sử thẳng một hàng A, B, E, C′, D′, như thể <code>feature</code> vừa được tách ra từ E. <code>main</code> vẫn ở E, nằm ngay phía sau <code>feature</code> trên cùng một đường.', at('one line:'));
    push({ head: 'git switch main && git merge feature', edges: linear, main: 'D′', mainCls: 'hi', feature: 'D′', note: { x: 470, y: 188, cls: 'hi', lines: ['fast-forward:', 'main tiến thẳng tới D′'] } },
      'Quy tắc: <code>merge</code> giữ nguyên lịch sử và thêm một merge commit. <code>rebase</code> viết lại các commit (hash mới) để lịch sử thẳng; sau đó <code>main</code> chỉ việc tiến thẳng tới D′ (fast-forward). Chỉ rebase nhánh của riêng mình.', at('still at E', 'fast-forward'));

    return { title: 'git merge và git rebase trên cùng một đồ thị commit', height: 288, lang: 'Git', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('git-reset-revert', (() => {
    const steps = [];
    // Short hashes copied from the scratch repository built for this demo.
    const all = {
      A: { x: 70, hash: '8156770' },
      B: { x: 170, hash: '710f569' },
      C: { x: 270, hash: '8c5b9b2' },
      R: { x: 370, hash: '436ccc2' },
    };
    const Y = 122;

    // show: commits drawn, in order. cls: commit -> modifier. main / origin: the commit each pointer sits on.
    function draw({ head, mono = true, show, cls = {}, main, mainCls = '', origin, originCls = '', panel }) {
      let svg = mono ? code(16, 16, head, 'bold') : title(16, 16, head);
      show.forEach((name, i) => {
        const mod = cls[name] || '';
        if (i > 0) svg += edge({ x: all[show[i - 1]].x, y: Y }, { x: all[name].x, y: Y }, mod.includes('dim') ? 'dim dash' : '');
        svg += commit(all[name].x, Y, name, mod) + D.text(all[name].x, Y + 28, all[name].hash, cx('mono', noDash(mod)));
      });
      svg += D.pointer(all[main].x, Y + 38, 'main', mainCls, 'up') + D.pointer(all[origin].x, Y - 20, 'origin/main', originCls, 'down');
      svg += D.box(456, Y - 30, 172, 60, '', panel.cls) + D.text(542, Y - 12, panel.label, cx('small', panel.cls)) + D.text(542, Y + 10, panel.value, cx('bold', panel.cls));
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });
    const codeOf = (value, cls = '') => ({ label: 'Code trên main', value, cls });
    // The commands of the three situations the frames walk through.
    const listing = `# Case 1: the bad commit C is already pushed
git revert ${all.C.hash}       # new commit R that undoes C
git push                 # accepted: main only moved forward

# Case 2: C is committed locally, not pushed yet
git reset --hard HEAD~1  # main moves back to B, C is dropped

# Case 3, the mistake: reset although C was pushed
git reset --hard HEAD~1  # local main is now behind origin
git push                 # rejected: non-fast-forward`;
    const at = marker(listing);

    push({ head: 'Commit C có lỗi và đã được push', mono: false, show: ['A', 'B', 'C'], cls: { C: 'bad' }, main: 'C', origin: 'C', panel: codeOf('A + B + C', 'bad') },
      `Nhánh <code>main</code> có ba commit, trong đó C (${all.C.hash}) có lỗi. C đã được push: <code>origin/main</code> (bản của <code>main</code> trên server, cả nhóm dùng chung) cũng đang ở C. Việc cần làm: gỡ thay đổi của C ra khỏi code.`, at('# Case 1'));
    push({ head: `git revert ${all.C.hash}`, show: ['A', 'B', 'C', 'R'], cls: { C: 'bad', R: 'hi' }, main: 'R', mainCls: 'hi', origin: 'C', panel: codeOf('A + B', 'ok') },
      `<code>git revert</code> không xoá gì cả. Lệnh này tạo một commit mới R (${all.R.hash}) chứa thay đổi ngược lại với C, và <code>main</code> tiến lên R. Code tại R giống hệt code tại B.`, at('git revert'));
    push({ head: 'git push', show: ['A', 'B', 'C', 'R'], cls: { A: 'ok', B: 'ok', C: 'ok', R: 'ok' }, main: 'R', origin: 'R', originCls: 'ok', panel: { label: 'git push', value: 'thành công', cls: 'ok' } },
      'Lịch sử chỉ dài thêm: C vẫn còn đó, R ghi lại việc đã hoàn tác. <code>git push</code> chạy bình thường vì <code>main</code> chỉ tiến lên, không lùi; đồng nghiệp chỉ cần <code>git pull</code> là có bản sửa. Vì vậy <code>revert</code> an toàn cho nhánh chung.', at('accepted'));
    push({ head: 'Trường hợp khác: C mới commit trên máy, chưa push', mono: false, show: ['A', 'B', 'C'], cls: { C: 'bad' }, main: 'C', origin: 'B', panel: codeOf('A + B + C', 'bad') },
      'Trường hợp khác: C vừa commit trên máy mình và chưa push, nên <code>origin/main</code> vẫn ở B. Chưa ai nhìn thấy C, vì vậy có thể gỡ hẳn nó khỏi nhánh.', at('# Case 2'));
    push({ head: 'git reset --hard HEAD~1', show: ['A', 'B', 'C'], cls: { C: 'dim dash' }, main: 'B', mainCls: 'hi', origin: 'B', panel: codeOf('A + B', 'ok') },
      '<code>git reset</code> không tạo commit mà dời con trỏ nhánh <code>main</code> lùi về B. C rơi khỏi nhánh, lịch sử như chưa từng có C. <code>--hard</code> bỏ luôn thay đổi của C và mọi thay đổi chưa commit; <code>--soft</code> giữ thay đổi của C ở staging (vùng chờ commit) để sửa rồi commit lại.', at('main moves back to B'));
    push({ head: 'git reset --hard HEAD~1 && git push', show: ['A', 'B', 'C'], cls: { C: 'bad' }, main: 'B', mainCls: 'bad', origin: 'C', panel: { label: 'git push', value: 'bị từ chối', cls: 'bad' } },
      'Nếu C đã push mà vẫn <code>reset</code>: <code>main</code> trên máy lùi về B trong khi <code>origin/main</code> còn ở C. <code>git push</code> bị từ chối (non-fast-forward) vì <code>main</code> trên máy đang ở sau server; ép bằng <code>--force</code> thì C bị xoá luôn trên nhánh chung của cả nhóm. Vì vậy <code>reset</code> chỉ dành cho commit chưa push.', at('behind origin', 'rejected'));

    // Last frame: both outcomes side by side.
    const lane = (y, label, names, cls, text) => {
      let svg = code(16, y, label, 'bold');
      const xs = [190, 270, 350, 430];
      names.forEach((name, i) => {
        const mod = cls[name] || '';
        if (i > 0) svg += edge({ x: xs[i - 1], y }, { x: xs[i], y }, mod.includes('dim') ? 'dim dash' : '');
        svg += commit(xs[i], y, name, mod);
      });
      return svg + text.map((str, i) => D.text(470, y - 8 + i * 16, str, 'small left')).join('');
    };
    steps.push({
      svg: title(16, 16, 'Cùng gỡ commit C, hai cách khác nhau')
        + lane(78, 'git revert', ['A', 'B', 'C', 'R'], { R: 'ok' }, ['thêm commit R đảo ngược C', 'lịch sử giữ nguyên'])
        + D.pointer(430, 96, 'main', '', 'up')
        + lane(166, 'git reset', ['A', 'B', 'C'], { C: 'dim dash' }, ['dời con trỏ lùi về B', 'C rơi khỏi nhánh'])
        + D.pointer(270, 184, 'main', '', 'up'),
      caption: 'Quy tắc: commit đã push lên nhánh chung thì dùng <code>revert</code> (thêm một commit đảo ngược, lịch sử giữ nguyên). Commit còn nằm trên máy mình thì dùng được <code>reset</code> (dời con trỏ nhánh lùi lại, viết lại lịch sử).',
      line: at('git revert', 'main moves back to B'),
    });

    return { title: 'Gỡ một commit lỗi: git revert hay git reset', height: 238, lang: 'Git', code: listing, steps };
  })());

  // ---------------------------------------------------------------------------------------------------------
  Demo.register('docker-layers', (() => {
    const steps = [];
    const good = [
      ['FROM node:22-alpine', 'Alpine Linux + Node 22'],
      ['WORKDIR /app', 'thư mục /app'],
      ['COPY package*.json ./', 'file khai báo thư viện'],
      ['RUN npm ci', 'node_modules (thư viện)'],
      ['COPY . .', 'mã nguồn'],
      ['CMD ["node", "server.js"]', 'cấu hình: lệnh khởi động'],
    ];
    const bad = [
      good[0],
      good[1],
      ['COPY . .', 'mã nguồn + file khai báo'],
      good[3],
      good[5],
    ];
    const rowY = (i) => 62 + i * 36;

    // states: per instruction { cls, text } for the layer box and its status; undefined means "not reached yet".
    function draw({ head, mono = true, file, states = [], note = '' }) {
      let svg = (mono ? code(16, 16, head, 'bold') : title(16, 16, head))
        + D.text(16, 38, 'Dockerfile', 'small left') + D.text(290, 38, 'Layer của image', 'small left') + D.text(624, 16, note, 'small right');
      file.forEach(([instruction, content], i) => {
        const state = states[i];
        const cls = state ? state.cls : 'dim';
        const config = instruction.startsWith('CMD');
        svg += code(16, rowY(i), instruction, state && cls !== '' ? cx('bold', cls) : '')
          + D.arrow(230, rowY(i), 286, rowY(i), state ? cls : 'dim')
          + D.box(290, rowY(i) - 14, 200, 28, state ? content : '', cx(cls, (config || !state) && 'dash'))
          + (state ? D.text(500, rowY(i), state.text, cx('bold left', cls)) : '');
      });
      return svg;
    }
    const push = (frame, caption, mark = []) => steps.push({ svg: draw(frame), caption, line: mark });
    const built = { cls: 'hi', text: 'tạo mới' };
    const cached = { cls: 'ok', text: 'dùng cache' };
    const kept = { cls: '', text: '' };
    // The drawing shows the Dockerfile, so the listing is the other half: the commands typed ($ lines) and the
    // cache decision that docker build makes for each instruction, written as JavaScript.
    const listing = `$ docker build -t shop .
function build(dockerfile) {
  let cached = true; // false from the first miss onwards
  return dockerfile.map((step) => { // top to bottom
    // step.files: what a COPY reads (nothing for RUN)
    const key = step.instruction + checksum(step.files);
    cached = cached && cache.has(key);
    if (cached) return cache.get(key); // reuse the layer
    cache.set(key, run(step)); // run it: slow for npm ci
    return cache.get(key);
  });
}
$ docker run -d -p 8080:3000 shop  # container 1
$ docker run -d -p 8081:3000 shop  # same image, own layer`;
    const at = marker(listing);
    const missLines = at('cached = cached &&', 'cache.set');

    push({ head: 'Dockerfile của một ứng dụng Node', mono: false, file: good },
      'Docker dựng image (bản đóng gói ứng dụng) theo Dockerfile, đọc lần lượt từ trên xuống. Chú ý thứ tự: <code>package*.json</code> (file khai báo thư viện) được chép vào và thư viện được cài trước, toàn bộ mã nguồn chép sau. Thứ tự này quyết định build lại nhanh hay chậm.', at('top to bottom'));
    push({ head: 'docker build -t shop .', file: good, states: [{ cls: 'hi', text: 'tải image nền' }, built, built, { cls: 'hi', text: 'tạo mới, lâu nhất' }, built, { cls: 'hi', text: 'ghi cấu hình' }] },
      'Lần build đầu: mỗi lệnh chạy và tạo một layer (lớp chứa thay đổi do lệnh đó tạo ra) chồng lên layer trước; Docker lưu từng layer vào cache. <code>RUN npm ci</code> tải và cài thư viện nên thường là bước lâu nhất. <code>CMD</code> chỉ ghi cấu hình, không thêm file.', at('$ docker build', 'cache.set'));
    push({ head: 'docker build -t shop .', note: 'vừa sửa server.js', file: good, states: [cached, cached, cached, cached] },
      'Sửa <code>server.js</code> rồi build lại. Docker xét từng lệnh từ trên xuống: nếu lệnh không đổi và các file lệnh đó chép cũng không đổi thì Docker lấy layer từ cache. <code>package*.json</code> không đổi, nên cả bước chép lẫn <code>npm ci</code> đều dùng lại cache.', at('const key', 'cached = cached &&', 'reuse the layer'));
    push({ head: 'docker build -t shop .', note: 'vừa sửa server.js', file: good, states: [cached, cached, cached, cached, { cls: 'hi', text: 'chạy lại, nhanh' }, { cls: 'hi', text: 'ghi cấu hình' }] },
      'Tới <code>COPY . .</code>: mã nguồn đã đổi nên cache của bước này hết hiệu lực, và mọi bước phía sau cũng phải làm lại. Trong Dockerfile này, phía sau chỉ còn <code>CMD</code>, nên lần build xong gần như ngay.', missLines);
    push({ head: 'Thứ tự khác: chép tất cả trước, cài sau', mono: false, file: bad, states: [kept, kept, { cls: 'bad', text: 'chép trước' }, { cls: 'bad', text: 'cài sau' }, kept] },
      'Giờ đổi thứ tự: <code>COPY . .</code> chép mọi thứ (cả mã nguồn lẫn <code>package*.json</code>) trước, rồi mới <code>RUN npm ci</code>. Lần build đầu vẫn cho ra image chạy y hệt. Khác biệt chỉ lộ ra khi build lại.');
    push({ head: 'docker build -t shop .', note: 'vừa sửa server.js', file: bad, states: [cached, cached, { cls: 'bad', text: 'chạy lại' }, { cls: 'bad', text: 'cài lại từ đầu' }, { cls: '', text: 'ghi cấu hình' }] },
      'Sửa <code>server.js</code> và build lại: layer của <code>COPY . .</code> chứa mã nguồn nên mất cache, kéo theo <code>RUN npm ci</code> phía sau phải cài lại toàn bộ thư viện dù <code>package*.json</code> không đổi. Sửa một dòng code là một lần cài lại.', missLines);

    // One image, two containers. written: container 1 has written a file into its own writable layer.
    function containers(written) {
      const box = (x, name, port, layer, cls) => D.box(x, 50, 292, 96, '', '')
        + D.text(x + 146, 66, `Container ${name}`, 'bold')
        + D.text(x + 146, 88, `docker run -d -p ${port}:3000 shop`, 'mono')
        + D.box(x + 16, 106, 260, 30, layer, cx('dash', cls));
      return title(16, 16, written ? 'Container 1 ghi file log.txt: chỉ mình nó có' : 'Một image, hai container')
        + box(16, '1', 8080, written ? 'lớp ghi riêng: có log.txt' : 'lớp ghi riêng (trống)', written ? 'hi' : '')
        + box(332, '2', 8081, written ? 'lớp ghi riêng: không có log.txt' : 'lớp ghi riêng (trống)', '')
        + D.arrow(162, 147, 250, 194, '', '') + D.arrow(478, 147, 390, 194, '', '')
        + D.box(170, 196, 300, 58, '', 'ok') + D.text(320, 214, 'Image shop', 'bold ok') + D.text(320, 236, 'các layer chỉ đọc, dùng chung', 'small ok');
    }
    steps.push({
      svg: containers(false),
      caption: 'Image là bản đóng gói chỉ đọc. Mỗi lệnh <code>docker run</code> tạo một container: một tiến trình chạy trên các layer của image, cộng thêm một lớp ghi mỏng của riêng container đó. Hai container dùng chung một image; cổng 8080 và 8081 của máy chủ (host) nối vào cổng 3000 của từng container.',
      line: at('8080:3000', '8081:3000'),
    });
    steps.push({
      svg: containers(true),
      caption: 'Quy tắc: trong Dockerfile, thứ ít đổi đặt trước, thứ hay đổi đặt sau để cache còn dùng được. Image chỉ đọc và dùng chung; file ghi trong container chỉ nằm ở lớp ghi của container đó và mất khi xoá container, nên dữ liệu cần giữ phải đặt trong volume (vùng lưu nằm ngoài container).',
    });

    return { title: 'Docker: layer, cache khi build lại, image và container', height: 270, lang: 'Pseudo code', code: listing, steps };
  })());
})();
