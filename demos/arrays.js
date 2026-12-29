// Array, hashing and sorting demos. Every frame is produced by running the real algorithm on small data,
// so a picture cannot disagree with the algorithm it explains.

Demo.register('two-pointers', (() => {
  const { D } = Demo;
  const values = [10, 20, 35, 40, 55, 70, 90];
  const target = 95;
  const row = { x: 112, y: 66, w: 56, h: 40 };
  const steps = [];

  // drop: index of the cell this comparison rules out. note: the line above the cells.
  function draw(l, r, { found = false, drop = -1, note = '' } = {}) {
    const mark = found ? 'ok' : 'hi';
    const cls = (i) => (i < l || i > r ? 'dim' : i === drop ? 'bad' : i === l || i === r ? mark : '');
    const below = row.y + row.h + 22;
    return D.text(320, 18, `Tìm hai số có tổng ${target} trong mảng đã sắp xếp`, 'bold')
      + (note ? D.text(320, 44, note, `bold ${mark}`) : '')
      + D.cells(values, { ...row, cls })
      + D.pointer(D.cellX(l, row), below, 'l', `${l === drop ? 'bad' : mark} mono`)
      + D.pointer(D.cellX(r, row), below, 'r', `${r === drop ? 'bad' : mark} mono`);
  }
  // The listing shown beside the drawing. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function pairSumSorted(nums, target) {
  let l = 0, r = nums.length - 1;
  while (l < r) {
    const sum = nums[l] + nums[r];
    if (sum === target) return [l, r];
    if (sum < target) l++;
    else r--;
  }
  return [];
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const push = (svg, caption, line) => steps.push({ svg, caption, line });

  let l = 0;
  let r = values.length - 1;
  let looks = 0;
  push(draw(l, r), `Cần tìm một cặp số có tổng đúng bằng ${target} trong mảng ${values.length} số đã sắp xếp tăng dần. Dùng hai con trỏ (pointer), tức hai biến giữ vị trí ô: <code>l</code> đặt ở đầu mảng (số nhỏ nhất), <code>r</code> đặt ở cuối mảng (số lớn nhất).`, at('let l = 0'));
  while (l < r) {
    const a = values[l];
    const b = values[r];
    const sum = a + b;
    looks++;
    if (sum === target) {
      push(draw(l, r, { found: true, note: `${a} + ${b} = ${sum}, đúng bằng ${target}` }), `${a} + ${b} = ${sum}, đúng bằng tổng cần tìm. Cặp số nằm ở <code>l = ${l}</code> và <code>r = ${r}</code>, tìm ra sau ${looks} lần so sánh.`, [at('const sum'), at('return [l, r]')]);
      break;
    }
    if (sum < target) {
      push(draw(l, r, { drop: l, note: `${a} + ${b} = ${sum}, nhỏ hơn ${target}` }), `${a} + ${b} = ${sum}, nhỏ hơn tổng cần tìm. ${a} ghép với số lớn nhất còn lại (${b}) mà vẫn thiếu thì ghép với số nào cũng thiếu: loại ${a}, dời <code>l</code> sang phải một ô.`, [at('const sum'), at('l++')]);
      l++;
    } else {
      push(draw(l, r, { drop: r, note: `${a} + ${b} = ${sum}, lớn hơn ${target}` }), `${a} + ${b} = ${sum}, lớn hơn tổng cần tìm. ${b} ghép với số nhỏ nhất còn lại (${a}) mà vẫn thừa thì ghép với số nào cũng thừa: loại ${b}, dời <code>r</code> sang trái một ô.`, [at('const sum'), at('r--')]);
      r--;
    }
  }
  const pairs = values.length * (values.length - 1) / 2;
  push(draw(l, r, { found: true, note: `${looks} lần so sánh, thay vì thử ${pairs} cặp` }), `Mỗi lần so sánh loại hẳn được một số, nên cần tối đa n − 1 = ${values.length - 1} lần so sánh: thời gian O(n), bộ nhớ O(1). Cách thử mọi cặp phải xét ${pairs} cặp, tức O(n²). Điều kiện bắt buộc: mảng đã sắp xếp.`, at('while (l < r)'));
  return { title: 'Two pointers: tìm cặp có tổng cho trước', height: 180, lang: 'JavaScript', code, steps };
})());

Demo.register('sliding-window', (() => {
  const { D } = Demo;
  const s = 'abcbdea';
  const row = { x: 126, y: 84, w: 52, h: 40 };
  const rowEnd = row.x + s.length * (row.w + 4) - 4;
  const steps = [];

  // dup: index of the earlier copy of s[right] inside the window. done: start of the best window, for the last frame.
  function draw(left, right, best, { dup = -1, done = -1 } = {}) {
    const cls = done >= 0
      ? (i) => (i >= done && i < done + best ? 'ok' : 'dim')
      : (i) => (i === dup || (dup >= 0 && i === right) ? 'bad' : i < left ? 'dim' : i <= right ? 'hi' : '');
    let svg = D.text(320, 18, 'Chuỗi con dài nhất không lặp ký tự', 'bold') + D.cells([...s], { ...row, cls });
    let status = 'Cửa sổ: chưa có ký tự nào';
    if (done >= 0) {
      status = `Chuỗi con dài nhất: ${s.slice(done, done + best)}`;
    } else if (right >= 0) {
      svg += D.pointer(D.cellX(right, row), row.y - 2, 'right', dup >= 0 ? 'bad' : 'hi', 'down')
        + D.pointer(D.cellX(left, row), row.y + row.h + 22, 'left', 'hi');
      const text = s.slice(left, right + 1);
      status = dup >= 0 ? `Cửa sổ: ${text}, lặp ${s[right]}` : `Cửa sổ: ${text}, dài ${text.length}`;
    }
    return svg + D.text(row.x, 208, status, dup >= 0 ? 'left bad' : 'left')
      + D.text(rowEnd, 208, `Dài nhất đến giờ: ${best}`, 'right bold ok');
  }
  // The listing shown beside the drawing. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function longestUniqueSubstring(s) {
  const last = new Map(); // char -> last index seen
  let best = 0, left = 0;
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    if (last.has(c) && last.get(c) >= left) {
      left = last.get(c) + 1; // jump past the old copy
    }
    last.set(c, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const push = (svg, caption, line) => steps.push({ svg, caption, line });
  const added = [at('const c'), at('if (last.has(c)'), at('best = Math.max')]; // a character that does not repeat

  const last = new Map(); // char -> last index seen
  let best = 0;
  let bestStart = 0;
  let left = 0;
  push(draw(left, -1, best), `Cho chuỗi <code>${s}</code>. Cần tìm đoạn ký tự liên tiếp dài nhất không có ký tự nào lặp lại. Cửa sổ (window) là đoạn đang xét, từ biên trái <code>left</code> tới biên phải <code>right</code>, và chỉ hợp lệ khi không có ký tự lặp. Ban đầu cửa sổ chưa chứa gì.`, [at('const last'), at('let best')]);
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    const seenAt = last.has(c) ? last.get(c) : -1;
    const before = best;
    const repeated = seenAt >= left;
    if (repeated) {
      push(draw(left, right, best, { dup: seenAt }), `<code>right = ${right}</code>: thêm <code>${c}</code>, nhưng cửa sổ đã có <code>${c}</code> ở vị trí ${seenAt}. Cửa sổ <code>${s.slice(left, right + 1)}</code> có ký tự lặp nên không còn hợp lệ: phải thu biên trái.`, [at('const c'), at('if (last.has(c)')]);
      left = seenAt + 1;
    }
    last.set(c, right);
    const length = right - left + 1;
    if (length > best) { best = length; bestStart = left; }
    const text = s.slice(left, right + 1);
    const record = length > before ? 'dài nhất từ đầu tới giờ' : `chưa vượt mức dài nhất đến giờ là ${best}`;
    if (repeated) {
      push(draw(left, right, best), `Thu biên trái tới ngay sau ký tự <code>${c}</code> cũ: <code>left = ${seenAt} + 1 = ${left}</code>. Cửa sổ còn <code>${text}</code>, dài ${length}, hợp lệ trở lại; ${record}.`, [at('left = last.get(c) + 1'), at('best = Math.max')]);
    } else if (seenAt >= 0) {
      push(draw(left, right, best), `<code>right = ${right}</code>: thêm <code>${c}</code>. Ký tự này từng xuất hiện ở vị trí ${seenAt}, nhưng vị trí đó đã nằm ngoài cửa sổ (${seenAt} nhỏ hơn <code>left = ${left}</code>) nên không tính là lặp. Cửa sổ <code>${text}</code> dài ${length}, ${record}.`, added);
    } else {
      push(draw(left, right, best), `<code>right = ${right}</code>: thêm <code>${c}</code> vào cửa sổ. Cửa sổ chưa có ký tự này nên vẫn hợp lệ. Cửa sổ <code>${text}</code> dài ${length}, ${record}.`, added);
    }
  }
  push(draw(left, s.length - 1, best, { done: bestStart }), `Kết quả: độ dài ${best}, ứng với đoạn <code>${s.slice(bestStart, bestStart + best)}</code>. <code>right</code> đi một lượt ${s.length} bước, <code>left</code> chỉ tiến chứ không lùi, nên tổng chi phí là O(n). Cách thử mọi đoạn con tốn ít nhất O(n²).`, at('return best'));
  return { title: 'Sliding window: mở biên phải, thu biên trái', height: 230, lang: 'JavaScript', code, steps };
})());

