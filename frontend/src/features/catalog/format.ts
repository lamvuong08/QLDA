const vietnameseNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

export function formatPrice(amount: number) {
  return `${vietnameseNumber.format(amount)} đ`;
}
