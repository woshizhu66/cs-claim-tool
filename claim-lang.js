/* 「已申报」打勾，和申报统计页「全部 / 未申报 / 已申报」的文字（app.js 里 clm. 开头的词条）。
 * 每种语言一段，直接并进各语言的词典；要排在所有语言文件之后、app.js 之前。缺的词条和其他文字一样退回英文。
 * 「全部」按钮用的是 filter-lang.js 里的 flt.all。
 *
 * clm.aria       「全部 / 未申报 / 已申报」这一组按钮的名称（读屏用）
 * clm.open       未申报                      clm.done     已申报（也是打勾那一项的名字、CSV 的列名）
 * clm.all        表格表头那个勾的说明：列出来的全部打勾 / 取消
 * clm.toastDone  表头一次打勾后的提示        clm.toastOpen  表头一次取消后的提示（{n} 是改了几条）
 * clm.emptyOpen  选「未申报」时一条也没有     clm.emptyDone  选「已申报」时一条也没有
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, [aria, open, done, all, toastDone, toastOpen, emptyOpen, emptyDone]) => {
    if (!dicts[code]) return;
    Object.assign(dicts[code], {
      'clm.aria': aria, 'clm.open': open, 'clm.done': done, 'clm.all': all,
      'clm.toastDone': toastDone, 'clm.toastOpen': toastOpen, 'clm.emptyOpen': emptyOpen, 'clm.emptyDone': emptyDone,
    });
  };

  /* 顺序：aria, open, done, all, toastDone, toastOpen, emptyOpen, emptyDone */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['按申报状态筛选', '未申报', '已申报', '全部勾选 / 取消', '已标为已申报：{n} 条', '已改回未申报：{n} 条',
    '这段时间的工作都已申报', '这段时间还没有已申报的工作']);
  add('zh-TW', ['依申報狀態篩選', '未申報', '已申報', '全部勾選 / 取消', '已標為已申報：{n} 筆', '已改回未申報：{n} 筆',
    '這段時間的工作都已申報', '這段時間還沒有已申報的工作']);
  add('ja', ['申請状況で絞り込む', '未申請', '申請済み', 'すべてチェック / 解除', '申請済みにしました：{n} 件', '未申請に戻しました：{n} 件',
    'この期間の仕事はすべて申請済みです', 'この期間に申請済みの仕事はまだありません']);
  add('ko', ['신청 상태별로 보기', '미신청', '신청 완료', '모두 선택 / 해제', '신청 완료로 표시: {n}건', '미신청으로 되돌림: {n}건',
    '이 기간의 업무는 모두 신청했습니다', '이 기간에 신청한 업무가 아직 없습니다']);
  add('vi', ['Lọc theo trạng thái kê khai', 'Chưa kê khai', 'Đã kê khai', 'Chọn / bỏ chọn tất cả', 'Đã đánh dấu đã kê khai: {n}', 'Đã đánh dấu chưa kê khai: {n}',
    'Mọi công việc trong khoảng này đã được kê khai', 'Chưa có công việc nào đã kê khai trong khoảng này']);
  add('th', ['กรองตามสถานะการเบิก', 'ยังไม่เบิก', 'เบิกแล้ว', 'เลือก / ยกเลิกทั้งหมด', 'ทำเครื่องหมายว่าเบิกแล้ว: {n}', 'ทำเครื่องหมายว่ายังไม่เบิก: {n}',
    'งานในช่วงนี้เบิกครบแล้ว', 'ยังไม่มีงานที่เบิกแล้วในช่วงนี้']);
  add('id', ['Saring menurut status klaim', 'Belum diklaim', 'Sudah diklaim', 'Centang / hapus centang semua', 'Ditandai sudah diklaim: {n}', 'Ditandai belum diklaim: {n}',
    'Semua pekerjaan dalam rentang ini sudah diklaim', 'Belum ada pekerjaan yang diklaim dalam rentang ini']);
  add('ms', ['Tapis mengikut status tuntutan', 'Belum dituntut', 'Sudah dituntut', 'Tanda / nyahtanda semua', 'Ditanda sudah dituntut: {n}', 'Ditanda belum dituntut: {n}',
    'Semua kerja dalam tempoh ini sudah dituntut', 'Belum ada kerja yang sudah dituntut dalam tempoh ini']);
  add('fil', ['I-filter ayon sa status ng claim', 'Hindi pa na-claim', 'Na-claim na', 'Markahan / alisin ang marka sa lahat', 'Minarkahang na-claim na: {n}', 'Minarkahang hindi pa na-claim: {n}',
    'Na-claim na ang lahat ng trabaho sa panahong ito', 'Wala pang na-claim na trabaho sa panahong ito']);
  add('hi', ['दावे की स्थिति से छाँटें', 'दावा नहीं किया', 'दावा किया', 'सभी चुनें / हटाएँ', 'दावा किया के रूप में चिह्नित: {n}', 'दावा नहीं किया के रूप में चिह्नित: {n}',
    'इस अवधि के सभी कामों का दावा हो चुका है', 'इस अवधि में अभी तक किसी काम का दावा नहीं किया गया']);
  add('bn', ['দাবির অবস্থা অনুযায়ী বাছাই', 'দাবি করা হয়নি', 'দাবি করা হয়েছে', 'সব চিহ্নিত / চিহ্ন সরান', 'দাবি করা হয়েছে হিসেবে চিহ্নিত: {n}', 'দাবি করা হয়নি হিসেবে চিহ্নিত: {n}',
    'এই সময়ের সব কাজের দাবি করা হয়েছে', 'এই সময়ে এখনও কোনো কাজের দাবি করা হয়নি']);
  add('ta', ['கோரிக்கை நிலைப்படி வடிகட்டு', 'கோரப்படவில்லை', 'கோரப்பட்டது', 'அனைத்தையும் தேர்வு / நீக்கு', 'கோரப்பட்டது எனக் குறிக்கப்பட்டது: {n}', 'கோரப்படவில்லை எனக் குறிக்கப்பட்டது: {n}',
    'இந்தக் காலத்தின் எல்லா வேலைகளும் கோரப்பட்டுவிட்டன', 'இந்தக் காலத்தில் இன்னும் கோரப்பட்ட வேலை எதுவும் இல்லை']);
  add('si', ['හිමිකම් තත්ත්වය අනුව පෙරන්න', 'ඉල්ලා නැත', 'ඉල්ලා ඇත', 'සියල්ල සලකුණු / ඉවත් කරන්න', 'ඉල්ලා ඇති ලෙස සලකුණු කළා: {n}', 'ඉල්ලා නැති ලෙස සලකුණු කළා: {n}',
    'මෙම කාලයේ සියලු වැඩ ඉල්ලා ඇත', 'මෙම කාලයේ ඉල්ලා ඇති වැඩ තවම නැත']);
  add('ar', ['التصفية حسب حالة المطالبة', 'لم يُطالَب به', 'تمت المطالبة', 'تحديد الكل / إلغاء التحديد', 'وُضعت علامة «تمت المطالبة»: {n}', 'وُضعت علامة «لم يُطالَب به»: {n}',
    'تمت المطالبة بكل أعمال هذه الفترة', 'لا يوجد بعد عمل تمت المطالبة به في هذه الفترة']);
  add('he', ['סינון לפי מצב הדיווח', 'לא דווח', 'דווח', 'סימון / ביטול סימון של הכול', 'סומנו כמדווחים: {n}', 'סומנו כלא מדווחים: {n}',
    'כל העבודות בתקופה הזאת דווחו', 'עדיין אין עבודות מדווחות בתקופה הזאת']);
  add('fa', ['فیلتر بر اساس وضعیت درخواست', 'درخواست‌نشده', 'درخواست‌شده', 'علامت‌زدن / برداشتن همه', 'علامت «درخواست‌شده» خورد: {n}', 'علامت «درخواست‌نشده» خورد: {n}',
    'همهٔ کارهای این بازه درخواست شده‌اند', 'هنوز کار درخواست‌شده‌ای در این بازه نیست']);
  add('ur', ['دعوے کی حالت کے لحاظ سے فلٹر', 'دعویٰ نہیں کیا', 'دعویٰ کر دیا', 'سب پر نشان لگائیں / ہٹائیں', 'دعویٰ کر دیا کے طور پر نشان زد: {n}', 'دعویٰ نہیں کیا کے طور پر نشان زد: {n}',
    'اس مدت کے تمام کاموں کا دعویٰ ہو چکا ہے', 'اس مدت میں ابھی کسی کام کا دعویٰ نہیں ہوا']);

  /* ======================= 欧洲 ======================= */
  add('en', ['Filter by claim status', 'Not claimed', 'Claimed', 'Tick or untick all', 'Marked as claimed: {n}', 'Marked as not claimed: {n}',
    'Everything in this period has been claimed', 'Nothing in this period has been claimed yet']);
  add('fr', ['Filtrer par état de déclaration', 'Non déclaré', 'Déclaré', 'Tout cocher / décocher', 'Marqués comme déclarés : {n}', 'Marqués comme non déclarés : {n}',
    'Tout le travail de cette période est déclaré', 'Rien n’est encore déclaré pour cette période']);
  add('de', ['Nach Abrechnungsstatus filtern', 'Nicht abgerechnet', 'Abgerechnet', 'Alle an- / abhaken', 'Als abgerechnet markiert: {n}', 'Als nicht abgerechnet markiert: {n}',
    'Alles in diesem Zeitraum ist abgerechnet', 'In diesem Zeitraum ist noch nichts abgerechnet']);
  add('es', ['Filtrar por estado de declaración', 'Sin declarar', 'Declarado', 'Marcar / desmarcar todo', 'Marcados como declarados: {n}', 'Marcados como sin declarar: {n}',
    'Todo el trabajo de este periodo está declarado', 'Aún no hay nada declarado en este periodo']);
  add('it', ['Filtra per stato della dichiarazione', 'Non dichiarato', 'Dichiarato', 'Seleziona / deseleziona tutto', 'Segnati come dichiarati: {n}', 'Segnati come non dichiarati: {n}',
    'Tutto il lavoro di questo periodo è dichiarato', 'Ancora nulla di dichiarato in questo periodo']);
  add('pt', ['Filtrar por estado da declaração', 'Por declarar', 'Declarado', 'Marcar / desmarcar tudo', 'Marcados como declarados: {n}', 'Marcados como por declarar: {n}',
    'Todo o trabalho deste período está declarado', 'Ainda nada declarado neste período']);
  add('nl', ['Filteren op declaratiestatus', 'Niet gedeclareerd', 'Gedeclareerd', 'Alles aan- / uitvinken', 'Gemarkeerd als gedeclareerd: {n}', 'Gemarkeerd als niet gedeclareerd: {n}',
    'Alles in deze periode is gedeclareerd', 'In deze periode is nog niets gedeclareerd']);
  add('sv', ['Filtrera efter rapportstatus', 'Ej rapporterat', 'Rapporterat', 'Markera / avmarkera alla', 'Markerade som rapporterade: {n}', 'Markerade som ej rapporterade: {n}',
    'Allt arbete under perioden är rapporterat', 'Inget är rapporterat under perioden än']);
  add('da', ['Filtrér efter indberetningsstatus', 'Ikke indberettet', 'Indberettet', 'Markér / fjern markering for alle', 'Markeret som indberettet: {n}', 'Markeret som ikke indberettet: {n}',
    'Alt arbejde i perioden er indberettet', 'Intet er indberettet i perioden endnu']);
  add('nb', ['Filtrer etter innrapporteringsstatus', 'Ikke rapportert', 'Rapportert', 'Merk / fjern merking for alle', 'Merket som rapportert: {n}', 'Merket som ikke rapportert: {n}',
    'Alt arbeid i perioden er rapportert', 'Ingenting er rapportert i perioden ennå']);
  add('fi', ['Suodata ilmoitustilan mukaan', 'Ilmoittamatta', 'Ilmoitettu', 'Valitse / poista kaikki', 'Merkitty ilmoitetuksi: {n}', 'Merkitty ilmoittamattomaksi: {n}',
    'Kaikki jakson työt on ilmoitettu', 'Jaksolta ei ole vielä ilmoitettu mitään']);
  add('pl', ['Filtruj według stanu rozliczenia', 'Nierozliczone', 'Rozliczone', 'Zaznacz / odznacz wszystko', 'Oznaczono jako rozliczone: {n}', 'Oznaczono jako nierozliczone: {n}',
    'Cała praca z tego okresu jest rozliczona', 'Z tego okresu nic nie jest jeszcze rozliczone']);
  add('cs', ['Filtrovat podle stavu vykázání', 'Nevykázáno', 'Vykázáno', 'Zaškrtnout / zrušit vše', 'Označeno jako vykázané: {n}', 'Označeno jako nevykázané: {n}',
    'Veškerá práce z tohoto období je vykázaná', 'Z tohoto období zatím nic není vykázané']);
  add('sk', ['Filtrovať podľa stavu vykázania', 'Nevykázané', 'Vykázané', 'Označiť / zrušiť všetko', 'Označené ako vykázané: {n}', 'Označené ako nevykázané: {n}',
    'Všetka práca z tohto obdobia je vykázaná', 'Z tohto obdobia zatiaľ nič nie je vykázané']);
  add('hu', ['Szűrés elszámolási állapot szerint', 'Nincs elszámolva', 'Elszámolva', 'Összes bejelölése / törlése', 'Elszámoltnak jelölve: {n}', 'Nem elszámoltnak jelölve: {n}',
    'Az időszak minden munkája el van számolva', 'Az időszakból még semmi nincs elszámolva']);
  add('ro', ['Filtrează după starea raportării', 'Neraportat', 'Raportat', 'Bifează / debifează tot', 'Marcate ca raportate: {n}', 'Marcate ca neraportate: {n}',
    'Toată munca din această perioadă este raportată', 'Încă nimic raportat în această perioadă']);
  add('ru', ['Фильтр по статусу заявки', 'Не заявлено', 'Заявлено', 'Отметить / снять все', 'Отмечено как заявленное: {n}', 'Отмечено как незаявленное: {n}',
    'Вся работа за этот период заявлена', 'За этот период ещё ничего не заявлено']);
  add('uk', ['Фільтр за станом заявки', 'Не заявлено', 'Заявлено', 'Позначити / зняти всі', 'Позначено як заявлене: {n}', 'Позначено як незаявлене: {n}',
    'Уся робота за цей період заявлена', 'За цей період ще нічого не заявлено']);
  add('bg', ['Филтър по състояние на отчитане', 'Неотчетено', 'Отчетено', 'Отметни / премахни всички', 'Отбелязани като отчетени: {n}', 'Отбелязани като неотчетени: {n}',
    'Цялата работа за периода е отчетена', 'За периода все още няма отчетена работа']);
  add('hr', ['Filtriraj prema stanju prijave', 'Nije prijavljeno', 'Prijavljeno', 'Označi / poništi sve', 'Označeno kao prijavljeno: {n}', 'Označeno kao neprijavljeno: {n}',
    'Sav rad u ovom razdoblju je prijavljen', 'U ovom razdoblju još ništa nije prijavljeno']);
  add('el', ['Φιλτράρισμα ανά κατάσταση δήλωσης', 'Δεν δηλώθηκε', 'Δηλώθηκε', 'Επιλογή / αποεπιλογή όλων', 'Σημειώθηκαν ως δηλωμένα: {n}', 'Σημειώθηκαν ως μη δηλωμένα: {n}',
    'Όλη η εργασία αυτής της περιόδου έχει δηλωθεί', 'Δεν έχει δηλωθεί ακόμη τίποτα σε αυτή την περίοδο']);
  add('tr', ['Bildirim durumuna göre filtrele', 'Bildirilmedi', 'Bildirildi', 'Tümünü işaretle / kaldır', 'Bildirildi olarak işaretlendi: {n}', 'Bildirilmedi olarak işaretlendi: {n}',
    'Bu dönemdeki tüm işler bildirildi', 'Bu dönemde henüz bildirilen iş yok']);
})();