Demo.register('prefix-sum', (() => {
  const { D } = Demo;
  const spend = [30, 50, 20, 70, 40, 60, 10];
  const query = { l: 2, r: 5 };
  const top = { x: 164, y: 52, w: 56, h: 40, gap: 4, index: false };
  const bottom = { x: 104, y: 132, w: 56, h: 40, gap: 4 }; // P[i + 1] sits right under a[i]
  const steps = [];
  const between = (i, from, to) => i >= from && i <= to;

  // prefix: the P cells filled so far, or null to hide the P row. arrowTo: the P index that just received a[arrowTo - 1].
  function draw(prefix, { aCls = () => '', pCls = () => '', arrowTo = -1, formula = '', formulaCls = '' } = {}) {
    let svg = D.text(320, 16, `Chi tiêu ${spend.length} ngày, đơn vị nghìn đồng`, 'bold')
      + D.text(12, 38, 'Ngày', 'small left') + spend.map((_, i) => D.text(D.cellX(i, top), 38, i, 'small')).join('')
      + D.text(12, top.y + top.h / 2, 'Chi tiêu a', 'left') + D.cells(spend, { ...top, cls: aCls });
    if (prefix) {
      const slots = Array.from({ length: spend.length + 1 }, (_, i) => (i < prefix.length ? prefix[i] : ''));
      svg += D.text(12, bottom.y + bottom.h / 2, 'Cộng dồn P', 'left')
        + D.cells(slots, { ...bottom, cls: (i) => (i < prefix.length ? pCls(i) : 'dash') })
        + D.text(12, bottom.y + bottom.h + 12, 'Chỉ số', 'small left');
    }
    if (arrowTo > 0) svg += D.arrow(D.cellX(arrowTo - 1, top), top.y + top.h + 3, D.cellX(arrowTo, bottom), bottom.y - 3, 'hi');
    return svg + (formula ? D.text(320, 214, formula, `bold ${formulaCls}`.trim()) : '');
  }
  // The listing shown beside the drawing. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function buildPrefix(a) {
  const P = [0]; // P[i] = sum of the first i numbers
  for (let i = 0; i < a.length; i++) {
    P[i + 1] = P[i] + a[i];
  }
  return P;
}

// Sum of a[l..r], both ends included.
function rangeSum(P, l, r) {
  return P[r + 1] - P[l];
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const push = (svg, caption, line) => steps.push({ svg, caption, line });
  const { l, r } = query;
  const inRange = (i) => (between(i, l, r) ? 'hi' : '');

  push(draw(null, { aCls: inRange, formula: `Tổng từ ngày ${l} tới ngày ${r} = ?`, formulaCls: 'hi' }), `Mảng chi tiêu của ${spend.length} ngày liên tiếp. Màn hình thống kê phải trả lời nhiều lần cùng một dạng câu hỏi: tổng từ ngày <code>l</code> tới ngày <code>r</code> là bao nhiêu? Ví dụ: từ ngày ${l} tới ngày ${r}.`, at('function rangeSum'));

  const prefix = [0];
  push(draw(prefix, { pCls: () => 'hi', formula: 'P[0] = 0' }), `Tạo mảng cộng dồn <code>P</code> (prefix sum), dài hơn mảng gốc <code>a</code> một ô. <code>P[0] = 0</code> vì chưa cộng ngày nào. <code>P[i]</code> là tổng của <code>i</code> ngày đầu tiên.`, at('const P = [0]'));
  const shown = 2; // how many additions get their own frame
  for (let i = 0; i < spend.length; i++) {
    prefix.push(prefix[i] + spend[i]);
    if (i >= shown) continue;
    push(draw(prefix, {
      aCls: (k) => (k === i ? 'hi' : ''), pCls: (k) => (k === i + 1 ? 'ok' : k === i ? 'hi' : ''), arrowTo: i + 1,
      formula: `P[${i + 1}] = P[${i}] + a[${i}] = ${prefix[i]} + ${spend[i]} = ${prefix[i + 1]}`,
    }), `<code>P[${i + 1}]</code> bằng ô bên trái cộng với số chi tiêu ngay phía trên: ${prefix[i]} + ${spend[i]} = ${prefix[i + 1]}. Đó là tổng chi tiêu của ${i + 1} ngày đầu.`, at('P[i + 1] = P[i] + a[i]'));
  }
  push(draw(prefix, { pCls: (k) => (k > shown ? 'ok' : ''), formula: 'P[i + 1] = P[i] + a[i]' }), `Làm tiếp như vậy tới hết mảng. Dựng <code>P</code> chỉ cần duyệt mảng một lượt với ${spend.length} phép cộng, và chỉ phải dựng một lần.`, [at('for (let i = 0'), at('P[i + 1] = P[i] + a[i]')]);

  const answer = prefix[r + 1] - prefix[l];
  push(draw(prefix, {
    aCls: (k) => (k <= r ? 'hi' : ''), pCls: (k) => (k === r + 1 ? 'hi' : ''),
    formula: `P[${r + 1}] = ${prefix[r + 1]}: tổng từ ngày 0 tới ngày ${r}`, formulaCls: 'hi',
  }), `Trả lời câu hỏi "tổng từ ngày ${l} tới ngày ${r}". <code>P[${r + 1}] = ${prefix[r + 1]}</code> là tổng từ ngày 0 tới ngày ${r}: đã gồm cả đoạn cần tính, nhưng thừa ${l} ngày đầu.`, at('return P[r + 1] - P[l]'));
  push(draw(prefix, {
    aCls: (k) => (k < l ? 'bad' : k <= r ? 'ok' : ''), pCls: (k) => (k === r + 1 ? 'hi' : k === l ? 'bad' : ''),
    formula: `P[${r + 1}] − P[${l}] = ${prefix[r + 1]} − ${prefix[l]} = ${answer}`, formulaCls: 'ok',
  }), `Phần thừa chính là <code>P[${l}] = ${prefix[l]}</code>, tổng của ${l} ngày đầu. Trừ phần thừa đi: ${prefix[r + 1]} − ${prefix[l]} = ${answer}. Chỉ cần một phép trừ, không phải đọc lại mảng gốc.`, at('return P[r + 1] - P[l]'));

  let readded = 0;
  for (let i = l; i <= r; i++) readded += spend[i];
  const count = r - l + 1;
  // No line is marked here: re-adding the range is the approach the listing replaces.
  push(draw(prefix, {
    aCls: inRange, pCls: () => 'dim',
    formula: `${spend.slice(l, r + 1).join(' + ')} = ${readded}: phải cộng ${count} số`, formulaCls: 'hi',
  }), `Cách cộng lại cả đoạn cũng ra ${readded}, nhưng phải đọc và cộng ${count} số. Với đoạn dài 1.000 ngày, mỗi câu hỏi tốn 1.000 phép cộng; có <code>P</code> thì đoạn dài bao nhiêu cũng chỉ cần một phép trừ.`);
  push(draw(prefix, {
    aCls: (k) => (between(k, l, r) ? 'ok' : ''), pCls: (k) => (k === r + 1 || k === l ? 'hi' : ''),
    formula: 'tổng(l..r) = P[r + 1] − P[l]', formulaCls: 'ok mono',
  }), `Quy tắc: dựng <code>P</code> một lần tốn O(n). Sau đó tổng đoạn <code>l..r</code> bằng <code>P[r + 1] − P[l]</code>, mỗi câu hỏi chỉ tốn O(1). Cách này đổi O(n) bộ nhớ lấy tốc độ khi phải trả lời nhiều câu hỏi.`, [at('for (let i = 0'), at('return P[r + 1] - P[l]')]);
  return { title: 'Prefix sum: tổng một đoạn bằng một phép trừ', height: 236, lang: 'JavaScript', code, steps };
})());

