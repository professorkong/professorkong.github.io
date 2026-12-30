/**
 * The coach's own pages in the spreadsheet, all made by setup() in Code.gs:
 *   ภาพรวม        the first page: money, students, and what needs doing today. Formulas only.
 *   การชำระเงิน    the coach types one row for every transfer. setup() never touches what is typed here.
 *   ผู้เรียน        one row for each person, worked out from the sign-ups and the payments. Formulas only.
 */
const BOARD = "ภาพรวม";
const PAID = "การชำระเงิน";
const PEOPLE = "ผู้เรียน";
// The first PROMO_SEATS people pay PRICE for as long as they stay. Everyone after them pays FULL_PRICE
const PRICE = 699, FULL_PRICE = 999, PROMO_SEATS = 10;
const WAITING = "รอส่งตาราง", ENDED = "ครบกำหนดแล้ว", ENDING = "ใกล้ครบกำหนด", ACTIVE = "กำลังเรียน", STOPPED = "เลิกเรียน";
const NEW = "รอติดต่อกลับ", TRYING = "กำลังทดลอง", TRIED = "ทดลองครบแล้ว"; // before the first payment
const TRIAL_DAYS = 7;
const INK = "#0b1428", QUIET = "#5b6785", BLUE = "#2a62f5", TILE = "#f1f5ff", LINE = "#d5def5";
const FONT = "IBM Plex Sans Thai";
const FULL_NAMES = "ARRAYFORMULA(TRIM('" + SHEET + "'!B2:B & " + '" " & ' + "'" + SHEET + "'!C2:C))";

function setupDashboard(file) {
  const paid = file.getSheetByName(PAID) || file.insertSheet(PAID);
  const people = file.getSheetByName(PEOPLE) || file.insertSheet(PEOPLE);
  const board = file.getSheetByName(BOARD) || file.insertSheet(BOARD);
  makePeople(people); // before the payments, whose list of names comes from here
  makePaid(paid, people);
  makeBoard(board);
  [BOARD, SHEET, PAID, PEOPLE].forEach((name, index) => {
    file.setActiveSheet(file.getSheetByName(name));
    file.moveActiveSheet(index + 1);
  });
  file.setActiveSheet(board);
}

/** One row for each transfer. "Until" is worked out: 30 days counting the day the plan arrives, plus days made up. */
function makePaid(sheet, people) {
  const last = sheet.getMaxRows();
  sheet.getRange("A1:G1").setValues([["วันที่โอน", "ผู้เรียน", "จำนวนเงิน", "วันที่ส่งตารางให้", "วันชดเชย", "", "หมายเหตุ"]]);
  sheet.getRange("F1").setFormula('={"เรียนถึงวันที่"; ARRAYFORMULA(IF(D2:D="", "", D2:D + 29 + E2:E))}');
  header(sheet, "A1:G1", {
    B1: "เลือกจากรายชื่อคนที่สมัคร ถ้าไม่มีชื่อ ให้เพิ่มแถวในแท็บ ผู้สมัคร ก่อน",
    D1: "30 วันเริ่มนับจากวันนี้ ถ้ายังไม่ได้ส่งตาราง ให้เว้นว่างไว้",
    E1: "จำนวนวันที่โค้ชสอนไม่ได้และขยายให้ ถ้าไม่มีให้เว้นว่าง",
    F1: "คำนวณให้เอง ไม่ต้องพิมพ์",
  });
  for (const column of ["A", "D", "F"]) sheet.getRange(column + "2:" + column).setNumberFormat("d mmm yyyy");
  sheet.getRange("C2:C").setNumberFormat("#,##0");
  sheet.getRange("F2:F").setFontColor(QUIET);
  const rule = () => SpreadsheetApp.newDataValidation().setAllowInvalid(false);
  sheet.getRange(2, 1, last - 1).setDataValidation(aDate());
  sheet.getRange(2, 2, last - 1).setDataValidation(rule().requireValueInRange(people.getRange("A2:A"), true).setHelpText("เลือกจากรายชื่อคนที่สมัคร").build());
  sheet.getRange(2, 3, last - 1).setDataValidation(rule().requireNumberGreaterThan(0).setHelpText("ใส่จำนวนเงินเป็นตัวเลข เช่น " + PRICE).build());
  sheet.getRange(2, 4, last - 1).setDataValidation(aDate());
  sheet.getRange(2, 5, last - 1).setDataValidation(rule().requireNumberBetween(0, 365).setHelpText("ใส่จำนวนวันเป็นตัวเลข").build());
  [110, 200, 100, 130, 90, 120, 260].forEach((width, index) => sheet.setColumnWidth(index + 1, width));
}

