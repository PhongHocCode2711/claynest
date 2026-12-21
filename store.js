import { byId, pieces, selectPieces, quote, freeThreshold, readSnapshot, orderNumber } from './catalog.js';

const $ = selector => document.querySelector(selector);
const panel = $('#panel');
const money = value => value.toLocaleString('vi-VN') + ' ₫';
const delivery = { standard: 'Giao tiêu chuẩn', express: 'Giao nhanh', pickup: 'Nhận tại tiệm' };
const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  close: 'M5 5l14 14M19 5 5 19',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  heart: 'M12 21C7 17 2 13.5 2 8.6 2 3.4 8 1 12 6c4-5 10-2.6 10 2.6 0 4.9-5 8.4-10 12.4Z',
  bag: 'M4 7h16l1 14H3ZM8 9V6a4 4 0 1 1 8 0v3',
  sort: 'M7 4v16l-4-4m14 4V4l4 4',
  down: 'M6 9l6 6 6-6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  add: 'M5 12h14M12 5v14',
  less: 'M5 12h14',
  check: 'M4 12l5 5L20 6'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));

const storageKey = 'nep.store.v1';
function readStorage() {
  try { return localStorage.getItem(storageKey); }
  catch { return undefined; }
}

let lastRead = readStorage();
const initial = readSnapshot(lastRead);
const saved = new Set(initial.saved);
let { cart, orders } = initial;
const filters = { type: '', sort: 'curated', query: '', saved: null };
let selection;
let quantity;
let toastTimer;

function notify(message) {
  const toast = $('#toast');
  toast.hidden = false;
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.hidden = true, 2700);
}

function save() {
  $('#count').textContent = quote(cart).count;
  try {
    const raw = JSON.stringify({ cart, orders, saved: [...saved] });
    localStorage.setItem(storageKey, raw);
    lastRead = raw;
    return true;
  } catch {
    notify('Trình duyệt chỉ giữ thay đổi trong lần mở này.');
    return false;
  }
}

// Re-read the latest value in case an older storage notification is still queued.
function syncStore() {
  const raw = readStorage();
  if (raw === undefined || raw === lastRead) return false;
  lastRead = raw;
  const next = readSnapshot(raw);
  const cartChanged = JSON.stringify(cart) !== JSON.stringify(next.cart);
  const historyChanged = JSON.stringify(orders) !== JSON.stringify(next.orders);
  cart = next.cart;
  orders = next.orders;
  if (saved.size !== next.saved.length || next.saved.some(id => !saved.has(id))) {
    saved.clear();
    next.saved.forEach(id => saved.add(id));
    renderCatalog();
  }
  $('#count').textContent = quote(cart).count;
  if (!panel.open) return false;
  if (cartChanged && $('#checkout')) showCart(true);
  else if (cartChanged && panel.dataset.view === 'cart') showCart();
  if (cartChanged && $('#buy')) updateDetail();
  if (historyChanged && panel.dataset.view === 'orders') showOrders();
  return cartChanged;
}

function changeStore(change) {
  const apply = () => change(syncStore());
  // Keep reading, changing and saving under one lock across tabs on supported browsers.
  if (navigator.locks) {
    navigator.locks.request(storageKey, apply).catch(error => {
      console.error('Could not update the store', error);
      notify('Chưa cập nhật được giỏ hàng. Bạn hãy thử lại.');
    });
  } else {
    apply();
  }
}

window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) syncStore();
});
window.addEventListener('pageshow', syncStore);

const types = ['', ...new Set(pieces.map(piece => piece.type))];
$('#filters').innerHTML = types.map(type =>
  `<button data-action="filter" data-type="${type}">${type || 'Tất cả'}</button>`
).join('');