Demo.register('hash-table', (() => {
  const { D } = Demo;
  const SIZE = 5;
  const phones = ['0903123456', '0938111222', '0912345678', '0987654321'];
  const digitSum = (key) => [...key].reduce((sum, ch) => sum + Number(ch), 0);
  const goodHash = (key) => digitSum(key) % SIZE;
  const badHash = (key) => Number(key[0]) % SIZE; // every phone number starts with 0
  const calcOf = (key) => `(${[...key].join('+')}) % ${SIZE} = ${digitSum(key)} % ${SIZE} = ${goodHash(key)}`;
  const col = { x: 16, w: 112, gap: 12 };
  const colX = (b) => col.x + b * (col.w + col.gap);
  const midX = (b) => colX(b) + col.w / 2;
  const bucketY = 100;
  const entryY = (k) => 152 + k * 46;
  const steps = [];

  // The real operations: chaining keeps every key that lands in a bucket in that bucket's list.
  const insert = (table, hash, key) => table[hash(key)].push(key);
  function lookup(table, hash, key) {
    const chain = table[hash(key)];
    for (let k = 0; k < chain.length; k++) if (chain[k] === key) return { bucket: hash(key), at: k, compares: k + 1 };
    return null;
  }

  // at: the bucket the arrow points to. bucketCls(b) and entryCls(b, k) return a modifier.
  function draw(table, { head, calc = '', at = -1, atCls = 'hi', bucketCls = () => '', entryCls = () => '' }) {
    let svg = D.text(320, 18, head, 'bold') + (calc ? D.text(320, 42, calc, 'mono') : '');
    if (at >= 0) svg += D.pointer(midX(at), bucketY - 2, `hash = ${at}`, atCls, 'down');
    table.forEach((chain, b) => {
      svg += D.box(colX(b), bucketY, col.w, 32, `ô ${b}`, bucketCls(b));
      chain.forEach((key, k) => {
        const cls = entryCls(b, k);
        svg += D.arrow(midX(b), entryY(k) - (k === 0 ? 18 : 15), midX(b), entryY(k) - 2, cls === 'dim' ? 'dim' : '')
          + D.box(colX(b), entryY(k), col.w, 30, key, `${cls} mono`.trim());
      });
    });
    return svg;
  }
  // The listing shown beside the drawing. The drawing shows the keys only; a real map keeps a value next to each key.
  const code = `const SIZE = ${SIZE};
const table = Array.from({ length: SIZE }, () => []);

function hash(key) {
  let sum = 0;
  for (const digit of key) sum += Number(digit);
  return sum % SIZE; // bucket index, 0 to SIZE - 1
}

function put(key, value) {
  const bucket = table[hash(key)];
  const entry = bucket.find((e) => e.key === key);
  if (entry) entry.value = value; // same key: overwrite
  else bucket.push({ key, value }); // chaining: append
}

function get(key) {
  const bucket = table[hash(key)];
  for (const entry of bucket) {
    if (entry.key === key) return entry.value;
  }
  return undefined;
}`;
  // 1-based number of the first listing line containing text, searching from the line that contains `from`,
  // so the lines the frames mark follow the listing when it is edited.
  const rows = code.split('\n');
  const at = (text, from = '') => rows.findIndex((row, n) => n >= rows.findIndex((r) => r.includes(from)) && row.includes(text)) + 1;
  const hashed = at('return sum % SIZE');
  const scan = [at('for (const entry of bucket)'), at('if (entry.key === key)')]; // get: compare key by key
  const push = (svg, caption, line) => steps.push({ svg, caption, line });

  const table = Array.from({ length: SIZE }, () => []);
  push(draw(table, { head: `Bảng băm ${SIZE} ô, khoá là số điện thoại`, calc: `hash(khoá) = tổng các chữ số % ${SIZE}` }), `Bảng băm (hash table) có ${SIZE} ô (bucket). Hàm băm (hash function) đổi khoá, ở đây là số điện thoại, thành chỉ số ô: cộng các chữ số rồi lấy số dư khi chia cho ${SIZE}. Mỗi ô giữ một danh sách các khoá rơi vào ô đó.`, [at('const table'), at('for (const digit'), hashed]);
  for (const key of phones) {
    const b = goodHash(key);
    const sum = digitSum(key);
    const head = `Thêm ${key}`;
    const collided = table[b].length > 0;
    if (collided) {
      push(draw(table, { head, calc: calcOf(key), at: b, atCls: 'bad', bucketCls: (i) => (i === b ? 'bad' : ''), entryCls: (i) => (i === b ? 'bad' : '') }), `Thêm <code>${key}</code>: tổng các chữ số cũng là ${sum}, ${sum} % ${SIZE} = ${b}. Ô ${b} đã có <code>${table[b][0]}</code>: hai khoá khác nhau băm ra cùng một ô, gọi là va chạm (collision).`, [hashed, at('const bucket', 'function put')]);
    }
    insert(table, goodHash, key);
    const added = table[b].length - 1;
    const frame = draw(table, { head, calc: calcOf(key), at: b, bucketCls: (i) => (i === b ? 'hi' : ''), entryCls: (i, k) => (i === b && k === added ? 'ok' : '') });
    if (collided) push(frame, `Xử lý va chạm bằng chaining (nối chuỗi): nối khoá mới vào danh sách của ô ${b}. Không khoá nào bị ghi đè; ô ${b} giờ giữ ${table[b].length} khoá, các ô khác không đổi.`, at('bucket.push'));
    else push(frame, `Thêm <code>${key}</code>: tổng các chữ số là ${sum}, ${sum} % ${SIZE} = ${b}, nên khoá này vào thẳng ô ${b}. Ô này đang trống nên khoá đứng đầu danh sách của ô. Không cần biết các ô khác chứa gì.`, [hashed, at('const bucket', 'function put'), at('bucket.push')]);
  }

  const wanted = phones[phones.length - 1];
  const hit = lookup(table, goodHash, wanted);
  const head = `Tra ${wanted}`;
  push(draw(table, { head, calc: calcOf(wanted), at: hit.bucket, bucketCls: (i) => (i === hit.bucket ? 'hi' : 'dim'), entryCls: (i) => (i === hit.bucket ? '' : 'dim') }), `Tra <code>${wanted}</code>: băm khoá lần nữa vẫn ra ${hit.bucket}, nên đi thẳng tới ô ${hit.bucket}. Không cần nhìn tới ${SIZE - 1} ô còn lại và các khoá trong đó.`, [hashed, at('const bucket', 'function get')]);
  push(draw(table, { head, calc: calcOf(wanted), at: hit.bucket, atCls: 'ok', bucketCls: (i) => (i === hit.bucket ? 'ok' : 'dim'), entryCls: (i, k) => (i !== hit.bucket ? 'dim' : k === hit.at ? 'ok' : k < hit.at ? 'bad' : '') }), `Trong ô ${hit.bucket}, so khoá cần tra với từng khoá trong danh sách: <code>${table[hit.bucket][0]}</code> khác, <code>${wanted}</code> trùng. Tìm thấy sau ${hit.compares} lần so sánh. Danh sách của mỗi ô ngắn nên tra cứu trung bình là O(1).`, scan);

  const crowded = Array.from({ length: SIZE }, () => []);
  for (const key of phones) insert(crowded, badHash, key);
  const slow = lookup(crowded, badHash, wanted);
  push(draw(crowded, { head: `Hàm băm tồi: tra ${wanted}`, calc: `hash(khoá) = chữ số đầu % ${SIZE} = 0 % ${SIZE} = 0`, at: slow.bucket, atCls: 'bad', bucketCls: (i) => (i === slow.bucket ? 'bad' : ''), entryCls: (i, k) => (k === slow.at ? 'ok' : 'bad') }), `Hàm băm tồi dồn nhiều khoá vào cùng một ô. Ví dụ hàm chỉ lấy chữ số đầu: số điện thoại nào cũng bắt đầu bằng 0 nên mọi khoá vào ô ${slow.bucket}. Tra <code>${wanted}</code> phải so ${slow.compares} lần cho ${phones.length} khoá: O(n). Quy tắc: trung bình O(1), xấu nhất O(n) khi mọi khoá chung một ô.`, scan);
  return { title: 'Hash table: băm khoá vào ô, va chạm và tra cứu', height: 336, lang: 'JavaScript', code, steps };
})());

