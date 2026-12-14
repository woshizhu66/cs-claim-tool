/* 「课程」框下面对照 UCD 官网模块列表的提示（modules.js）。
 * 每种语言一段，直接并进各语言的词典（键名带 mod. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。{code} 是课程代码（COMP10010），{subject} 是科目（COMP），{date} 是取回列表的日期。
 *
 * mod.unknown  填的代码不在列表里       mod.maybe  后面跟着最像的几个代码
 * mod.use      点一下换成建议的代码（按钮的说明）   mod.src  提示上的悬停说明：对照的是哪份列表
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, [unknown, maybe, use, src]) => {
    if (!dicts[code]) return;
    Object.assign(dicts[code], { 'mod.unknown': unknown, 'mod.maybe': maybe, 'mod.use': use, 'mod.src': src });
  };

  /* 顺序：unknown, maybe, use, src */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['{code} 不在 UCD 官网的 {subject} 模块列表里，可能输错了。', '是不是：', '改成 {code}', '对照的是 UCD 官网的模块列表（{date} 取回）']);
  add('zh-TW', ['{code} 不在 UCD 官網的 {subject} 模組列表裡，可能輸入錯了。', '是不是：', '改成 {code}', '對照的是 UCD 官網的模組列表（{date} 取回）']);
  add('ja', ['{code} は UCD 公式サイトの {subject} 科目一覧にありません。入力ミスかもしれません。', 'もしかして：', '{code} に変更', 'UCD 公式サイトの科目一覧と照合しています（{date} 取得）']);
  add('ko', ['{code}은(는) UCD 공식 {subject} 과목 목록에 없습니다. 오타일 수 있습니다.', '혹시 이것인가요?', '{code}(으)로 바꾸기', 'UCD 공식 과목 목록과 대조함({date} 가져옴)']);
  add('vi', ['{code} không có trong danh sách học phần {subject} của UCD — có thể bạn gõ nhầm?', 'Có phải là:', 'Đổi thành {code}', 'Đối chiếu với danh sách học phần chính thức của UCD (lấy ngày {date})']);
  add('th', ['{code} ไม่อยู่ในรายชื่อรายวิชา {subject} ของ UCD อาจพิมพ์ผิด', 'หมายถึง:', 'เปลี่ยนเป็น {code}', 'ตรวจกับรายชื่อรายวิชาทางการของ UCD (ดึงเมื่อ {date})']);
  add('id', ['{code} tidak ada di daftar modul {subject} UCD — mungkin salah ketik?', 'Mungkin maksud Anda:', 'Ganti ke {code}', 'Dicocokkan dengan daftar modul resmi UCD (diambil {date})']);
  add('ms', ['{code} tiada dalam senarai modul {subject} UCD — mungkin tersalah taip?', 'Adakah maksud anda:', 'Tukar kepada {code}', 'Disemak dengan senarai modul rasmi UCD (diambil {date})']);
  add('fil', ['Wala ang {code} sa listahan ng mga {subject} module ng UCD — baka mali ang pagkaka-type?', 'Ito ba ang ibig mong sabihin:', 'Palitan ng {code}', 'Ikinumpara sa opisyal na listahan ng module ng UCD (kinuha noong {date})']);
  add('hi', ['{code} UCD की {subject} मॉड्यूल सूची में नहीं है — शायद टाइप करने में गलती हुई?', 'क्या आपका मतलब था:', '{code} में बदलें', 'UCD की आधिकारिक मॉड्यूल सूची से मिलाया गया ({date} को लिया गया)']);
  add('bn', ['{code} UCD-এর {subject} মডিউল তালিকায় নেই — হয়তো টাইপ করতে ভুল হয়েছে?', 'আপনি কি এটা বোঝাতে চেয়েছেন:', '{code} করে দিন', 'UCD-এর অফিসিয়াল মডিউল তালিকার সঙ্গে মেলানো ({date} তারিখে আনা)']);
  add('ta', ['{code} UCD-இன் {subject} பாடப்பிரிவுப் பட்டியலில் இல்லை — தட்டச்சுப் பிழையாக இருக்கலாம்?', 'இதைக் குறிப்பிட்டீர்களா:', '{code} என மாற்று', 'UCD-இன் அதிகாரப்பூர்வ பாடப்பிரிவுப் பட்டியலுடன் ஒப்பிடப்பட்டது ({date} அன்று பெறப்பட்டது)']);
  add('si', ['{code} UCD හි {subject} මොඩියුල ලැයිස්තුවේ නැත — සමහරවිට ටයිප් කිරීමේ වැරැද්දක්ද?', 'ඔබ අදහස් කළේ මෙයද:', '{code} ලෙස වෙනස් කරන්න', 'UCD නිල මොඩියුල ලැයිස්තුව සමඟ සසඳා ඇත ({date} ලබාගත්)']);
  add('ar', ['{code} غير موجود في قائمة مقررات {subject} في UCD — ربما خطأ في الكتابة؟', 'هل تقصد:', 'التغيير إلى {code}', 'تمت المقارنة بقائمة المقررات الرسمية في UCD (جُلبت في {date})']);
  add('he', ['{code} לא מופיע ברשימת הקורסים של {subject} ב-UCD — אולי שגיאת הקלדה?', 'אולי התכוונת ל:', 'לשנות ל-{code}', 'נבדק מול רשימת הקורסים הרשמית של UCD (נטענה ב-{date})']);
  add('fa', ['{code} در فهرست درس‌های {subject} دانشگاه UCD نیست — شاید اشتباه تایپی باشد؟', 'منظورتان این است:', 'تغییر به {code}', 'با فهرست رسمی درس‌های UCD مقایسه شد (دریافت‌شده در {date})']);
  add('ur', ['{code} UCD کی {subject} ماڈیول فہرست میں نہیں ہے — شاید ٹائپ کرنے میں غلطی ہوئی؟', 'کیا آپ کا مطلب تھا:', '{code} میں بدلیں', 'UCD کی سرکاری ماڈیول فہرست سے ملایا گیا ({date} کو حاصل کی گئی)']);

  /* ======================= 欧洲 ======================= */
  add('en', ['{code} isn’t in UCD’s list of {subject} modules — maybe a typo?', 'Did you mean:', 'Change to {code}', 'Checked against UCD’s official module list (fetched {date})']);
  add('fr', ['{code} ne figure pas dans la liste des modules {subject} de l’UCD — faute de frappe ?', 'Vouliez-vous dire :', 'Remplacer par {code}', 'Vérifié avec la liste officielle des modules de l’UCD (récupérée le {date})']);
  add('de', ['{code} steht nicht in der UCD-Modulliste für {subject} – vielleicht ein Tippfehler?', 'Meinten Sie:', 'In {code} ändern', 'Abgeglichen mit der offiziellen Modulliste der UCD (abgerufen am {date})']);
  add('es', ['{code} no aparece en la lista de módulos de {subject} de la UCD; ¿quizá un error al escribir?', 'Quizá quisiste decir:', 'Cambiar a {code}', 'Comparado con la lista oficial de módulos de la UCD (obtenida el {date})']);
  add('it', ['{code} non è nell’elenco dei moduli {subject} dell’UCD: forse un errore di battitura?', 'Forse intendevi:', 'Cambia in {code}', 'Confrontato con l’elenco ufficiale dei moduli dell’UCD (scaricato il {date})']);
  add('pt', ['{code} não está na lista de módulos {subject} da UCD — talvez um erro de digitação?', 'Você quis dizer:', 'Mudar para {code}', 'Comparado com a lista oficial de módulos da UCD (obtida em {date})']);
  add('nl', ['{code} staat niet in de lijst met {subject}-modules van UCD — misschien een typfout?', 'Bedoelde je:', 'Wijzigen in {code}', 'Vergeleken met de officiële modulelijst van UCD (opgehaald op {date})']);
  add('sv', ['{code} finns inte i UCD:s lista över {subject}-moduler – kanske ett skrivfel?', 'Menade du:', 'Ändra till {code}', 'Jämfört med UCD:s officiella modullista (hämtad {date})']);
  add('da', ['{code} står ikke på UCD’s liste over {subject}-moduler – måske en tastefejl?', 'Mente du:', 'Ret til {code}', 'Sammenlignet med UCD’s officielle moduliste (hentet {date})']);
  add('nb', ['{code} står ikke på UCDs liste over {subject}-emner – kanskje en skrivefeil?', 'Mente du:', 'Endre til {code}', 'Sjekket mot UCDs offisielle emneliste (hentet {date})']);
  add('fi', ['{code} ei ole UCD:n {subject}-opintojaksojen luettelossa – ehkä kirjoitusvirhe?', 'Tarkoititko:', 'Vaihda: {code}', 'Verrattu UCD:n viralliseen opintojaksoluetteloon (haettu {date})']);
  add('pl', ['{code} nie ma na liście modułów {subject} UCD — może literówka?', 'Czy chodziło o:', 'Zmień na {code}', 'Porównano z oficjalną listą modułów UCD (pobraną {date})']);
  add('cs', ['{code} není v seznamu modulů {subject} na UCD – možná překlep?', 'Mysleli jste:', 'Změnit na {code}', 'Porovnáno s oficiálním seznamem modulů UCD (staženo {date})']);
  add('sk', ['{code} nie je v zozname modulov {subject} na UCD – možno preklep?', 'Mysleli ste:', 'Zmeniť na {code}', 'Porovnané s oficiálnym zoznamom modulov UCD (stiahnuté {date})']);
  add('hu', ['A(z) {code} nem szerepel az UCD {subject} moduljainak listájában – talán elgépelés?', 'Erre gondolt:', 'Csere erre: {code}', 'Az UCD hivatalos modullistájával összevetve (letöltve: {date})']);
  add('ro', ['{code} nu apare în lista modulelor {subject} de la UCD — poate o greșeală de tastare?', 'Ați vrut să spuneți:', 'Schimbă în {code}', 'Verificat cu lista oficială de module a UCD (preluată pe {date})']);
  add('ru', ['{code} нет в списке модулей {subject} UCD — возможно, опечатка?', 'Возможно, вы имели в виду:', 'Заменить на {code}', 'Сверено с официальным списком модулей UCD (загружен {date})']);
  add('uk', ['{code} немає в списку модулів {subject} UCD — можливо, помилка в написанні?', 'Можливо, ви мали на увазі:', 'Замінити на {code}', 'Звірено з офіційним списком модулів UCD (завантажено {date})']);
  add('bg', ['{code} не е в списъка с модули {subject} на UCD — може би е грешка при писане?', 'Може би имахте предвид:', 'Смени на {code}', 'Сверено с официалния списък с модули на UCD (изтеглен на {date})']);
  add('hr', ['{code} nije na UCD-ovu popisu {subject} modula — možda pogreška pri tipkanju?', 'Jeste li mislili:', 'Promijeni u {code}', 'Uspoređeno sa službenim UCD-ovim popisom modula (preuzeto {date})']);
  add('el', ['Το {code} δεν υπάρχει στη λίστα μαθημάτων {subject} του UCD — μήπως είναι τυπογραφικό λάθος;', 'Μήπως εννοείτε:', 'Αλλαγή σε {code}', 'Ελέγχθηκε με τον επίσημο κατάλογο μαθημάτων του UCD (λήψη {date})']);
  add('tr', ['{code}, UCD’nin {subject} modül listesinde yok — yazım hatası olabilir mi?', 'Bunu mu demek istediniz:', '{code} olarak değiştir', 'UCD’nin resmî modül listesiyle karşılaştırıldı ({date} tarihinde alındı)']);
})();