/** Someone who signs up twice under the same name is one person here, and their latest sign-up counts. */
function makePeople(sheet) {
  sheet.clear();
  const each = (test) => '=MAP(A2:A, LAMBDA(name, IF(name="", "", ' + test + ")))";
  const latest = (column) => // from the last sign-up under this name
    "=LET(names, " + FULL_NAMES + ', MAP(A2:A, LAMBDA(name, IF(name="", "", LET(found, XLOOKUP(name, names, ' +
    "'" + SHEET + "'!" + column + "2:" + column + ', "", 0, -1), IF(found="", "", found))))))';
  const money = (column) => "'" + PAID + "'!" + column + "2:" + column;
  sheet.getRange("A1:J1").setValues([["ผู้เรียน", "สมัครเมื่อ", "จ่ายแล้ว (ครั้ง)", "จ่ายแล้ว (บาท)", "เรียนถึงวันที่", "เลิกเรียนเมื่อ", "สถานะ", "วันที่ต้องตาม", "ทดลองถึงวันที่", "ชื่อเล่น"]]);
  header(sheet, "A1:J1", { A1: "แท็บนี้คำนวณให้เองทั้งหมด ไม่ต้องพิมพ์อะไร" });
  sheet.getRange("A2:J2").setFormulas([[
    "=LET(names, " + FULL_NAMES + ', IFNA(UNIQUE(FILTER(names, names<>"")), ""))',
    latest("A"),
    each("COUNTIFS(" + money("B") + ", name, " + money("A") + ', "<>")'),
    each("SUMIFS(" + money("C") + ", " + money("B") + ", name, " + money("A") + ', "<>")'),
    each("LET(until, MAXIFS(" + money("F") + ", " + money("B") + ', name), IF(until=0, "", until))'),
    latest("O"),
    '=MAP(A2:A, C2:C, E2:E, F2:F, I2:I, LAMBDA(name, times, until, stopped, tried, IFS(name="", "", ' +
      'AND(stopped<>"", N(stopped)<=TODAY()), "' + STOPPED + '", ' +
      'times=0, IFS(tried="", "' + NEW + '", tried<=TODAY(), "' + TRIED + '", TRUE, "' + TRYING + '"), ' +
      "COUNTIFS(" + money("B") + ", name, " + money("A") + ', "<>", ' + money("D") + ', "")>0, "' + WAITING + '", ' +
      'until<TODAY(), "' + ENDED + '", until<=TODAY()+7, "' + ENDING + '", TRUE, "' + ACTIVE + '")))',
    '=MAP(A2:A, B2:B, E2:E, G2:G, I2:I, LAMBDA(name, signed, until, status, tried, IFS(status="' + NEW + '", signed, status="' + TRIED + '", tried, ' +
      'status="' + WAITING + '", MINIFS(' + money("A") + ", " + money("B") + ", name, " + money("D") + ', ""), ' +
      'OR(status="' + ENDED + '", status="' + ENDING + '"), until, TRUE, "")))',
    // The trial is once per person, so a start date on any of their sign-ups counts. The day it starts is day 1.
    "=LET(names, " + FULL_NAMES + ', MAP(A2:A, LAMBDA(name, IF(name="", "", LET(start, MAX(IFNA(FILTER(' +
      "'" + SHEET + "'!P2:P, names=name), 0)), IF(start=0, " + '"", start+' + (TRIAL_DAYS - 1) + "))))))",
    latest("D"),
  ]]);
  for (const column of ["B", "E", "F", "H", "I"]) sheet.getRange(column + "2:" + column).setNumberFormat("d mmm yyyy");
  sheet.getRange("D2:D").setNumberFormat("#,##0");
  [200, 110, 110, 110, 120, 120, 130, 120, 120, 100].forEach((width, index) => sheet.setColumnWidth(index + 1, width));
  warnBeforeEditing(sheet);
}

