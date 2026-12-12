window.BMSchedule = (() => {
  'use strict';
  const mskFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  function today() {
    const t = Object.fromEntries(mskFormat.formatToParts(new Date()).map((p) => [p.type, +p.value]));
    const d = new Date(t.year, t.month - 1, t.day, 12);
    // Civil date at noon avoids skipped local hours. Timers use the actual Moscow clock.
    d.getHours = () => t.hour;
    d.getMinutes = () => t.minute;
    d.getSeconds = () => t.second;
    return d;
  }
  function daysBetween(a, b) {
    return Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
  }

  function smartEffective(base, rules, iso, wd, p) {
    let rows = base.map((x) => ({ ...x }));
    const applies = (r) =>
      iso >= r.from &&
      (!r.to || iso <= r.to) &&
      (r.day == null || r.day === wd) &&
      (r.parity == null || r.parity === p);
    for (const r of rules) {
      if (r.kind === 'move') {
        if (iso === r.from && p === r.parity) rows = rows.filter((l) => l._slot !== r.slot);
        if (iso === r.destination && (r.destinationParity == null || p === r.destinationParity))
          rows.push({ ...r.lesson, _slot: 'rule:' + r.id });
        continue;
      }
      if (!applies(r)) continue;
      const match = (l) =>
        r.matchBoth ? l.sub === r.sub && l.start === r.originalStart : l._slot === r.slot;
      if (r.kind === 'add') rows.push({ ...r.lesson, _slot: 'rule:' + r.id });
      if (r.kind === 'delete') rows = rows.filter((l) => !match(l));
      if (r.kind === 'edit') rows = rows.map((l) => (match(l) ? { ...l, ...r.lesson } : l));
    }
    if (rules.some((r) => r.kind === 'holiday' && applies(r))) return [];
    for (const r of rules)
      if (r.kind === 'finish' && applies(r)) rows = rows.filter((l) => l.sub !== r.sub);
    return rows.sort((a, b) => a.start.localeCompare(b.start));
  }
  return Object.freeze({ today, daysBetween, smartEffective });
})();
