// Copyright (c) 2026 DER-Dash. All rights reserved.
/* Christmas planner backup. Paste into Extensions > Apps Script in a new Google Sheet,
   then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
   Anyone holding both the web app address and the passcode can read and change the planner. */
const PASSCODE = 'CHANGE-ME';
const STARTER = {};

const DOCS = ['cards','gifts','stockings','received','dinner','tea','shopping','notes'];
const CHUNK = 45000;

function doGet() { return reply({ok: false, error: 'This address only works from the planner app.'}); }

function doPost(e) {
  let q;
  try { q = JSON.parse(e.postData.contents); } catch (x) { return reply({ok: false, error: 'bad'}); }
  if (PASSCODE.length < 16 || q.key !== PASSCODE) return reply({ok: false, error: 'key'});
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    let data = load(book), changed = [];
    if (!data) { data = JSON.parse(JSON.stringify(STARTER)); changed = DOCS.slice(); }
    const patch = q.patch || {};
    DOCS.forEach(d => {
      if (!isObj(patch[d])) return;
      data[d] = merge(data[d] || {}, patch[d]);
      if (changed.indexOf(d) < 0) changed.push(d);
    });
    if (changed.length) { store(book, data); try { tabs(book, data, changed); } catch (x) { console.error(x); } }
    return reply({ok: true, data: data});
  } finally { lock.releaseLock(); }
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
function merge(a, b) {
  Object.keys(b).forEach(k => {
    if (k === '__proto__') return;
    if (isObj(b[k])) a[k] = merge(isObj(a[k]) ? a[k] : {}, b[k]); else a[k] = b[k];
  });
  return a;
}

/* The app's own copy, in a hidden tab. Please don't edit that tab. */
function load(book) {
  const s = book.getSheetByName('App data');
  if (!s || !s.getLastRow()) return null;
  const text = s.getRange(1, 1, s.getLastRow(), 1).getValues().map(r => String(r[0]).slice(1)).join('');
  return JSON.parse(text);
}
function store(book, data) {
  let s = book.getSheetByName('App data');
  if (!s) { s = book.insertSheet('App data', book.getSheets().length); s.hideSheet(); }
  const text = JSON.stringify(data), rows = [];
  for (let i = 0; i < text.length; i += CHUNK) rows.push(['|' + text.slice(i, i + CHUNK)]);
  const old = s.getLastRow();
  s.getRange(1, 1, rows.length, 1).setValues(rows);
  if (old > rows.length) s.getRange(rows.length + 1, 1, old - rows.length, 1).clearContent();
}