Demo.register('insertion-sort', (() => {
  const { D } = Demo;
  const values = [30, 50, 10, 40, 20];
  const nearly = [10, 20, 30, 50, 40];
  const DETAIL = 2; // the insertion that is shown shift by shift
  const row = { x: 148, y: 96, w: 64, h: 40, gap: 6 };
  const pitch = row.w + row.gap;
  const rowEnd = row.x + values.length * pitch - row.gap;
  const steps = [];

  // The real algorithm. report(kind, state) is called at every moment worth drawing; null marks the hole left by the key.
  function insertionSort(input, report = () => {}) {
    const a = [...input];
    let shifts = 0;
    let compares = 0;
    for (let i = 1; i < a.length; i++) {
      const key = a[i];
      let j = i - 1;
      a[i] = null;
      report('lift', { a, i, key, hole: i, shifts });
      while (j >= 0) {
        compares++;
        if (a[j] <= key) break;
        a[j + 1] = a[j];
        a[j] = null;
        shifts++;
        j--;
        report('shift', { a, i, key, hole: j + 1, shifts });
      }
      a[j + 1] = key;
      report('drop', { a, i, key, at: j + 1, shifts });
    }
    return { sorted: a, shifts, compares };
  }

  // sortedLen: cells counted as the sorted prefix. hole + key: the lifted element floating over its hole.
  // hi: index to highlight. move: { from, to, label } for the arrow under the row.
  function draw(a, { sortedLen, shifts, hole = -1, key = null, hi = -1, move = null }) {
    const cls = (i) => (i === hole ? 'dash' : i === hi ? 'hi' : i < sortedLen ? 'ok' : '');
    let svg = D.text(320, 18, 'Insertion sort: chèn từng số vào phần đã sắp xếp', 'bold')
      + D.cells(a.map((v) => v ?? ''), { ...row, cls });
    if (key !== null) {
      const x = row.x + hole * pitch;
      svg += D.box(x, 46, row.w, 36, key, 'hi') + D.text(x - 8, 64, 'đang chèn', 'small right hi');
    }
    if (move) {
      const from = D.cellX(move.from, row);
      const to = D.cellX(move.to, row);
      svg += D.text((from + to) / 2, 166, move.label, 'small hi') + D.arrow(from, 180, to, 180, 'hi');
    }
    return svg + D.text(row.x, 206, `Phần đã sắp xếp: ${sortedLen} ô`, 'left ok bold') + D.text(rowEnd, 206, `Số lần dịch: ${shifts}`, 'right bold');
  }
  // The listing shown beside the drawing. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function insertionSort(a) {
  for (let i = 1; i < a.length; i++) {
    const key = a[i]; // the number being inserted
    let j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j]; // shift right by one cell
      j--;
    }
    a[j + 1] = key; // drop it into the hole
  }
  return a;
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const L = { loop: at('for (let i = 1'), key: at('const key'), test: at('while (j >= 0'), shift: at('a[j + 1] = a[j]'), back: at('j--'), drop: at('a[j + 1] = key') };
  const push = (svg, caption, line) => steps.push({ svg, caption, line });

  push(draw(values, { sortedLen: 1, shifts: 0 }), `Mảng có ${values.length} số chưa sắp xếp. Coi ô đầu tiên (${values[0]}) là phần đã sắp xếp, dài 1 ô. Mỗi lượt lấy số kế tiếp bên phải và chèn vào đúng chỗ trong phần đã sắp xếp.`, L.loop);
  const total = insertionSort(values, (kind, { a, i, key, hole, at, shifts }) => {
    if (i === DETAIL) {
      if (kind === 'lift') {
        push(draw(a, { sortedLen: i, shifts, hole, key }), `Nhấc ${key} ra, để lại một ô trống. So với ${a[i - 1]} bên trái: ${a[i - 1]} lớn hơn ${key}, nên ${a[i - 1]} phải nhường chỗ.`, [L.key, L.test]);
      } else if (kind === 'shift') {
        const moved = a[hole + 1];
        const next = hole > 0 ? `So tiếp với ${a[hole - 1]}: ${a[hole - 1] > key ? `${a[hole - 1]} cũng lớn hơn ${key}, lại phải dịch` : `${a[hole - 1]} không lớn hơn ${key}, dừng ở đây`}.` : 'Ô trống đã ở đầu mảng, không còn số nào bên trái để so.';
        push(draw(a, { sortedLen: i + 1, shifts, hole, key, hi: hole + 1, move: { from: hole, to: hole + 1, label: `${moved} dịch phải` } }), `${moved} dịch sang phải một ô, nên ô trống lùi sang trái một ô. ${next}`, [L.test, L.shift, L.back]);
      } else {
        push(draw(a, { sortedLen: i + 1, shifts, hi: at }), `Đặt ${key} vào ô trống. Phần đã sắp xếp dài ${i + 1} ô, sau ${shifts} lần dịch. Các số bên phải chưa bị đụng tới.`, L.drop);
      }
      return;
    }
    if (kind !== 'drop') return;
    const moved = i - at;
    const frame = draw(a, { sortedLen: i + 1, shifts, hi: at, move: moved ? { from: i, to: at, label: `${key} lùi ${moved} ô` } : null });
    const done = i === a.length - 1 ? ' Mảng đã sắp xếp xong.' : '';
    if (moved === 0) push(frame, `Lấy ${key}, so với ${a[i - 1]} bên trái: ${a[i - 1]} không lớn hơn ${key} nên ${key} đứng yên. Phần đã sắp xếp dài ${i + 1} ô, chưa tốn lần dịch nào.${done}`, [L.key, L.test]);
    else push(frame, `Chèn ${key}: ${a.slice(at + 1, i + 1).reverse().join(', ')} ${moved > 1 ? 'đều ' : ''}lớn hơn ${key} nên ${moved > 1 ? 'mỗi số ' : ''}dịch sang phải một ô, ${key} vào ô trống. Phần đã sắp xếp dài ${i + 1} ô; từ đầu tới giờ đã có ${shifts} lần dịch.${done}`, [L.test, L.shift, L.drop]);
  });

  const reversed = [...total.sorted].reverse();
  const runs = [
    { name: 'Gần sắp xếp', input: nearly, cls: 'ok' },
    { name: 'Ví dụ vừa rồi', input: values, cls: '' },
    { name: 'Xếp ngược', input: reversed, cls: 'bad' },
  ].map((run) => ({ ...run, ...insertionSort(run.input) }));
  const compare = D.text(320, 18, `Cùng ${values.length} số, công sức khác nhau theo thứ tự ban đầu`, 'bold') + runs.map((run, k) => {
    const y = 46 + k * 56;
    return D.text(12, y + 18, run.name, 'left') + D.cells(run.input, { ...row, y, h: 36, index: false, cls: () => run.cls })
      + D.text(rowEnd + 12, y + 18, `${run.shifts} lần dịch`, `left bold ${run.cls}`.trim());
  }).join('');
  push(compare, `Mảng gần sắp xếp chỉ tốn ${runs[0].compares} lần so sánh và ${runs[0].shifts} lần dịch. Ví dụ vừa rồi tốn ${runs[1].shifts} lần dịch, mảng xếp ngược tốn ${runs[2].shifts} lần dịch. Số lần dịch đúng bằng số cặp số đang đứng ngược thứ tự, nên mảng càng gần sắp xếp thì chi phí càng gần O(n); xấu nhất là O(n²).`, [L.test, L.shift]);
  return { title: 'Insertion sort: chèn vào phần đã sắp xếp', height: 226, lang: 'JavaScript', code, steps };
})());

