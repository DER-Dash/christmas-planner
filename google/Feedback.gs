/* Copyright (c) 2026 DER-Dash. All rights reserved.
   Collects planner feedback in a Google Sheet of its own, and emails each one to the Sheet's owner. Use a NEW, empty Sheet, never one that holds a planner:
   Extensions > Apps Script, paste this, then Deploy > New deployment > Web app,
   Execute as: Me, Who has access: Anyone. The address is public, so this script can only add rows, never read them out. */
const MOST = 2000;

function doGet() { return reply({ok: false, error: 'Feedback comes from the planner.'}); }

function doPost(e) {
  let q;
  try { q = JSON.parse(e.postData.contents.slice(0, 20000)); } catch (x) { return reply({ok: false}); }
  if (!q || typeof q !== 'object') return reply({ok: false});
  // The apostrophe keeps typed text as text, so nothing is run as a formula.
  const safe = (v, n) => { v = String(v == null ? '' : v).slice(0, n).trim(); return v ? "'" + v : ''; };
  const stars = Math.round(Number(q.stars)), row = [new Date(), stars >= 1 && stars <= 5 ? stars : '', ['Yes', 'Maybe', 'No'].indexOf(q.again) >= 0 ? q.again : '', safe(q.text, 3000), safe(q.name, 80)];
  if (!row[1] && !row[2] && !row[3]) return reply({ok: false});
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    let s = book.getSheetByName('Feedback');
    if (!s) {
      s = book.insertSheet('Feedback', 0);
      s.appendRow(['When', 'Stars', 'Next year?', 'Comments', 'Name']);
      s.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#c5e0b3');
      s.setFrozenRows(1);
    }
    if (s.getLastRow() > MOST) return reply({ok: false, error: 'full'});
    s.appendRow(row);
    try { tell(row, book); } catch (x) { console.error(x); } // the feedback is already safe in the Sheet
    return reply({ok: true});
  } finally { lock.releaseLock(); }
}

/* Emails go to whoever deployed this script, so no address appears here or in the planner. */
function tell(row, book) {
  if (MailApp.getRemainingDailyQuota() < 20) return; // leaves room for the owner's other scripts
  const plain = v => String(v).replace(/^'/, '');
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: 'Christmas planner feedback' + (row[1] ? ': ' + row[1] + ' out of 5' : ''),
    body: ['Stars: ' + (row[1] || 'not given'), 'Would use it next year: ' + (row[2] || 'not given'), 'Name: ' + (plain(row[4]) || 'not given'), '', plain(row[3]) || '(no comments)', '', 'All feedback: ' + book.getUrl()].join('\n')
  });
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
