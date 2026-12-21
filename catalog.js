export const pieces = [
  {
    id: 'reu', name: 'Cốc Rêu', type: 'Cốc & tách', price: 185000, limit: 8,
    finish: 'Men xanh rêu', size: '320 ml',
    note: 'Lòng cốc rộng, quai tròn ôm tay. Sắc xanh dịu hợp với một ly cà phê sữa mỗi sáng.'
  },
  {
    id: 'nang', name: 'Bình Nắng', type: 'Bình hoa', price: 420000, limit: 4,
    finish: 'Men kem đốm', size: 'Cao 24 cm',
    note: 'Những đường gân dọc bắt nắng trên thân bình. Miệng hẹp giữ vài nhành hoa nhỏ đứng tự nhiên.'
  },
  {
    id: 'phu-sa', name: 'Bát Phù Sa', type: 'Bát & đĩa', price: 145000, limit: 12,
    finish: 'Men nâu đất', size: 'Đường kính 13 cm',
    note: 'Bát cơm chân thấp, men nâu ấm với viền nhạt màu. Dáng bát gọn, dễ xếp chồng trên kệ bếp.'
  },
  {
    id: 'tram', name: 'Ấm Trầm', type: 'Ấm trà', price: 560000, limit: 3,
    finish: 'Men đen khoáng', size: '650 ml',
    note: 'Thân ấm đen điểm hạt khoáng, quai tre cao dễ cầm. Dung tích vừa đủ cho buổi trà ba người.'
  },
  {
    id: 'song', name: 'Đĩa Sóng', type: 'Bát & đĩa', price: 215000, limit: 8,
    finish: 'Men ngà vẽ chàm', size: 'Đường kính 22 cm',
    note: 'Các nét chàm đậm nhạt chạy quanh vành đĩa, chừa khoảng trống ở giữa cho bánh hoặc trái cây.'
  },
  {
    id: 'vong', name: 'Bình Vòng', type: 'Bình hoa', price: 490000, limit: 2,
    finish: 'Đất nung đỏ', size: 'Cao 19 cm',
    note: 'Một vòng đất đỏ để mộc cho kệ gỗ và bàn đọc sách. Hợp nhất với cành khô và cỏ lau.'
  },
  {
    id: 'dem', name: 'Tách Đêm', type: 'Cốc & tách', price: 245000, limit: 6,
    finish: 'Men chàm', size: '150 ml · Kèm đĩa',
    note: 'Tách cà phê nhỏ với lớp men chàm sâu và đĩa lót đồng màu. Có chỗ cho một chiếc bánh quy bên cạnh.'
  },
  {
    id: 'sen', name: 'Bát Sen', type: 'Bát & đĩa', price: 285000, limit: 5,
    finish: 'Men ngọc', size: 'Đường kính 18 cm',
    note: 'Miệng bát lượn như những cánh sen, lòng sâu vừa đủ cho một phần salad hoặc món canh nhỏ.'
  },
  {
    id: 'suong', name: 'Ấm Sương', type: 'Ấm trà', price: 395000, limit: 4,
    finish: 'Men trắng ngà', size: '450 ml',
    note: 'Ấm trà dáng tròn với vòi ngắn và quai liền thân. Lớp men ngà làm nổi màu trà xanh khi rót.'
  }
];

export const deliveryFees = { standard: 30000, express: 55000, pickup: 0 };
export const freeThreshold = 750000;
export const byId = new Map(pieces.map(piece => [piece.id, piece]));

function normalize(text) {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

export function selectPieces({ type, query, sort, saved }) {
  const term = normalize(query);
  const result = pieces.filter(piece =>
    (!type || piece.type === type) &&
    (!saved || saved.has(piece.id)) &&
    normalize([piece.name, piece.finish, piece.type].join(' ')).includes(term)
  );
  if (sort === 'low') result.sort((a, b) => a.price - b.price);
  if (sort === 'high') result.sort((a, b) => b.price - a.price);
  return result;
}

export function restoreCart(data) {
  const cart = {};
  for (const piece of pieces) {
    const count = data?.[piece.id];
    if (Number.isInteger(count) && count > 0) {
      cart[piece.id] = Math.min(count, piece.limit);
    }
  }
  return cart;
}

export function readSnapshot(raw) {
  let data;
  try { data = JSON.parse(raw) || {}; }
  catch { data = {}; }
  const likes = new Set(Array.isArray(data.saved) ? data.saved : []);
  const saved = pieces.map(p => p.id).filter(id => likes.has(id));
  const orders = [];
  for (const order of Array.isArray(data.orders) ? data.orders : []) {
    if (!Number.isSafeInteger(order?.id) || order.id <= 0 || order.id >= 8640000000000000 ||
        typeof order.method !== 'string' || !Object.hasOwn(deliveryFees, order.method)) continue;
    const cart = restoreCart(order.cart);
    if (Object.keys(cart).length) {
      const receipt = { id: order.id, method: order.method, cart };
      if (order.prefix === 'CN') receipt.prefix = 'CN';
      orders.push(receipt);
    }
    if (orders.length === 20) break;
  }
  return { cart: restoreCart(data.cart), saved, orders };
}

// Receipts saved before the rename keep their original reference numbers.
export function orderNumber(order) {
  return (order.prefix === 'CN' ? 'CN-' : 'NEP-') + order.id;
}

export function quote(cart, method = 'standard') {
  const entries = Object.entries(restoreCart(cart));
  const lines = entries.map(([id, count]) => ({ ...byId.get(id), count }));
  const count = lines.reduce((sum, line) => sum + line.count, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.count, 0);
  const waived = method === 'standard' && subtotal >= freeThreshold;
  const fee = !count || waived ? 0 : deliveryFees[method];
  return { lines, count, subtotal, fee, total: subtotal + fee };
}
