// Reference demo: shows the expected style. Frames are produced by running the real algorithm.
Demo.register('binary-search', (() => {
  const { D } = Demo;
  const values = [3, 8, 12, 17, 21, 30, 44, 52, 67];
  const target = 52;
  const row = { x: 86, y: 78, w: 48, h: 40 };
  const steps = [];

  function draw(lo, hi, mid, state) {
    const cls = (i) => (i < lo || i > hi ? 'dim' : i === mid ? (state === 'found' ? 'ok' : 'hi') : '');
    let svg = D.text(320, 18, `Tìm ${target} trong mảng đã sắp xếp`, 'bold') + D.cells(values, { ...row, cls });
    const below = row.y + row.h + 22;
    if (lo <= hi) {
      if (lo === hi) svg += D.pointer(D.cellX(lo, row), below, 'lo = hi', '');
      else svg += D.pointer(D.cellX(lo, row), below, 'lo', '') + D.pointer(D.cellX(hi, row), below, 'hi', '');
    }
    if (mid !== null) svg += D.pointer(D.cellX(mid, row), row.y - 2, 'mid', state === 'found' ? 'ok' : 'hi', 'down');
    return svg;
  }
  // The listing shown beside the drawing. Each frame names the line it is executing.
  const code = `function binarySearch(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1; // not found
}`;
  const push = (lo, hi, mid, state, caption, line) => steps.push({ svg: draw(lo, hi, mid, state), caption, line });

  let lo = 0;
  let hi = values.length - 1;
  push(lo, hi, null, '', `Mảng có ${values.length} phần tử. Khoảng còn phải tìm là từ <code>lo = 0</code> tới <code>hi = ${hi}</code>.`, [2, 3]);
  let looks = 0;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    looks++;
    if (values[mid] === target) {
      push(lo, hi, mid, 'found', `<code>mid = ${mid}</code>, giá trị ${values[mid]} đúng bằng ${target}: tìm thấy sau ${looks} lần so sánh. Duyệt từ đầu mảng sẽ cần ${mid + 1} lần.`, 6);
      break;
    }
    if (values[mid] < target) {
      push(lo, hi, mid, '', `<code>mid = ${mid}</code>, giá trị ${values[mid]} nhỏ hơn ${target}. Mảng đã sắp xếp, nên ${target} không thể nằm ở <code>mid</code> hay bên trái nó.`, 5);
      lo = mid + 1;
      push(lo, hi, null, '', `Bỏ nửa trái: <code>lo = mid + 1 = ${lo}</code>. Khoảng tìm còn ${hi - lo + 1} phần tử.`, 7);
    } else {
      push(lo, hi, mid, '', `<code>mid = ${mid}</code>, giá trị ${values[mid]} lớn hơn ${target}. ${target} không thể nằm ở <code>mid</code> hay bên phải nó.`, 5);
      hi = mid - 1;
      push(lo, hi, null, '', `Bỏ nửa phải: <code>hi = mid - 1 = ${hi}</code>. Khoảng tìm còn ${hi - lo + 1} phần tử.`, 8);
    }
  }
  return { title: 'Binary search thu hẹp khoảng tìm thế nào', height: 180, lang: 'JavaScript', code, steps };
})());
