// トップページの値札クイズの組。「もう一度」で上から順に切り替わり、最後の次は最初に戻る。
// どの組も、量が多いほうが値札も高い。単価が得なのは、量が多いほうの組と少ないほうの組がある。
// tags は [左の値札, 右の値札]。
export const QUIZ_ROUNDS = [
  { key: 'milk', emoji: '🥛', tags: [{ price: '238', amount: '1', unit: 'L' }, { price: '228', amount: '900', unit: 'ml' }] },
  // 少ないほうが得
  { key: 'pasta', emoji: '🍝', tags: [{ price: '248', amount: '500', unit: 'g' }, { price: '128', amount: '300', unit: 'g' }] },
  { key: 'eggs', emoji: '🥚', tags: [{ price: '168', amount: '6', unit: '個' }, { price: '258', amount: '10', unit: '個' }] },
  { key: 'detergent', emoji: '🧴', tags: [{ price: '328', amount: '900', unit: 'ml' }, { price: '248', amount: '600', unit: 'ml' }] },
  // 少ないほうが得
  { key: 'kimchi', emoji: '🥬', tags: [{ price: '74', amount: '200', unit: 'g' }, { price: '168', amount: '400', unit: 'g' }] },
  { key: 'tuna', emoji: '🥫', tags: [{ price: '248', amount: '3', unit: '個' }, { price: '298', amount: '4', unit: '個' }] },
  // 少ないほうが得
  { key: 'juice', emoji: '🧃', tags: [{ price: '198', amount: '900', unit: 'ml' }, { price: '88', amount: '500', unit: 'ml' }] },
  { key: 'butter', emoji: '🧈', tags: [{ price: '398', amount: '200', unit: 'g' }, { price: '228', amount: '100', unit: 'g' }] },
];
