// 単価くらべ計算機の計算。アプリと同じく、重さは100g、液体は100ml、個数は1個あたりで比べる。
export const UNITS = {
  g: { dimension: 'weight', factor: 1 },
  kg: { dimension: 'weight', factor: 1000 },
  ml: { dimension: 'volume', factor: 1 },
  L: { dimension: 'volume', factor: 1000 },
  個: { dimension: 'count', factor: 1 },
};

const PER = { weight: 100, volume: 100, count: 1 };

/** 全角の数字と桁区切りを受け付けて、正の数だけを返す。それ以外は null。 */
export function parseAmount(text) {
  const normalized = String(text ?? '')
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** 比較単価。入力が足りないときは null。 */
export function unitPrice({ price, amount, unit }) {
  const p = parseAmount(price);
  const a = parseAmount(amount);
  const u = UNITS[unit];
  if (p === null || a === null || !u) return null;
  return { value: (p / (a * u.factor)) * PER[u.dimension], dimension: u.dimension };
}

/**
 * 2 つを比べる。
 * status: 'incomplete' | 'mismatch' | 'same' | 'a' | 'b'
 */
export function compare(a, b) {
  const x = unitPrice(a);
  const y = unitPrice(b);
  if (!x || !y) return { status: 'incomplete', a: x, b: y };
  if (x.dimension !== y.dimension) return { status: 'mismatch', a: x, b: y };
  const diff = Math.round((x.value - y.value) * 100) / 100;
  if (diff === 0) return { status: 'same', a: x, b: y, diff: 0 };
  return { status: diff < 0 ? 'a' : 'b', a: x, b: y, diff: Math.abs(diff) };
}
