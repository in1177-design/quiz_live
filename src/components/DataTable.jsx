import { useMemo, useState } from 'react';
import { Input, Icon, Notice } from '../ui';

// Read-only data list with search and sort. Wide: a table. Narrow: each row becomes a card with the
// labels shown inline (CSS in ui.css, class .dt). columns = [{ key, label, render?(row), value?(row), numeric?, primary? }];
// primary marks the column used as the card title. search = keys matched by the search box.
// expand?(row) returns extra content shown when the row is opened.
export default function DataTable({ columns, rows, search = [], initialSort, expand, empty = 'אין נתונים.' }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(initialSort || { key: columns[0].key, dir: 'asc' });
  const [open, setOpen] = useState(null);
  const get = (c, r) => (c.value ? c.value(r) : r[c.key]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = needle ? rows.filter((r) => search.some((k) => String(r[k] ?? '').toLowerCase().includes(needle))) : rows;
    const col = columns.find((c) => c.key === sort.key) || columns[0];
    const dir = sort.dir === 'asc' ? 1 : -1;
    list = [...list].sort((a, b) => {
      const x = get(col, a); const y = get(col, b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'he');
      return r * dir;
    });
    return list;
  }, [rows, q, sort, columns, search]);
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const cols = { gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr)) 28px` };
  return (
    <div className="dt">
      <div className="dt__bar">
        <Input aria-label="חיפוש" placeholder="חיפוש…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="dim dt__count">{shown.length === rows.length ? `${rows.length} שורות` : `${shown.length} מתוך ${rows.length}`}</span>
      </div>
      <div className="dt__head" style={cols} role="row">
        {columns.map((c) => (
          <button key={c.key} type="button" className="dt__sort" onClick={() => sortBy(c.key)} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
            {c.label}{sort.key === c.key && <Icon name={sort.dir === 'asc' ? 'chevronUp' : 'chevronDown'} size={14} />}
          </button>
        ))}
        <span />
      </div>
      {!shown.length && <Notice icon="info">{rows.length ? 'לא נמצאו תוצאות לחיפוש.' : empty}</Notice>}
      {shown.map((r) => {
        const key = r.uid && r.id ? `${r.uid}/${r.id}` : (r.uid || r.id);
        const isOpen = open === key;
        return (
          <div key={key} className={`dt__row${isOpen ? ' dt__row--open' : ''}`}>
            <button type="button" className="dt__line" style={cols} aria-expanded={isOpen} onClick={() => expand && setOpen(isOpen ? null : key)}>
              {columns.map((c) => (
                <span key={c.key} className={`dt__cell${c.primary ? ' dt__cell--primary' : ''}${c.numeric ? ' dt__cell--num' : ''}`} data-label={c.label}>
                  {c.render ? c.render(r) : (r[c.key] === '' || r[c.key] == null ? <span className="dim">—</span> : r[c.key])}
                </span>
              ))}
              {expand ? <Icon name={isOpen ? 'chevronUp' : 'chevronDown'} size={16} /> : <span />}
            </button>
            {isOpen && expand && <div className="dt__more">{expand(r)}</div>}
          </div>
        );
      })}
    </div>
  );
}
