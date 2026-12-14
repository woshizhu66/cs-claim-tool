/* 公共假日不能添加工作、周末只能添加监考（app.js 的 offDay / offText，quick.js 也用）的文字，off. 开头的词条。
 * 每种语言一段，直接并进各语言的词典；要排在所有语言文件之后、app.js 之前。缺的词条和其他文字一样退回英文。
 * 假日的名字（St Patrick's Day、Good Friday…）照 ucd.js 用英文。
 *
 * holiday  点了公共假日、或者表单里的日期是公共假日时的提示（{date} 日期，{name} 假日名字）。假日什么工作都不能加
 * weekend  表单里的日期是周六、周日，类型却不是监考时的提示（{type} 周末能加的类型，就是 Invigilation）
 * skipped  重复加的时候跳过了几次（碰上公共假日，监考以外的还有周末），{n} 次数
 * none     周视图里公共假日那一天「+ 添加」的位置换成这句
 * only     周末「+ 添加」后面、读屏的日期说明里注明「仅限 {type}」
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const KEYS = ['holiday', 'weekend', 'skipped', 'none', 'only'];
  const add = (code, words) => {
    if (!dicts[code]) return;
    KEYS.forEach((k, i) => { dicts[code][`off.${k}`] = words[i]; });
  };

  /* 顺序同 KEYS */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['{date} 是公众假日（{name}），不能添加工作', '{date} 是周末，只能添加 {type}', '跳过了 {n} 个周末或公众假日', '不能添加工作', '仅限 {type}']);
  add('zh-TW', ['{date} 是國定假日（{name}），不能新增工作', '{date} 是週末，只能新增 {type}', '略過了 {n} 個週末或國定假日', '不能新增工作', '僅限 {type}']);
  add('ja', ['{date} は祝日（{name}）のため、仕事を追加できません', '{date} は週末のため、追加できるのは {type} だけです', '週末・祝日の {n} 日分をスキップしました', '仕事を追加できません', '{type} のみ']);
  add('ko', ['{date}은(는) 공휴일({name})이라 근무를 추가할 수 없습니다', '{date}은(는) 주말이라 {type}만 추가할 수 있습니다', '주말·공휴일 {n}일을 건너뛰었습니다', '근무를 추가할 수 없음', '{type}만']);
  add('vi', ['{date} là ngày lễ ({name}) nên không thể thêm công việc', '{date} là cuối tuần nên chỉ có thể thêm {type}', 'Đã bỏ qua {n} ngày cuối tuần hoặc ngày lễ', 'Không thể thêm công việc', 'Chỉ {type}']);
  add('th', ['{date} เป็นวันหยุดนักขัตฤกษ์ ({name}) จึงเพิ่มงานไม่ได้', '{date} เป็นวันหยุดสุดสัปดาห์ เพิ่มได้เฉพาะ {type}', 'ข้ามวันหยุดสุดสัปดาห์หรือวันหยุดนักขัตฤกษ์ {n} วัน', 'เพิ่มงานไม่ได้', 'เฉพาะ {type}']);
  add('id', ['{date} adalah hari libur ({name}), jadi pekerjaan tidak bisa ditambahkan', '{date} adalah akhir pekan, jadi hanya {type} yang bisa ditambahkan', '{n} tanggal akhir pekan atau hari libur dilewati', 'Tidak bisa menambah pekerjaan', 'Hanya {type}']);
  add('ms', ['{date} ialah cuti umum ({name}), jadi kerja tidak boleh ditambah', '{date} ialah hujung minggu, jadi hanya {type} boleh ditambah', '{n} tarikh hujung minggu atau cuti umum dilangkau', 'Kerja tidak boleh ditambah', 'Hanya {type}']);
  add('fil', ['Holiday ang {date} ({name}), kaya hindi puwedeng magdagdag ng trabaho', 'Weekend ang {date}, kaya {type} lang ang puwedeng idagdag', 'Nilaktawan ang {n} petsang weekend o holiday', 'Hindi puwedeng magdagdag ng trabaho', '{type} lang']);
  add('hi', ['{date} सार्वजनिक अवकाश ({name}) है, इसलिए काम नहीं जोड़ा जा सकता', '{date} सप्ताहांत है, इसलिए केवल {type} जोड़ा जा सकता है', 'सप्ताहांत या सार्वजनिक अवकाश की {n} तारीखें छोड़ी गईं', 'काम नहीं जोड़ा जा सकता', 'केवल {type}']);
  add('bn', ['{date} সরকারি ছুটির দিন ({name}), তাই কাজ যোগ করা যাবে না', '{date} সপ্তাহান্ত, তাই শুধু {type} যোগ করা যাবে', 'সপ্তাহান্ত বা সরকারি ছুটির {n}টি তারিখ বাদ দেওয়া হয়েছে', 'কাজ যোগ করা যাবে না', 'শুধু {type}']);
  add('ta', ['{date} பொது விடுமுறை ({name}), அதனால் வேலையைச் சேர்க்க முடியாது', '{date} வார இறுதி, அதனால் {type} மட்டுமே சேர்க்க முடியும்', 'வார இறுதி அல்லது பொது விடுமுறையான {n} தேதிகள் தவிர்க்கப்பட்டன', 'வேலையைச் சேர்க்க முடியாது', '{type} மட்டும்']);
  add('si', ['{date} රජයේ නිවාඩු දිනයකි ({name}), එබැවින් වැඩ එක් කළ නොහැක', '{date} සති අන්තයයි, එබැවින් එක් කළ හැක්කේ {type} පමණි', 'සති අන්ත හෝ රජයේ නිවාඩු දින {n}ක් මඟ හරින ලදී', 'වැඩ එක් කළ නොහැක', '{type} පමණි']);
  add('ar', ['{date} عطلة رسمية ({name})، لذا لا يمكن إضافة عمل', '{date} عطلة نهاية الأسبوع، لذا يمكن إضافة {type} فقط', 'تواريخ عطلة نهاية الأسبوع أو العطل الرسمية التي تم تخطيها: {n}', 'لا يمكن إضافة عمل', '{type} فقط']);
  add('he', ['{date} הוא חג רשמי ({name}), לכן אי אפשר להוסיף עבודה', '{date} הוא סוף שבוע, לכן אפשר להוסיף רק {type}', 'תאריכים של סוף שבוע או חג שדולגו: {n}', 'אי אפשר להוסיף עבודה', 'רק {type}']);
  add('fa', ['{date} تعطیل رسمی است ({name})، برای همین نمی‌توان کار اضافه کرد', '{date} آخر هفته است، برای همین فقط می‌توان {type} اضافه کرد', 'تاریخ‌های آخر هفته یا تعطیل رسمی که رد شدند: {n}', 'نمی‌توان کار اضافه کرد', 'فقط {type}']);
  add('ur', ['{date} سرکاری چھٹی ({name}) ہے، اس لیے کام شامل نہیں کیا جا سکتا', '{date} ہفتہ وار چھٹی ہے، اس لیے صرف {type} شامل کیا جا سکتا ہے', 'ہفتہ وار یا سرکاری چھٹی کی چھوڑی گئی تاریخیں: {n}', 'کام شامل نہیں کیا جا سکتا', 'صرف {type}']);

  /* ======================= 欧洲 ======================= */
  add('en', ['{date} is a holiday ({name}), so work can’t be added', '{date} is a weekend, so only {type} can be added',
    { one: '{n} weekend or holiday date skipped', other: '{n} weekend or holiday dates skipped' }, 'No work can be added', '{type} only']);
  add('fr', ['{date} est un jour férié ({name}) : impossible d’ajouter du travail', '{date} tombe un week-end : seul {type} peut être ajouté', 'Dates de week-end ou fériées ignorées : {n}', 'Impossible d’ajouter du travail', '{type} uniquement']);
  add('de', ['{date} ist ein Feiertag ({name}), daher kann keine Arbeit hinzugefügt werden', '{date} liegt am Wochenende, daher kann nur {type} hinzugefügt werden', 'Übersprungene Wochenend- oder Feiertage: {n}', 'Keine Arbeit möglich', 'Nur {type}']);
  add('es', ['{date} es festivo ({name}), así que no se puede añadir trabajo', '{date} es fin de semana, así que solo se puede añadir {type}', 'Fechas de fin de semana o festivos omitidas: {n}', 'No se puede añadir trabajo', 'Solo {type}']);
  add('it', ['{date} è un giorno festivo ({name}), quindi non si può aggiungere lavoro', '{date} è nel fine settimana, quindi si può aggiungere solo {type}', 'Date nel fine settimana o festive saltate: {n}', 'Non si può aggiungere lavoro', 'Solo {type}']);
  add('pt', ['{date} é feriado ({name}), por isso não é possível adicionar trabalho', '{date} é fim de semana, por isso só é possível adicionar {type}', 'Datas de fim de semana ou feriado ignoradas: {n}', 'Não é possível adicionar trabalho', 'Só {type}']);
  add('nl', ['{date} is een feestdag ({name}), dus je kunt geen werk toevoegen', '{date} valt in het weekend, dus je kunt alleen {type} toevoegen', 'Overgeslagen weekend- of feestdagen: {n}', 'Geen werk toe te voegen', 'Alleen {type}']);
  add('sv', ['{date} är en helgdag ({name}), så du kan inte lägga till arbete', '{date} är en helg, så du kan bara lägga till {type}', 'Överhoppade helg- eller helgdagsdatum: {n}', 'Kan inte lägga till arbete', 'Bara {type}']);
  add('da', ['{date} er en helligdag ({name}), så du kan ikke tilføje arbejde', '{date} er i weekenden, så du kan kun tilføje {type}', 'Oversprungne weekend- eller helligdage: {n}', 'Kan ikke tilføje arbejde', 'Kun {type}']);
  add('nb', ['{date} er en helligdag ({name}), så du kan ikke legge til arbeid', '{date} er i helgen, så du kan bare legge til {type}', 'Hoppet over helge- eller helligdager: {n}', 'Kan ikke legge til arbeid', 'Bare {type}']);
  add('fi', ['{date} on pyhäpäivä ({name}), joten työtä ei voi lisätä', '{date} on viikonloppua, joten vain {type} voidaan lisätä', 'Ohitetut viikonloppu- tai pyhäpäivät: {n}', 'Työtä ei voi lisätä', 'Vain {type}']);
  add('pl', ['{date} to dzień ustawowo wolny ({name}), więc nie można dodać pracy', '{date} to weekend, więc można dodać tylko {type}', 'Pominięte daty weekendowe lub świąteczne: {n}', 'Nie można dodać pracy', 'Tylko {type}']);
  add('cs', ['{date} je svátek ({name}), proto nelze přidat práci', '{date} je víkend, proto lze přidat jen {type}', 'Přeskočená data o víkendu nebo svátku: {n}', 'Nelze přidat práci', 'Jen {type}']);
  add('sk', ['{date} je sviatok ({name}), preto nemožno pridať prácu', '{date} je víkend, preto možno pridať len {type}', 'Preskočené dátumy cez víkend alebo sviatok: {n}', 'Nemožno pridať prácu', 'Len {type}']);
  add('hu', ['{date} munkaszüneti nap ({name}), ezért nem adható hozzá munka', '{date} hétvége, ezért csak {type} adható hozzá', 'Kihagyott hétvégi vagy ünnepnapok: {n}', 'Nem adható hozzá munka', 'Csak {type}']);
  add('ro', ['{date} este zi liberă legală ({name}), deci nu se poate adăuga muncă', '{date} este în weekend, deci se poate adăuga doar {type}', 'Date de weekend sau sărbători omise: {n}', 'Nu se poate adăuga muncă', 'Doar {type}']);
  add('ru', ['{date} — праздничный день ({name}), поэтому работу добавить нельзя', '{date} — выходной, поэтому можно добавить только {type}', 'Пропущено дат (выходные и праздники): {n}', 'Работу добавить нельзя', 'Только {type}']);
  add('uk', ['{date} — святковий день ({name}), тому роботу додати не можна', '{date} — вихідний, тому можна додати лише {type}', 'Пропущено дат (вихідні та свята): {n}', 'Роботу додати не можна', 'Лише {type}']);
  add('bg', ['{date} е официален празник ({name}), затова не може да се добави работа', '{date} е почивен ден, затова може да се добави само {type}', 'Пропуснати дати (почивни и празнични дни): {n}', 'Не може да се добави работа', 'Само {type}']);
  add('hr', ['{date} je praznik ({name}), pa se ne može dodati posao', '{date} je vikend, pa se može dodati samo {type}', 'Preskočeni datumi vikenda ili praznika: {n}', 'Ne može se dodati posao', 'Samo {type}']);
  add('el', ['{date} είναι αργία ({name}), οπότε δεν μπορεί να προστεθεί εργασία', '{date} είναι Σαββατοκύριακο, οπότε μπορεί να προστεθεί μόνο {type}', 'Ημερομηνίες Σαββατοκύριακου ή αργίας που παραλείφθηκαν: {n}', 'Δεν μπορεί να προστεθεί εργασία', 'Μόνο {type}']);
  add('tr', ['{date} resmî tatil ({name}), bu yüzden iş eklenemez', '{date} hafta sonu, bu yüzden yalnızca {type} eklenebilir', 'Atlanan hafta sonu veya tatil tarihleri: {n}', 'İş eklenemez', 'Yalnızca {type}']);
})();
