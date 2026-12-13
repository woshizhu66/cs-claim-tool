/* 添加工作弹窗里「重复」和「时间重叠」的界面文字。
 * 每种语言一段，直接并进各语言的词典（键名已带 rep. / err. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。
 *
 * rep.label     「重复」下拉框的标题            rep.required  新增 Demonstration 时显示的「必填」
 * rep.choose    还没选时的占位                  rep.none / weekly / everyN（{n} = 2–4）/ monthly  各个选项
 * rep.count     「重复次数」那一格的标题        rep.pre + 数字 + rep.times  例如「之后再加 [3] 次」
 * rep.last      最后一次的日期                  err.repeat / err.repeatCount  没选重复、没填次数
 * err.overlap   和别的工作时间重叠（{date} {time} {type}）
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, w) => {
    if (!dicts[code]) return;
    const [label, required, choose, none, weekly, everyN, monthly, count, pre, times, last, errRepeat, errCount, errOverlap] = w;
    Object.assign(dicts[code], {
      'rep.label': label, 'rep.required': required, 'rep.choose': choose, 'rep.none': none,
      'rep.weekly': weekly, 'rep.everyN': everyN, 'rep.monthly': monthly,
      'rep.count': count, 'rep.pre': pre, 'rep.times': times, 'rep.last': last,
      'err.repeat': errRepeat, 'err.repeatCount': errCount, 'err.overlap': errOverlap,
    });
  };

  /* 顺序：label, required, choose, none, weekly, everyN, monthly, count, pre, times, last,
   *       err.repeat, err.repeatCount, err.overlap */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['重复', '必填', '请选择…', '不重复', '每周', '每 {n} 周', '每月（同一天）', '重复次数', '之后再加', '次', '最后一次：{date}',
    '请选择这项工作是否重复', '请填写之后再加几次', '和 {date} {time} 的 {type} 时间重叠，请调整时间']);
  add('zh-TW', ['重複', '必填', '請選擇…', '不重複', '每週', '每 {n} 週', '每月（同一天）', '重複次數', '之後再加', '次', '最後一次：{date}',
    '請選擇這項工作是否重複', '請填寫之後再加幾次', '和 {date} {time} 的 {type} 時間重疊，請調整時間']);
  add('ja', ['繰り返し', '必須', '選択してください', '繰り返さない', '毎週', '{n} 週間ごと', '毎月（同じ日）', '繰り返し回数', 'さらに', '回', '最終回：{date}',
    'この勤務を繰り返すかどうか選択してください', '追加する回数を入力してください', '{date} {time} の {type} と時間が重なっています。時間を変更してください']);
  add('ko', ['반복', '필수', '선택하세요', '반복 안 함', '매주', '{n}주마다', '매월(같은 날)', '반복 횟수', '이후', '회 더', '마지막: {date}',
    '이 근무의 반복 여부를 선택하세요', '몇 회 더 추가할지 입력하세요', '{date} {time} {type}와(과) 시간이 겹칩니다. 시간을 조정하세요']);
  add('vi', ['Lặp lại', 'bắt buộc', 'Chọn…', 'Không lặp lại', 'Hằng tuần', 'Mỗi {n} tuần', 'Hằng tháng (cùng ngày)', 'Số lần lặp', 'thêm', 'lần', 'Lần cuối: {date}',
    'Hãy chọn công việc này có lặp lại không', 'Hãy nhập số lần lặp thêm', 'Trùng giờ với {type} ngày {date}, {time}. Hãy đổi giờ.']);
  add('th', ['ทำซ้ำ', 'จำเป็น', 'เลือก…', 'ไม่ทำซ้ำ', 'ทุกสัปดาห์', 'ทุก {n} สัปดาห์', 'ทุกเดือน (วันที่เดียวกัน)', 'จำนวนครั้งที่ทำซ้ำ', 'เพิ่มอีก', 'ครั้ง', 'ครั้งสุดท้าย: {date}',
    'เลือกว่างานนี้ทำซ้ำหรือไม่', 'กรอกจำนวนครั้งที่จะเพิ่ม', 'เวลาซ้อนกับ {type} วันที่ {date} {time} โปรดปรับเวลา']);
  add('id', ['Ulangi', 'wajib', 'Pilih…', 'Tidak berulang', 'Setiap minggu', 'Setiap {n} minggu', 'Setiap bulan (tanggal sama)', 'Jumlah pengulangan', 'tambah', 'kali lagi', 'Terakhir: {date}',
    'Pilih apakah pekerjaan ini berulang', 'Isi berapa kali lagi', 'Bentrok dengan {type} pada {date}, {time}. Ubah waktunya.']);
  add('ms', ['Ulang', 'wajib', 'Pilih…', 'Tidak berulang', 'Setiap minggu', 'Setiap {n} minggu', 'Setiap bulan (tarikh sama)', 'Bilangan ulangan', 'tambah', 'kali lagi', 'Terakhir: {date}',
    'Pilih sama ada kerja ini berulang', 'Isi berapa kali lagi', 'Bertindih dengan {type} pada {date}, {time}. Tukar masanya.']);
  add('fil', ['Ulitin', 'kailangan', 'Pumili…', 'Hindi inuulit', 'Bawat linggo', 'Bawat {n} linggo', 'Bawat buwan (parehong petsa)', 'Ilang ulit', 'magdagdag ng', 'pa', 'Huli: {date}',
    'Piliin kung inuulit ang trabahong ito', 'Ilagay kung ilang ulit pa', 'Sumasabay sa {type} noong {date}, {time}. Baguhin ang oras.']);
  add('hi', ['दोहराएँ', 'ज़रूरी', 'चुनें…', 'नहीं दोहराना', 'हर हफ़्ते', 'हर {n} हफ़्ते', 'हर महीने (उसी तारीख़)', 'कितनी बार', 'और', 'बार', 'आख़िरी: {date}',
    'चुनें कि यह काम दोहराया जाएगा या नहीं', 'लिखें कि कितनी बार और जोड़ना है', '{date}, {time} के {type} से समय टकरा रहा है। समय बदलें।']);
  add('bn', ['পুনরাবৃত্তি', 'আবশ্যক', 'বেছে নিন…', 'পুনরাবৃত্তি নেই', 'প্রতি সপ্তাহে', 'প্রতি {n} সপ্তাহে', 'প্রতি মাসে (একই তারিখে)', 'কতবার', 'আরও', 'বার', 'শেষবার: {date}',
    'এই কাজটি পুনরাবৃত্ত হবে কি না বেছে নিন', 'আর কতবার যোগ হবে লিখুন', '{date}, {time}-এর {type}-এর সঙ্গে সময় মিলে যাচ্ছে। সময় বদলান।']);
  add('ta', ['மீண்டும் செய்', 'கட்டாயம்', 'தேர்ந்தெடுக்கவும்…', 'மீண்டும் இல்லை', 'ஒவ்வொரு வாரமும்', 'ஒவ்வொரு {n} வாரமும்', 'ஒவ்வொரு மாதமும் (அதே தேதி)', 'எத்தனை முறை', 'மேலும்', 'முறை', 'கடைசி: {date}',
    'இந்த வேலை மீண்டும் வருமா என்பதைத் தேர்ந்தெடுக்கவும்', 'இன்னும் எத்தனை முறை என்பதை உள்ளிடவும்', '{date}, {time} {type} உடன் நேரம் மோதுகிறது. நேரத்தை மாற்றவும்.']);
  add('si', ['නැවත කිරීම', 'අනිවාර්යයි', 'තෝරන්න…', 'නැවත නොකෙරේ', 'සෑම සතියකම', 'සති {n}කට වරක්', 'සෑම මසකම (එකම දිනයේ)', 'වාර ගණන', 'තවත්', 'වරක්', 'අවසාන වරට: {date}',
    'මෙම රැකියාව නැවත සිදු වේද යන්න තෝරන්න', 'තව කී වතාවක් දැයි ඇතුළත් කරන්න', '{date}, {time} {type} සමඟ කාලය ගැටේ. කාලය වෙනස් කරන්න.']);
  add('ar', ['التكرار', 'مطلوب', 'اختر…', 'بدون تكرار', 'كل أسبوع', { two: 'كل أسبوعين', few: 'كل {n} أسابيع', other: 'كل {n} أسبوع' },
    'كل شهر (نفس التاريخ)', 'عدد مرات التكرار', 'إضافة', 'مرات أخرى', 'آخر مرة: {date}',
    'اختر ما إذا كان هذا العمل يتكرر', 'أدخل عدد المرات الإضافية', 'يتداخل مع {type} في {date}، {time}. غيّر الوقت.']);
  add('he', ['חזרה', 'חובה', 'בחירה…', 'ללא חזרה', 'כל שבוע', { two: 'כל שבועיים', other: 'כל {n} שבועות' },
    'כל חודש (באותו תאריך)', 'מספר חזרות', 'עוד', 'פעמים', 'אחרונה: {date}',
    'יש לבחור אם העבודה הזו חוזרת', 'יש להזין כמה פעמים נוספות', 'חופף ל־{type} ב־{date}, {time}. יש לשנות את השעה.']);
  add('fa', ['تکرار', 'الزامی', 'انتخاب کنید…', 'بدون تکرار', 'هر هفته', 'هر {n} هفته', 'هر ماه (همان تاریخ)', 'تعداد تکرار', 'افزودن', 'بار دیگر', 'آخرین بار: {date}',
    'انتخاب کنید این کار تکرار می‌شود یا نه', 'تعداد دفعات بیشتر را وارد کنید', 'با {type} در {date}، {time} هم‌پوشانی دارد. زمان را تغییر دهید.']);
  add('ur', ['دہرائیں', 'لازمی', 'منتخب کریں…', 'نہ دہرائیں', 'ہر ہفتے', 'ہر {n} ہفتے', 'ہر مہینے (اسی تاریخ)', 'کتنی بار', 'مزید', 'بار', 'آخری بار: {date}',
    'منتخب کریں کہ یہ کام دہرایا جائے گا یا نہیں', 'لکھیں کہ مزید کتنی بار', '{date}، {time} کے {type} سے وقت ٹکرا رہا ہے۔ وقت بدلیں۔']);

  /* ======================= 欧洲 ======================= */
  add('en', ['Repeat', 'required', 'Choose…', "Doesn't repeat", 'Every week', 'Every {n} weeks', 'Every month (same date)', 'Number of repeats', 'Add', 'more', 'Last one: {date}',
    'Choose whether this work repeats', 'Enter how many more times it repeats', 'Overlaps with {type} on {date}, {time}. Change the time.']);
  add('fr', ['Répétition', 'obligatoire', 'Choisir…', 'Ne se répète pas', 'Chaque semaine', 'Toutes les {n} semaines', 'Chaque mois (même date)', 'Nombre de répétitions', 'encore', 'fois', 'Dernière : {date}',
    'Indiquez si cette tâche se répète', 'Indiquez combien de fois encore', 'Chevauche {type} le {date}, {time}. Modifiez l’horaire.']);
  add('de', ['Wiederholen', 'Pflichtfeld', 'Bitte wählen…', 'Keine Wiederholung', 'Jede Woche', 'Alle {n} Wochen', 'Jeden Monat (gleicher Tag)', 'Anzahl Wiederholungen', 'noch', 'Mal', 'Letzter Termin: {date}',
    'Bitte angeben, ob sich diese Tätigkeit wiederholt', 'Bitte angeben, wie oft noch', 'Überschneidet sich mit {type} am {date}, {time}. Bitte die Zeit ändern.']);
  add('es', ['Repetir', 'obligatorio', 'Elige…', 'No se repite', 'Cada semana', 'Cada {n} semanas', 'Cada mes (mismo día)', 'Repeticiones', 'otras', 'veces', 'Última: {date}',
    'Indica si este trabajo se repite', 'Indica cuántas veces más', 'Se solapa con {type} el {date}, {time}. Cambia la hora.']);
  add('it', ['Ripeti', 'obbligatorio', 'Scegli…', 'Non si ripete', 'Ogni settimana', 'Ogni {n} settimane', 'Ogni mese (stessa data)', 'Ripetizioni', 'altre', 'volte', 'Ultima: {date}',
    'Indica se questo lavoro si ripete', 'Indica quante altre volte', 'Si sovrappone a {type} il {date}, {time}. Cambia l’orario.']);
  add('pt', ['Repetir', 'obrigatório', 'Escolha…', 'Não se repete', 'Todas as semanas', 'A cada {n} semanas', 'Todos os meses (mesmo dia)', 'Repetições', 'mais', 'vezes', 'Última: {date}',
    'Indique se este trabalho se repete', 'Indique quantas vezes mais', 'Sobrepõe-se a {type} em {date}, {time}. Altere a hora.']);
  add('nl', ['Herhalen', 'verplicht', 'Kies…', 'Niet herhalen', 'Elke week', 'Elke {n} weken', 'Elke maand (zelfde datum)', 'Aantal herhalingen', 'nog', 'keer', 'Laatste: {date}',
    'Kies of dit werk zich herhaalt', 'Vul in hoe vaak nog', 'Overlapt met {type} op {date}, {time}. Pas de tijd aan.']);
  add('sv', ['Upprepa', 'obligatoriskt', 'Välj…', 'Upprepas inte', 'Varje vecka', 'Med {n} veckors mellanrum', 'Varje månad (samma datum)', 'Antal upprepningar', 'ytterligare', 'gånger', 'Sista: {date}',
    'Välj om arbetet upprepas', 'Ange hur många gånger till', 'Krockar med {type} {date}, {time}. Ändra tiden.']);
  add('da', ['Gentag', 'påkrævet', 'Vælg…', 'Gentages ikke', 'Hver uge', 'Hver {n}. uge', 'Hver måned (samme dato)', 'Antal gentagelser', 'yderligere', 'gange', 'Sidste: {date}',
    'Vælg, om arbejdet gentages', 'Angiv, hvor mange gange mere', 'Overlapper med {type} {date}, {time}. Ret tidspunktet.']);
  add('nb', ['Gjenta', 'påkrevd', 'Velg…', 'Gjentas ikke', 'Hver uke', 'Hver {n}. uke', 'Hver måned (samme dato)', 'Antall gjentakelser', 'ytterligere', 'ganger', 'Siste: {date}',
    'Velg om arbeidet gjentas', 'Skriv inn hvor mange ganger til', 'Overlapper med {type} {date}, {time}. Endre tidspunktet.']);
  add('fi', ['Toisto', 'pakollinen', 'Valitse…', 'Ei toistu', 'Joka viikko', '{n} viikon välein', 'Joka kuukausi (sama päivä)', 'Toistokerrat', 'vielä', 'kertaa', 'Viimeinen: {date}',
    'Valitse, toistuuko tämä työ', 'Kirjoita, montako kertaa vielä', 'Menee päällekkäin: {type} {date}, {time}. Muuta aikaa.']);
  add('pl', ['Powtarzanie', 'wymagane', 'Wybierz…', 'Nie powtarza się', 'Co tydzień', 'Co {n} tygodnie', 'Co miesiąc (ten sam dzień)', 'Liczba powtórzeń', 'jeszcze', 'razy', 'Ostatni raz: {date}',
    'Wybierz, czy ta praca się powtarza', 'Podaj, ile razy jeszcze', 'Nakłada się na {type} w dniu {date}, {time}. Zmień godzinę.']);
  add('cs', ['Opakování', 'povinné', 'Vyberte…', 'Neopakuje se', 'Každý týden', 'Každé {n} týdny', 'Každý měsíc (stejné datum)', 'Počet opakování', 'ještě', 'krát', 'Naposledy: {date}',
    'Vyberte, zda se tato práce opakuje', 'Zadejte, kolikrát ještě', 'Překrývá se s {type} {date}, {time}. Změňte čas.']);
  add('sk', ['Opakovanie', 'povinné', 'Vyberte…', 'Neopakuje sa', 'Každý týždeň', 'Každé {n} týždne', 'Každý mesiac (rovnaký dátum)', 'Počet opakovaní', 'ešte', 'krát', 'Naposledy: {date}',
    'Vyberte, či sa táto práca opakuje', 'Zadajte, koľkokrát ešte', 'Prekrýva sa s {type} {date}, {time}. Zmeňte čas.']);
  add('hu', ['Ismétlés', 'kötelező', 'Válasszon…', 'Nem ismétlődik', 'Minden héten', '{n} hetente', 'Minden hónapban (ugyanazon a napon)', 'Ismétlések száma', 'még', 'alkalommal', 'Utolsó: {date}',
    'Válassza ki, ismétlődik-e ez a munka', 'Adja meg, hányszor még', 'Ütközik ezzel: {type}, {date}, {time}. Módosítsa az időt.']);
  add('ro', ['Repetare', 'obligatoriu', 'Alegeți…', 'Nu se repetă', 'În fiecare săptămână', 'La fiecare {n} săptămâni', 'În fiecare lună (aceeași dată)', 'Număr de repetări', 'încă', 'ori', 'Ultima: {date}',
    'Alegeți dacă această activitate se repetă', 'Introduceți de câte ori încă', 'Se suprapune cu {type} pe {date}, {time}. Modificați ora.']);
  add('ru', ['Повтор', 'обязательно', 'Выберите…', 'Не повторять', 'Каждую неделю', 'Каждые {n} недели', 'Каждый месяц (в тот же день)', 'Сколько повторов', 'ещё', 'раз', 'Последний раз: {date}',
    'Выберите, повторяется ли эта работа', 'Укажите, сколько раз ещё', 'Пересекается с {type} {date}, {time}. Измените время.']);
  add('uk', ['Повторення', 'обов’язково', 'Виберіть…', 'Не повторювати', 'Щотижня', 'Кожні {n} тижні', 'Щомісяця (того ж дня)', 'Скільки повторів', 'ще', 'раз', 'Останній раз: {date}',
    'Виберіть, чи повторюється ця робота', 'Вкажіть, скільки разів ще', 'Перетинається з {type} {date}, {time}. Змініть час.']);
  add('bg', ['Повторение', 'задължително', 'Изберете…', 'Без повторение', 'Всяка седмица', 'На всеки {n} седмици', 'Всеки месец (същата дата)', 'Брой повторения', 'още', 'пъти', 'Последно: {date}',
    'Изберете дали тази работа се повтаря', 'Въведете колко пъти още', 'Припокрива се с {type} на {date}, {time}. Променете часа.']);
  add('hr', ['Ponavljanje', 'obavezno', 'Odaberite…', 'Ne ponavlja se', 'Svaki tjedan', 'Svaka {n} tjedna', 'Svaki mjesec (isti datum)', 'Broj ponavljanja', 'još', 'puta', 'Zadnji put: {date}',
    'Odaberite ponavlja li se ovaj posao', 'Unesite koliko puta još', 'Preklapa se s {type} {date}, {time}. Promijenite vrijeme.']);
  add('el', ['Επανάληψη', 'υποχρεωτικό', 'Επιλέξτε…', 'Χωρίς επανάληψη', 'Κάθε εβδομάδα', 'Κάθε {n} εβδομάδες', 'Κάθε μήνα (ίδια ημερομηνία)', 'Αριθμός επαναλήψεων', 'ακόμη', 'φορές', 'Τελευταία: {date}',
    'Επιλέξτε αν επαναλαμβάνεται αυτή η εργασία', 'Συμπληρώστε πόσες φορές ακόμη', 'Επικαλύπτεται με {type} στις {date}, {time}. Αλλάξτε την ώρα.']);
  add('tr', ['Tekrar', 'zorunlu', 'Seçin…', 'Tekrarlanmaz', 'Her hafta', '{n} haftada bir', 'Her ay (aynı gün)', 'Tekrar sayısı', 'ek', 'kez', 'Son: {date}',
    'Bu işin tekrarlanıp tekrarlanmadığını seçin', 'Kaç kez daha olacağını girin', '{date}, {time} saatindeki {type} ile çakışıyor. Saati değiştirin.']);
})();