Demo.register('merge-sort', (() => {
  const { D } = Demo;
  const values = [38, 27, 43, 3, 9, 82, 10, 5];
  const levels = Math.log2(values.length);
  const split = Array.from({ length: levels + 1 }, () => []); // split[d]: the groups at recursion depth d
  const merged = Array.from({ length: levels }, () => []); // merged[d]: the sorted groups produced at depth d
  const writes = new Array(levels).fill(0); // elements written by the merges of depth d

  function mergeSort(group, depth) {
    split[depth].push(group);
    if (group.length === 1) return group;
    const mid = group.length >> 1;
    const left = mergeSort(group.slice(0, mid), depth + 1);
    const right = mergeSort(group.slice(mid), depth + 1);
    const out = [];
    let i = 0;
    let j = 0;
    while (i < left.length || j < right.length) {
      // Ties go to the left group: that is what keeps merge sort stable.
      if (j === right.length || (i < left.length && left[i] <= right[j])) out.push(left[i++]);
      else out.push(right[j++]);
      writes[depth]++;
    }
    merged[depth].push(out);
    return out;
  }
  mergeSort(values, 0);

  const rows = [
    ...split.map((groups, d) => ({ kind: 'split', groups, left: d === 0 ? 'Ban đầu' : `Chia lần ${d}`, right: `${groups.length} nhóm` })),
    ...merged.map((groups, d) => ({ kind: 'merge', groups, left: `Gộp lần ${levels - d}`, right: `${writes[d]} lần ghi` })).reverse(),
  ];
  const cell = { w: 40, h: 28, gap: 2, groupGap: 16 };
  const rowY = (k) => 20 + k * 42;

  function drawRow({ groups, left, right }, y, cls, labelCls) {
    const count = groups.flat().length;
    let x = 320 - (count * cell.w + (count - groups.length) * cell.gap + (groups.length - 1) * cell.groupGap) / 2;
    let svg = D.text(12, y + cell.h / 2, left, `small left ${labelCls}`.trim()) + D.text(628, y + cell.h / 2, right, `small right ${labelCls}`.trim());
    for (const group of groups) {
      for (const v of group) {
        svg += D.box(x, y, cell.w, cell.h, v, cls);
        x += cell.w + cell.gap;
      }
      x += cell.groupGap - cell.gap;
    }
    return svg;
  }
  // Rows 0..last are visible; the newest one is emphasised. In the summary every merge row is emphasised.
  function draw(last, summary = '') {
    let svg = '';
    for (let k = 0; k <= last; k++) {
      const fresh = summary ? rows[k].kind === 'merge' : k === last;
      svg += drawRow(rows[k], rowY(k), fresh ? (rows[k].kind === 'merge' ? 'ok' : 'hi') : '', fresh ? `bold ${rows[k].kind === 'merge' ? 'ok' : 'hi'}` : '');
    }
    return svg + (summary ? D.text(320, rowY(rows.length - 1) + cell.h + 24, summary, 'bold ok') : '');
  }

  const n = values.length;
  const list = (group) => `[${group.join(', ')}]`;
  const total = writes.reduce((sum, w) => sum + w, 0);
  const captions = [
    `Mảng có ${n} số chưa sắp xếp. Merge sort không sắp xếp trực tiếp: thuật toán chia đôi mảng nhiều lần tới khi mỗi nhóm còn 1 số, rồi gộp (merge) dần các nhóm đã sắp xếp lại với nhau.`,
    `Chia lần 1: cắt đôi mảng thành ${split[1].length} nhóm, mỗi nhóm ${n / 2} số. Bước chia chỉ chọn điểm giữa, chưa so sánh số nào.`,
    `Chia lần 2: mỗi nhóm lại được cắt đôi, thành ${split[2].length} nhóm, mỗi nhóm ${n / 4} số.`,
    `Chia lần 3: được ${split[3].length} nhóm, mỗi nhóm 1 số. Nhóm chỉ có 1 số thì hiển nhiên đã sắp xếp. Mảng ${n} số chia đôi được đúng ${levels} lần, vì log₂ ${n} = ${levels}.`,
    `Gộp lần 1: ghép từng cặp nhóm 1 số thành nhóm 2 số đã sắp xếp, ví dụ ${list(split[3][0])} và ${list(split[3][1])} thành ${list(merged[2][0])}. Cả tầng ghi ${writes[2]} số vào các nhóm mới, mỗi số đúng một lần. Hình vẽ gom theo tầng cho dễ đếm; code đệ quy thật sắp xếp xong hẳn nửa trái rồi mới làm tới nửa phải.`,
    `Gộp lần 2. Cách gộp hai nhóm đã sắp xếp: so hai số đứng đầu hai nhóm và luôn lấy số nhỏ hơn. Nếu hai số bằng nhau thì lấy số của nhóm trái, nhờ vậy merge sort ổn định (stable). ${list(merged[2][0])} và ${list(merged[2][1])} cho ${list(merged[1][0])}. Tầng này cũng có ${writes[1]} lần ghi.`,
    `Gộp lần 3: gộp hai nhóm ${n / 2} số thành mảng ${n} số đã sắp xếp. Lại có ${writes[0]} lần ghi: tầng nào cũng phải đặt đủ ${n} số.`,
  ];
  // The listing shown beside the drawing; merge() is the same text as in the merge-two demo. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function mergeSort(a) {
  if (a.length <= 1) return a; // 1 number: already sorted
  const mid = Math.floor(a.length / 2);
  const left = mergeSort(a.slice(0, mid));
  const right = mergeSort(a.slice(mid));
  return merge(left, right);
}

function merge(left, right) {
  const out = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    // On a tie take the left one: that keeps the sort stable.
    if (left[i] <= right[j]) out.push(left[i++]);
    else out.push(right[j++]);
  }
  // One group is used up: copy the rest of the other.
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);
  return out;
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const halve = [at('const mid'), at('const left'), at('const right')];
  const mergeCall = at('return merge(');
  // marks[k]: the lines of the listing that frame k shows, in the order of captions.
  const marks = [
    at('function mergeSort'), halve, halve, [at('return a;'), ...halve],
    mergeCall, [mergeCall, at('left[i] <= right[j]')], mergeCall,
  ];
  const steps = captions.map((caption, k) => ({ svg: draw(k), caption, line: marks[k] }));
  steps.push({
    line: [mergeCall, at('const out')],
    svg: draw(rows.length - 1, `${levels} tầng gộp × ${n} lần ghi mỗi tầng = ${total} lần ghi`),
    caption: `Có ${levels} tầng gộp (log₂ ${n}) và mỗi tầng ghi đủ ${n} số (n): ${levels} × ${n} = ${total} lần ghi. Tổng quát, merge sort tốn O(n log n) trong mọi trường hợp, kể cả xấu nhất. Đổi lại, thuật toán cần thêm O(n) bộ nhớ cho mảng tạm khi gộp.`,
  });
  return { title: 'Merge sort: log n tầng gộp, mỗi tầng ghi n số', height: 344, lang: 'JavaScript', code, steps };
})());