function makeBoard(sheet) {
  sheet.getCharts().forEach((chart) => sheet.removeChart(chart));
  sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).breakApart();
  sheet.clear();
  sheet.setHiddenGridlines(true);
  sheet.setColumnWidth(1, 24);
  sheet.setColumnWidths(2, 8, 112);
  sheet.getRange("A1:I70").setFontFamily(FONT).setFontColor(INK).setFontSize(11).setVerticalAlignment("middle");

  const signed = (column) => "'" + SHEET + "'!" + column + "2:" + column;
  const money = (column) => "'" + PAID + "'!" + column + "2:" + column;
  const people = (column) => "'" + PEOPLE + "'!" + column + "2:" + column;
  const month = "EOMONTH(TODAY(), -1)+1"; // the first day of this month
  const between = (dates, from, to) => dates + ', ">="&' + from + ", " + dates + ', "<"&' + to;
  const income = (from, to) => "SUMIFS(" + money("C") + ", " + between(money("A"), from, to) + ")";
  const payers = "COUNTIF(" + people("C") + ', ">0")';
  const everyone = "COUNTIF(" + people("A") + ', "?*")';

  sheet.getRange("B1").setValue("ภาพรวม Coach Kong").setFontSize(20).setFontWeight("bold");
  sheet.getRange("B2").setFormula('="ข้อมูลถึงวันที่ " & TEXT(TODAY(), "d mmm yyyy") & " คำนวณใหม่เองทุกครั้งที่เปิด"').setFontColor(QUIET);
  // Someone who stops without ever paying gives the seat back
  sheet.getRange("B3").setFormula("=LET(used, " + everyone + "-COUNTIFS(" + people("G") + ', "' + STOPPED + '", ' + people("C") + ', 0), ' +
    '"โปร ' + PRICE + ' บาท ใช้ไปแล้ว " & used & " จาก ' + PROMO_SEATS + ' คน" & IF(used>=' + PROMO_SEATS + ', " ครบแล้ว เปลี่ยนราคาบนเว็บและใน LINE เป็น ' + FULL_PRICE + ' บาท", ""))').setFontColor(QUIET);
  sheet.setRowHeight(1, 40);

  title(sheet, 4, "การชำระเงิน");
  tiles(sheet, 5, [
    ["รายรับเดือนนี้ (บาท)", "=" + income(month, "EDATE(" + month + ", 1)"), "#,##0",
      '="เดือนก่อน " & TEXT(' + income("EDATE(" + month + ", -1)", month) + ', "#,##0") & " บาท"'],
    ["รายรับปีนี้ (บาท)", "=" + income("DATE(YEAR(TODAY()), 1, 1)", "DATE(YEAR(TODAY())+1, 1, 1)"), "#,##0",
      '="ตั้งแต่เริ่มสอน " & TEXT(SUM(' + money("C") + '), "#,##0") & " บาท"'],
    ["โอนเดือนนี้ (ครั้ง)", "=COUNTIFS(" + between(money("A"), month, "EDATE(" + month + ", 1)") + ")", "0",
      '="ทั้งหมด " & COUNT(' + money("A") + ') & " ครั้ง"'],
    ["เรียนต่อเดือนที่ 2 ขึ้นไป", "=IFERROR(COUNTIF(" + people("C") + ', ">1")/' + payers + ', "ยังไม่มี")', "0%",
      "=COUNTIF(" + people("C") + ', ">1") & " จาก " & ' + payers + ' & " คนที่เคยจ่าย"'],
  ]);

  title(sheet, 9, "ผู้เรียน");
  tiles(sheet, 10, [
    ["กำลังเรียน (คน)", "=COUNTIFS(" + people("E") + ', ">="&TODAY(), ' + people("G") + ', "<>' + STOPPED + '")', "0",
      '="รอส่งตาราง " & COUNTIF(' + people("G") + ', "' + WAITING + '") & " คน"'],
    ["สมัครเดือนนี้ (คน)", "=COUNTIFS(" + between(signed("A"), month, "EDATE(" + month + ", 1)") + ")", "0",
      '="เดือนก่อน " & COUNTIFS(' + between(signed("A"), "EDATE(" + month + ", -1)", month) + ') & " คน"'],
    ["กำลังทดลองเรียน (คน)", "=COUNTIF(" + people("G") + ', "' + TRYING + '")', "0",
      '="รอติดต่อกลับ " & COUNTIF(' + people("G") + ', "' + NEW + '") & " / ทดลองครบแล้ว " & COUNTIF(' + people("G") + ', "' + TRIED + '")'],
    ["สมัครแล้วจ่ายเงิน", "=IFERROR(" + payers + "/" + everyone + ', "ยังไม่มี")', "0%",
      "=" + payers + ' & " จาก " & ' + everyone + ' & " คนที่สมัคร"'],
  ]);

  const next = {
    [WAITING]: "ส่งตาราง แล้วใส่วันที่ส่ง",
    [NEW]: "ทักไป แล้วใส่วันเริ่มทดลอง",
    [TRIED]: "ชวนเรียนต่อ",
    [ENDING]: "ถามว่าจะเรียนต่อไหม",
    [ENDED]: "ถามว่าจะเรียนต่อไหม",
  };
  const isOpen = Object.keys(next).map((status) => "(" + people("G") + '="' + status + '")').join("+");
  title(sheet, 14, '="ต้องทำตอนนี้" & LET(all, SUMPRODUCT(' + isOpen + '), IF(all>10, " (แสดง 10 จาก " & all & " เรื่อง)", ""))');
  sheet.getRange("B15").setValue("ผู้เรียน");
  sheet.getRange("E15").setValue("เรื่อง");
  sheet.getRange("G15").setValue("วันที่").setNote("รอติดต่อกลับ คือวันที่สมัคร\nรอส่งตาราง คือวันที่โอน\nเรื่องอื่น คือวันสุดท้ายของช่วงทดลองหรือของเดือนที่เรียน");
  sheet.getRange("H15").setValue("ทำอะไร");
  sheet.getRange("B15:I15").setFontColor(QUIET).setBorder(null, null, true, null, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
  // Plans to send first (promised within 1 day), then new sign-ups, then whoever has waited longest
  const called = "ARRAYFORMULA(" + people("A") + " & IF(" + people("J") + '="", "", " (" & ' + people("J") + ' & ")"))'; // with the nickname
  const todo = (column, none) =>
    "=LET(open, FILTER(HSTACK(" + called + ", " + people("G") + ", " + people("H") + "), " + isOpen + "), " +
    'IF(ISNA(INDEX(open, 1, 1)), "' + none + '", LET(what, CHOOSECOLS(open, 2), CHOOSECOLS(ARRAY_CONSTRAIN(' +
    'SORT(open, (what<>"' + WAITING + '")*2-(what="' + NEW + '"), TRUE, 3, TRUE), 10, 3), ' + column + "))))";
  sheet.getRange("B16").setFormula(todo(1, "ไม่มีเรื่องค้าง"));
  sheet.getRange("E16").setFormula(todo(2, ""));
  sheet.getRange("G16").setFormula(todo(3, ""));
  sheet.getRange("H16").setFormula("=MAP(E16:E25, LAMBDA(what, SWITCH(what, " +
    Object.keys(next).map((status) => '"' + status + '", "' + next[status] + '"').join(", ") + ', "")))');
  sheet.getRange("G16:G25").setNumberFormat("d mmm yyyy").setHorizontalAlignment("left");
  sheet.getRange("B26").setFormula(
    "=LET(cutoff, EDATE(TODAY(), -12), old, COUNTIF(" + signed("O") + ', "<="&cutoff), unsure, COUNTIFS(' + signed("A") + ', "<="&cutoff, ' + signed("O") + ', "")+' +
    "COUNTIFS(" + signed("A") + ', "<="&cutoff, ' + signed("O") + ', ">"&cutoff, ' + signed("P") + ', ""), ' +
    'IF(old+unsure=0, "ข้อมูลส่วนตัว: ยังไม่มีแถวที่ต้องลบ", "ข้อมูลส่วนตัว: ต้องลบ " & old & " แถว (สีแดง) และเช็กว่ายังต้องเก็บไว้ไหม " & unsure & " แถว (สีเหลือง) ในแท็บ ' + SHEET + '"))').setFontColor(QUIET);
  // Those who have stopped no longer count. "Both days" counts for each day
  const keen = (...answers) => answers.map((answer) => "COUNTIFS(" + signed("Q") + ', "' + answer + '", ' + signed("O") + ', "")').join("+");
  const [, tuesday, wednesday, both, other] = PARK;
  sheet.getRange("B27").setFormula('="สนใจซ้อมที่สวน: วันอังคาร " & ' + keen(tuesday, both) + ' & " คน / วันพุธ " & ' + keen(wednesday, both) +
    ' & " คน / วันอื่น " & ' + keen(other) + ' & " คน (กลุ่มละไม่เกิน 6 คน)"').setFontColor(QUIET);

  // The figures behind the charts stay on the page, under them
  title(sheet, 28, "12 เดือนล่าสุด");
  title(sheet, 45, "ตัวเลขรายเดือน");
  sheet.getRange("B46:E46").setValues([["เดือน", "รายรับ (บาท)", "โอน (ครั้ง)", "สมัครใหม่ (คน)"]]);
  const months = [];
  for (let back = 11; back >= 0; back--) {
    const from = "EDATE(" + month + ", -" + back + ")", to = "EDATE(" + month + ", " + (1 - back) + ")";
    months.push(["=TEXT(" + from + ', "mmm yy")', "=" + income(from, to), "=COUNTIFS(" + between(money("A"), from, to) + ")", "=COUNTIFS(" + between(signed("A"), from, to) + ")"]);
  }
  sheet.getRange("B47:E58").setFormulas(months);
  sheet.getRange("C47:C58").setNumberFormat("#,##0");
  sheet.getRange("G45").setValue("เป้าหมายของผู้สมัคร").setFontSize(14).setFontWeight("bold");
  sheet.getRange("G46").setValue("เป้าหมาย");
  sheet.getRange("I46").setValue("คน");
  CHOICES.goal.forEach((goal, index) => {
    sheet.getRange(47 + index, 7).setValue(goal);
    sheet.getRange(47 + index, 9).setFormula("=COUNTIF(" + signed("H") + ", G" + (47 + index) + ")");
  });
  sheet.getRange("G53").setValue("ตอนนี้วิ่งได้");
  sheet.getRange("I53").setValue("คน");
  CHOICES.now.forEach((now, index) => {
    sheet.getRange(54 + index, 7).setValue(now);
    sheet.getRange(54 + index, 9).setFormula("=COUNTIF(" + signed("I") + ", G" + (54 + index) + ")");
  });
  for (const range of ["B46:E46", "G46:I46", "G53:I53"])
    sheet.getRange(range).setFontColor(QUIET).setBorder(null, null, true, null, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
  for (const range of ["C46:E58", "I46:I56"]) sheet.getRange(range).setHorizontalAlignment("right");

  monthly(sheet, "รายรับ (บาท)", "C47:C58", 2);
  monthly(sheet, "สมัครใหม่ (คน)", "E47:E58", 6);
  warnBeforeEditing(sheet);
}

/** A column chart of one figure for each month. One figure, one colour, so it needs no legend. */
function monthly(sheet, name, figures, column) {
  const quiet = { color: QUIET, fontSize: 11 };
  sheet.insertChart(sheet.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(sheet.getRange("B47:B58")).addRange(sheet.getRange(figures))
    .setPosition(29, column, 0, 6)
    .setOption("title", name).setOption("titleTextStyle", { color: INK, fontSize: 13, bold: true })
    .setOption("legend", { position: "none" }).setOption("colors", [BLUE])
    .setOption("bar", { groupWidth: "60%" })
    .setOption("hAxis", { textStyle: quiet, slantedText: true, slantedTextAngle: 45 })
    .setOption("vAxis", { textStyle: quiet, gridlines: { color: LINE, count: 4 }, minValue: 0, format: "#,##0" })
    .setOption("width", 436).setOption("height", 310).build());
}

function title(sheet, row, words) {
  sheet.getRange(row, 2).setValue(words).setFontSize(14).setFontWeight("bold");
  sheet.setRowHeight(row, 32);
}

/** Four boxes of two columns each: what it is, the figure, and something to compare it with. */
function tiles(sheet, row, all) {
  all.forEach(([name, figure, format, note], index) => {
    const line = (down) => sheet.getRange(row + down, 2 + index * 2, 1, 2).merge().setHorizontalAlignment("left");
    line(0).setValue(name).setFontColor(QUIET);
    line(1).setFormula(figure).setNumberFormat(format).setFontSize(24).setFontWeight("bold");
    line(2).setValue(note).setFontColor(QUIET).setFontSize(10);
    sheet.getRange(row, 2 + index * 2, 3, 2).setBackground(TILE)
      .setBorder(true, true, true, true, false, false, "#ffffff", SpreadsheetApp.BorderStyle.SOLID_THICK);
  });
  sheet.setRowHeight(row, 30).setRowHeight(row + 1, 44).setRowHeight(row + 2, 28);
}

function header(sheet, range, notes) {
  sheet.getRange(range).setFontWeight("bold").setBackground(TILE).setWrap(true).setVerticalAlignment("top");
  sheet.setFrozenRows(1);
  for (const cell of Object.keys(notes)) sheet.getRange(cell).setNote(notes[cell]);
}

/** Dates only, in CE years: 2569 typed for 2026 would be 543 years away, and quietly left out of every figure. */
function aDate() {
  return SpreadsheetApp.newDataValidation().setAllowInvalid(false)
    .requireDateBetween(new Date(2020, 0, 1), new Date(2100, 0, 1)).setHelpText("ใส่วันที่เป็นปี ค.ศ. เช่น 30/12/2026").build();
}

/** Google asks "are you sure" before a formula on this page is typed over. */
function warnBeforeEditing(sheet) {
  sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach((protection) => protection.remove());
  sheet.protect().setDescription("คำนวณให้เอง ไม่ต้องพิมพ์").setWarningOnly(true);
}
