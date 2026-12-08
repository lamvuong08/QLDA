/** Ghep dong donhang + ct_donhang (+ thanhtoan) thanh JSON tra ve client. */

export function toOrderView(orderRow, items, payment) {
  const { khach_ho_ten, khach_email, khach_sdt, ...order } = orderRow;
  return {
    ...order,
    khach_hang: {
      user_id: order.user_id,
      ho_ten: khach_ho_ten,
      email: khach_email,
      sdt: khach_sdt,
    },
    chi_tiet: items,
    ...(payment !== undefined && { thanh_toan: payment }),
  };
}

/** Nhom danh sach ct_donhang theo don de tranh truy van tung don mot. */
export function groupItemsByOrder(items) {
  const itemsByOrder = new Map();
  for (const item of items) {
    const list = itemsByOrder.get(item.donhang_id) ?? [];
    list.push(item);
    itemsByOrder.set(item.donhang_id, list);
  }
  return itemsByOrder;
}
