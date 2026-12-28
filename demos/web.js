// Web demos: URL to page, TCP and UDP, idempotency key, session and JWT, CORS, XSS, CSRF, HTTP cache, pagination.
(() => {
  const { D } = Demo;
  const join = (...parts) => parts.filter(Boolean).join(' ');

  // Sequence-diagram participants at explicit x positions: { name, x, w, cls, off }. `off` leaves out the lifeline.
  function lanes(defs, bottom, top) {
    return defs.map(({ name, x, w = 124, cls = '', off }) => D.box(x - w / 2, top, w, 30, name, cls)
      + (off ? '' : `<line class="d-line dash dim" x1="${x}" y1="${top + 30}" x2="${x}" y2="${bottom}"/>`)).join('');
  }

  // One frame of a sequence diagram: the first `count` events, the newest in its own state and the older ones in thin grey
  // (the `dim` line colour is too faint to show which way an arrow points).
  // Event: { from, to, label, back, lost, state } is a message; { at, label, state } is a step inside one participant.
  function timeline(defs, events, count, { top = 8, gap = 30, bottom }) {
    let svg = lanes(defs, bottom, top);
    events.slice(0, count).forEach((e, i) => {
      const y = top + 58 + i * gap;
      const state = i === count - 1 ? e.state || 'hi' : '';
      if (e.at !== undefined) {
        const w = e.label.length * 6.4 + 24;
        svg += D.box(defs[e.at].x - w / 2, y - 15, w, 24, '', state) + D.text(defs[e.at].x, y - 3, e.label, join('small', state));
        return;
      }
      const x1 = defs[e.from].x;
      const x2 = defs[e.to].x;
      const cls = join(state, e.back && 'dash');
      if (!e.lost) { svg += D.arrow(x1, y, x2, y, cls, e.label); return; }
      const stop = x1 + (x2 - x1) * 0.55;
      svg += D.arrow(x1, y, stop, y, cls, e.label) + D.text(stop + Math.sign(x2 - x1) * 28, y, '✕ mất', 'small bold bad');
    });
    return svg;
  }

  // A titled value box, used for the state kept by a participant.
  const field = (x, y, w, title, value, cls = '') => D.text(x, y - 10, title, 'small left') + D.box(x, y, w, 30, value, cls);

  // A full-width box of monospace lines: the content of the message in focus. A line is a string or [string, cls].
  function detail(y, title, lines, cls = '') {
    const indent = (line) => line.replace(/^ +/, (spaces) => '\u00a0'.repeat(spaces.length)); // SVG drops leading spaces
    return D.text(12, y - 10, title, 'small left') + D.box(12, y, 616, lines.length * 18 + 14, '', cls)
      + lines.map((line, i) => {
        const [text, lineCls] = Array.isArray(line) ? line : [line, ''];
        return D.text(24, y + 16 + i * 18, indent(text), join('mono left', lineCls));
      }).join('');
  }

  // ---------------------------------------------------------------- url-to-page
  Demo.register('url-to-page', (() => {
    const stages = ['Cache', 'DNS', 'TCP', 'TLS', 'Request', 'Response', 'Vẽ trang'];
    const nodes = {
      browser: [12, 52, 116, 262, 'Trình duyệt'],
      dns: [452, 52, 160, 50, 'DNS'],
      lb: [452, 118, 160, 80, 'Load balancer'],
      app: [452, 222, 160, 34, 'Ứng dụng'],
      db: [452, 280, 160, 34, 'Database'],
    };
    const L = 128; // right edge of the browser
    const R = 452; // left edge of the servers
    // stage: index of the stage in progress (earlier ones are done); active: nodes taking part in it.
    const scene = (stage, active, extra) => stages.map((name, i) => D.box(15 + i * 88, 10, 82, 28, name, i < stage ? 'ok' : i === stage ? 'hi' : '')).join('')
      + Object.entries(nodes).map(([key, [x, y, w, h, name]]) => D.box(x, y, w, h, name, active.includes(key) ? 'hi' : '')).join('') + extra;
    const out = (y, label, cls = 'hi') => D.arrow(L, y, R, y, cls, label);
    const back = (y, label, cls = 'hi dash') => D.arrow(R, y, L, y, cls, label);
    const handshake = (a, b, c) => out(138, a) + back(162, b) + out(186, c);
    const request = (cls, labels = true) => out(148, labels ? 'GET /lich-su (đã mã hoá)' : '', cls)
      + D.arrow(516, 198, 516, 222, cls) + D.arrow(516, 256, 516, 280, cls)
      + (labels ? D.text(506, 210, 'chọn một máy ứng dụng', join('small right', cls)) + D.text(506, 268, 'truy vấn giao dịch của An', join('small right', cls)) : '');
    const response = (cls, labels = true) => back(176, labels ? '200 OK + HTML' : '', join(cls, 'dash'))
      + D.arrow(548, 280, 548, 256, join(cls, 'dash')) + D.arrow(548, 222, 548, 198, join(cls, 'dash'))
      + (labels ? D.text(558, 268, 'các dòng', join('small left', cls)) + D.text(558, 210, 'HTML', join('small left', cls)) : '');
    const render = D.text(290, 122, 'Bên trong trình duyệt', 'small bold')
      + ['1. HTML thành DOM', '2. CSS thành CSSOM', '3. Tải và chạy JavaScript', '4. Tính layout rồi vẽ'].map((label, i) => D.box(170, 138 + i * 38, 240, 30, label)).join('');

    const steps = [
      {
        svg: scene(-1, [], D.text(290, 150, 'An gõ địa chỉ rồi nhấn Enter', 'small') + D.box(150, 166, 280, 34, 'https://pay.example/lich-su', 'hi mono')),
        caption: 'An gõ <code>https://pay.example/lich-su</code> rồi nhấn Enter. Từ đây tới lúc trang hiện ra có bảy chặng, chặng sau chỉ bắt đầu khi chặng trước xong.',
      },
      {
        svg: scene(0, ['browser'], D.text(290, 150, 'https  ·  pay.example  ·  /lich-su', 'small mono') + D.box(150, 166, 280, 34, 'Cache: chưa có bản còn hạn', 'dash')),
        caption: '<b>Cache.</b> Trình duyệt tách URL thành giao thức <code>https</code>, tên miền <code>pay.example</code>, đường dẫn <code>/lich-su</code>, rồi tìm trong cache (nơi lưu các response cũ). Cache chưa có bản còn hạn của trang này, nên trình duyệt phải gửi request qua mạng.',
      },
      {
        svg: scene(1, ['browser', 'dns'], out(68, 'pay.example ở địa chỉ IP nào?') + back(92, '203.0.113.10')),
        caption: '<b>DNS.</b> Mạng tìm đường theo địa chỉ IP, không theo tên miền. Trình duyệt hỏi DNS (hệ thống đổi tên miền thành IP) và nhận về <code>203.0.113.10</code>. Trong ví dụ này, đó là địa chỉ của load balancer, máy đứng trước để chia request cho các máy ứng dụng.',
      },
      {
        svg: scene(2, ['browser', 'lb'], handshake('SYN', 'SYN-ACK', 'ACK')),
        caption: '<b>TCP.</b> Trình duyệt bắt tay ba bước (handshake) với <code>203.0.113.10</code> ở cổng 443: <code>SYN</code>, <code>SYN-ACK</code>, <code>ACK</code>. Xong chặng này, hai bên có một kết nối bảo đảm dữ liệu tới đủ và đúng thứ tự.',
      },
      {
        svg: scene(3, ['browser', 'lb'], handshake('ClientHello', 'ServerHello, chứng chỉ, Finished', 'Finished')),
        caption: '<b>TLS.</b> URL dùng <code>https</code>, nên hai bên bắt tay TLS trên kết nối vừa mở. Server gửi chứng chỉ để chứng minh mình đúng là <code>pay.example</code>, rồi hai bên thống nhất một khoá đối xứng (cùng một khoá để mã hoá và giải mã). Từ đây mọi dữ liệu trên kết nối đều được mã hoá.',
      },
      {
        svg: scene(4, ['browser', 'lb', 'app', 'db'], request('hi')),
        caption: '<b>Request.</b> Trình duyệt gửi <code>GET /lich-su</code>. Load balancer chọn một máy ứng dụng để chuyển tiếp; ứng dụng truy vấn database để lấy các giao dịch của An.',
      },
      {
        svg: scene(5, ['browser', 'lb', 'app', 'db'], request('') + response('hi')),
        caption: '<b>Response.</b> Kết quả đi ngược lại đúng đường cũ: database trả các dòng, ứng dụng dựng HTML, load balancer chuyển <code>200 OK</code> về trình duyệt.',
      },
      {
        svg: scene(6, ['browser'], render),
        caption: '<b>Vẽ trang.</b> Trình duyệt phân tích HTML thành DOM (cây các phần tử), CSS thành CSSOM (cây các quy tắc CSS), tải và chạy JavaScript, tính layout (vị trí và kích thước từng phần tử) rồi vẽ lên màn hình.',
      },
      {
        svg: scene(7, [], out(68, 'hỏi DNS', 'ok') + back(92, 'địa chỉ IP', 'ok dash') + out(148, 'TCP, TLS, rồi request', 'ok') + request('ok', false) + response('ok', false) + D.text(290, 166, 'response', 'small ok')),
        caption: 'Quy tắc để nhớ thứ tự: <b>cache, DNS, TCP, TLS, request, response, vẽ trang</b>. Tên miền phải đổi thành IP rồi mới kết nối được; có kết nối rồi mới mã hoá; mã hoá xong mới gửi HTTP.',
      },
    ];
    return { title: 'Gõ một URL và nhấn Enter: bảy chặng', height: 326, steps };
  })());

  // ---------------------------------------------------------------- tcp-vs-udp
  Demo.register('tcp-vs-udp', (() => {
    const defs = [{ name: 'Bên gửi', x: 150 }, { name: 'Bên nhận', x: 490 }];
    const tcp = [
      { from: 0, to: 1, label: 'SYN' },
      { from: 1, to: 0, label: 'SYN-ACK', back: true },
      { from: 0, to: 1, label: 'ACK' },
      { from: 0, to: 1, label: 'Đoạn 1' },
      { from: 0, to: 1, label: 'Đoạn 2', lost: true, state: 'bad' },
      { from: 0, to: 1, label: 'Đoạn 3' },
      { from: 1, to: 0, label: 'ACK: đã nhận tới đoạn 1, đang chờ đoạn 2', back: true },
      { from: 0, to: 1, label: 'Đoạn 2 (gửi lại)' },
      { from: 1, to: 0, label: 'ACK: đã nhận tới đoạn 3', back: true, state: 'ok' },
    ];
    const udp = [
      { from: 0, to: 1, label: 'Gói 1' },
      { from: 0, to: 1, label: 'Gói 2', lost: true, state: 'bad' },
      { from: 0, to: 1, label: 'Gói 3' },
    ];
    const none = 'dash dim';
    // held: one cell class per piece of data at the receiver; app: what the receiving application has been given.
    const draw = (title, events, count, held, app) => D.text(320, 14, title, 'bold')
      + timeline(defs, events, count, { top: 28, gap: 26, bottom: 306 })
      + D.text(12, 337, 'Bên nhận đã có:', 'left') + D.cells([1, 2, 3], { x: 136, y: 322, w: 44, h: 30, index: false, cls: (i) => held[i] })
      + D.text(300, 337, 'Ứng dụng nhận được: ' + app, 'left');
    const onTcp = (count, held, app) => draw('TCP: bắt tay, xác nhận, gửi lại', tcp, count, held, app);
    const onUdp = (count, held, app) => draw('UDP: không bắt tay, không xác nhận, không gửi lại', udp, count, held, app);

    const steps = [
      { svg: onTcp(0, [none, none, none], 'chưa có gì'), caption: 'Bên gửi cần chuyển ba đoạn dữ liệu của một lệnh chuyển tiền. Trước hết là TCP: chưa có kết nối thì chưa gửi được byte dữ liệu nào.' },
      { svg: onTcp(1, [none, none, none], 'chưa có gì'), caption: 'Bước 1 của bắt tay (handshake): bên gửi mở đầu bằng <code>SYN</code>, nghĩa là "tôi muốn mở kết nối", kèm số thứ tự khởi đầu của mình.' },
      { svg: onTcp(2, [none, none, none], 'chưa có gì'), caption: 'Bước 2: bên nhận trả <code>SYN-ACK</code>, vừa xác nhận đã nhận <code>SYN</code>, vừa gửi số thứ tự khởi đầu của bên nhận.' },
      { svg: onTcp(3, [none, none, none], 'chưa có gì'), caption: 'Bước 3: bên gửi trả <code>ACK</code> (lời xác nhận). Cả hai chiều đều đã được xác nhận, kết nối mở xong. Bây giờ mới tới lượt dữ liệu.' },
      { svg: onTcp(4, ['ok', none, none], '1'), caption: 'Đoạn 1 tới nơi. Đây đúng là đoạn bên nhận đang chờ, nên được giao ngay lên ứng dụng.' },
      { svg: onTcp(5, ['ok', none, none], '1'), caption: 'Đoạn 2 bị mất trên đường. Bên gửi chưa biết đoạn này đã mất, chỉ biết là chưa nhận được <code>ACK</code> cho đoạn 2.' },
      { svg: onTcp(6, ['ok', none, 'hi'], '1'), caption: 'Đoạn 3 tới, nhưng đoạn 2 còn thiếu. TCP giữ đoạn 3 lại trong bộ đệm, chưa giao lên ứng dụng, vì ứng dụng phải nhận đúng thứ tự.' },
      { svg: onTcp(7, ['ok', none, 'hi'], '1'), caption: 'Bên nhận gửi <code>ACK</code> để báo: mới nhận liền mạch tới đoạn 1, vẫn đang chờ đoạn 2.' },
      { svg: onTcp(8, ['ok', 'ok', 'ok'], '1, 2, 3'), caption: 'Hết thời gian chờ (timeout) mà chưa có <code>ACK</code> cho đoạn 2, bên gửi gửi lại đoạn này. Chỗ trống được lấp, bên nhận giao đoạn 2 rồi đoạn 3 lên ứng dụng.' },
      { svg: onTcp(9, ['ok', 'ok', 'ok'], '1, 2, 3'), caption: '<code>ACK</code> cuối xác nhận đã nhận tới đoạn 3. Ứng dụng nhận đủ 1, 2, 3 đúng thứ tự, dù mạng đã làm mất một đoạn.' },
      { svg: onUdp(1, ['ok', none, none], '1'), caption: 'Giờ chuyển cùng dữ liệu đó bằng UDP, cũng chia làm ba gói. UDP không bắt tay: gói 1 đi ngay và tới nơi, bên nhận giao luôn lên ứng dụng.' },
      { svg: onUdp(2, ['ok', none, none], '1'), caption: 'Gói 2 bị mất, giống hệt lần gửi bằng TCP. Nhưng UDP không có <code>ACK</code> nên bên gửi không biết gói đã mất, và UDP cũng không có cơ chế gửi lại.' },
      { svg: onUdp(3, ['ok', 'bad dash', 'ok'], '1, 3 (thiếu 2)'), caption: 'Gói 3 tới và được giao luôn. Ứng dụng chỉ có 1 và 3; gói 2 không bao giờ tới. Quy tắc: cần đủ và đúng thứ tự (chuyển tiền, API) thì TCP; cần nhanh và chịu được mất gói (gọi video, game) thì UDP.' },
    ];
    return { title: 'TCP gửi lại đoạn bị mất, UDP thì không', height: 364, steps };
  })());

  // ---------------------------------------------------------------- idempotency-key
  Demo.register('idempotency-key', (() => {
    const defs = [{ name: 'Ứng dụng ví', x: 150 }, { name: 'Server thanh toán', x: 490, w: 150 }];
    const plain = [
      { from: 0, to: 1, label: 'POST /payments (50.000 đ)' },
      { from: 1, to: 0, label: '201 Created', back: true, lost: true, state: 'bad' },
      { from: 0, to: 1, label: 'POST /payments (50.000 đ), gửi lại', state: 'bad' },
      { from: 1, to: 0, label: '201 Created', back: true },
    ];
    const keyed = [
      { from: 0, to: 1, label: 'POST /payments + Idempotency-Key: k-81' },
      { from: 1, to: 0, label: '201 Created', back: true, lost: true, state: 'bad' },
      { from: 0, to: 1, label: 'POST /payments + Idempotency-Key: k-81, gửi lại' },
      { from: 1, to: 0, label: '201 Created (kết quả đã lưu)', back: true, state: 'ok' },
    ];
    // balance, charges and key are [value, cls] for the three state boxes of the server.
    const draw = (title, events, count, balance, charges, key) => D.text(320, 14, title, 'bold')
      + timeline(defs, events, count, { top: 28, bottom: 196 })
      + field(12, 232, 170, 'Số dư ví của An', ...balance) + field(196, 232, 150, 'Số lần trừ tiền', ...charges)
      + field(360, 232, 268, 'Khoá server đã lưu', ...key);
    const noKey = ['không lưu khoá nào', 'dash dim'];
    const saved = 'k-81 → 201 Created, pay_901';
    const without = (count, balance, charges) => draw('Lần 1: không có khoá', plain, count, balance, charges, noKey);
    const withKey = (count, key) => draw('Lần 2: có Idempotency-Key', keyed, count, ['150.000 đ', count === 1 ? 'hi' : 'ok'], ['1', count === 1 ? 'hi' : 'ok'], key);

    const steps = [
      { svg: without(0, ['200.000 đ'], ['0']), caption: 'An thanh toán một đơn 50.000 đ bằng ví có 200.000 đ. Phiên bản đầu của ứng dụng gửi <code>POST /payments</code>, không kèm khoá nào để server nhận ra một request bị gửi lại.' },
      { svg: without(1, ['150.000 đ', 'hi'], ['1', 'hi']), caption: 'Request tới nơi. Server trừ 50.000 đ, số dư còn 150.000 đ.' },
      { svg: without(2, ['150.000 đ'], ['1']), caption: 'Server trả <code>201 Created</code> nhưng mạng rớt, response không về tới ứng dụng. Ứng dụng không biết tiền đã bị trừ hay chưa.' },
      { svg: without(3, ['100.000 đ', 'bad'], ['2', 'bad']), caption: 'Hết thời gian chờ, ứng dụng gửi lại. <code>POST</code> không idempotent (idempotent: gửi lặp lại vẫn cho kết quả như gửi một lần), nên server coi đây là một request mới hoàn toàn và trừ thêm 50.000 đ.' },
      { svg: without(4, ['100.000 đ', 'bad'], ['2', 'bad']), caption: 'Lần này response về tới nơi. Ứng dụng báo thành công một lần, nhưng An đã bị trừ 100.000 đ cho một đơn 50.000 đ.' },
      { svg: withKey(1, [saved, 'hi']), caption: 'Làm lại từ số dư 200.000 đ, lần này request kèm <code>Idempotency-Key</code>. Ứng dụng sinh khoá <code>k-81</code> cho thao tác thanh toán này (thực tế khoá là một UUID). Server trừ tiền và lưu khoá kèm kết quả, cả hai việc trong cùng một transaction.' },
      { svg: withKey(2, [saved]), caption: 'Response lại bị mất như lần trước. Ứng dụng vẫn không biết kết quả.' },
      { svg: withKey(3, [saved, 'hi']), caption: 'Ứng dụng gửi lại với <b>đúng khoá cũ</b> <code>k-81</code>. Server thấy khoá đã tồn tại (cột khoá có ràng buộc unique) nên không trừ tiền nữa.' },
      { svg: withKey(4, [saved, 'ok']), caption: 'Server trả lại kết quả đã lưu, số dư vẫn là 150.000 đ. Quy tắc: mỗi thao tác một khoá, gửi lại thì giữ nguyên khoá; server gặp khoá cũ thì trả kết quả cũ, không xử lý lần hai.' },
    ];
    return { title: 'Idempotency-Key: gửi lại mà không trừ tiền hai lần', height: 274, steps };
  })());

  // ---------------------------------------------------------------- session-vs-jwt
  Demo.register('session-vs-jwt', (() => {
    const browser = { name: 'Trình duyệt', x: 86 };
    const api = { name: 'API', x: 400, w: 100 };
    const store = { name: 'Kho session', x: 566, w: 116 };
    const session = [
      { from: 0, to: 1, label: 'POST /login (email, mật khẩu)' },
      { from: 1, to: 2, label: 'lưu s-9f2 → An' },
      { from: 1, to: 0, label: '200 OK, Set-Cookie: sid=s-9f2; HttpOnly', back: true },
      { from: 0, to: 1, label: 'GET /wallets/42, Cookie: sid=s-9f2' },
      { from: 1, to: 2, label: 'tra s-9f2 → là An' },
    ];
    const jwt = [
      { from: 0, to: 1, label: 'POST /login (email, mật khẩu)' },
      { from: 1, to: 0, label: '200 OK, kèm token đã ký', back: true },
      { from: 0, to: 1, label: 'GET /wallets/42, Authorization: Bearer <token>' },
      { at: 1, label: 'kiểm tra chữ ký và hạn', state: 'ok' },
    ];
    const empty = ['chưa có gì', 'dash dim'];
    const kept = (server, client) => field(12, 262, 300, 'Server giữ', ...server) + field(328, 262, 300, 'Trình duyệt giữ', ...client);
    const onSession = (count) => D.text(320, 14, 'Cách 1: session', 'bold')
      + timeline([browser, api, store], session, count, { top: 28, bottom: 226 })
      + kept(count < 2 ? empty : ['kho session: s-9f2 → An', count === 2 || count === 5 ? 'hi' : ''], count < 3 ? empty : ['cookie sid=s-9f2', count === 3 ? 'hi' : '']);
    const onJwt = (count) => D.text(320, 14, 'Cách 2: JWT', 'bold')
      + timeline([browser, api, { ...store, cls: 'dim dash', off: true }], jwt, count, { top: 28, bottom: 226 })
      + D.text(566, 72, 'không dùng tới', 'small')
      + kept(['chỉ khoá ký, không có dòng nào về An', count === 4 ? 'hi' : ''], count < 2 ? empty : ['token: An, hết hạn 10:15 + chữ ký', count === 2 ? 'hi' : '']);
    const revoke = D.text(320, 14, '10:03, tài khoản của An bị lộ: thu hồi thế nào?', 'bold')
      + '<line class="d-line dim" x1="320" y1="40" x2="320" y2="250"/>'
      + D.text(160, 56, 'Session', 'bold') + D.box(12, 78, 296, 40, 'Xoá dòng s-9f2 khỏi kho session', 'hi')
      + D.arrow(160, 118, 160, 156) + D.box(12, 158, 296, 40, 'Request kế tiếp với s-9f2: 401', 'ok')
      + D.text(160, 222, 'có hiệu lực ngay', 'small ok')
      + D.text(480, 56, 'JWT', 'bold') + D.box(332, 78, 296, 40, 'Server không xoá được token đã phát', 'hi')
      + D.arrow(480, 118, 480, 156) + D.box(332, 158, 296, 40, 'Token vẫn được nhận tới 10:15', 'bad')
      + D.text(480, 222, 'chặn sớm hơn: hạn ngắn hoặc danh sách thu hồi', 'small bad');

    const steps = [
      { svg: onSession(0), caption: 'Có hai cách để server nhớ rằng An đã đăng nhập. Xem session trước: server giữ trạng thái đăng nhập trong một kho session, còn trình duyệt chỉ giữ một id ngẫu nhiên.' },
      { svg: onSession(1), caption: 'An đăng nhập lúc 10:00: trình duyệt gửi email và mật khẩu, API kiểm tra mật khẩu.' },
      { svg: onSession(2), caption: 'Mật khẩu đúng. API tạo một id ngẫu nhiên <code>s-9f2</code> và lưu vào kho session một dòng "<code>s-9f2</code> là An".' },
      { svg: onSession(3), caption: 'API trả id đó về trong một cookie (mẩu dữ liệu trình duyệt lưu lại). Thuộc tính <code>HttpOnly</code> khiến JavaScript không đọc được cookie này. Bản thân id không chứa thông tin gì về An.' },
      { svg: onSession(4), caption: 'Request sau đó: trình duyệt tự gửi kèm cookie. API mới chỉ có một chuỗi <code>s-9f2</code>, chưa biết đó là ai.' },
      { svg: onSession(5), caption: 'API phải tra kho session để biết <code>s-9f2</code> là An, rồi mới trả số dư. <b>Request nào cũng cần một lần tra cứu</b> như vậy.' },
      { svg: onJwt(1), caption: 'Giờ tới cách thứ hai, JWT (JSON Web Token). Bước đăng nhập vẫn như cũ: lúc 10:00, trình duyệt gửi email và mật khẩu.' },
      { svg: onJwt(2), caption: 'API không lưu session nào. Thay vào đó, API ký một token (chuỗi ghi "người dùng là An, hết hạn lúc 10:15", kèm chữ ký) rồi trả về. Trình duyệt giữ token này.' },
      { svg: onJwt(3), caption: 'Request sau đó mang token trong header <code>Authorization</code>.' },
      { svg: onJwt(4), caption: 'API tự kiểm tra chữ ký và hạn của token bằng khoá của mình. Chữ ký đúng nghĩa là nội dung chưa bị sửa, vậy đây là An. <b>Không cần lần tra cứu nào</b>, nên dịch vụ nào có khoá kiểm tra (thường là khoá công khai) cũng tự kiểm tra được token.' },
      { svg: revoke, caption: 'Khi cần thu hồi: session chỉ cần xoá một dòng là request kế tiếp bị từ chối; JWT thì token vẫn hợp lệ tới 10:15, nên phải để hạn ngắn hoặc thêm danh sách thu hồi. Quy tắc: session dễ thu hồi nhưng request nào cũng phải tra cứu; JWT không cần tra cứu nhưng khó thu hồi trước hạn.' },
    ];
    return { title: 'Session tra cứu mỗi request, JWT chỉ kiểm tra chữ ký', height: 304, steps };
  })());

  // ---------------------------------------------------------------- cors-preflight
  Demo.register('cors-preflight', (() => {
    const defs = [{ name: 'Trang shop.example', x: 94, w: 160 }, { name: 'Trình duyệt', x: 270, w: 110 }, { name: 'api.pay.example', x: 548, w: 140 }];
    const start = [
      { from: 0, to: 1, label: 'fetch: POST /payments' },
      { from: 1, to: 2, label: 'OPTIONS /payments (preflight)' },
    ];
    const allowed = [
      ...start,
      { from: 2, to: 1, label: '204 No Content, có header cho phép', back: true, state: 'ok' },
      { from: 1, to: 2, label: 'POST /payments (request thật)' },
      { from: 2, to: 1, label: '201 Created, có header cho phép', back: true },
      { from: 1, to: 0, label: 'trao response cho JS', back: true, state: 'ok' },
    ];
    const blocked = [
      ...start,
      { from: 2, to: 1, label: '204 No Content, không có header cho phép', back: true, state: 'bad' },
      { from: 1, to: 0, label: 'chỉ báo lỗi: TypeError', back: true, state: 'bad' },
    ];
    const draw = (events, count, ...info) => timeline(defs, events, count, { top: 8, gap: 28, bottom: 222 }) + detail(254, ...info);
    const origin = 'Origin: https://shop.example';
    const allowOrigin = 'Access-Control-Allow-Origin: https://shop.example';
    const code = ['Code của trang shop.example', [
      "fetch('https://api.pay.example/payments', {",
      "  method: 'POST', body: JSON.stringify(order),",
      "  headers: { 'Content-Type': 'application/json' } })",
    ]];

    const steps = [
      {
        svg: draw(allowed, 0, 'Hai origin khác nhau (khác tên miền)', ['Trang: https://shop.example', 'API:\u00a0\u00a0\u00a0https://api.pay.example']),
        caption: 'Trang <code>https://shop.example</code> muốn gọi API ở <code>https://api.pay.example</code>. Hai địa chỉ khác origin (origin gồm giao thức, tên miền và cổng), nên trình duyệt đứng giữa và quyết định JavaScript của trang có được đọc response hay không.',
      },
      {
        svg: draw(allowed, 1, ...code),
        caption: 'JavaScript gọi <code>fetch</code> với <code>POST</code> và <code>Content-Type: application/json</code>. Với kiểu nội dung này, request không còn thuộc loại "đơn giản", nên trình duyệt chưa gửi request đi ngay.',
      },
      {
        svg: draw(allowed, 2, 'Preflight do trình duyệt tự gửi', ['OPTIONS /payments', origin, 'Access-Control-Request-Method: POST', 'Access-Control-Request-Headers: content-type']),
        caption: 'Trình duyệt tự gửi trước một request <code>OPTIONS</code> (preflight) để hỏi server: origin này có được gửi <code>POST</code> kèm header <code>content-type</code> không?',
      },
      {
        svg: draw(allowed, 3, 'Server trả lời preflight', ['204 No Content', allowOrigin, 'Access-Control-Allow-Methods: POST', 'Access-Control-Allow-Headers: content-type'], 'ok'),
        caption: 'Server trả lời bằng các header <code>Access-Control-Allow-*</code>: cho phép origin <code>https://shop.example</code>, method <code>POST</code>, header <code>content-type</code>.',
      },
      {
        svg: draw(allowed, 4, 'Request thật', ['POST /payments', origin, 'Content-Type: application/json']),
        caption: 'Preflight được chấp nhận, lúc này trình duyệt mới gửi request thật, kèm header <code>Origin</code>.',
      },
      {
        svg: draw(allowed, 5, 'Server trả lời request thật', ['201 Created', allowOrigin]),
        caption: 'Response của request thật cũng phải có <code>Access-Control-Allow-Origin</code> khớp với origin của trang.',
      },
      {
        svg: draw(allowed, 6, 'JavaScript của trang nhận được', ['response.status === 201', 'await response.json()  // { id: "pay_901", status: "success" }'], 'ok'),
        caption: 'Header khớp, trình duyệt trao response cho JavaScript. Lời gọi <code>fetch</code> hoàn tất bình thường.',
      },
      {
        svg: draw(blocked, 3, 'Một server chưa cấu hình CORS trả lời preflight', ['204 No Content', ['(không có Access-Control-Allow-Origin)', 'bad']], 'bad'),
        caption: 'Giờ thử với một server chưa cấu hình CORS. Vẫn <code>fetch</code> đó, vẫn preflight đó, nhưng response của preflight không có <code>Access-Control-Allow-Origin</code>.',
      },
      {
        svg: draw(blocked, 4, 'JavaScript của trang nhận được', [['TypeError: Failed to fetch (Chrome)', 'bad'], '(request thật POST /payments không được gửi đi)'], 'bad'),
        caption: 'Trình duyệt không gửi request thật và không cho JavaScript thấy response: <code>fetch</code> chỉ nhận một lỗi chung chung. Quy tắc: CORS do trình duyệt thực thi, không thay cho xác thực: <code>curl</code> không bị chặn, và request đơn giản (không có preflight) vẫn tới server, chỉ là JavaScript không đọc được response.',
      },
    ];
    return { title: 'CORS: preflight OPTIONS rồi mới tới request thật', height: 352, steps };
  })());

  // ---------------------------------------------------------------- xss-attack
  Demo.register('xss-attack', (() => {
    const payload = "<script>sendMoney('hacker')</script>";
    const escaped = payload.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const names = ['Ô lời nhắn', 'Database', 'HTML trả về', 'Trình duyệt An'];
    // rows: [text, cls] per stage, or null when the data has not got there yet. links: [label, cls] per hop.
    const draw = (rows, links) => names.map((name, i) => {
      const y = 20 + i * 66;
      const hop = i < 3 && rows[i + 1] ? D.arrow(384, y + 37, 384, y + 65, links[i][1]) + D.text(398, y + 51, links[i][0], join('small left', links[i][1])) : '';
      return D.text(12, y + 18, name, 'left bold') + D.box(140, y, 488, 36, ...(rows[i] || ['', 'dash dim'])) + hop;
    }).join('');
    const stored = [['lưu nguyên văn', ''], ['ghép thẳng vào HTML, không escape', 'bad'], ['trình duyệt phân tích HTML', 'bad']];
    const fixed = [['lưu nguyên văn', ''], ['escape rồi mới ghép vào HTML', 'ok'], ['hiện ra thành chữ, không có gì chạy', 'ok']];

    const steps = [
      {
        svg: draw([['Tiền cà phê', ''], ['Tiền cà phê', ''], ['<td>Tiền cà phê</td>', 'mono'], ['Tiền cà phê', '']], [['lưu nguyên văn', ''], ['ghép vào HTML', ''], ['trình duyệt phân tích HTML', '']]),
        caption: 'Khi chuyển tiền trong ví, người gửi được ghi một lời nhắn. Lời nhắn được lưu lại, rồi hiện trong trang lịch sử của người nhận. Với lời nhắn bình thường thì mọi thứ ổn.',
      },
      {
        svg: draw([[payload, 'hi mono'], null, null, null], stored),
        caption: 'Kẻ xấu chuyển cho An 1.000 đ, và gõ vào ô lời nhắn một đoạn HTML có thẻ <code>&lt;script&gt;</code> thay cho lời nhắn.',
      },
      {
        svg: draw([[payload, 'mono'], [payload, 'hi mono'], null, null], stored),
        caption: 'Server lưu nguyên văn chuỗi đó. Nằm trong database thì nó chỉ là dữ liệu, chưa gây hại gì.',
      },
      {
        svg: draw([[payload, 'mono'], [payload, 'mono'], [`<td>${payload}</td>`, 'bad mono'], null], stored),
        caption: 'An mở trang lịch sử. Server dựng HTML bằng cách ghép thẳng lời nhắn vào giữa cặp thẻ <code>&lt;td&gt;</code>. Dữ liệu của người lạ vừa trở thành một phần mã HTML của trang.',
      },
      {
        svg: draw([[payload, 'mono'], [payload, 'mono'], [`<td>${payload}</td>`, 'bad mono'], ['script chạy: gửi POST /transfers bằng phiên của An', 'bad']], stored),
        caption: 'Trình duyệt của An không phân biệt được thẻ nào do ai viết: gặp <code>&lt;script&gt;</code> là chạy. Đoạn script chạy trong trang ví với phiên đăng nhập của An, nên gửi được lệnh chuyển tiền thay An. Đó là XSS (cross-site scripting).',
      },
      {
        svg: draw([[payload, 'mono'], [payload, 'mono'], [`<td>${escaped}</td>`, 'ok mono'], null], fixed),
        caption: 'Cách sửa: escape lời nhắn trước khi ghép vào HTML, tức đổi ký tự đặc biệt thành dạng chỉ để hiển thị: <code>&lt;</code> thành <code>&amp;lt;</code>, <code>&gt;</code> thành <code>&amp;gt;</code> (bộ đầy đủ còn có <code>&amp;</code> thành <code>&amp;amp;</code> và hai loại dấu nháy <code>"</code>, <code>\'</code>). Dữ liệu trong database không đổi.',
      },
      {
        svg: draw([[payload, 'mono'], [payload, 'mono'], [`<td>${escaped}</td>`, 'ok mono'], [payload, 'ok mono']], fixed),
        caption: 'Trình duyệt hiện đúng các ký tự đó dưới dạng chữ và không chạy gì cả. Quy tắc: mọi dữ liệu từ người dùng phải được escape khi đưa vào HTML; React và các template engine đã tự escape sẵn, không nên tắt cơ chế này.',
      },
    ];
    return { title: 'XSS: lời nhắn chuyển tiền biến thành mã chạy được', height: 268, steps };
  })());

  // ---------------------------------------------------------------- csrf-attack
  Demo.register('csrf-attack', (() => {
    const defs = [{ name: 'evil.example', x: 80 }, { name: 'Trình duyệt của An', x: 320, w: 150 }, { name: 'pay.example', x: 560 }];
    const visit = [
      { from: 1, to: 0, label: 'GET /qua-tang' },
      { from: 0, to: 1, label: '200 OK, HTML có form ẩn', back: true, state: 'bad' },
    ];
    const attack = [...visit,
      { from: 1, to: 2, label: 'POST /transfers + Cookie: sid=s-9f2', state: 'bad' },
      { from: 2, to: 1, label: '200 OK, đã chuyển 5.000.000 đ', back: true, state: 'bad' }];
    const lax = [...visit,
      { from: 1, to: 2, label: 'POST /transfers, không kèm cookie' },
      { from: 2, to: 1, label: '401 Unauthorized', back: true, state: 'ok' }];
    const token = [...visit,
      { from: 1, to: 2, label: 'POST /transfers + Cookie, thiếu token' },
      { from: 2, to: 1, label: '403 Forbidden', back: true, state: 'ok' }];
    const body = 'to=hacker&amount=5000000';
    // cookie and balance are [value, cls]; info is the [title, lines, cls] of the detail box.
    const draw = (title, events, count, cookie, balance, info) => D.text(320, 14, title, 'bold')
      + timeline(defs, events, count, { top: 28, bottom: 196 })
      + field(12, 232, 300, 'Cookie của pay.example trong trình duyệt', ...cookie) + field(328, 232, 300, 'Số dư ví của An', ...balance)
      + detail(300, ...info);
    const none = ['sid=s-9f2; Secure; SameSite=None'];
    const laxCookie = 'sid=s-9f2; Secure; SameSite=Lax';
    const safe = ['8.000.000 đ'];
    const open = 'SameSite=None, chưa có lớp chặn nào';
    const usual = ['Request của chính An tới pay.example luôn mang cookie này', ['GET /wallets/42', 'Cookie: sid=s-9f2']];
    const link = ['Đường link An bấm vào', ['https://evil.example/qua-tang']];
    const noCookie = ['Request trình duyệt gửi tới pay.example', ['POST /transfers', ['(không có dòng Cookie)', 'ok'], body]];
    const noToken = ['Form thật của pay.example luôn gửi kèm csrf_token; trang lạ không đọc được giá trị đó', ['POST /transfers', 'Cookie: sid=s-9f2', [body + '   (không có csrf_token)', 'ok']]];
    const sent = ['Request trình duyệt gửi tới pay.example', ['POST /transfers', ['Cookie: sid=s-9f2', 'bad'], body], 'bad'];

    const steps = [
      { svg: draw(open, attack, 0, [none[0], 'hi'], safe, usual), caption: 'An đã đăng nhập ví <code>pay.example</code>. Trình duyệt giữ cookie phiên (cookie chứa id của phiên đăng nhập) và tự gửi kèm cookie này trong mọi request tới <code>pay.example</code>. Trong ví dụ này, cookie được đặt <code>SameSite=None</code>, tức request từ site khác cũng được kèm cookie.' },
      { svg: draw(open, attack, 1, none, safe, link), caption: 'An bấm vào một đường link "nhận quà" dẫn tới <code>evil.example</code>, trong khi vẫn còn đăng nhập ví.' },
      {
        svg: draw(open, attack, 2, none, safe, ['Trong HTML của evil.example (An không nhìn thấy)', [
          '<form action="https://pay.example/transfers" method="POST">',
          '  <input type="hidden" name="to" value="hacker">',
          '  <input type="hidden" name="amount" value="5000000">',
        ]]),
        caption: 'Trang lạ <code>evil.example</code> trả về HTML có một form ẩn trỏ tới <code>pay.example</code>, kèm đoạn script tự gửi form ngay khi trang mở. An không nhìn thấy gì.',
      },
      { svg: draw(open, attack, 3, [none[0], 'bad'], safe, sent), caption: 'Trình duyệt gửi form như mọi form khác. Vì đích là <code>pay.example</code>, trình duyệt <b>tự đính kèm cookie phiên</b> của An, dù request xuất phát từ trang lạ.' },
      { svg: draw(open, attack, 4, none, ['3.000.000 đ', 'bad'], sent), caption: 'Server thấy cookie hợp lệ nên tưởng An tự chuyển tiền, và thực hiện lệnh. Trang lạ không cần đọc được cookie, chỉ cần trình duyệt gửi cookie hộ. Đó là CSRF (cross-site request forgery).' },
      {
        svg: draw('Lớp chặn 1: cookie SameSite=Lax', lax, 3, [laxCookie, 'hi'], safe, noCookie),
        caption: 'Lớp chặn 1: đặt cookie <code>SameSite=Lax</code>. Cũng trang lạ đó, cũng form đó, nhưng trình duyệt không gửi cookie này trong request <code>POST</code> xuất phát từ một site khác. Với <code>Lax</code>, cookie vẫn được gửi khi người dùng bấm link (<code>GET</code>) từ site khác sang, nên thao tác ghi không được dùng <code>GET</code>.',
      },
      { svg: draw('Lớp chặn 1: cookie SameSite=Lax', lax, 4, [laxCookie], [safe[0], 'ok'], noCookie), caption: 'Không có cookie, server không biết ai đang gọi nên trả <code>401</code>. Tiền của An còn nguyên.' },
      {
        svg: draw('Lớp chặn 2: CSRF token', token, 3, none, safe, noToken),
        caption: 'Lớp chặn 2: CSRF token. Form thật của <code>pay.example</code> có một giá trị bí mật mà trang lạ không đọc được, nên form giả không có giá trị đó, dù cookie vẫn được gửi.',
      },
      { svg: draw('Lớp chặn 2: CSRF token', token, 4, none, [safe[0], 'ok'], noToken), caption: 'Thiếu token đúng, server từ chối và trả <code>403</code>. Quy tắc: cookie tự đi kèm request nên chưa đủ để chứng minh người dùng thật sự muốn gửi request đó. Cần đặt <code>SameSite</code>, thêm CSRF token, và không dùng <code>GET</code> cho thao tác ghi.' },
    ];
    return { title: 'CSRF: trang lạ mượn cookie phiên của người dùng', height: 380, steps };
  })());

  // ---------------------------------------------------------------- http-cache
  Demo.register('http-cache', (() => {
    const events = [
      { from: 0, to: 1, label: 'GET /avatar.png', time: 'giây 0' },
      { from: 1, to: 0, label: '200 OK, Cache-Control: max-age=60, ETag: "v7"', back: true },
      { at: 0, label: 'lấy từ cache, không gửi request', state: 'ok', time: 'giây 20' },
      { from: 0, to: 1, label: 'GET /avatar.png, If-None-Match: "v7"', time: 'giây 90' },
      { from: 1, to: 0, label: '304 Not Modified, không có thân', back: true, state: 'ok' },
      { from: 0, to: 1, label: 'GET /avatar.png, If-None-Match: "v7"', time: 'giây 200' },
      { from: 1, to: 0, label: '200 OK, ETag: "v8", kèm ảnh mới', back: true },
    ];
    const none = ['—', 'dim'];
    // count: events shown; version: what the server holds; entry, etag, age, status: [value, cls] of the cached copy.
    const draw = (count, version, entry, etag, age, status) => timeline(
      [{ name: 'Trình duyệt', x: 210 }, { name: `Server: ảnh "${version}"`, x: 520, w: 150, cls: count === 6 ? 'hi' : '' }],
      events, count, { top: 8, gap: 30, bottom: 260 })
      + events.slice(0, count).map((e, i) => (e.time ? D.text(14, 66 + i * 30 - (e.at === undefined ? 0 : 3), e.time, 'small bold left') : '')).join('')
      + field(12, 292, 150, 'Trong cache', ...entry) + field(172, 292, 110, 'ETag', ...etag)
      + field(292, 292, 170, 'Tuổi / max-age', ...age) + field(472, 292, 156, 'Trạng thái', ...status);
    const file = ['/avatar.png'];
    const fresh = ['còn hạn', 'ok'];
    const stale = ['hết hạn', 'bad'];

    const steps = [
      { svg: draw(0, 'v7', ['trống', 'dash dim'], none, none, none), caption: 'Trang ví cần ảnh đại diện <code>/avatar.png</code> (200 KB). Cache của trình duyệt đang trống, nên lần đầu chắc chắn phải hỏi server.' },
      { svg: draw(1, 'v7', ['trống', 'dash dim'], none, none, none), caption: 'Giây 0: chưa có gì trong cache, trình duyệt gửi một <code>GET</code> bình thường.' },
      { svg: draw(2, 'v7', [file[0], 'hi'], ['"v7"', 'hi'], ['0 s / 60 s', 'hi'], fresh), caption: 'Server trả ảnh kèm hai header: <code>Cache-Control: max-age=60</code> (được dùng lại trong 60 giây) và <code>ETag: "v7"</code> (nhãn của phiên bản này). Trình duyệt lưu cả ảnh lẫn hai header.' },
      { svg: draw(3, 'v7', file, ['"v7"'], ['20 s / 60 s', 'hi'], fresh), caption: 'Giây 20: trang cần ảnh lần nữa. Bản trong cache mới 20 giây tuổi, còn trong hạn 60 giây, nên trình duyệt dùng luôn. <b>Không có request nào</b> tới server.' },
      { svg: draw(4, 'v7', file, ['"v7"', 'hi'], ['90 s / 60 s', 'bad'], stale), caption: 'Giây 90: bản trong cache đã quá hạn 60 giây. Trình duyệt chưa bỏ bản này mà gửi request có điều kiện: header <code>If-None-Match</code> hỏi server "ảnh có còn là <code>"v7"</code> không?".' },
      { svg: draw(5, 'v7', file, ['"v7"'], ['0 s / 60 s', 'hi'], fresh), caption: 'Ảnh chưa đổi nên server trả <code>304 Not Modified</code>: response chỉ gồm header, không gửi lại 200 KB ảnh. Trình duyệt dùng tiếp bản cũ và tính lại hạn từ đầu.' },
      { svg: draw(6, 'v8', file, ['"v7"', 'hi'], ['110 s / 60 s', 'bad'], stale), caption: 'An đổi ảnh đại diện, trên server giờ là phiên bản <code>"v8"</code>. Giây 200: bản trong cache lại hết hạn, trình duyệt hỏi lại server và vẫn gửi kèm <code>"v7"</code>.' },
      { svg: draw(7, 'v8', [file[0], 'hi'], ['"v8"', 'hi'], ['0 s / 60 s', 'hi'], fresh), caption: '<code>"v7"</code> không còn khớp, server trả <code>200 OK</code> kèm ảnh mới và <code>ETag: "v8"</code>; cache được thay. Quy tắc: còn hạn thì không hỏi; hết hạn thì hỏi kèm <code>ETag</code>; chưa đổi là 304, đã đổi là 200.' },
    ];
    return { title: 'HTTP cache: max-age, ETag và 304', height: 334, steps };
  })());

  // ---------------------------------------------------------------- pagination
  Demo.register('pagination', (() => {
    const row = { x: 66, y: 78, w: 60, h: 40 };
    const before = [110, 109, 108, 107, 106, 105, 104];
    const after = [111, ...before];
    const span = (from, to, label, cls = '') => {
      const x1 = D.cellX(from, row) - row.w / 2;
      const x2 = D.cellX(to, row) + row.w / 2;
      return `<line class="${join('d-line', cls)}" x1="${x1}" y1="142" x2="${x2}" y2="142"/>` + D.text((x1 + x2) / 2, 157, label, join('small', cls));
    };
    const cursor = (i) => D.pointer(D.cellX(i, row), 138, 'cursor = 108');
    // cls: class of table cell i; notes: markup under the table; pages: what An has on screen, [values, cls(i)] each.
    const draw = (title, query, values, cls, notes, pages) => D.text(320, 16, title, 'bold') + D.text(320, 40, query, 'mono')
      + D.text(12, 66, 'Bảng transactions, mới nhất trước (số nhỏ bên dưới là vị trí)', 'small left')
      + D.cells(values, { ...row, cls }) + notes
      + D.text(12, 206, 'Màn hình của An', 'small left')
      + (pages.length ? '' : D.text(12, 237, 'chưa tải trang nào', 'left dim'))
      + pages.map(([page, pageCls], p) => D.text(12 + p * 300, 237, `Trang ${p + 1}`, 'left')
        + D.cells(page, { x: 84 + p * 300, y: 220, w: 56, h: 34, index: false, cls: pageCls })).join('');
    const first = [110, 109, 108];
    const plain = () => '';
    const all = (cls) => () => cls;
    const insert = 'INSERT INTO transactions ...   (id = 111)';

    const steps = [
      {
        svg: draw('Lịch sử giao dịch của An, mỗi trang 3 dòng', 'SELECT * FROM transactions ORDER BY id DESC', before, plain, '', []),
        caption: 'Lịch sử giao dịch của An xếp mới nhất trước, mỗi trang 3 dòng. Kịch bản: An xem trang 1, sau đó có một giao dịch mới, rồi An xem trang 2.',
      },
      {
        svg: draw('Offset, trang 1', '... ORDER BY id DESC LIMIT 3 OFFSET 0', before, (i) => (i < 3 ? 'hi' : ''), span(0, 2, 'LIMIT 3: lấy 3 dòng đầu', 'hi'), [[first, all('hi')]]),
        caption: 'Phân trang theo offset (số dòng bỏ qua trước khi lấy), trang 1: chưa bỏ qua dòng nào, lấy 3 dòng đầu, tức vị trí 0 tới 2. An thấy 110, 109, 108.',
      },
      {
        svg: draw('Offset: có giao dịch mới', insert, after, (i) => (i === 0 ? 'hi' : ''), D.text(320, 157, 'dòng mới đứng đầu, mọi dòng cũ lùi một vị trí', 'small hi'), [[first, plain]]),
        caption: 'Giao dịch 111 tới và đứng đầu danh sách. Mọi dòng cũ lùi một vị trí: 108 từ vị trí 2 sang vị trí 3.',
      },
      {
        svg: draw('Offset, trang 2', '... ORDER BY id DESC LIMIT 3 OFFSET 3', after, (i) => (i < 3 ? 'dim' : i === 3 ? 'bad' : i < 6 ? 'hi' : ''),
          span(0, 2, 'OFFSET 3: bỏ qua 3 vị trí') + span(3, 5, 'LIMIT 3: lấy 3 dòng', 'hi'), [[first, (i) => (i === 2 ? 'bad' : '')], [[108, 107, 106], (i) => (i === 0 ? 'bad' : 'hi')]]),
        caption: 'Offset, trang 2: bỏ qua 3 vị trí đầu rồi lấy 3 dòng. Nhưng vị trí 3 bây giờ là 108, dòng An đã thấy ở trang 1. <b>108 bị lặp lại</b>, vì offset đếm vị trí mà vị trí thì đã xê dịch.',
      },
      {
        svg: draw('Cursor, trang 1', '... ORDER BY id DESC LIMIT 3', before, (i) => (i < 3 ? 'hi' : ''), cursor(2), [[first, all('hi')]]),
        caption: 'Làm lại bằng cursor. Trang 1 vẫn là 110, 109, 108. Thay vì nhớ "đã xem 3 dòng", ứng dụng nhớ <b>id của dòng cuối cùng đã thấy</b>: cursor = 108.',
      },
      {
        svg: draw('Cursor: có giao dịch mới', insert, after, (i) => (i === 0 ? 'hi' : ''), cursor(3), [[first, plain]]),
        caption: 'Giao dịch 111 tới. Các dòng vẫn xê dịch vị trí, nhưng cursor gắn với giá trị 108 chứ không gắn với vị trí, nên cursor không đổi.',
      },
      {
        svg: draw('Cursor, trang 2', '... WHERE id < 108 ORDER BY id DESC LIMIT 3', after, (i) => (i < 4 ? 'dim' : i < 7 ? 'ok' : ''),
          cursor(3) + span(4, 6, 'id < 108: lấy 3 dòng', 'ok'), [[first, plain], [[107, 106, 105], all('ok')]]),
        caption: 'Cursor, trang 2: lấy 3 dòng có <code>id &lt; 108</code>, được 107, 106, 105, không lặp dòng nào. Quy tắc: danh sách hay có dòng mới (lịch sử giao dịch, feed) thì phân trang theo cursor, không theo offset.',
      },
    ];
    return { title: 'Phân trang: offset lặp dòng, cursor thì không', height: 266, steps };
  })());
})();
