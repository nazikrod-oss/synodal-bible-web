// Chapter inventories are pinned to the checked-in Synodal edition; other editions use the same plan IDs.
export const SYNODAL_CHAPTER_COUNTS = Object.freeze([50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 151, 31, 12, 8, 66, 52, 5, 48, 14, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22]);
const range = (start, end) => Array.from({ length: end - start + 1 }, (_, idx) => start + idx);
const nt = range(40, 66);
const allBooks = range(1, 66);
const gospels = range(40, 43);
const holidays = [
  [23,9,1], [23,11,1], [42,1,1], [42,2,1], [40,1,2], [43,1,1], [23,53,1],
  [19,21,1], [40,26,2], [40,28,1], [42,23,2], [43,19,2], [43,21,1], [46,15,1]
];
const plans = [
  { id: 'gospels_30', title: 'Евангелия за 30 дней', desc: 'Матфей, Марк, Лука и Иоанн', books: gospels, legacySize: 3, days: 30 },
  { id: 'proverbs_31', title: 'Притчи на каждый день', desc: '31 глава, по одной в день', books: [20], legacySize: 1 },
  { id: 'psalms_proverbs', title: 'Псалтирь и Притчи', desc: 'Книги мудрости и молитвы', books: [19,20], legacySize: 3 },
  { id: 'paul_30', title: 'Послания апостола Павла', desc: 'От Римлянам до Филимона', books: range(45,57), legacySize: 3 },
  { id: 'kings_prophets', title: 'Цари и Пророки', desc: '3–4 Царств, Исаия и Даниил', books: [11,12,23,27], legacySize: 4 },
  { id: 'holidays_14', title: 'Рождество и Пасха', desc: '14 чтений о пришествии, кресте и воскресении Христа', selected: holidays },
  { id: 'nt_90', title: 'Новый Завет за 90 дней', desc: 'От Матфея до Откровения', books: nt, legacySize: 3, days: 90 },
  { id: 'whole_year', title: 'Вся Библия за год', desc: '66 книг от Бытия до Откровения, 365 дней', books: allBooks, legacySize: 4, days: 365 }
];
const otherCounts = SYNODAL_CHAPTER_COUNTS.map((n, idx) => idx === 18 ? 150 : idx === 26 ? 12 : n);
export const chapterKey = ({ bookNr, chapter }) => bookNr + ':' + chapter;
const chapterSequence = (bookNr, start, count) => range(start, start + count - 1).map(chapter => ({ bookNr, chapter }));

function legacyRanges(plan, counts) {
  if (plan.selected) return plan.selected.map(([b, c, n]) => chapterSequence(b, c, n));
  return plan.books.flatMap(b => {
    const n = counts[b - 1];
    return Array.from({ length: Math.ceil(n / plan.legacySize) }, (_, i) => {
      const start = 1 + i * plan.legacySize;
      return chapterSequence(b, start, Math.min(plan.legacySize, n - start + 1));
    });
  });
}

function currentRanges(plan) {
  if (!plan.days) return legacyRanges(plan, SYNODAL_CHAPTER_COUNTS);
  const chapters = plan.books.flatMap(b => chapterSequence(b, 1, SYNODAL_CHAPTER_COUNTS[b - 1]));
  return range(0, plan.days - 1).map(i => chapters.slice(
    Math.floor(i * chapters.length / plan.days), Math.floor((i + 1) * chapters.length / plan.days)
  ));
}

function groupRanges(chapters) {
  const ranges = [];
  for (const { bookNr, chapter } of chapters) {
    const last = ranges.at(-1);
    if (last && last.bookNr === bookNr && last.endChapter + 1 === chapter) last.endChapter = chapter;
    else ranges.push({ bookNr, startChapter: chapter, endChapter: chapter });
  }
  return ranges;
}

export const READING_PLANS = Object.freeze(plans.map(plan => ({
  id: plan.id, title: plan.title, desc: plan.desc,
  assignments: currentRanges(plan).map((chapters, i) => ({
    day: i + 1, id: chapters.map(chapterKey).join(','), chapters, ranges: groupRanges(chapters)
  }))
})));

export function importLegacyPlan(planId, ordinals) {
  const plan = plans.find(p => p.id === planId);
  const newPlan = READING_PLANS.find(p => p.id === planId);
  const covered = new Set(), unresolved = [];
  if (!plan || !Array.isArray(ordinals)) return { covered, unresolved, completed: [] };
  const synodal = legacyRanges(plan, SYNODAL_CHAPTER_COUNTS);
  const other = legacyRanges(plan, otherCounts);
  for (const ordinal of [...new Set(ordinals)].sort((a,b) => a - b)) {
    if (!Number.isInteger(ordinal) || ordinal < 1) continue;
    const a = synodal[ordinal - 1]?.map(chapterKey);
    const b = other[ordinal - 1]?.map(chapterKey);
    // Editions had a different reading at this old ordinal. Do not silently guess.
    if (!a || !b || a.join(',') !== b.join(',')) unresolved.push(ordinal);
    else a.forEach(chapter => covered.add(chapter));
  }
  return {
    covered, unresolved,
    completed: newPlan.assignments.filter(d => d.chapters.every(c => covered.has(chapterKey(c)))).map(d => d.id)
  };
}

export function planProgress(plan, persisted, legacyDays) {
  const legacy = importLegacyPlan(plan.id, legacyDays);
  const validIds = new Set(plan.assignments.map(a => a.id));
  const completed = new Set((Array.isArray(persisted?.completed) ? persisted.completed : legacy.completed)
    .filter(id => validIds.has(id)));
  const resume = validIds.has(persisted?.resume) ? persisted.resume : null;
  const next = plan.assignments.find(a => a.id === resume && !completed.has(a.id))
    || plan.assignments.find(a => !completed.has(a.id));
  return { completed, resume, next, legacy };
}