// The merge step on its own: two sorted groups, compare the two heads, write the smaller one.
Demo.register('merge-two', (() => {
  const { D } = Demo;
  const left = [3, 27, 38, 43];
  const right = [5, 9, 10, 82];
  const n = left.length + right.length;
  const row = { x: 128, w: 48, h: 34, gap: 4 };
  const Y = { left: 30, out: 100, right: 170 };
  const steps = [];

  // taken: { side, index } of the number written in this frame; waiting: the head that lost the comparison.
  function draw(i, j, out, taken, waiting) {
    const cls = (side, pointer) => (k) => (taken && taken.side === side && taken.index === k ? 'dim'
      : k < pointer ? 'dim' : waiting === side && k === pointer ? 'hi' : '');
    let svg = D.text(12, Y.left + row.h / 2, 'Nhóm trái', 'small left') + D.text(12, Y.out + row.h / 2, 'Kết quả', 'small left bold')
      + D.text(12, Y.right + row.h / 2, 'Nhóm phải', 'small left') + D.text(628, Y.out + row.h / 2, `${out.length}/${n} lần ghi`, 'small right')
      + D.cells(left, { ...row, y: Y.left, index: false, cls: cls('left', i) })
      + D.cells(right, { ...row, y: Y.right, index: false, cls: cls('right', j) })
      + D.cells(Array.from({ length: n }, (_, k) => out[k] ?? ''), { ...row, y: Y.out, index: false, cls: (k) => (k >= out.length ? 'dash dim' : k === out.length - 1 && taken ? 'ok' : '') });
    if (taken) {
      const from = D.cellX(taken.index, row);
      const to = D.cellX(out.length - 1, row);
      svg += taken.side === 'left' ? D.arrow(from, Y.left + row.h + 2, to, Y.out - 3, 'ok') : D.arrow(from, Y.right - 2, to, Y.out + row.h + 3, 'ok');
    }
    return svg;
  }

  // The listing shown beside the drawing; the merge-sort demo shows the same text. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function merge(left, right) {
  const out = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    // On a tie take the left one: that keeps the sort stable.
    if (left[i] <= right[j]) out.push(left[i++]);
    else out.push(right[j++]);
  }
  // One group is used up: copy the rest of the other.
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);
  return out;
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const L = { start: [at('const out'), at('let i = 0')], test: at('left[i] <= right[j]'), right: at('else out.push(right[j++])'), restLeft: at('while (i < left.length) out'), restRight: at('while (j < right.length) out'), done: at('return out') };

  steps.push({
    line: L.start,
    svg: draw(0, 0, [], null, null),
    caption: `Đây là thao tác gộp (merge) mà merge sort lặp lại ở mọi tầng: ghép hai nhóm <b>đã sắp xếp</b> thành một nhóm đã sắp xếp. Cách làm: chỉ nhìn số đứng đầu mỗi nhóm, lấy số nhỏ hơn. Nếu hai số bằng nhau thì lấy số của nhóm trái, nhờ vậy merge sort ổn định.`,
  });
  let i = 0;
  let j = 0;
  let comparisons = 0;
  const out = [];
  while (out.length < n) {
    let caption;
    let taken;
    let line;
    let waiting = null;
    if (i < left.length && j < right.length) {
      comparisons++;
      const side = left[i] <= right[j] ? 'left' : 'right';
      const name = side === 'left' ? 'trái' : 'phải';
      caption = `So hai số đứng đầu: ${left[i]} (trái) và ${right[j]} (phải). ${Math.min(left[i], right[j])} nhỏ hơn nên được ghi vào kết quả, và nhóm ${name} chuyển sang số kế tiếp. Số còn lại vẫn đứng đầu nhóm của nó, chờ lần so sau.`;
      waiting = side === 'left' ? 'right' : 'left';
      taken = { side, index: side === 'left' ? i : j };
      line = side === 'left' ? [L.test] : [L.test, L.right];
    } else {
      const side = i < left.length ? 'left' : 'right';
      caption = `Nhóm ${side === 'left' ? 'phải' : 'trái'} đã hết số, nên ${side === 'left' ? left[i] : right[j]} của nhóm ${side === 'left' ? 'trái' : 'phải'} được chép thẳng vào kết quả, không cần so sánh nữa.`;
      taken = { side, index: side === 'left' ? i : j };
      line = [side === 'left' ? L.restLeft : L.restRight];
    }
    out.push(taken.side === 'left' ? left[i++] : right[j++]);
    if (out.length === n) line.push(L.done);
    if (out.length === n) caption += ` Xong: gộp ${n} số tốn ${n} lần ghi và ${comparisons} lần so sánh (nhiều nhất là n − 1), tức O(n) cho mỗi lần gộp.`;
    steps.push({ svg: draw(i, j, out.slice(), taken, waiting), caption, line });
  }
  console.assert(out.join() === [...left, ...right].sort((a, b) => a - b).join(), 'merge-two produced an unsorted result');
  return { title: 'Gộp hai nhóm đã sắp xếp: so hai số đứng đầu', height: 220, lang: 'JavaScript', code, steps };
})());

