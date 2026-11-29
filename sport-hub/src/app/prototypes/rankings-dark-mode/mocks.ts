// Invented athletes and points. Nothing here comes from a real database.
export type Row = { rank: number; name: string; age: number; country: string; points: number; top: number[] };

const people: [string, number, string][] = [
  ['Arlo Fenwick', 24, 'France'],
  ['Maximiliano Bartholomew Vandenberghe-Oyelaran', 37, 'Switzerland'],
  ['Teo Marchetti', 17, 'Italy'],
  ['Jonas Holm', 29, 'Germany'],
  ['Kenji Arakawa', 22, 'Japan'],
  ['Rafa Quintero', 31, 'Brazil'],
  ['Milo Novak', 19, 'Czechia'],
  ['Sam Okafor', 27, 'United States'],
];

export const rows: Row[] = people.map(([name, age, country], i) => {
  const top = [100 - i * 7, 80 - i * 6];
  return { rank: i + 1, name, age, country, top, points: top[0] + top[1] };
});
