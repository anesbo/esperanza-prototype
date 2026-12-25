/**
 * Esperanza Club — Visual Design Review Studio (Google Sheets Receiver)
 *
 * Works with your existing deployment right away!
 * Optional upgrade: paste this updated script & Deploy -> Manage deployments -> Edit -> New version
 * to also sync visual circles/pins (MarksJSON) & short voice clips (VoiceAudio) across devices.
 */

const SHEET_NAME = "Suggestions";
const HEADERS = [
  "Timestamp",
  "Section",
  "Area",
  "Recommendation",
  "Author",
  "Page",
  "Sentiment",
  "MarksJSON",
  "VoiceAudio"
];

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

// POST: Append a new design recommendation (text, marks, voice)
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    const text = String(data.text || "").trim();
    if (!text) {
      return jsonResponse({ ok: false, error: "Recommendation text is required." });
    }

    const sheet = getOrCreateSheet();
    const timestamp = new Date().toISOString();
    const voiceSafe = String(data.voiceAudio || "").slice(0, 46000);
    const marksSafe = String(data.marksJson || "").slice(0, 20000);

    sheet.appendRow([
      timestamp,
      String(data.section || "Hero").trim(),
      String(data.category || "Layout").trim(),
      text,
      String(data.author || "Anonymous").trim(),
      String(data.page || "").trim(),
      String(data.vibe || "").trim(),
      marksSafe,
      voiceSafe
    ]);

    return jsonResponse({ ok: true, timestamp: timestamp });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

// GET: Fetch recent recommendations including marks & voice clips if present
function doGet() {
  try {
    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse({ ok: true, items: [] });
    }

    const cols = Math.max(sheet.getLastColumn(), HEADERS.length);
    const rows = sheet.getRange(2, 1, lastRow - 1, cols).getValues();
    const items = rows
      .filter((r) => String(r[3] || "").trim() !== "")
      .reverse()
      .slice(0, 50)
      .map((r, idx) => {
        let parsedMarks = null;
        if (r[7]) {
          try { parsedMarks = JSON.parse(String(r[7])); } catch (_) {}
        }
        return {
          id: "sheet-" + idx + "-" + String(r[0]),
          timestamp: String(r[0]),
          section: String(r[1] || "Hero"),
          category: String(r[2] || "Layout"),
          text: String(r[3]),
          author: String(r[4] || "Anonymous"),
          vibe: String(r[6] || ""),
          marks: parsedMarks,
          voice: r[8] ? String(r[8]) : null,
          synced: true
        };
      });

    return jsonResponse({ ok: true, items: items });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}
