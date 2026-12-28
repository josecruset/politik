import { questions, parties, democracy } from './kompass-data.js';

export function ranking(answers, stars, factor, topic) {
  return parties.map(({ name }, index) => {
    let count = 0, sum = 0, total = 0;
    questions.forEach((q, i) => {
      const stance = q.positions[index];
      if (!stance || answers[i] == null || (topic && topic !== q.topic)) return;
      const weight = (stars.has(i) ? 2 : 1) * (q.topic === democracy ? factor : 1);
      if (!weight) return;
      sum += (4 - Math.abs(answers[i] - stance.value)) * weight;
      total += 4 * weight;
      count++;
    });
    return { name, count, score: total ? Math.round(100 * sum / total) : null };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name, 'de'));
}

export function profile(answers, dimension) {
  const values = questions.flatMap((q, i) =>
    q.topic === democracy && (dimension == null || q.dimension === dimension) && answers[i] != null
      ? [(answers[i] + 2) * 25] : []);
  return { count: values.length, score: values.length ? Math.round(values.reduce((a,b) => a+b) / values.length) : null };
}