/* Readable tabs, rewritten from the app each time something changes. */
function items(o) { return Object.keys(o || {}).map(k => o[k]).filter(v => v && !v.x).sort((a, b) => (a.n || 0) - (b.n || 0)); }
function years(o) { return Object.keys((o && o.y) || {}).sort().reverse(); }
function yes(v) { return v ? 'Yes' : ''; }
function tabs(book, data, changed) {
  const has = d => d.some(x => changed.indexOf(x) >= 0);
  if (has(['cards'])) {
    const all = items((data.cards || {}).items), ys = {};
    all.forEach(c => years(c).forEach(y => ys[y] = 1));
    const Y = Object.keys(ys).sort().reverse(), head = ['Name', 'Address', 'Phone', 'Note', 'Groups'];
    const groups = (data.cards || {}).groups || {}, inGroups = c => Object.keys(c.gs || {}).filter(k => c.gs[k] && groups[k] && !groups[k].x).map(k => groups[k].name).join(', ');
    Y.forEach(y => head.push(y + ' sent', y + ' received'));
    write(book, 'Cards', head, all.map(c => [c.name, c.address, c.phone, c.note, inGroups(c)].concat(...Y.map(y => { const v = (c.y || {})[y] || {}; return [yes(v.sent), yes(v.received)]; }))));
  }
  if (has(['gifts'])) {
    const rows = [];
    items((data.gifts || {}).items).forEach(p => {
      if (p.secret) { rows.push(['', p.name, p.rel, '', '', 'Covered: see the app', '', '', '', '', '']); return; }
      if (!years(p).length) rows.push(['', p.name, p.rel, '', '', '', '', '', '', '', '']);
      years(p).forEach(y => {
        const v = p.y[y], g = items(v.gifts), base = [y, p.name, p.rel, v.age, v.budget, v.ideas];
        (g.length ? g : [{}]).forEach(x => rows.push(base.concat([x.t, x.store, x.price, yes(x.bought), yes(x.wrapped)])));
      });
    });
    write(book, 'Gifts', ['Year', 'Name', 'Relationship', 'Age', 'Budget', 'Ideas', 'Gift', 'Store bought', 'Price', 'Purchased', 'Wrapped'], rows);
  }
  if (has(['stockings'])) {
    const rows = [];
    items((data.stockings || {}).items).forEach(p => years(p).forEach(y => items(p.y[y].items).forEach(i => rows.push([y, p.name, i.t, yes(i.done)]))));
    write(book, 'Stockings', ['Year', 'Name', 'Item', 'Done'], rows);
  }
  if (has(['received'])) {
    const rows = [];
    items((data.received || {}).items).forEach(p => years(p).forEach(y => items(p.y[y].items).forEach(i => rows.push([y, p.name, i.from, i.gift, yes(i.thanks)]))));
    write(book, 'Gifts received', ['Year', 'Name', 'From', 'Gift received', 'Thank you sent'], rows);
  }
  if (has(['dinner', 'tea', 'shopping'])) {
    const rows = [], names = {main: 'Main course', dessert: 'Dessert', buffet: 'Buffet', steps: 'Cooking jobs', shop: 'Shopping', butchers: 'Butchers', fresh: 'Fresh food', bakery: 'Bakery', frozen: 'Frozen food', cupboard: 'Food cupboard', drinks: 'Drinks', household: 'Household', other: 'Other'};
    [['dinner', 'Dinner'], ['tea', 'Tea'], ['shopping', 'Shopping list']].forEach(d => years(data[d[0]]).forEach(y => {
      const v = data[d[0]].y[y];
      Object.keys(names).forEach(k => items(v[k]).forEach(i => rows.push([y, d[1], names[k], i.t, yes(i.done)])));
      if (v.notes) rows.push([y, d[1], 'Notes', v.notes, '']);
    }));
    years(data.dinner).forEach(y => items(data.dinner.y[y].days).forEach(d => [['dinner', 'dinner'], ['tea', 'tea'], ['shopping', 'shopping']].forEach(m => {
      const v = d[m[0]] || {}, title = d.name + ' ' + m[1];
      Object.keys(names).forEach(k => items(v[k]).forEach(i => rows.push([y, title, names[k], i.t, yes(i.done)])));
      if (v.notes) rows.push([y, title, 'Notes', v.notes, '']);
    })));
    write(book, 'Food and shopping', ['Year', 'List', 'Section', 'Item', 'Done'], rows);
  }
  if (has(['notes'])) {
    const rows = [];
    years(data.notes).forEach(y => items(data.notes.y[y].todo).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9'))).forEach(i => rows.push([y, i.due, i.t, yes(i.done)])));
    write(book, 'To do', ['Year', 'By when', 'Job', 'Done'], rows);
  }
  if (has(['notes'])) write(book, 'Notes', ['Year', 'Notes'], years(data.notes).map(y => [y, data.notes.y[y].text]));
}
function write(book, name, head, rows) {
  const s = book.getSheetByName(name) || book.insertSheet(name, book.getSheets().length);
  // A leading apostrophe keeps typed text as text, so nothing is run as a formula.
  const safe = v => { v = v == null ? '' : String(v); return v === '' ? '' : "'" + v.slice(0, 49000); };
  s.clearContents();
  s.getRange(1, 1, rows.length + 1, head.length).setValues([head].concat(rows.map(r => r.map(safe))));
  s.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#c5e0b3');
  s.setFrozenRows(1);
}
