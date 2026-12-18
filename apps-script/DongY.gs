/**
 * VSLink TN2 — nhan PHIEU DONG Y (co ho ten + chu ky) tu web thuc nghiem.
 * Tach RIENG khoi Sheet du lieu: du lieu thuc nghiem chi co ma P001…, ten chi nam o day.
 *
 * Cach cai (lam MOT lan, tai khoan cua NGUOI GIU PHIEU):
 *   1. Tao Google Sheet moi ten "VSLink_TN2_dong_y". Chi chia se cho 2 thanh vien + GVHD.
 *   2. Extensions -> Apps Script -> dan toan bo tep nay -> Save.
 *   3. Deploy -> New deployment -> Web app · Execute as: Me · Who has access: Anyone
 *      (lan dau Google hoi quyen Sheet + Drive: cho phep — Drive de luu PDF tung phieu).
 *   4. Chep "Web app URL" vao static/cau-hinh.json -> "dong_y_api".
 * Moi phieu: 1 dong o trang "dong_y" + 1 file PDF trong thu muc Drive "VSLink_TN2_phieu_dong_y".
 * Gui lai (mat mang roi gui tiep) khong bi ghi trung: khoa = ma + luc_ky.
 */
var TEN_TRANG = 'dong_y';
var TEN_THU_MUC = 'VSLink_TN2_phieu_dong_y';
var COT = ['ma', 'ho_ten', 'lop', 'nam_sinh', 'luc_ky', 'phien_ban_phieu', 'cac_y', 'phu_huynh_da_ky', 'file_pdf', 'nhan_luc'];

function traVe(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return traVe({ ok: true, ten: 'vslink-tn2-dong-y' });
}

function chu(v, dai) {
  return typeof v === 'string' ? v.slice(0, dai) : '';
}

function thoat(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

function thuMuc() {
  var ds = DriveApp.getFoldersByName(TEN_THU_MUC);
  return ds.hasNext() ? ds.next() : DriveApp.createFolder(TEN_THU_MUC);
}

/** In PDF: noi dung phieu (dung ban nguoi tham gia da doc tren may) + thong tin + chu ky. */
function taoPdf(p) {
  var anh = /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(p.chu_ky || '') ? p.chu_ky : '';
  var html =
    '<html><head><meta charset="utf-8"><style>body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.45}' +
    'h1{font-size:15pt;text-align:center}p{margin:4px 0}.ky{margin-top:16px}img{width:320px;border-bottom:1px solid #000}</style></head><body>' +
    '<h1>PHIẾU ĐỒNG Ý CUNG CẤP THÔNG TIN/THAM GIA NGHIÊN CỨU (IVd)</h1>' +
    chu(p.noi_dung, 6000).split('\n').map(function (d) { return '<p>' + thoat(d) + '</p>'; }).join('') +
    '<div class="ky"><p>Họ và tên: <b>' + thoat(chu(p.ho_ten, 80)) + '</b> · Lớp: ' + thoat(chu(p.lop, 20)) +
    ' · Năm sinh: ' + thoat(chu(p.nam_sinh, 4)) + '</p>' +
    '<p>Mã tham gia: ' + thoat(chu(p.ma, 10)) + ' · Ký lúc: ' + thoat(chu(p.luc_ky, 30)) + ' · Phiếu: ' + thoat(chu(p.phien_ban_phieu, 20)) + '</p>' +
    (anh ? '<p>Chữ ký:</p><img src="' + anh + '">' : '<p>(không có ảnh chữ ký)</p>') +
    '<p><i>Cha mẹ/người giám hộ ký theo danh sách xác nhận do GVCN thu (bản giấy).</i></p></div></body></html>';
  var blob = Utilities.newBlob(html, 'text/html', 'phieu.html').getAs('application/pdf');
  blob.setName('IVd_' + chu(p.ma, 10) + '_' + chu(p.luc_ky, 30).replace(/[^0-9]/g, '') + '.pdf');
  return thuMuc().createFile(blob).getUrl();
}

function doPost(e) {
  var khoa = LockService.getScriptLock();
  khoa.waitLock(20000);
  try {
    var vao = JSON.parse(e.postData.contents || '{}');
    var p = vao.dong_y;
    if (!p || !/^[PT]\d{3}$/.test(p.ma || '') || chu(p.ho_ten, 80).trim().length < 3) return traVe({ ok: false, loi: 'phieu thieu ma / ho ten' });
    var ss = SpreadsheetApp.getActive();
    var trang = ss.getSheetByName(TEN_TRANG) || ss.insertSheet(TEN_TRANG);
    if (trang.getLastRow() === 0) trang.appendRow(COT);
    var n = trang.getLastRow();
    if (n > 1) {
      var cu = trang.getRange(2, 1, n - 1, 5).getValues();
      for (var k = 0; k < cu.length; k++) {
        if (cu[k][0] === p.ma && String(cu[k][4]) === String(p.luc_ky)) return traVe({ ok: true, trung: true });
      }
    }
    var url = taoPdf(p);
    trang.appendRow([chu(p.ma, 10), chu(p.ho_ten, 80), chu(p.lop, 20), chu(p.nam_sinh, 4), chu(p.luc_ky, 30),
      chu(p.phien_ban_phieu, 20), chu(p.cac_y, 10), 'theo danh sách GVCN', url, new Date()]);
    return traVe({ ok: true, file_pdf: url });
  } catch (err) {
    return traVe({ ok: false, loi: String(err) });
  } finally {
    khoa.releaseLock();
  }
}