function renderCatalog() {
  const list = selectPieces(filters);
  $('#collection-title').textContent = filters.saved ? 'Yêu thích' : 'Bộ sưu tập';
  $('[data-action="saved"]').setAttribute('aria-pressed', Boolean(filters.saved));
  for (const option of $('#filters').children) {
    option.setAttribute('aria-pressed', option.dataset.type === filters.type);
  }
  $('#results-count').textContent = `${list.length} sản phẩm`;
  $('#products').innerHTML = list.map(p => `
    <article class="piece">
      <button class="open" data-action="detail" data-id="${p.id}">
        <span class="photo"><img src="assets/${p.id}.webp" alt="" loading="lazy" width="414" height="414"></span>
        <span class="piece-name">${p.name}</span>
        <span class="price">${money(p.price)}</span>
      </button>
      <button class="favorite icon-button" data-action="heart" data-id="${p.id}" aria-label="Yêu thích ${p.name}"
        aria-pressed="${saved.has(p.id)}">${icon('heart')}</button>
      <button class="quick icon-button" data-action="add" data-id="${p.id}" aria-label="Thêm ${p.name} vào giỏ">${icon('add')}</button>
    </article>`).join('') || `
    <div class="empty">
      <p>${filters.saved && !saved.size ? 'Bấm vào trái tim trên món gốm bạn thích để lưu tại đây.' : 'Chưa có món gốm nào phù hợp.'}</p>
      <button data-action="reset" class="outline">Xem tất cả sản phẩm</button>
    </div>`;
}

function show(title, content, style = '', view = '') {
  panel.dataset.view = view;
  panel.className = style;
  panel.innerHTML = `<div class="panel-head"><h2 id="panel-title" tabindex="-1">${title}</h2>
    <button class="icon-button" data-action="close" aria-label="Đóng">${icon('close')}</button></div>
    <div class="panel-body">${content}</div>`;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  $('#panel-title').focus({ preventScroll: true });
}

function stepper(id, count, max) {
  const action = id ? 'update' : 'quantity';
  const name = byId.get(id)?.name || selection.name;
  return `<div class="stepper">
    <button aria-label="Bớt một ${name}" data-action="${action}" data-id="${id}" data-step="-1" ${count <= 1 ? 'disabled' : ''}>${icon('less')}</button>
    <output>${count}</output>
    <button aria-label="Thêm một ${name}" data-action="${action}" data-id="${id}" data-step="1" ${count >= max ? 'disabled' : ''}>${icon('add')}</button>
  </div>`;
}

function updateDetail() {
  const available = selection.limit - (cart[selection.id] || 0);
  quantity = Math.max(1, Math.min(quantity, available));
  $('#buy').innerHTML = available ? `${stepper('', quantity, available)}
    <button class="primary" data-action="buy">Thêm vào giỏ · ${money(selection.price * quantity)}</button>` :
    '<button data-action="cart" class="primary">Đã đủ số lượng · Xem giỏ</button>';
}

function detail(piece) {
  selection = piece;
  quantity = 1;
  show(piece.name, `<img class="detail-photo" src="assets/${piece.id}.webp" alt="${piece.name}">
    <div class="details"><p class="overline">${piece.type}</p>
    <h3>${money(piece.price)}</h3>
    <p>${piece.note}</p>
    <p><strong>${piece.finish}</strong> · ${piece.size}</p>
    <p class="muted">Tối đa ${piece.limit} sản phẩm mỗi đơn</p>
    <div id="buy" class="row"></div></div>`, 'detail');
  updateDetail();
}

function add(id, amount) {
  const next = (cart[id] || 0) + amount;
  if (next > byId.get(id).limit) {
    notify(`Giỏ đã có đủ ${byId.get(id).limit} sản phẩm này.`);
    return;
  }
  cart[id] = next;
  if (save()) notify(`Đã thêm ${amount} × ${byId.get(id).name} vào giỏ.`);
}

function summary({ subtotal, fee, total }) {
  return `<div class="row"><span>Tạm tính</span><span>${money(subtotal)}</span></div>
    <div class="row"><span>Phí vận chuyển</span><span>${fee ? money(fee) : 'Miễn phí'}</span></div>
    <div class="row total"><strong>Tổng cộng</strong><strong>${money(total)}</strong></div>`;
}

