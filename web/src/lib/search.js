import { detailsOf } from './catalogue.js';

const wordsOf = (text) => text.toLowerCase().split(/[^a-z0-9₹-]+/).filter(Boolean);
const singular = (word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);

/** True when the words differ by one letter: one wrong, one missing, one extra or two swapped. */
function almostSame(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  const [restA, restB] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
  return (restA.length <= 1 && restB.length <= 1) || (restA.length === 2 && restA === [...restB].reverse().join(''));
}

/** 0 is no match. A match in the name counts most, a typing mistake counts least. */
function scoreWord(word, { name, other }) {
  if (name.some((candidate) => candidate.startsWith(word))) return 4;
  if (other.some((candidate) => candidate.startsWith(word))) return 2;
  if (word.length >= 4 && name.some((candidate) => almostSame(word, candidate))) return 1;
  return 0;
}

/** The products that match every word, best first. An empty search returns everything. */
export function searchProducts(products, text) {
  const words = wordsOf(text).map(singular);
  if (words.length === 0) return products;
  return products
    .map((product) => {
      const index = {
        name: wordsOf(product.name).map(singular),
        other: wordsOf(`${product.category} ${product.description} ${detailsOf(product.id)?.words ?? ''}`).map(singular),
      };
      const scores = words.map((word) => scoreWord(word, index));
      return { product, score: scores.includes(0) ? 0 : scores.reduce((sum, score) => sum + score, 0) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ product }) => product);
}
