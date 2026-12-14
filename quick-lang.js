/* 日历上的快捷操作（quick.js）、「申报清单」按钮和「近两个月」的文字（qk. 开头的词条）。
 * 每种语言一段，直接并进各语言的词典；要排在所有语言文件之后、app.js 之前。缺的词条和其他文字一样退回英文。
 * 「删除」「取消」「添加工作」「已删除」和时间重叠的提示用的是 i18n.js 里原有的词条。
 *
 * list / listTitle   日历上「申报清单」按钮和它的说明（到申报统计页看近两个月还没申报的）
 * twoMonths          申报统计页的「近两个月」（上月 1 号到本月底）
 * noneType           筛了一种工作、这段时间一条也没有时
 * tick / untick      标为已申报 / 改回未申报（周视图右边的勾、右键菜单）
 * edit / copy / cut / paste   右键菜单
 * deleteSeries       删除全部重复（{n} 条）      seriesTitle / seriesText  删除前问的标题和说明
 * deletedN           删除了几条以后的提示
 * copyBar / cutBar   复制 / 剪切以后日历上面的提示（{what} 是哪一条，{date} 是它原来的日期）
 * pasted / moved     粘贴 / 挪过去以后的提示       undo / undone  「撤销」按钮和撤销以后的提示
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const KEYS = ['list', 'listTitle', 'twoMonths', 'noneType', 'tick', 'untick', 'edit', 'copy', 'cut', 'paste',
    'deleteSeries', 'seriesTitle', 'seriesText', 'deletedN', 'copyBar', 'cutBar', 'pasted', 'moved', 'undo', 'undone'];
  const add = (code, words) => {
    if (!dicts[code]) return;
    KEYS.forEach((k, i) => { dicts[code][`qk.${k}`] = words[i]; });
  };

  /* 顺序同 KEYS */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['申报清单', '看近两个月还没申报的工作', '近两个月', '这段时间没有 {type} 的记录', '标为已申报', '改回未申报',
    '编辑', '复制', '剪切（挪到别的日期）', '粘贴到这一天', '删除全部重复（{n} 条）', '删除全部重复？',
    '会删除 {n} 条：{from} 到 {to}，都是「{what}」。删除后可以在提示条里撤销。', '已删除 {n} 条',
    '已复制「{what}」（{date}）：点一个日期粘贴，可以连着粘贴好几天', '已剪切「{what}」（{date}）：点一个日期挪过去',
    '已粘贴到 {date}', '已挪到 {date}', '撤销', '已撤销']);
  add('zh-TW', ['申報清單', '看近兩個月還沒申報的工作', '近兩個月', '這段時間沒有 {type} 的紀錄', '標為已申報', '改回未申報',
    '編輯', '複製', '剪下（移到別的日期）', '貼到這一天', '刪除全部重複（{n} 筆）', '刪除全部重複？',
    '會刪除 {n} 筆：{from} 到 {to}，都是「{what}」。刪除後可以在提示列裡復原。', '已刪除 {n} 筆',
    '已複製「{what}」（{date}）：點一個日期貼上，可以連續貼好幾天', '已剪下「{what}」（{date}）：點一個日期移過去',
    '已貼到 {date}', '已移到 {date}', '復原', '已復原']);
  add('ja', ['申請リスト', '直近2か月でまだ申請していない仕事を見る', '直近2か月', 'この期間に {type} の記録はありません', '申請済みにする', '未申請に戻す',
    '編集', 'コピー', '切り取り（別の日に移す）', 'この日に貼り付け', '繰り返しをすべて削除（{n} 件）', '繰り返しをすべて削除しますか？',
    '{from}〜{to} の {n} 件（すべて「{what}」）を削除します。削除後はお知らせから元に戻せます。', '{n} 件を削除しました',
    '「{what}」（{date}）をコピーしました：日付をクリックすると貼り付けます。何日でも続けて貼り付けられます', '「{what}」（{date}）を切り取りました：日付をクリックするとそこへ移します',
    '{date} に貼り付けました', '{date} に移しました', '元に戻す', '元に戻しました']);
  add('ko', ['신청 목록', '최근 두 달 동안 아직 신청하지 않은 업무 보기', '최근 두 달', '이 기간에 {type} 기록이 없습니다', '신청 완료로 표시', '미신청으로 되돌리기',
    '편집', '복사', '잘라내기(다른 날로 옮기기)', '이 날에 붙여넣기', '반복 전체 삭제({n}건)', '반복 전체를 삭제할까요?',
    '{from}부터 {to}까지 {n}건(모두 “{what}”)을 삭제합니다. 삭제한 뒤 알림에서 되돌릴 수 있습니다.', '{n}건 삭제함',
    '“{what}”({date})을 복사했습니다: 날짜를 클릭하면 붙여넣습니다. 여러 날에 이어서 붙여넣을 수 있습니다', '“{what}”({date})을 잘라냈습니다: 날짜를 클릭하면 그날로 옮깁니다',
    '{date}에 붙여넣음', '{date}로 옮김', '되돌리기', '되돌렸습니다']);
  add('vi', ['Danh sách kê khai', 'Xem công việc hai tháng gần đây chưa kê khai', 'Hai tháng gần đây', 'Không có mục {type} trong khoảng này', 'Đánh dấu đã kê khai', 'Đánh dấu chưa kê khai',
    'Sửa', 'Sao chép', 'Cắt (chuyển sang ngày khác)', 'Dán vào ngày này', 'Xóa cả chuỗi lặp ({n})', 'Xóa cả chuỗi lặp?',
    'Sẽ xóa {n} mục từ {from} đến {to}, đều là “{what}”. Có thể hoàn tác từ thông báo hiện ra sau đó.', 'Đã xóa: {n}',
    'Đã sao chép “{what}” ({date}): bấm vào một ngày để dán, có thể dán liên tiếp nhiều ngày', 'Đã cắt “{what}” ({date}): bấm vào một ngày để chuyển sang đó',
    'Đã dán vào {date}', 'Đã chuyển sang {date}', 'Hoàn tác', 'Đã hoàn tác']);
  add('th', ['รายการเบิก', 'ดูงานสองเดือนล่าสุดที่ยังไม่เบิก', 'สองเดือนล่าสุด', 'ไม่มีรายการ {type} ในช่วงนี้', 'ทำเครื่องหมายว่าเบิกแล้ว', 'ทำเครื่องหมายว่ายังไม่เบิก',
    'แก้ไข', 'คัดลอก', 'ตัด (ย้ายไปวันอื่น)', 'วางในวันนี้', 'ลบทั้งชุดที่ทำซ้ำ ({n})', 'ลบทั้งชุดที่ทำซ้ำไหม',
    'จะลบ {n} รายการ ตั้งแต่ {from} ถึง {to} ทั้งหมดเป็น “{what}” เลิกทำได้จากข้อความที่แสดงหลังจากนั้น', 'ลบแล้ว: {n}',
    'คัดลอก “{what}” ({date}) แล้ว: คลิกวันที่เพื่อวาง วางได้หลายวันต่อกัน', 'ตัด “{what}” ({date}) แล้ว: คลิกวันที่เพื่อย้ายไปที่นั่น',
    'วางใน {date} แล้ว', 'ย้ายไป {date} แล้ว', 'เลิกทำ', 'เลิกทำแล้ว']);
  add('id', ['Daftar klaim', 'Lihat pekerjaan dua bulan terakhir yang belum diklaim', 'Dua bulan terakhir', 'Tidak ada catatan {type} dalam rentang ini', 'Tandai sudah diklaim', 'Tandai belum diklaim',
    'Edit', 'Salin', 'Potong (pindah ke hari lain)', 'Tempel di hari ini', 'Hapus seluruh pengulangan ({n})', 'Hapus seluruh pengulangan?',
    'Ini menghapus {n} catatan dari {from} sampai {to}, semuanya “{what}”. Bisa dibatalkan dari pesan yang muncul sesudahnya.', 'Dihapus: {n}',
    '“{what}” ({date}) disalin: klik sebuah hari untuk menempel; bisa ditempel di beberapa hari', '“{what}” ({date}) dipotong: klik sebuah hari untuk memindahkannya ke sana',
    'Ditempel di {date}', 'Dipindah ke {date}', 'Urungkan', 'Diurungkan']);
  add('ms', ['Senarai tuntutan', 'Lihat kerja dua bulan lepas yang belum dituntut', 'Dua bulan lepas', 'Tiada rekod {type} dalam tempoh ini', 'Tanda sudah dituntut', 'Tanda belum dituntut',
    'Edit', 'Salin', 'Potong (alih ke hari lain)', 'Tampal pada hari ini', 'Padam semua ulangan ({n})', 'Padam semua ulangan?',
    'Ini memadam {n} rekod dari {from} hingga {to}, semuanya “{what}”. Boleh dibuat asal daripada mesej yang muncul selepas itu.', 'Dipadam: {n}',
    '“{what}” ({date}) disalin: klik satu hari untuk menampal; boleh ditampal pada beberapa hari', '“{what}” ({date}) dipotong: klik satu hari untuk mengalihkannya ke sana',
    'Ditampal pada {date}', 'Dialih ke {date}', 'Buat asal', 'Dibuat asal']);
  add('fil', ['Listahan ng claim', 'Tingnan ang trabaho sa nakaraang dalawang buwan na hindi pa na-claim', 'Nakaraang dalawang buwan', 'Walang {type} sa panahong ito', 'Markahang na-claim na', 'Markahang hindi pa na-claim',
    'I-edit', 'Kopyahin', 'I-cut (ilipat sa ibang araw)', 'I-paste sa araw na ito', 'Burahin ang buong pag-uulit ({n})', 'Burahin ang buong pag-uulit?',
    'Buburahin nito ang {n} entry mula {from} hanggang {to}, lahat ay “{what}”. Maaaring i-undo mula sa mensaheng lalabas pagkatapos.', 'Nabura: {n}',
    'Nakopya ang “{what}” ({date}): mag-click ng araw para i-paste; puwedeng i-paste sa ilang araw', 'Na-cut ang “{what}” ({date}): mag-click ng araw para ilipat doon',
    'Na-paste sa {date}', 'Nailipat sa {date}', 'I-undo', 'Na-undo']);
  add('hi', ['दावा सूची', 'पिछले दो महीनों का वह काम देखें जिसका दावा नहीं हुआ', 'पिछले दो महीने', 'इस अवधि में {type} की कोई प्रविष्टि नहीं', 'दावा किया के रूप में चिह्नित करें', 'दावा नहीं किया के रूप में चिह्नित करें',
    'संपादित करें', 'कॉपी करें', 'काटें (दूसरे दिन ले जाएँ)', 'इस दिन पेस्ट करें', 'पूरी दोहराव शृंखला हटाएँ ({n})', 'पूरी दोहराव शृंखला हटाएँ?',
    'इससे {from} से {to} तक की {n} प्रविष्टियाँ हटेंगी, सभी “{what}”। बाद में दिखने वाले संदेश से इसे पूर्ववत कर सकते हैं।', 'हटाई गईं: {n}',
    '“{what}” ({date}) कॉपी हुआ: पेस्ट करने के लिए कोई दिन क्लिक करें; कई दिनों पर पेस्ट कर सकते हैं', '“{what}” ({date}) काटा गया: वहाँ ले जाने के लिए कोई दिन क्लिक करें',
    '{date} पर पेस्ट किया', '{date} पर ले जाया गया', 'पूर्ववत करें', 'पूर्ववत किया']);
  add('bn', ['দাবির তালিকা', 'গত দুই মাসের যে কাজের দাবি হয়নি তা দেখুন', 'গত দুই মাস', 'এই সময়ে {type}-এর কোনো এন্ট্রি নেই', 'দাবি করা হয়েছে হিসেবে চিহ্নিত করুন', 'দাবি করা হয়নি হিসেবে চিহ্নিত করুন',
    'সম্পাদনা', 'কপি', 'কাট (অন্য দিনে সরান)', 'এই দিনে পেস্ট করুন', 'পুরো পুনরাবৃত্তি মুছুন ({n})', 'পুরো পুনরাবৃত্তি মুছবেন?',
    'এতে {from} থেকে {to} পর্যন্ত {n}টি এন্ট্রি মুছে যাবে, সবই “{what}”। পরে দেখানো বার্তা থেকে পূর্বাবস্থায় ফেরানো যাবে।', 'মোছা হয়েছে: {n}',
    '“{what}” ({date}) কপি হয়েছে: পেস্ট করতে একটি দিনে ক্লিক করুন; একাধিক দিনে পেস্ট করা যায়', '“{what}” ({date}) কাট হয়েছে: সেখানে সরাতে একটি দিনে ক্লিক করুন',
    '{date}-এ পেস্ট হয়েছে', '{date}-এ সরানো হয়েছে', 'পূর্বাবস্থায় ফেরান', 'পূর্বাবস্থায় ফেরানো হয়েছে']);
  add('ta', ['கோரிக்கைப் பட்டியல்', 'கடந்த இரண்டு மாதங்களில் இன்னும் கோரப்படாத வேலையைப் பார்', 'கடந்த இரண்டு மாதங்கள்', 'இந்தக் காலத்தில் {type} பதிவுகள் இல்லை', 'கோரப்பட்டது எனக் குறி', 'கோரப்படவில்லை எனக் குறி',
    'திருத்து', 'நகலெடு', 'வெட்டு (வேறு நாளுக்கு நகர்த்து)', 'இந்த நாளில் ஒட்டு', 'முழு மீள்வரிசையையும் நீக்கு ({n})', 'முழு மீள்வரிசையையும் நீக்கவா?',
    '{from} முதல் {to} வரை உள்ள {n} பதிவுகள் நீக்கப்படும், அனைத்தும் “{what}”. பின்னர் வரும் செய்தியிலிருந்து செயல்தவிர்க்கலாம்.', 'நீக்கப்பட்டவை: {n}',
    '“{what}” ({date}) நகலெடுக்கப்பட்டது: ஒட்ட ஒரு நாளைக் கிளிக் செய்க; பல நாட்களில் ஒட்டலாம்', '“{what}” ({date}) வெட்டப்பட்டது: அங்கு நகர்த்த ஒரு நாளைக் கிளிக் செய்க',
    '{date} இல் ஒட்டப்பட்டது', '{date} க்கு நகர்த்தப்பட்டது', 'செயல்தவிர்', 'செயல்தவிர்க்கப்பட்டது']);
  add('si', ['හිමිකම් ලැයිස්තුව', 'පසුගිය මාස දෙකේ තවම ඉල්ලා නැති වැඩ බලන්න', 'පසුගිය මාස දෙක', 'මෙම කාලයේ {type} ඇතුළත් කිරීම් නැත', 'ඉල්ලා ඇති ලෙස සලකුණු කරන්න', 'ඉල්ලා නැති ලෙස සලකුණු කරන්න',
    'සංස්කරණය', 'පිටපත් කරන්න', 'කපන්න (වෙනත් දිනකට ගෙන යන්න)', 'මෙම දිනයට අලවන්න', 'සම්පූර්ණ පුනරාවර්තනය මකන්න ({n})', 'සම්පූර්ණ පුනරාවර්තනය මකන්නද?',
    '{from} සිට {to} දක්වා ඇතුළත් කිරීම් {n}ක් මැකේ, සියල්ල “{what}”. පසුව පෙන්වන පණිවිඩයෙන් අහෝසි කළ හැක.', 'මැකුවා: {n}',
    '“{what}” ({date}) පිටපත් කළා: ඇලවීමට දිනයක් ක්ලික් කරන්න; දින කිහිපයකට ඇලවිය හැක', '“{what}” ({date}) කැපුවා: එහි ගෙන යාමට දිනයක් ක්ලික් කරන්න',
    '{date} ට ඇලෙව්වා', '{date} ට ගෙන ගියා', 'අහෝසි කරන්න', 'අහෝසි කළා']);
  add('ar', ['قائمة المطالبة', 'عرض عمل آخر شهرين الذي لم تتم المطالبة به', 'آخر شهرين', 'لا توجد سجلات {type} في هذه الفترة', 'وضع علامة «تمت المطالبة»', 'وضع علامة «لم يُطالَب به»',
    'تعديل', 'نسخ', 'قص (نقل إلى يوم آخر)', 'لصق في هذا اليوم', 'حذف التكرار كله ({n})', 'حذف التكرار كله؟',
    'عدد السجلات التي ستُحذف: {n}، من {from} إلى {to}، كلها «{what}». يمكنك التراجع من الرسالة التي تظهر بعدها.', 'المحذوف: {n}',
    'نُسخ «{what}» ({date}): انقر يومًا للصق، ويمكن اللصق في عدة أيام', 'قُص «{what}» ({date}): انقر يومًا لنقله إليه',
    'لُصق في {date}', 'نُقل إلى {date}', 'تراجع', 'تم التراجع']);
  add('he', ['רשימת דיווח', 'הצגת עבודה מחודשיים אחרונים שעוד לא דווחה', 'חודשיים אחרונים', 'אין רשומות {type} בתקופה הזאת', 'סימון כמדווח', 'סימון כלא מדווח',
    'עריכה', 'העתקה', 'גזירה (העברה ליום אחר)', 'הדבקה ביום הזה', 'מחיקת כל החזרה ({n})', 'למחוק את כל החזרה?',
    'יימחקו רשומות: {n}, מ־{from} עד {to}, כולן „{what}”. אפשר לבטל מההודעה שתופיע אחר כך.', 'נמחקו: {n}',
    '„{what}” ({date}) הועתק: לוחצים על יום כדי להדביק, אפשר בכמה ימים', '„{what}” ({date}) נגזר: לוחצים על יום כדי להעביר אליו',
    'הודבק ב־{date}', 'הועבר ל־{date}', 'ביטול', 'בוטל']);
  add('fa', ['فهرست درخواست', 'دیدن کارهای دو ماه اخیر که هنوز درخواست نشده‌اند', 'دو ماه اخیر', 'در این بازه موردی از {type} نیست', 'علامت «درخواست‌شده»', 'علامت «درخواست‌نشده»',
    'ویرایش', 'کپی', 'برش (انتقال به روز دیگر)', 'جای‌گذاری در این روز', 'حذف کل تکرار ({n})', 'کل تکرار حذف شود؟',
    'تعداد موردهایی که حذف می‌شوند: {n}، از {from} تا {to}، همه «{what}». از پیامی که بعد نشان داده می‌شود می‌توانید برگردانید.', 'حذف شد: {n}',
    '«{what}» ({date}) کپی شد: برای جای‌گذاری روی یک روز کلیک کنید؛ می‌توانید در چند روز جای‌گذاری کنید', '«{what}» ({date}) بریده شد: برای انتقال روی یک روز کلیک کنید',
    'در {date} جای‌گذاری شد', 'به {date} منتقل شد', 'برگرداندن', 'برگردانده شد']);
  add('ur', ['دعووں کی فہرست', 'پچھلے دو مہینوں کا وہ کام دیکھیں جس کا دعویٰ نہیں ہوا', 'پچھلے دو مہینے', 'اس مدت میں {type} کا کوئی اندراج نہیں', 'دعویٰ کر دیا کے طور پر نشان لگائیں', 'دعویٰ نہیں کیا کے طور پر نشان لگائیں',
    'ترمیم', 'کاپی', 'کٹ (دوسرے دن لے جائیں)', 'اس دن پیسٹ کریں', 'پوری تکرار حذف کریں ({n})', 'پوری تکرار حذف کریں؟',
    'حذف ہونے والے اندراجات: {n}، {from} سے {to} تک، سب “{what}”۔ بعد میں آنے والے پیغام سے واپس لے سکتے ہیں۔', 'حذف ہوئے: {n}',
    '“{what}” ({date}) کاپی ہوا: پیسٹ کرنے کے لیے کسی دن پر کلک کریں؛ کئی دنوں پر پیسٹ کر سکتے ہیں', '“{what}” ({date}) کٹ ہوا: وہاں لے جانے کے لیے کسی دن پر کلک کریں',
    '{date} پر پیسٹ ہوا', '{date} پر منتقل ہوا', 'واپس لیں', 'واپس لے لیا']);

  /* ======================= 欧洲 ======================= */
  add('en', ['Claim list', 'See work from the last two months that has not been claimed', 'Last two months', 'No {type} entries in this period', 'Mark as claimed', 'Mark as not claimed',
    'Edit', 'Copy', 'Cut (move to another day)', 'Paste on this day', 'Delete whole repeat ({n})', 'Delete the whole repeat?',
    'This deletes {n} entries from {from} to {to}, all “{what}”. You can undo it from the message that follows.', 'Deleted: {n}',
    'Copied “{what}” ({date}): click a day to paste it; you can paste on several days', 'Cut “{what}” ({date}): click a day to move it there',
    'Pasted on {date}', 'Moved to {date}', 'Undo', 'Undone']);
  add('fr', ['Liste à déclarer', 'Voir le travail des deux derniers mois pas encore déclaré', 'Deux derniers mois', 'Aucune entrée {type} sur cette période', 'Marquer comme déclaré', 'Marquer comme non déclaré',
    'Modifier', 'Copier', 'Couper (déplacer à un autre jour)', 'Coller sur ce jour', 'Supprimer toute la répétition ({n})', 'Supprimer toute la répétition ?',
    'Cela supprime {n} entrées du {from} au {to}, toutes « {what} ». Vous pourrez annuler depuis le message qui suit.', 'Supprimées : {n}',
    '« {what} » ({date}) copié : cliquez sur un jour pour le coller, sur plusieurs jours si besoin', '« {what} » ({date}) coupé : cliquez sur un jour pour l’y déplacer',
    'Collé le {date}', 'Déplacé au {date}', 'Annuler', 'Annulé']);
  add('de', ['Abrechnungsliste', 'Noch nicht abgerechnete Arbeit der letzten zwei Monate ansehen', 'Letzte zwei Monate', 'Keine {type}-Einträge in diesem Zeitraum', 'Als abgerechnet markieren', 'Als nicht abgerechnet markieren',
    'Bearbeiten', 'Kopieren', 'Ausschneiden (auf anderen Tag verschieben)', 'An diesem Tag einfügen', 'Ganze Wiederholung löschen ({n})', 'Ganze Wiederholung löschen?',
    'Damit werden {n} Einträge vom {from} bis {to} gelöscht, alle „{what}“. Über die folgende Meldung lässt sich das rückgängig machen.', 'Gelöscht: {n}',
    '„{what}“ ({date}) kopiert: Auf einen Tag klicken, um einzufügen – auch an mehreren Tagen', '„{what}“ ({date}) ausgeschnitten: Auf einen Tag klicken, um es dorthin zu verschieben',
    'Am {date} eingefügt', 'Auf {date} verschoben', 'Rückgängig', 'Rückgängig gemacht']);
  add('es', ['Lista por declarar', 'Ver el trabajo de los dos últimos meses aún sin declarar', 'Últimos dos meses', 'No hay registros de {type} en este periodo', 'Marcar como declarado', 'Marcar como sin declarar',
    'Editar', 'Copiar', 'Cortar (mover a otro día)', 'Pegar en este día', 'Eliminar toda la repetición ({n})', '¿Eliminar toda la repetición?',
    'Se eliminarán {n} registros del {from} al {to}, todos «{what}». Puedes deshacerlo desde el aviso que aparece después.', 'Eliminados: {n}',
    '«{what}» ({date}) copiado: haz clic en un día para pegarlo; puedes pegarlo en varios días', '«{what}» ({date}) cortado: haz clic en un día para moverlo allí',
    'Pegado el {date}', 'Movido al {date}', 'Deshacer', 'Deshecho']);
  add('it', ['Lista da dichiarare', 'Vedi il lavoro degli ultimi due mesi non ancora dichiarato', 'Ultimi due mesi', 'Nessuna voce {type} in questo periodo', 'Segna come dichiarato', 'Segna come non dichiarato',
    'Modifica', 'Copia', 'Taglia (sposta in un altro giorno)', 'Incolla in questo giorno', 'Elimina tutta la ripetizione ({n})', 'Eliminare tutta la ripetizione?',
    'Verranno eliminate {n} voci dal {from} al {to}, tutte «{what}». Puoi annullare dal messaggio che appare dopo.', 'Eliminate: {n}',
    '«{what}» ({date}) copiato: fai clic su un giorno per incollarlo, anche su più giorni', '«{what}» ({date}) tagliato: fai clic su un giorno per spostarlo lì',
    'Incollato il {date}', 'Spostato al {date}', 'Annulla', 'Annullato']);
  add('pt', ['Lista por declarar', 'Ver o trabalho dos últimos dois meses ainda por declarar', 'Últimos dois meses', 'Sem registos de {type} neste período', 'Marcar como declarado', 'Marcar como por declarar',
    'Editar', 'Copiar', 'Cortar (mover para outro dia)', 'Colar neste dia', 'Eliminar toda a repetição ({n})', 'Eliminar toda a repetição?',
    'Isto elimina {n} registos de {from} a {to}, todos «{what}». Pode anular a partir da mensagem que aparece a seguir.', 'Eliminados: {n}',
    '«{what}» ({date}) copiado: clique num dia para colar; pode colar em vários dias', '«{what}» ({date}) cortado: clique num dia para o mover para lá',
    'Colado em {date}', 'Movido para {date}', 'Anular', 'Anulado']);
  add('nl', ['Declaratielijst', 'Werk van de laatste twee maanden bekijken dat nog niet gedeclareerd is', 'Laatste twee maanden', 'Geen {type}-items in deze periode', 'Markeren als gedeclareerd', 'Markeren als niet gedeclareerd',
    'Bewerken', 'Kopiëren', 'Knippen (naar andere dag verplaatsen)', 'Plakken op deze dag', 'Hele herhaling verwijderen ({n})', 'Hele herhaling verwijderen?',
    'Hiermee worden {n} items van {from} tot {to} verwijderd, allemaal ‘{what}’. Je kunt het ongedaan maken via de melding die volgt.', 'Verwijderd: {n}',
    '‘{what}’ ({date}) gekopieerd: klik op een dag om te plakken, ook op meerdere dagen', '‘{what}’ ({date}) geknipt: klik op een dag om het daarheen te verplaatsen',
    'Geplakt op {date}', 'Verplaatst naar {date}', 'Ongedaan maken', 'Ongedaan gemaakt']);
  add('sv', ['Rapportlista', 'Se arbete från de två senaste månaderna som inte rapporterats', 'Senaste två månaderna', 'Inga {type}-poster under perioden', 'Markera som rapporterad', 'Markera som ej rapporterad',
    'Redigera', 'Kopiera', 'Klipp ut (flytta till annan dag)', 'Klistra in på den här dagen', 'Ta bort hela upprepningen ({n})', 'Ta bort hela upprepningen?',
    'Det här tar bort {n} poster från {from} till {to}, alla ”{what}”. Du kan ångra från meddelandet som visas efteråt.', 'Borttagna: {n}',
    '”{what}” ({date}) kopierad: klicka på en dag för att klistra in, gärna flera dagar', '”{what}” ({date}) urklippt: klicka på en dag för att flytta den dit',
    'Inklistrad {date}', 'Flyttad till {date}', 'Ångra', 'Ångrat']);
  add('da', ['Indberetningsliste', 'Se arbejde fra de sidste to måneder, der ikke er indberettet', 'Sidste to måneder', 'Ingen {type}-poster i perioden', 'Markér som indberettet', 'Markér som ikke indberettet',
    'Rediger', 'Kopiér', 'Klip (flyt til en anden dag)', 'Indsæt på denne dag', 'Slet hele gentagelsen ({n})', 'Slet hele gentagelsen?',
    'Det sletter {n} poster fra {from} til {to}, alle “{what}”. Du kan fortryde fra beskeden, der vises bagefter.', 'Slettet: {n}',
    '“{what}” ({date}) kopieret: klik på en dag for at indsætte, gerne flere dage', '“{what}” ({date}) klippet: klik på en dag for at flytte den dertil',
    'Indsat {date}', 'Flyttet til {date}', 'Fortryd', 'Fortrudt']);
  add('nb', ['Rapporteringsliste', 'Se arbeid fra de siste to månedene som ikke er rapportert', 'Siste to måneder', 'Ingen {type}-oppføringer i perioden', 'Merk som rapportert', 'Merk som ikke rapportert',
    'Rediger', 'Kopier', 'Klipp ut (flytt til en annen dag)', 'Lim inn på denne dagen', 'Slett hele gjentakelsen ({n})', 'Slette hele gjentakelsen?',
    'Dette sletter {n} oppføringer fra {from} til {to}, alle «{what}». Du kan angre fra meldingen som vises etterpå.', 'Slettet: {n}',
    '«{what}» ({date}) kopiert: klikk på en dag for å lime inn, gjerne flere dager', '«{what}» ({date}) klippet ut: klikk på en dag for å flytte den dit',
    'Limt inn {date}', 'Flyttet til {date}', 'Angre', 'Angret']);
  add('fi', ['Ilmoituslista', 'Näytä kahden viime kuukauden työt, joita ei ole ilmoitettu', 'Kaksi viime kuukautta', 'Ei {type}-merkintöjä tällä jaksolla', 'Merkitse ilmoitetuksi', 'Merkitse ilmoittamattomaksi',
    'Muokkaa', 'Kopioi', 'Leikkaa (siirrä toiselle päivälle)', 'Liitä tälle päivälle', 'Poista koko toisto ({n})', 'Poistetaanko koko toisto?',
    'Poistettavia merkintöjä: {n}, {from}–{to}, kaikki ”{what}”. Voit perua sen seuraavaksi näkyvästä ilmoituksesta.', 'Poistettu: {n}',
    '”{what}” ({date}) kopioitu: liitä napsauttamalla päivää, myös useana päivänä', '”{what}” ({date}) leikattu: siirrä napsauttamalla päivää',
    'Liitetty: {date}', 'Siirretty: {date}', 'Kumoa', 'Kumottu']);
  add('pl', ['Lista do rozliczenia', 'Zobacz nierozliczoną pracę z ostatnich dwóch miesięcy', 'Ostatnie dwa miesiące', 'Brak wpisów {type} w tym okresie', 'Oznacz jako rozliczone', 'Oznacz jako nierozliczone',
    'Edytuj', 'Kopiuj', 'Wytnij (przenieś na inny dzień)', 'Wklej w tym dniu', 'Usuń całe powtarzanie ({n})', 'Usunąć całe powtarzanie?',
    'Liczba usuwanych wpisów: {n}, od {from} do {to}, wszystkie „{what}”. Można to cofnąć z komunikatu, który się pojawi.', 'Usunięto: {n}',
    'Skopiowano „{what}” ({date}): kliknij dzień, aby wkleić; można wkleić w kilku dniach', 'Wycięto „{what}” ({date}): kliknij dzień, aby tam przenieść',
    'Wklejono: {date}', 'Przeniesiono na {date}', 'Cofnij', 'Cofnięto']);
  add('cs', ['Seznam k vykázání', 'Zobrazit nevykázanou práci za poslední dva měsíce', 'Poslední dva měsíce', 'V tomto období nejsou žádné záznamy {type}', 'Označit jako vykázané', 'Označit jako nevykázané',
    'Upravit', 'Kopírovat', 'Vyjmout (přesunout na jiný den)', 'Vložit do tohoto dne', 'Smazat celé opakování ({n})', 'Smazat celé opakování?',
    'Počet mazaných záznamů: {n}, od {from} do {to}, všechny „{what}“. Vrátit to můžete ze zprávy, která se pak objeví.', 'Smazáno: {n}',
    '„{what}“ ({date}) zkopírováno: klikněte na den pro vložení, i do více dnů', '„{what}“ ({date}) vyjmuto: klikněte na den, kam to přesunout',
    'Vloženo: {date}', 'Přesunuto na {date}', 'Zpět', 'Vráceno']);
  add('sk', ['Zoznam na vykázanie', 'Zobraziť nevykázanú prácu za posledné dva mesiace', 'Posledné dva mesiace', 'V tomto období nie sú žiadne záznamy {type}', 'Označiť ako vykázané', 'Označiť ako nevykázané',
    'Upraviť', 'Kopírovať', 'Vystrihnúť (presunúť na iný deň)', 'Vložiť do tohto dňa', 'Odstrániť celé opakovanie ({n})', 'Odstrániť celé opakovanie?',
    'Počet odstraňovaných záznamov: {n}, od {from} do {to}, všetky „{what}“. Vrátiť to môžete zo správy, ktorá sa potom zobrazí.', 'Odstránené: {n}',
    '„{what}“ ({date}) skopírované: kliknite na deň na vloženie, aj do viacerých dní', '„{what}“ ({date}) vystrihnuté: kliknite na deň, kam to presunúť',
    'Vložené: {date}', 'Presunuté na {date}', 'Späť', 'Vrátené']);
  add('hu', ['Elszámolandó lista', 'Az utolsó két hónap el nem számolt munkájának megtekintése', 'Utolsó két hónap', 'Ebben az időszakban nincs {type} bejegyzés', 'Megjelölés elszámoltként', 'Megjelölés el nem számoltként',
    'Szerkesztés', 'Másolás', 'Kivágás (áthelyezés másik napra)', 'Beillesztés erre a napra', 'Teljes ismétlés törlése ({n})', 'Törli a teljes ismétlést?',
    'Törlendő bejegyzések: {n}, {from} – {to}, mind „{what}”. Az utána megjelenő üzenetből visszavonható.', 'Törölve: {n}',
    '„{what}” ({date}) másolva: kattintson egy napra a beillesztéshez, akár több napra is', '„{what}” ({date}) kivágva: kattintson egy napra az áthelyezéshez',
    'Beillesztve: {date}', 'Áthelyezve: {date}', 'Visszavonás', 'Visszavonva']);
  add('ro', ['Listă de raportat', 'Vezi munca din ultimele două luni încă neraportată', 'Ultimele două luni', 'Nicio înregistrare {type} în această perioadă', 'Marchează ca raportat', 'Marchează ca neraportat',
    'Editează', 'Copiază', 'Taie (mută în altă zi)', 'Lipește în această zi', 'Șterge toată repetarea ({n})', 'Ștergi toată repetarea?',
    'Număr de înregistrări șterse: {n}, din {from} până în {to}, toate „{what}”. Poți anula din mesajul care apare după.', 'Șterse: {n}',
    '„{what}” ({date}) copiat: dă clic pe o zi ca să lipești; poți lipi în mai multe zile', '„{what}” ({date}) tăiat: dă clic pe o zi ca să-l muți acolo',
    'Lipit pe {date}', 'Mutat pe {date}', 'Anulează', 'Anulat']);
  add('ru', ['Список к заявке', 'Показать незаявленную работу за последние два месяца', 'Последние два месяца', 'За этот период нет записей {type}', 'Отметить как заявленное', 'Отметить как незаявленное',
    'Изменить', 'Копировать', 'Вырезать (перенести на другой день)', 'Вставить в этот день', 'Удалить весь повтор ({n})', 'Удалить весь повтор?',
    'Будет удалено записей: {n}, с {from} по {to}, все «{what}». Отменить можно из сообщения, которое появится после.', 'Удалено: {n}',
    '«{what}» ({date}) скопировано: нажмите на день, чтобы вставить, можно в несколько дней', '«{what}» ({date}) вырезано: нажмите на день, чтобы перенести туда',
    'Вставлено: {date}', 'Перенесено на {date}', 'Отменить', 'Отменено']);
  add('uk', ['Список до заявки', 'Показати незаявлену роботу за останні два місяці', 'Останні два місяці', 'За цей період немає записів {type}', 'Позначити як заявлене', 'Позначити як незаявлене',
    'Редагувати', 'Копіювати', 'Вирізати (перенести на інший день)', 'Вставити в цей день', 'Видалити весь повтор ({n})', 'Видалити весь повтор?',
    'Буде видалено записів: {n}, з {from} по {to}, усі «{what}». Скасувати можна з повідомлення, що з’явиться після.', 'Видалено: {n}',
    '«{what}» ({date}) скопійовано: натисніть на день, щоб вставити, можна в кілька днів', '«{what}» ({date}) вирізано: натисніть на день, щоб перенести туди',
    'Вставлено: {date}', 'Перенесено на {date}', 'Скасувати', 'Скасовано']);
  add('bg', ['Списък за отчитане', 'Покажи неотчетената работа за последните два месеца', 'Последните два месеца', 'Няма записи за {type} в този период', 'Отбележи като отчетено', 'Отбележи като неотчетено',
    'Редактиране', 'Копиране', 'Изрязване (преместване на друг ден)', 'Поставяне в този ден', 'Изтрий цялото повторение ({n})', 'Да се изтрие ли цялото повторение?',
    'Брой изтривани записи: {n}, от {from} до {to}, всички „{what}“. Можете да отмените от съобщението, което ще се появи.', 'Изтрити: {n}',
    '„{what}“ ({date}) е копирано: щракнете върху ден, за да поставите; може в няколко дни', '„{what}“ ({date}) е изрязано: щракнете върху ден, за да го преместите там',
    'Поставено на {date}', 'Преместено на {date}', 'Отмяна', 'Отменено']);
  add('hr', ['Popis za prijavu', 'Prikaži neprijavljeni rad iz zadnja dva mjeseca', 'Zadnja dva mjeseca', 'Nema unosa {type} u ovom razdoblju', 'Označi kao prijavljeno', 'Označi kao neprijavljeno',
    'Uredi', 'Kopiraj', 'Izreži (premjesti na drugi dan)', 'Zalijepi na ovaj dan', 'Izbriši cijelo ponavljanje ({n})', 'Izbrisati cijelo ponavljanje?',
    'Broj unosa za brisanje: {n}, od {from} do {to}, svi „{what}”. Možete poništiti iz poruke koja se pojavi poslije.', 'Izbrisano: {n}',
    '„{what}” ({date}) kopirano: kliknite dan za lijepljenje, može i na više dana', '„{what}” ({date}) izrezano: kliknite dan da ga premjestite onamo',
    'Zalijepljeno: {date}', 'Premješteno na {date}', 'Poništi', 'Poništeno']);
  add('el', ['Λίστα δήλωσης', 'Δείτε την εργασία των δύο τελευταίων μηνών που δεν έχει δηλωθεί', 'Τελευταίοι δύο μήνες', 'Καμία καταχώριση {type} σε αυτή την περίοδο', 'Σήμανση ως δηλωμένο', 'Σήμανση ως μη δηλωμένο',
    'Επεξεργασία', 'Αντιγραφή', 'Αποκοπή (μεταφορά σε άλλη μέρα)', 'Επικόλληση σε αυτή τη μέρα', 'Διαγραφή όλης της επανάληψης ({n})', 'Διαγραφή όλης της επανάληψης;',
    'Θα διαγραφούν {n} καταχωρίσεις από {from} έως {to}, όλες «{what}». Μπορείτε να το αναιρέσετε από το μήνυμα που θα εμφανιστεί.', 'Διαγράφηκαν: {n}',
    'Αντιγράφηκε «{what}» ({date}): πατήστε μια μέρα για επικόλληση, και σε πολλές μέρες', 'Αποκόπηκε «{what}» ({date}): πατήστε μια μέρα για να μεταφερθεί εκεί',
    'Επικολλήθηκε στις {date}', 'Μεταφέρθηκε στις {date}', 'Αναίρεση', 'Αναιρέθηκε']);
  add('tr', ['Bildirim listesi', 'Son iki ayın henüz bildirilmemiş işlerini gör', 'Son iki ay', 'Bu dönemde {type} kaydı yok', 'Bildirildi olarak işaretle', 'Bildirilmedi olarak işaretle',
    'Düzenle', 'Kopyala', 'Kes (başka güne taşı)', 'Bu güne yapıştır', 'Tüm tekrarı sil ({n})', 'Tüm tekrar silinsin mi?',
    'Silinecek kayıt sayısı: {n}, {from} – {to} arası, hepsi “{what}”. Sonra çıkan mesajdan geri alabilirsiniz.', 'Silindi: {n}',
    '“{what}” ({date}) kopyalandı: yapıştırmak için bir güne tıklayın; birkaç güne yapıştırabilirsiniz', '“{what}” ({date}) kesildi: oraya taşımak için bir güne tıklayın',
    '{date} gününe yapıştırıldı', '{date} gününe taşındı', 'Geri al', 'Geri alındı']);
})();