function showCart(changedInAnotherTab = false) {
  const bill = quote(cart);
  const title = changedInAnotherTab ? 'Giỏ hàng đã đổi ở tab khác' : (bill.count ? `Giỏ hàng (${bill.count})` : 'Giỏ hàng');
  if (!bill.count) {
    show(title, `<div class="empty">${icon('bag')}<p>Giỏ hàng của bạn đang trống.</p>
      <button class="primary" data-action="browse">Chọn đồ gốm</button></div>`, 'drawer', 'cart');
    return;
  }
  const left = freeThreshold - bill.subtotal;
  show(title, `
    <p class="notice">${left > 0 ? `Thêm ${money(left)} để được miễn phí giao tiêu chuẩn.` : 'Đơn này được miễn phí giao tiêu chuẩn.'}</p>
    ${bill.lines.map(p => `<div class="cart-line">
      <img src="assets/${p.id}.webp" alt="">
      <div><strong>${p.name}</strong><div class="muted">${money(p.price)}</div>${stepper(p.id,p.count,p.limit)}</div>
      <div><button data-action="remove" data-id="${p.id}" aria-label="Bỏ ${p.name}" class="icon-button">${icon('close')}</button>
      <strong>${money(p.price * p.count)}</strong></div>
    </div>`).join('')}
    <section class="summary">${summary(bill)}</section>
    <button class="primary wide" data-action="checkout">Tiến hành đặt hàng ${icon('arrow')}</button>`, 'drawer', 'cart');
}

function checkout() {
  show('Đặt hàng', `<form id="checkout" autocomplete="off">
    <p class="notice">Đơn thử nghiệm. Dùng thông tin mẫu để trải nghiệm, không có giao hàng hay thu tiền.</p>
    <label>Họ và tên<input required maxlength="60" pattern=".*\\S.*" placeholder="Nguyễn An"></label>
    <label>Số điện thoại<input type="tel" inputmode="numeric" required pattern="0[0-9]{9}" placeholder="0900000000" title="Nhập 10 chữ số, bắt đầu bằng 0"></label>
    <fieldset><legend>Hình thức nhận hàng</legend>
    ${Object.entries(delivery).map(([value, name]) =>
      `<label class="method"><input type="radio" name="method" value="${value}" ${value === 'standard' ? 'checked' : ''}>
        ${name}<span>${money(quote(cart, value).fee)}</span></label>`).join('')}
    </fieldset>
    <label id="address">Địa chỉ nhận hàng<input required maxlength="160" pattern=".*\\S.*" placeholder="Số nhà, đường, phường, tỉnh/thành"></label>
    <section class="summary" aria-live="polite">${summary(quote(cart))}</section>
    <button class="primary wide" type="submit">Xác nhận đơn thử</button>
    <button type="button" class="back" data-action="cart">Quay lại giỏ hàng</button>
  </form>`, 'drawer');
}

panel.addEventListener('change', ({ target }) => {
  if (target.name !== 'method') return;
  $('#address').hidden = $('#address input').disabled = target.value === 'pickup';
  $('.summary').innerHTML = summary(quote(cart, target.value));
});

panel.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  changeStore(cartChanged => {
    if (cartChanged || !form.isConnected || !panel.open || !quote(cart).count) return;
    // Keep the receipt only. Contact fields stay in the form.
    const order = { id: Date.now(), prefix: 'CN', method: form.elements.method.value, cart };
    orders.unshift(order);
    orders.splice(20);
    cart = {};
    const persisted = save();
    show('Đã tạo đơn thử', `<div class="empty success">${icon('check')}
      <p>Đơn ${orderNumber(order)} · ${money(quote(order.cart, order.method).total)}</p>
      <p>${persisted ? 'Bạn có thể xem lại đơn trên trình duyệt này.' : 'Đơn chỉ hiển thị trong lần mở này.'} Không có giao dịch thật.</p>
      <button class="primary" data-action="orders">Xem đơn hàng</button></div>`);
  });
});