Demo.register('quick-partition', (() => {
  const { D } = Demo;
  const values = [50, 70, 20, 90, 10, 40];
  const sortedInput = [10, 20, 30, 40, 50, 60];
  const row = { x: 125, y: 70, w: 60, h: 40, gap: 6 };
  const steps = [];

  // Lomuto partition with the first element as pivot. report() runs after each comparison (and its swap, if any).
  function partition(a, lo, hi, report = () => {}) {
    const pivot = a[lo];
    let i = lo; // last cell of the "smaller than pivot" zone
    for (let j = lo + 1; j <= hi; j++) {
      const smaller = a[j] < pivot;
      if (smaller) {
        i++;
        [a[i], a[j]] = [a[j], a[i]];
      }
      report({ i, j, smaller });
    }
    [a[lo], a[i]] = [a[i], a[lo]];
    return i;
  }
  function quickSort(a, lo, hi, calls) {
    if (lo > hi) return;
    let compares = 0;
    const p = partition(a, lo, hi, () => compares++);
    calls.push({ lo, hi, p, compares });
    quickSort(a, lo, p - 1, calls);
    quickSort(a, p + 1, hi, calls);
  }

  const legend = D.box(170, 203, 14, 14, '', 'ok') + D.text(192, 210, 'nhỏ hơn pivot', 'small left')
    + D.box(350, 203, 14, 14, '', 'bad') + D.text(372, 210, 'lớn hơn pivot', 'small left');
  const swapArrow = (from, to, y, label) => D.arrow(D.cellX(from, row), y, D.cellX(to, row), y, 'hi', label) + D.arrow(D.cellX(to, row), y, D.cellX(from, row), y, 'hi');

  // small and large are [first, last] index ranges. swap: [i, j] drawn above the row; settle: [from, to] drawn below it.
  function draw(a, { head, pivotAt, small, large, j = -1, swap = null, settle = null, note = '', noteCls = '' }) {
    const within = (i, range) => i >= range[0] && i <= range[1];
    const cls = (i) => (i === pivotAt ? 'hi' : within(i, small) ? 'ok' : within(i, large) ? 'bad' : '');
    let svg = D.text(320, 18, head, 'bold') + D.cells(a, { ...row, cls })
      + D.pointer(D.cellX(pivotAt, row), row.y - 2, 'pivot', 'hi', 'down');
    if (j >= 0) svg += D.pointer(D.cellX(j, row), row.y + row.h + 22, 'j', '');
    if (swap) svg += swapArrow(swap[0], swap[1], row.y - 14, 'đổi chỗ');
    if (settle) svg += swapArrow(settle[0], settle[1], row.y + row.h + 42, 'đổi chỗ');
    return svg + (note ? D.text(320, 180, note, `bold ${noteCls}`.trim()) : '') + legend;
  }
  // The listing shown beside the drawing. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `function partition(a, lo, hi) {
  const pivot = a[lo];
  let i = lo; // last cell of the "smaller than pivot" zone
  for (let j = lo + 1; j <= hi; j++) {
    if (a[j] < pivot) {
      i++;
      [a[i], a[j]] = [a[j], a[i]];
    }
  }
  [a[lo], a[i]] = [a[i], a[lo]]; // pivot to its final cell
  return i;
}

function quickSort(a, lo = 0, hi = a.length - 1) {
  if (lo >= hi) return;
  const p = partition(a, lo, hi);
  quickSort(a, lo, p - 1);
  quickSort(a, p + 1, hi);
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const L = { pivot: at('const pivot'), zone: at('let i = lo'), scan: at('for (let j'), test: at('if (a[j] < pivot)'), grow: at('i++'), swap: at('[a[i], a[j]] ='), settle: at('[a[lo], a[i]] ='), done: at('return i'), split: at('const p = partition'), left: at('quickSort(a, lo, p - 1)'), right: at('quickSort(a, p + 1, hi)') };
  const push = (svg, caption, line) => steps.push({ svg, caption, line });

  const a = [...values];
  const pivot = a[0];
  const head = `Một bước partition quanh pivot ${pivot}`;
  push(draw(a, { head, pivotAt: 0, small: [1, 0], large: [1, 0] }), `Chọn pivot (phần tử làm mốc so sánh) là phần tử đầu: ${pivot}. Một bước partition dồn các số nhỏ hơn ${pivot} về bên trái, các số lớn hơn về bên phải, rồi đặt ${pivot} vào giữa. Đây là kiểu Lomuto với pivot ở đầu; đề thi có thể dùng pivot ở cuối hoặc kiểu Hoare, khi đó thứ tự trong mỗi nửa sẽ khác.`, [L.pivot, L.zone]);
  let compares = 0;
  const p = partition(a, 0, a.length - 1, ({ i, j, smaller }) => {
    compares++;
    const frame = (swap) => draw(a, { head, pivotAt: 0, small: [1, i], large: [i + 1, j], j, swap });
    if (!smaller) {
      push(frame(null), `${compares === 1 ? 'Biến <code>j</code> xét lần lượt từng ô sau pivot. ' : ''}<code>j = ${j}</code>: ${a[j]} lớn hơn ${pivot} nên để yên. ${j - i === 1 ? `Số này mở đầu vùng lớn hơn pivot.` : `Vùng lớn hơn pivot dài thêm một ô.`}`, [L.scan, L.test]);
    } else if (i === j) {
      push(frame(null), `${compares === 1 ? 'Biến <code>j</code> xét lần lượt từng ô sau pivot. ' : ''}<code>j = ${j}</code>: ${a[j]} nhỏ hơn ${pivot} và đã nằm sát vùng nhỏ hơn pivot, không cần đổi chỗ.`, [L.test, L.grow, L.swap]);
    } else {
      push(frame([i, j]), `<code>j = ${j}</code>: gặp ${a[i]}, nhỏ hơn ${pivot}. Đổi chỗ ${a[i]} với ${a[j]} (số đầu tiên của vùng lớn hơn pivot), để các số nhỏ hơn pivot luôn nằm liền nhau ngay sau pivot. Hình vẽ thể hiện lúc đã đổi xong: ${a[i]} nằm ở ô ${i}, ${a[j]} ở ô ${j}.`, [L.test, L.grow, L.swap]);
    }
  });
  const last = a.length - 1;
  push(draw(a, { head, pivotAt: p, small: [0, p - 1], large: [p + 1, last], settle: [0, p], note: `Bên trái ${p} số nhỏ hơn · bên phải ${last - p} số lớn hơn` }), `Duyệt hết mảng sau ${compares} phép so sánh. Đổi chỗ pivot với ${a[0]}, số cuối của vùng nhỏ hơn pivot: ${pivot} về đúng chỗ của nó trong mảng đã sắp xếp và không phải di chuyển nữa. Quick sort làm lại bước partition này trên phần bên trái và phần bên phải.`, [L.settle, L.done]);

  const b = [...sortedInput];
  let badCompares = 0;
  const q = partition(b, 0, b.length - 1, () => badCompares++);
  push(draw(b, { head: `Mảng đã sắp xếp, pivot là phần tử đầu: ${b[q]}`, pivotAt: q, small: [0, q - 1], large: [q + 1, last], note: `Bên trái ${q} số · bên phải ${last - q} số`, noteCls: 'bad' }), `Trường hợp xấu: mảng đã sắp xếp mà pivot lại là phần tử đầu, tức số nhỏ nhất. Sau ${badCompares} phép so sánh, bên trái pivot có ${q} số, bên phải có ${last - q} số: phần còn phải sắp xếp chỉ ít đi đúng 1 phần tử.`, [L.pivot, L.test]);

  const calls = [];
  quickSort([...sortedInput], 0, sortedInput.length - 1, calls);
  const stair = { x: 140, w: 48, h: 22, gap: 4 };
  const sumText = calls.filter((c) => c.compares > 0).map((c) => c.compares).join(' + ');
  const sum = calls.reduce((acc, c) => acc + c.compares, 0);
  const stairs = D.text(320, 18, 'Quick sort trên mảng đã sắp xếp, pivot luôn là phần tử đầu', 'bold') + calls.map((c, k) => {
    const y = 38 + k * 28;
    return D.text(12, y + stair.h / 2, `Tầng ${k + 1}`, 'small left')
      + D.cells(sortedInput, { ...stair, y, index: false, cls: (i) => (i < c.lo || i > c.hi ? 'dim' : i === c.p ? 'hi' : i < c.p ? 'ok' : 'bad') })
      + D.text(462, y + stair.h / 2, `${c.compares} phép so sánh`, 'small left');
  }).join('') + D.text(320, 222, `${sumText} = ${sum} phép so sánh`, 'bold bad');
  push(stairs, `Phần bên phải lại là mảng đã sắp xếp nên chuyện cũ lặp lại: ${calls.length} tầng đệ quy, mỗi tầng chỉ bớt 1 số. Tổng ${sumText} = ${sum} phép so sánh, bằng n(n − 1)/2, tức O(n²). Stack đệ quy cũng sâu n tầng thay vì log n. Chọn pivot ngẫu nhiên thì trường hợp này rất khó xảy ra, nhưng xấu nhất vẫn là O(n²).`, [L.split, L.left, L.right]);
  return { title: 'Quick sort: một bước partition và trường hợp xấu', height: 240, lang: 'JavaScript', code, steps };
})());

