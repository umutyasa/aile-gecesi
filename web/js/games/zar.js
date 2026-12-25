// Üç boyutlu zar: yeni atışta yuvarlanır, sonunda n üstte kalır. k: atışın kimliği
const NOKTA = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const yuz = n =>
  `<span class="zy zy${n}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<i${NOKTA[n].includes(k) ? ' class="n"' : ''}></i>`).join('')}</span>`;
const KUP = [1, 2, 3, 4, 5, 6].map(yuz).join('');
export const zar = (n, k = 0) =>
  `<span class="zar" role="img" aria-label="Zar ${n}"><span class="zar-k z${n} ${k ? 'at' : ''}" data-k="${k}">${KUP}</span></span>`;