function showOrders() {
  show('Đơn hàng', orders.length ? `<p class="notice">Tối đa 20 đơn thử gần nhất trên trình duyệt này.</p>` +
    orders.map(order => {
      const bill = quote(order.cart, order.method);
      return `<article class="receipt">
        <strong>${orderNumber(order)}</strong><p class="muted">${new Date(order.id).toLocaleString('vi-VN')} · ${delivery[order.method]}</p>
        ${bill.lines.map(p => `<p class="row"><span>${p.name} × ${p.count}</span>${money(p.price * p.count)}</p>`).join('')}
        <p class="row">Phí vận chuyển <span>${money(bill.fee)}</span></p>
        <p class="row total">Tổng cộng <strong>${money(bill.total)}</strong></p></article>`;
    }).join('') : '<div class="empty"><p>Chưa có đơn hàng nào.</p><button class="primary" data-action="browse">Xem bộ sưu tập</button></div>', 'drawer', 'orders');
}

function closeSearch() {
  $('#query').value = filters.query = '';
  $('#search-box').hidden = true;
}

function browse(savedOnly = false) {
  panel.close();
  closeSearch();
  filters.saved = savedOnly ? saved : null;
  filters.type = '';
  renderCatalog();
  $('#collection').scrollIntoView();
}

function restoreFocus(button) {
  const { action, id, step } = button.dataset;
  const next = document.querySelector(`[data-action="${action}"][data-id="${id}"]` + (step ? `[data-step="${step}"]` : ''));
  if (next && !next.disabled) next.focus({ preventScroll: true });
}

function handleAction(button) {
  const { action, id, type, step } = button.dataset;
  switch (action) {
    case 'close': panel.close(); break;
    case 'menu':
      show('ClayNest', '<div class="menu-list"><button data-action="browse">Bộ sưu tập</button><button data-action="about">Về ClayNest</button><button data-action="orders">Đơn hàng</button></div>');
      break;
    case 'about':
      show('Về ClayNest', `<img class="story" alt="" src="assets/morning.webp">
        <p>Từ chiếc bát trên mâm cơm đến bình hoa trên bậu cửa, ClayNest chọn những món gốm thủ công dùng hằng ngày.</p>
        <p class="notice">Đây là cửa hàng mẫu. Hình ảnh dùng để minh họa. Giỏ hàng và đơn thử chỉ có trên trình duyệt của bạn.</p>
        <button data-action="browse" class="primary">Khám phá gốm</button>`);
      break;
    case 'search':
      $('#search-box').hidden = false;
      $('#collection').scrollIntoView();
      $('#query').focus({ preventScroll: true });
      break;
    case 'clear-search': closeSearch(); renderCatalog(); break;
    case 'saved': browse(!filters.saved); break;
    case 'browse': case 'reset': browse(); break;
    case 'filter': filters.type = type; renderCatalog(); break;
    case 'heart':
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      save();
      renderCatalog();
      restoreFocus(button);
      break;
    case 'detail': detail(byId.get(id)); break;
    case 'quantity':
      quantity += Number(step);
      updateDetail();
      restoreFocus(button);
      break;
    case 'add': add(id, 1); break;
    case 'buy': panel.close(); add(selection.id, quantity); showCart(); break;
    case 'cart': showCart(); break;
    case 'update': case 'remove': {
      const top = panel.scrollTop;
      if (action === 'remove') delete cart[id];
      else cart[id] += Number(step);
      save();
      showCart();
      panel.scrollTop = top;
      restoreFocus(button);
      break;
    }
    case 'checkout': checkout(); break;
    case 'orders': showOrders(); break;
  }
}

const writes = new Set(['add', 'buy', 'heart', 'update', 'remove']);
document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (writes.has(action)) {
    const insidePanel = panel.contains(button);
    changeStore(() => {
      if (insidePanel && (!panel.open || !button.isConnected)) return;
      handleAction(button);
    });
  } else {
    syncStore();
    if (button.isConnected) handleAction(button);
  }
});

panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
});

$('#query').addEventListener('input', event => { filters.query = event.target.value; renderCatalog(); });
$('#sort').addEventListener('change', event => { filters.sort = event.target.value; renderCatalog(); });
$('#count').textContent = quote(cart).count;
renderCatalog();
