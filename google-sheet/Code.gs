/**
 * Saves sign-ups from the Ops Reckoning site to the Google Sheet this script
 * belongs to. Setup steps are in README.md.
 */
const SHEET = 'Sign-ups';

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const p = (e && e.parameter) || {};
    const clean = (v, max) => {
      const s = String(v || '').trim().slice(0, max);
      // Stop a value being run as a spreadsheet formula
      return /^[=+\-@]/.test(s) ? "'" + s : s;
    };

    // Real people never see this field, so anything in it is a bot
    if (p.website) return reply({ ok: true });

    const email = String(p.email || '').trim().toLowerCase().slice(0, 160);
    if (!p.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false });

    const book = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = book.getSheetByName(SHEET);
    if (!sheet) {
      sheet = book.insertSheet(SHEET);
      sheet.appendRow(['Date', 'Name', 'Email', 'WhatsApp']);
      sheet.setFrozenRows(1);
    }
    const rows = sheet.getLastRow() - 1;
    const known = rows > 0 ? sheet.getRange(2, 3, rows, 1).getValues().flat().map((v) => String(v).toLowerCase()) : [];
    if (!known.includes(clean(email, 160))) {
      sheet.appendRow([new Date(), clean(p.name, 80), clean(email, 160), clean(p.phone, 24)]);
    }
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