Demo.register('stable-sort', (() => {
  const { D } = Demo;
  const tx = [
    { time: '08:00', amount: 30 },
    { time: '09:00', amount: 50 },
    { time: '10:00', amount: 30 },
    { time: '11:00', amount: 20 },
    { time: '12:00', amount: 50 },
  ];
  const label = (t) => `${t.time} · ${t.amount}.000 đ`;
  const money = (t) => `${t.amount}.000 đồng`;
  const col = { left: 12, mid: 252, right: 492, w: 136, h: 30 };
  const rowY = (k) => 44 + k * 38;

  // Array.prototype.sort has been stable since ES2019.
  const stable = [...tx].sort((x, y) => x.amount - y.amount);
  // Selection sort is not stable: its long-distance swap can throw an element past its equals.
  const unstable = [...tx];
  const swaps = [];
  for (let i = 0; i < unstable.length - 1; i++) {
    let min = i;
    for (let j = i + 1; j < unstable.length; j++) if (unstable[j].amount < unstable[min].amount) min = j;
    if (min === i) continue;
    [unstable[i], unstable[min]] = [unstable[min], unstable[i]];
    swaps.push({ list: [...unstable], i, min });
  }

  const twinsOf = (t) => tx.filter((o) => o !== t && o.amount === t.amount);
  // 'bad' when t and an equal-amount transaction changed their relative order in list, 'ok' when t has equals and kept it.
  function pairCls(list, t) {
    const twins = twinsOf(t);
    if (twins.length === 0) return '';
    return twins.some((o) => (tx.indexOf(o) < tx.indexOf(t)) !== (list.indexOf(o) < list.indexOf(t))) ? 'bad' : 'ok';
  }
  const column = (x, header, list, cls) => D.text(x + col.w / 2, 22, header, 'bold') + list.map((t, k) => D.box(x, rowY(k), col.w, col.h, label(t), cls(t))).join('');
  // Arrows from the original (middle) column to where each transaction ended up in a side column.
  const arrows = (side, list, items, cls) => items.map((t) => {
    const from = rowY(tx.indexOf(t)) + col.h / 2;
    const to = rowY(list.indexOf(t)) + col.h / 2;
    return side === 'left' ? D.arrow(col.mid - 4, from, col.left + col.w + 4, to, cls(t)) : D.arrow(col.mid + col.w + 4, from, col.right - 4, to, cls(t));
  }).join('');
  const middle = (cls) => column(col.mid, 'Ban đầu (theo thời gian)', tx, cls);
  const leftSide = (withArrows) => column(col.left, 'Ổn định', stable, withArrows ? (t) => pairCls(stable, t) : () => '')
    + (withArrows ? arrows('left', stable, tx, (t) => pairCls(stable, t)) : '');
  // focus: when given, only transactions of that amount are coloured.
  const rightSide = (list, items, focus = null) => {
    const cls = (t) => (focus === null || t.amount === focus ? pairCls(list, t) : '');
    return column(col.right, 'Không ổn định', list, cls) + arrows('right', list, items, cls);
  };

  const pairs = [...new Set(tx.filter((t) => twinsOf(t).length).map((t) => t.amount))].sort((x, y) => x - y)
    .map((amount) => tx.filter((t) => t.amount === amount));
  const pairText = pairs.map((pair) => `hai giao dịch ${money(pair[0])} (${pair.map((t) => t.time).join(' và ')})`).join(', ');
  const flipped = pairs.find((pair) => pairCls(unstable, pair[0]) === 'bad');
  const kept = pairs.find((pair) => pairCls(unstable, pair[0]) === 'ok');
  const first = swaps[0];
  const thrown = first.list[first.min]; // the element the first swap threw to the back
  const jumped = twinsOf(thrown)[0];
  // The listing shown beside the drawing. at(text) is the 1-based number of the first line containing text,
  // so the lines the frames mark follow the listing when it is edited.
  const code = `// Stable: equal amounts keep their original order.
function sortStable(tx) {
  return [...tx].sort((x, y) => x.amount - y.amount);
}

// Selection sort is not stable.
function selectionSort(tx) {
  const a = [...tx];
  for (let i = 0; i < a.length - 1; i++) {
    let min = i;
    for (let j = i + 1; j < a.length; j++) {
      if (a[j].amount < a[min].amount) min = j;
    }
    // This swap can throw a[i] past an equal amount.
    if (min !== i) [a[i], a[min]] = [a[min], a[i]];
  }
  return a;
}`;
  const at = (text) => code.split('\n').findIndex((row) => row.includes(text)) + 1;
  const L = { task: at('function sortStable'), sort: at('.sort((x, y)'), min: at('min = j'), swap: at('[a[i], a[min]] ='), done: at('return a;') };
  const steps = [
    { line: L.task, svg: middle(() => ''), caption: `Có ${tx.length} giao dịch của một ví điện tử, đang xếp theo thời gian. Việc cần làm: sắp xếp lại theo số tiền tăng dần.` },
    { line: L.sort, svg: middle((t) => (twinsOf(t).length ? 'hi' : '')), caption: `Chú ý các giao dịch cùng số tiền: ${pairText}. Tính ổn định (stability) trả lời câu hỏi: sau khi sắp xếp theo số tiền, trong mỗi cặp đó giao dịch nào đứng trước?` },
    { line: L.sort, svg: middle(() => '') + leftSide(true), caption: `Sắp xếp ổn định (stable sort), ví dụ <code>Array.prototype.sort</code> của JavaScript, merge sort hay insertion sort: số tiền tăng dần, và trong mỗi cặp cùng số tiền, giao dịch sớm hơn vẫn đứng trước. Hai mũi tên của cùng một cặp không cắt nhau; mũi tên của hai cặp khác nhau cắt nhau thì không sao.` },
    { line: [L.min, L.swap], svg: middle((t) => (t === thrown || t === first.list[first.i] ? 'hi' : '')) + leftSide(false) + rightSide(first.list, [thrown, first.list[first.i]], thrown.amount), caption: `Selection sort (không ổn định) tìm giao dịch có số tiền nhỏ nhất, ${money(first.list[first.i])}, rồi đổi chỗ giao dịch đó với ô đầu. Giao dịch ${money(thrown)} lúc ${thrown.time} đang ở ô đầu bị đẩy xuống dưới, nhảy qua giao dịch ${money(jumped)} lúc ${jumped.time}.` },
    { line: [L.swap, L.done], svg: middle(() => '') + leftSide(false) + rightSide(unstable, tx), caption: `Kết quả của selection sort sau ${swaps.length} lần đổi chỗ: số tiền vẫn tăng dần, nhưng cặp ${money(flipped[0])} đã đảo thứ tự: giao dịch ${flipped[1].time} đứng trước giao dịch ${flipped[0].time}, nên hai mũi tên cắt nhau. Cặp ${money(kept[0])} còn giữ đúng thứ tự chỉ là do may.` },
    { line: [L.sort, L.swap], svg: middle(() => '') + leftSide(true) + rightSide(unstable, tx), caption: `Cả hai kết quả đều đúng theo số tiền; chỉ kết quả ổn định còn giữ thứ tự thời gian trong mỗi nhóm cùng số tiền. Quy tắc: thuật toán sắp xếp ổn định giữ nguyên thứ tự ban đầu của các phần tử bằng nhau. Merge, insertion, bubble sort: ổn định. Quick, heap, selection sort: không ổn định.` },
  ];
  return { title: 'Sắp xếp ổn định và không ổn định khác nhau ở đâu', height: 240, lang: 'JavaScript', code, steps };
})());
