/**
 * PSM AR Tracker — Google Apps Script Webhook (Read-Only Source Forwarder)
 *
 * Setup (manual, inside the source Google Sheet -> Extensions -> Apps Script):
 *   1. Paste this file into the Apps Script project.
 *   2. Open Project Settings -> Script Properties and add:
 *        WEBHOOK_URL     = https://<your-backend-domain>/api/v1/webhooks/google-sheets
 *        WEBHOOK_SECRET  = <same secret as Railway GOOGLE_SHEETS_WEBHOOK_SECRET>
 *        WORKSHEET_NAME  = Detailed Approval Records [Form:BZc]
 *   3. Add installable triggers (Triggers -> Add Trigger):
 *        - onFormSubmitRow  (Event source: From spreadsheet, Event type: On form submit)
 *        - onSheetEditRow   (Event source: From spreadsheet, Event type: On edit)
 *
 * Safety guarantees:
 *   - Read-only against the spreadsheet (never writes or deletes cells).
 *   - Never sends Gmail notifications.
 *   - Signs every request body with HMAC-SHA256 (X-Webhook-Signature).
 */

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  var url = props.getProperty('WEBHOOK_URL') || '';
  var secret = props.getProperty('WEBHOOK_SECRET') || '';
  var sheetName = props.getProperty('WORKSHEET_NAME') || '';
  if (!url || !secret || !sheetName) {
    throw new Error('Missing WEBHOOK_URL, WEBHOOK_SECRET, or WORKSHEET_NAME in Script Properties.');
  }
  return { url: url, secret: secret, sheetName: sheetName };
}

function bytesToHex_(bytes) {
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function buildRowObject_(sheet, rowNumber) {
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1 || rowNumber < 2) {
    return null;
  }
  var headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var values = sheet.getRange(rowNumber, 1, 1, lastCol).getDisplayValues()[0];
  var obj = {};
  var hasValue = false;
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i] || '').trim();
    if (!h) continue;
    var val = values[i] === undefined || values[i] === null ? '' : String(values[i]);
    if (val.trim()) hasValue = true;
    obj[h] = val;
  }
  return hasValue ? obj : null;
}

function postWebhookPayload_(payload) {
  var cfg = getConfig_();
  var body = JSON.stringify(payload);
  var sigBytes = Utilities.computeHmacSha256Signature(body, cfg.secret);
  var signature = 'sha256=' + bytesToHex_(sigBytes);

  var maxAttempts = 3;
  for (var attempt = 1; attempt <= maxAttempts; attempt++) {
    var res = UrlFetchApp.fetch(cfg.url, {
      method: 'post',
      contentType: 'application/json',
      payload: body,
      muteHttpExceptions: true,
      headers: {
        'X-Webhook-Signature': signature,
      },
    });
    var code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      return;
    }
    if (code >= 400 && code < 500 && code !== 429) {
      throw new Error('Webhook rejected with HTTP ' + code);
    }
    Utilities.sleep(attempt * 1500);
  }
  throw new Error('Webhook delivery failed after ' + maxAttempts + ' attempts.');
}

function sendRowIfTargetSheet_(sheet, rowNumber, triggerType) {
  var cfg = getConfig_();
  if (!sheet || sheet.getName() !== cfg.sheetName || rowNumber < 2) {
    return;
  }
  var rowObj = buildRowObject_(sheet, rowNumber);
  if (!rowObj) {
    return;
  }
  postWebhookPayload_({
    event_id: triggerType + '-' + rowNumber + '-' + new Date().getTime(),
    worksheet_name: cfg.sheetName,
    row: rowObj,
  });
}

function onFormSubmitRow(e) {
  if (!e || !e.range) return;
  sendRowIfTargetSheet_(e.range.getSheet(), e.range.getRow(), 'form_submit');
}

function onSheetEditRow(e) {
  if (!e || !e.range) return; 
  sendRowIfTargetSheet_(e.range.getSheet(), e.range.getRow(), 'edit');
}
