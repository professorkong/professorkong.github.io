/**
 * Coach Kong: takes the sign-up form on coachkong.html and adds one row to this spreadsheet.
 * How to set it up: README.md in the same folder. The form's own checks are in docs/coachkong.js;
 * they are repeated here, because anyone can post to this address without using the form.
 *
 * @OnlyCurrentDoc  This script may open this one spreadsheet, and no other file in the account.
 */
const SHEET = "ผู้สมัคร";
const COLUMNS = [
  "สมัครเมื่อ", "ชื่อ", "นามสกุล", "ชื่อเล่น", "อายุ", "เบอร์โทร", "LINE ID", "เป้าหมาย", "ตอนนี้วิ่งได้", "ซ้อมได้สัปดาห์ละ",
  "โรคประจำตัวหรืออาการบาดเจ็บ", "ยินยอมเก็บข้อมูลสุขภาพ", "ผู้ปกครองยินยอม", "ยอมรับเงื่อนไขฉบับ",
  "เลิกเรียนเมื่อ", "เริ่มทดลองเมื่อ", // these two are typed by the coach
  "สนใจซ้อมที่สวน",
];
const CHOICES = {
  goal: ["วิ่งจบ 5K แรก", "ลดน้ำหนัก", "ทำเวลา 5K ให้ดีขึ้น", "ทำเวลา 10K ให้ดีขึ้น", "วิ่งฮาล์ฟมาราธอน"],
  now: ["ยังไม่ได้เริ่มวิ่ง", "วิ่งได้ไม่ถึง 5K", "วิ่งได้ 5K ขึ้นไป"],
  days: ["2 วัน", "3 วัน", "4 วัน", "5 วันขึ้นไป"],
};
// Training in Lumphini Park, part of the monthly price. Dashboard.gs counts them for each day
const PARK = ["ยังไม่สนใจ", "สนใจ วันอังคาร", "สนใจ วันพุธ", "สนใจ ได้ทั้งสองวัน", "สนใจ แต่สะดวกวันอื่น"];
const MOST_IN_10_MINUTES = 20; // more than this is not people signing up

/** Run by hand once, and again after changing it: makes the sheets, and asks for the permissions the script needs. */
function setup() {
  const file = SpreadsheetApp.getActive();
  const sheet = file.getSheetByName(SHEET) || file.insertSheet(SHEET);
  // A sheet from before the form asked for a nickname: open a column for it, and all that is saved moves along
  if (sheet.getRange("D1").getValue() === "อายุ") sheet.insertColumnAfter(3);
  sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight("bold");
  sheet.setFrozenRows(1);
  sheet.getRange("A:Q").setWrap(true).setVerticalAlignment("top");
  sheet.setColumnWidth(1, 150).setColumnWidth(11, 260).setColumnWidth(17, 200); // the date, the health notes, and the park
  sheet.getRange("A2:A").setNumberFormat("d mmm yyyy hh:mm");
  sheet.getRange("O2:P").setNumberFormat("d mmm yyyy").setDataValidation(aDate()); // Dashboard.gs
  sheet.getRange("O1").setNote("ใส่เมื่อเลิกเรียน หรือเมื่อรู้ว่าจะไม่เรียนต่อ ชื่อจะหายจากรายการที่ต้องทำ");
  sheet.getRange("P1").setNote("วันแรกของช่วงทดลอง 7 วัน ใส่หลังทักคนสมัครและตกลงวันเริ่มแล้ว");
  // The terms promise to delete a row 1 year after the student stops. Red: time to delete it.
  // Yellow: signed up over a year ago, with no stop date or no trial. Those who never trained go 1 year after signing up.
  const rows = [sheet.getRange("A2:Q")];
  const colour = (formula, background) =>
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula).setBackground(background).setRanges(rows).build();
  sheet.setConditionalFormatRules([
    colour('=AND($O2<>"", EDATE($O2, 12) <= TODAY())', "#f4b6b6"),
    colour('=AND($A2<>"", OR($O2="", $P2=""), EDATE($A2, 12) <= TODAY())', "#fbe7a1"),
  ]);
  setupDashboard(file); // Dashboard.gs
  MailApp.getRemainingDailyQuota();
}

function doPost(event) {
  try {
    const data = JSON.parse(event.postData.contents);
    if (data.website) return reply({ ok: true }); // a field people cannot see; only bots fill it in
    const row = rowFrom(data);

    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const cache = CacheService.getScriptCache();
      const id = "id-" + text(data.id, 36, true);
      if (cache.get(id)) return reply({ ok: true }); // the same form sent twice
      const recent = Number(cache.get("recent") || 0);
      if (recent >= MOST_IN_10_MINUTES) return reply({ ok: false, error: "busy" });
      SpreadsheetApp.getActive().getSheetByName(SHEET).appendRow(row);
      cache.put(id, "1", 21600);
      cache.put("recent", String(recent + 1), 600);
    } finally {
      lock.releaseLock();
    }
    tellCoach();
    return reply({ ok: true });
  } catch (error) {
    console.error(error.message); // names the field, never what was typed
    return reply({ ok: false, error: "invalid" });
  }
}

/** Opening the address in a browser shows that it works, and nothing else. */
function doGet() {
  return reply({ ok: true });
}

function rowFrom(data) {
  const age = Number(data.age);
  if (!Number.isInteger(age) || age < 10 || age > 99) throw new Error("age");
  if (age < 20 && data.guardianOk !== true) throw new Error("guardian");
  const phone = text(data.phone, 16, true);
  if (!/^(0\d{8,9}|\+\d{9,14})$/.test(phone)) throw new Error("phone");
  for (const name of Object.keys(CHOICES)) if (!CHOICES[name].includes(data[name])) throw new Error(name);
  const health = text(data.health, 500, false);
  if (health && data.healthOk !== true) throw new Error("health consent");
  const terms = text(data.terms, 10, true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(terms)) throw new Error("terms");
  // Pages opened before the form asked for these two send none
  const nick = text(data.nick, 30, false);
  const park = text(data.park, 40, false);
  if (park && !PARK.includes(park)) throw new Error("park");
  return [
    new Date(), plain(text(data.first, 60, true)), plain(text(data.last, 60, true)), plain(nick), age, plain(phone), plain(text(data.line, 40, false)),
    plain(data.goal), plain(data.now), plain(data.days),
    plain(health), health ? "ยินยอม" : "", age < 20 ? "ยินยอม" : "", plain(terms), "", "", plain(park),
  ];
}

function text(value, longest, needed) {
  const clean = String(value === undefined || value === null ? "" : value).replace(/\s+/g, " ").trim();
  if ((needed && !clean) || clean.length > longest) throw new Error("text of up to " + longest);
  return clean;
}

/** The leading ' makes Sheets keep it as typed: phone numbers keep their 0, and =... never runs as a formula. */
function plain(value) {
  return value ? "'" + value : "";
}

/** The email only says that someone signed up. Their details stay in the sheet. */
function tellCoach() {
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "มีคนสมัครเรียนวิ่ง",
      "มีใบสมัครใหม่จากหน้าโค้ช เปิดดูได้ที่\n" + SpreadsheetApp.getActive().getUrl());
  } catch (error) {
    console.error("mail: " + error.message); // the row is saved, so the sign-up still counts
  }
}

function reply(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
