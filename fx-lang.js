/* 货币与汇率换算（fx.js）的界面文字。
 * 每种语言一段，加载时并进各语言的词典（键名前面加上 fx.）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。国家名和货币名不用翻译，浏览器会按界面语言给出。
 *
 * country      「国家 / 地区」下拉框的标题        convert   「换算成」下拉框的标题
 * auto         跟随界面语言（{cur} = 货币名和代码）  off       不换算
 * list         其他货币（下拉框里的分组）           same      两种货币一样时的说明
 * needCountry  还没选国家时的说明                  loading   正在取汇率
 * failed       取不到汇率                          asOf      汇率日期（{date}）
 * note         「≈」金额是估算的说明（{cur} = 工资货币代码）  refresh  重新取汇率的按钮
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, words) => {
    if (!dicts[code]) return;
    for (const k of Object.keys(words)) dicts[code][`fx.${k}`] = words[k];
  };

  /* ======================= 亚洲 ======================= */
  add('zh-CN', {
    country: '国家 / 地区', convert: '换算成', auto: '跟随语言（{cur}）', off: '不换算', list: '其他货币',
    same: '和工资是同一种货币，不用换算。', needCountry: '先选择国家 / 地区，才能换算成其他货币。',
    loading: '正在获取汇率…', failed: '暂时取不到汇率，请检查网络后再试。', asOf: '{date} 的汇率',
    note: '合计下面的「≈」金额按这个汇率估算，仅供参考；申报时以 {cur} 金额为准。', refresh: '刷新',
  });
  add('zh-TW', {
    country: '國家 / 地區', convert: '換算成', auto: '跟隨語言（{cur}）', off: '不換算', list: '其他貨幣',
    same: '和薪資是同一種貨幣，不用換算。', needCountry: '先選擇國家 / 地區，才能換算成其他貨幣。',
    loading: '正在取得匯率…', failed: '暫時取不到匯率，請檢查網路後再試。', asOf: '{date} 的匯率',
    note: '合計下方的「≈」金額按這個匯率估算，僅供參考；申報時以 {cur} 金額為準。', refresh: '重新整理',
  });
  add('ja', {
    country: '国・地域', convert: '換算先', auto: '言語に合わせる（{cur}）', off: '換算しない', list: 'その他の通貨',
    same: '給与と同じ通貨なので、換算は不要です。', needCountry: '他の通貨に換算するには、先に国・地域を選んでください。',
    loading: '為替レートを取得中…', failed: '為替レートを取得できませんでした。接続を確認してもう一度お試しください。', asOf: '{date} のレート',
    note: '合計の下の「≈」はこのレートによる概算です。申請は {cur} の金額で行ってください。', refresh: '更新',
  });
  add('ko', {
    country: '국가 / 지역', convert: '환산 통화', auto: '언어에 맞춤 ({cur})', off: '환산 안 함', list: '기타 통화',
    same: '급여와 같은 통화라 환산할 필요가 없습니다.', needCountry: '다른 통화로 환산하려면 먼저 국가 / 지역을 선택하세요.',
    loading: '환율을 가져오는 중…', failed: '환율을 가져오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요.', asOf: '{date} 환율',
    note: '합계 아래의 ≈ 금액은 이 환율로 계산한 추정치입니다. 신청은 {cur} 금액으로 하세요.', refresh: '새로 고침',
  });
  add('vi', {
    country: 'Quốc gia / khu vực', convert: 'Quy đổi sang', auto: 'Theo ngôn ngữ ({cur})', off: 'Không quy đổi', list: 'Tiền tệ khác',
    same: 'Cùng loại tiền với lương nên không cần quy đổi.', needCountry: 'Hãy chọn quốc gia / khu vực trước để quy đổi sang tiền tệ khác.',
    loading: 'Đang lấy tỷ giá…', failed: 'Không lấy được tỷ giá. Hãy kiểm tra kết nối rồi thử lại.', asOf: 'Tỷ giá ngày {date}',
    note: 'Số tiền «≈» dưới tổng cộng được ước tính theo tỷ giá này, chỉ để tham khảo; khi kê khai vẫn dùng số tiền {cur}.', refresh: 'Làm mới',
  });
  add('th', {
    country: 'ประเทศ / ภูมิภาค', convert: 'แปลงเป็น', auto: 'ตามภาษา ({cur})', off: 'ไม่แปลง', list: 'สกุลเงินอื่น',
    same: 'เป็นสกุลเงินเดียวกับค่าจ้าง จึงไม่ต้องแปลง', needCountry: 'เลือกประเทศ / ภูมิภาคก่อน จึงจะแปลงเป็นสกุลเงินอื่นได้',
    loading: 'กำลังดึงอัตราแลกเปลี่ยน…', failed: 'ดึงอัตราแลกเปลี่ยนไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง', asOf: 'อัตรา ณ {date}',
    note: 'ยอด “≈” ใต้ยอดรวมเป็นค่าประมาณตามอัตรานี้ ใช้อ้างอิงเท่านั้น การเบิกจริงใช้ยอดเป็น {cur}', refresh: 'รีเฟรช',
  });
  add('id', {
    country: 'Negara / wilayah', convert: 'Konversi ke', auto: 'Sesuai bahasa ({cur})', off: 'Jangan konversi', list: 'Mata uang lain',
    same: 'Mata uangnya sama dengan gaji, jadi tidak perlu dikonversi.', needCountry: 'Pilih negara / wilayah dulu untuk mengonversi ke mata uang lain.',
    loading: 'Mengambil kurs…', failed: 'Kurs tidak bisa diambil. Periksa koneksi lalu coba lagi.', asOf: 'Kurs {date}',
    note: 'Jumlah "≈" di bawah total adalah perkiraan dengan kurs ini; klaim tetap dalam {cur}.', refresh: 'Muat ulang',
  });
  add('ms', {
    country: 'Negara / wilayah', convert: 'Tukar kepada', auto: 'Ikut bahasa ({cur})', off: 'Jangan tukar', list: 'Mata wang lain',
    same: 'Mata wang sama dengan gaji, jadi tiada apa untuk ditukar.', needCountry: 'Pilih negara / wilayah dahulu untuk menukar kepada mata wang lain.',
    loading: 'Mendapatkan kadar pertukaran…', failed: 'Tidak dapat mendapatkan kadar pertukaran. Semak sambungan dan cuba lagi.', asOf: 'Kadar pada {date}',
    note: 'Amaun "≈" di bawah jumlah ialah anggaran pada kadar ini; tuntutan tetap dalam {cur}.', refresh: 'Muat semula',
  });
  add('fil', {
    country: 'Bansa / rehiyon', convert: 'I-convert sa', auto: 'Ayon sa wika ({cur})', off: 'Huwag i-convert', list: 'Ibang currency',
    same: 'Parehong currency ng sahod mo, kaya walang iko-convert.', needCountry: 'Pumili muna ng bansa / rehiyon para ma-convert sa ibang currency.',
    loading: 'Kinukuha ang exchange rate…', failed: 'Hindi makuha ang exchange rate. Tingnan ang koneksyon at subukang muli.', asOf: 'Rate noong {date}',
    note: 'Tantiya lang ang mga halagang "≈" sa ilalim ng kabuuan, batay sa rate na ito; sa {cur} pa rin ang claim.', refresh: 'I-refresh',
  });
  add('hi', {
    country: 'देश / क्षेत्र', convert: 'इसमें बदलें', auto: 'भाषा के अनुसार ({cur})', off: 'न बदलें', list: 'अन्य मुद्राएँ',
    same: 'यह वेतन वाली मुद्रा ही है, बदलने की ज़रूरत नहीं।', needCountry: 'दूसरी मुद्रा में बदलने के लिए पहले देश / क्षेत्र चुनें।',
    loading: 'विनिमय दर ली जा रही है…', failed: 'विनिमय दर नहीं मिल सकी। कनेक्शन जाँचकर फिर कोशिश करें।', asOf: '{date} की दर',
    note: 'कुल के नीचे "≈" वाली राशि इसी दर से लगाया गया अनुमान है; दावा {cur} में ही करें।', refresh: 'रीफ़्रेश करें',
  });
  add('bn', {
    country: 'দেশ / অঞ্চল', convert: 'রূপান্তরের মুদ্রা', auto: 'ভাষা অনুযায়ী ({cur})', off: 'রূপান্তর করবেন না', list: 'অন্যান্য মুদ্রা',
    same: 'এটি বেতনের মুদ্রাই, তাই রূপান্তরের দরকার নেই।', needCountry: 'অন্য মুদ্রায় রূপান্তর করতে আগে দেশ / অঞ্চল বেছে নিন।',
    loading: 'বিনিময় হার আনা হচ্ছে…', failed: 'বিনিময় হার পাওয়া যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।', asOf: '{date}-এর হার',
    note: 'মোটের নিচে "≈" পরিমাণগুলো এই হারে আনুমানিক হিসাব; দাবি {cur}-তেই করুন।', refresh: 'রিফ্রেশ',
  });
  add('ta', {
    country: 'நாடு / பகுதி', convert: 'மாற்ற வேண்டிய நாணயம்', auto: 'மொழிக்கு ஏற்ப ({cur})', off: 'மாற்ற வேண்டாம்', list: 'பிற நாணயங்கள்',
    same: 'இது சம்பள நாணயமே; மாற்றத் தேவையில்லை.', needCountry: 'வேறு நாணயத்துக்கு மாற்ற முதலில் நாடு / பகுதியைத் தேர்ந்தெடுக்கவும்.',
    loading: 'மாற்று விகிதம் பெறப்படுகிறது…', failed: 'மாற்று விகிதத்தைப் பெற முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.', asOf: '{date} விகிதம்',
    note: 'மொத்தத்தின் கீழ் உள்ள "≈" தொகைகள் இந்த விகிதத்தில் கணக்கிட்ட மதிப்பீடுகள்; கோரிக்கை {cur}-இல் தான்.', refresh: 'புதுப்பி',
  });
  add('si', {
    country: 'රට / කලාපය', convert: 'පරිවර්තනය කළ යුතු මුදල', auto: 'භාෂාවට අනුව ({cur})', off: 'පරිවර්තනය නොකරන්න', list: 'වෙනත් මුදල් වර්ග',
    same: 'වැටුපේ මුදල් වර්ගයම නිසා පරිවර්තනය අවශ්‍ය නැත.', needCountry: 'වෙනත් මුදල් වර්ගයකට පරිවර්තනය කිරීමට පළමුව රට / කලාපය තෝරන්න.',
    loading: 'විනිමය අනුපාත ලබා ගනිමින්…', failed: 'විනිමය අනුපාත ලබා ගත නොහැකි විය. සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.', asOf: '{date} අනුපාතය',
    note: 'එකතුවට පහළින් ඇති "≈" මුදල් මෙම අනුපාතයෙන් ගණනය කළ ඇස්තමේන්තු පමණි; ඉල්ලීම {cur} වලින්ම කරන්න.', refresh: 'නැවුම් කරන්න',
  });
  add('ar', {
    country: 'البلد / المنطقة', convert: 'التحويل إلى', auto: 'حسب اللغة ({cur})', off: 'بدون تحويل', list: 'عملات أخرى',
    same: 'هذه عملة الأجر نفسها، فلا حاجة إلى التحويل.', needCountry: 'اختر البلد أو المنطقة أولًا للتحويل إلى عملة أخرى.',
    loading: 'جارٍ جلب أسعار الصرف…', failed: 'تعذّر جلب أسعار الصرف. تحقّق من الاتصال وحاول مرة أخرى.', asOf: 'سعر {date}',
    note: 'المبالغ المسبوقة بـ «≈» أسفل المجاميع تقديرية بهذا السعر؛ تُقدَّم المطالبة بعملة {cur}.', refresh: 'تحديث',
  });
  add('he', {
    country: 'מדינה / אזור', convert: 'המרה ל־', auto: 'לפי השפה ({cur})', off: 'ללא המרה', list: 'מטבעות אחרים',
    same: 'זה אותו מטבע של השכר, אין מה להמיר.', needCountry: 'כדי להמיר למטבע אחר יש לבחור קודם מדינה או אזור.',
    loading: 'מקבל שערי חליפין…', failed: 'לא ניתן לקבל שערי חליפין. יש לבדוק את החיבור ולנסות שוב.', asOf: 'שער מ־{date}',
    note: 'הסכומים עם „≈” מתחת לסיכומים הם הערכה לפי שער זה; הדיווח נעשה ב־{cur}.', refresh: 'רענון',
  });
  add('fa', {
    country: 'کشور / منطقه', convert: 'تبدیل به', auto: 'مطابق زبان ({cur})', off: 'تبدیل نشود', list: 'ارزهای دیگر',
    same: 'همان ارز حقوق است و نیازی به تبدیل نیست.', needCountry: 'برای تبدیل به ارز دیگر، اول کشور / منطقه را انتخاب کنید.',
    loading: 'در حال دریافت نرخ ارز…', failed: 'نرخ ارز دریافت نشد. اتصال را بررسی کنید و دوباره امتحان کنید.', asOf: 'نرخ {date}',
    note: 'مبلغ‌های «≈» زیر جمع‌ها تخمینی با همین نرخ است؛ درخواست با {cur} انجام می‌شود.', refresh: 'به‌روزرسانی',
  });
  add('ur', {
    country: 'ملک / علاقہ', convert: 'اس میں تبدیل کریں', auto: 'زبان کے مطابق ({cur})', off: 'تبدیل نہ کریں', list: 'دیگر کرنسیاں',
    same: 'یہ تنخواہ والی کرنسی ہی ہے، تبدیلی کی ضرورت نہیں۔', needCountry: 'دوسری کرنسی میں تبدیل کرنے کے لیے پہلے ملک / علاقہ منتخب کریں۔',
    loading: 'شرحِ تبادلہ حاصل کی جا رہی ہے…', failed: 'شرحِ تبادلہ حاصل نہیں ہو سکی۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔', asOf: '{date} کی شرح',
    note: 'کل کے نیچے "≈" والی رقمیں اسی شرح سے لگایا گیا اندازہ ہیں؛ دعویٰ {cur} میں ہی کریں۔', refresh: 'ریفریش',
  });

  /* ======================= 欧洲 ======================= */
  add('en', {
    country: 'Country / region', convert: 'Convert to', auto: 'Match language ({cur})', off: "Don't convert", list: 'Other currencies',
    same: 'Same currency as your pay, so nothing to convert.', needCountry: 'Choose a country or region first to convert to another currency.',
    loading: 'Getting exchange rates…', failed: "Couldn't get exchange rates. Check your connection and try again.", asOf: 'Rate from {date}',
    note: 'The "≈" amounts under totals are estimates at this rate; claim in {cur}.', refresh: 'Refresh',
  });
  add('fr', {
    country: 'Pays / région', convert: 'Convertir en', auto: 'Selon la langue ({cur})', off: 'Ne pas convertir', list: 'Autres devises',
    same: 'Même devise que votre salaire : rien à convertir.', needCountry: "Choisissez d'abord un pays ou une région pour convertir dans une autre devise.",
    loading: 'Récupération des taux de change…', failed: 'Impossible de récupérer les taux de change. Vérifiez votre connexion et réessayez.', asOf: 'Taux du {date}',
    note: 'Les montants « ≈ » sous les totaux sont des estimations à ce taux ; la déclaration se fait en {cur}.', refresh: 'Actualiser',
  });
  add('de', {
    country: 'Land / Region', convert: 'Umrechnen in', auto: 'Wie Sprache ({cur})', off: 'Nicht umrechnen', list: 'Andere Währungen',
    same: 'Gleiche Währung wie der Lohn – nichts umzurechnen.', needCountry: 'Zum Umrechnen in eine andere Währung zuerst ein Land oder eine Region wählen.',
    loading: 'Wechselkurse werden abgerufen…', failed: 'Wechselkurse konnten nicht abgerufen werden. Bitte Verbindung prüfen und erneut versuchen.', asOf: 'Kurs vom {date}',
    note: 'Die „≈“-Beträge unter den Summen sind Schätzungen zu diesem Kurs; abgerechnet wird in {cur}.', refresh: 'Aktualisieren',
  });
  add('es', {
    country: 'País / región', convert: 'Convertir a', auto: 'Según el idioma ({cur})', off: 'No convertir', list: 'Otras monedas',
    same: 'Es la misma moneda que tu sueldo; no hay nada que convertir.', needCountry: 'Elige primero un país o región para convertir a otra moneda.',
    loading: 'Obteniendo tipos de cambio…', failed: 'No se pudieron obtener los tipos de cambio. Comprueba la conexión e inténtalo de nuevo.', asOf: 'Tipo del {date}',
    note: 'Los importes «≈» bajo los totales son estimaciones con este tipo; la solicitud se hace en {cur}.', refresh: 'Actualizar',
  });
  add('it', {
    country: 'Paese / regione', convert: 'Converti in', auto: 'In base alla lingua ({cur})', off: 'Non convertire', list: 'Altre valute',
    same: 'È la stessa valuta della paga: niente da convertire.', needCountry: 'Scegli prima un paese o una regione per convertire in un’altra valuta.',
    loading: 'Recupero dei tassi di cambio…', failed: 'Impossibile recuperare i tassi di cambio. Controlla la connessione e riprova.', asOf: 'Tasso del {date}',
    note: 'Gli importi «≈» sotto i totali sono stime a questo tasso; la richiesta si fa in {cur}.', refresh: 'Aggiorna',
  });
  add('pt', {
    country: 'País / região', convert: 'Converter para', auto: 'Conforme o idioma ({cur})', off: 'Não converter', list: 'Outras moedas',
    same: 'É a mesma moeda do salário, não há nada a converter.', needCountry: 'Escolha primeiro um país ou região para converter noutra moeda.',
    loading: 'A obter taxas de câmbio…', failed: 'Não foi possível obter as taxas de câmbio. Verifique a ligação e tente novamente.', asOf: 'Taxa de {date}',
    note: 'Os valores «≈» sob os totais são estimativas a esta taxa; o pedido é feito em {cur}.', refresh: 'Atualizar',
  });
  add('nl', {
    country: 'Land / regio', convert: 'Omrekenen naar', auto: 'Volgens taal ({cur})', off: 'Niet omrekenen', list: 'Andere valuta',
    same: 'Dezelfde valuta als je loon, dus niets om te rekenen.', needCountry: 'Kies eerst een land of regio om naar een andere valuta om te rekenen.',
    loading: 'Wisselkoersen ophalen…', failed: 'Kan wisselkoersen niet ophalen. Controleer je verbinding en probeer het opnieuw.', asOf: 'Koers van {date}',
    note: 'De ‘≈’-bedragen onder de totalen zijn schattingen tegen deze koers; declareer in {cur}.', refresh: 'Vernieuwen',
  });
  add('sv', {
    country: 'Land / region', convert: 'Räkna om till', auto: 'Enligt språk ({cur})', off: 'Räkna inte om', list: 'Andra valutor',
    same: 'Samma valuta som lönen, så inget att räkna om.', needCountry: 'Välj först ett land eller en region för att räkna om till en annan valuta.',
    loading: 'Hämtar växelkurser…', failed: 'Det gick inte att hämta växelkurser. Kontrollera anslutningen och försök igen.', asOf: 'Kurs från {date}',
    note: '”≈”-beloppen under summorna är uppskattningar med den här kursen; ersättning begärs i {cur}.', refresh: 'Uppdatera',
  });
  add('da', {
    country: 'Land / område', convert: 'Omregn til', auto: 'Efter sprog ({cur})', off: 'Omregn ikke', list: 'Andre valutaer',
    same: 'Samme valuta som lønnen, så intet at omregne.', needCountry: 'Vælg først et land eller område for at omregne til en anden valuta.',
    loading: 'Henter valutakurser…', failed: 'Kunne ikke hente valutakurser. Tjek forbindelsen, og prøv igen.', asOf: 'Kurs fra {date}',
    note: '"≈"-beløbene under totalerne er skøn ud fra denne kurs; der søges i {cur}.', refresh: 'Opdater',
  });
  add('nb', {
    country: 'Land / region', convert: 'Regn om til', auto: 'Etter språk ({cur})', off: 'Ikke regn om', list: 'Andre valutaer',
    same: 'Samme valuta som lønnen, så ingenting å regne om.', needCountry: 'Velg først et land eller en region for å regne om til en annen valuta.',
    loading: 'Henter valutakurser…', failed: 'Kunne ikke hente valutakurser. Sjekk tilkoblingen og prøv igjen.', asOf: 'Kurs fra {date}',
    note: '«≈»-beløpene under summene er anslag med denne kursen; kravet sendes i {cur}.', refresh: 'Oppdater',
  });
  add('fi', {
    country: 'Maa / alue', convert: 'Muunna valuuttaan', auto: 'Kielen mukaan ({cur})', off: 'Älä muunna', list: 'Muut valuutat',
    same: 'Sama valuutta kuin palkassa, joten muunnettavaa ei ole.', needCountry: 'Valitse ensin maa tai alue, jotta voit muuntaa toiseen valuuttaan.',
    loading: 'Haetaan valuuttakursseja…', failed: 'Valuuttakursseja ei saatu. Tarkista yhteys ja yritä uudelleen.', asOf: 'Kurssi {date}',
    note: 'Summien alla olevat ”≈”-määrät ovat arvioita tällä kurssilla; korvaus haetaan valuutassa {cur}.', refresh: 'Päivitä',
  });
  add('pl', {
    country: 'Kraj / region', convert: 'Przelicz na', auto: 'Według języka ({cur})', off: 'Nie przeliczaj', list: 'Inne waluty',
    same: 'To ta sama waluta co wynagrodzenie, nie ma czego przeliczać.', needCountry: 'Najpierw wybierz kraj lub region, aby przeliczyć na inną walutę.',
    loading: 'Pobieranie kursów walut…', failed: 'Nie udało się pobrać kursów walut. Sprawdź połączenie i spróbuj ponownie.', asOf: 'Kurs z {date}',
    note: 'Kwoty „≈” pod sumami to szacunki według tego kursu; rozliczenie składa się w {cur}.', refresh: 'Odśwież',
  });
  add('cs', {
    country: 'Země / oblast', convert: 'Převést na', auto: 'Podle jazyka ({cur})', off: 'Nepřevádět', list: 'Jiné měny',
    same: 'Je to stejná měna jako mzda, není co převádět.', needCountry: 'Pro převod na jinou měnu nejprve vyberte zemi nebo oblast.',
    loading: 'Načítání směnných kurzů…', failed: 'Směnné kurzy se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.', asOf: 'Kurz z {date}',
    note: 'Částky „≈“ pod součty jsou odhady podle tohoto kurzu; nárok se uplatňuje v {cur}.', refresh: 'Obnovit',
  });
  add('sk', {
    country: 'Krajina / oblasť', convert: 'Previesť na', auto: 'Podľa jazyka ({cur})', off: 'Neprevádzať', list: 'Iné meny',
    same: 'Je to rovnaká mena ako mzda, nie je čo prevádzať.', needCountry: 'Na prevod na inú menu najprv vyberte krajinu alebo oblasť.',
    loading: 'Načítavajú sa výmenné kurzy…', failed: 'Výmenné kurzy sa nepodarilo načítať. Skontrolujte pripojenie a skúste to znova.', asOf: 'Kurz z {date}',
    note: 'Sumy „≈“ pod súčtami sú odhady podľa tohto kurzu; nárok sa uplatňuje v {cur}.', refresh: 'Obnoviť',
  });
  add('hu', {
    country: 'Ország / régió', convert: 'Átváltás erre', auto: 'A nyelv szerint ({cur})', off: 'Nincs átváltás', list: 'Egyéb pénznemek',
    same: 'Ugyanaz a pénznem, mint a fizetésé, nincs mit átváltani.', needCountry: 'Más pénznemre váltáshoz először válasszon országot vagy régiót.',
    loading: 'Árfolyamok lekérése…', failed: 'Nem sikerült lekérni az árfolyamokat. Ellenőrizze a kapcsolatot, és próbálja újra.', asOf: 'Árfolyam: {date}',
    note: 'Az összesítők alatti „≈” összegek becslések ezen az árfolyamon; az elszámolás {cur} pénznemben történik.', refresh: 'Frissítés',
  });
  add('ro', {
    country: 'Țară / regiune', convert: 'Convertește în', auto: 'După limbă ({cur})', off: 'Fără conversie', list: 'Alte monede',
    same: 'Este aceeași monedă ca salariul, nu e nimic de convertit.', needCountry: 'Alegeți mai întâi o țară sau o regiune pentru a converti în altă monedă.',
    loading: 'Se obțin cursurile de schimb…', failed: 'Nu s-au putut obține cursurile de schimb. Verificați conexiunea și încercați din nou.', asOf: 'Curs din {date}',
    note: 'Sumele „≈” de sub totaluri sunt estimări la acest curs; cererea se face în {cur}.', refresh: 'Reîmprospătează',
  });
  add('ru', {
    country: 'Страна / регион', convert: 'Пересчитать в', auto: 'По языку ({cur})', off: 'Не пересчитывать', list: 'Другие валюты',
    same: 'Это та же валюта, что и зарплата, пересчитывать нечего.', needCountry: 'Чтобы пересчитать в другую валюту, сначала выберите страну или регион.',
    loading: 'Загрузка курсов валют…', failed: 'Не удалось получить курсы валют. Проверьте подключение и попробуйте снова.', asOf: 'Курс на {date}',
    note: 'Суммы «≈» под итогами — оценка по этому курсу; заявка подаётся в {cur}.', refresh: 'Обновить',
  });
  add('uk', {
    country: 'Країна / регіон', convert: 'Перерахувати в', auto: 'За мовою ({cur})', off: 'Не перераховувати', list: 'Інші валюти',
    same: 'Це та сама валюта, що й зарплата, перераховувати нічого.', needCountry: 'Щоб перерахувати в іншу валюту, спершу виберіть країну або регіон.',
    loading: 'Отримання курсів валют…', failed: 'Не вдалося отримати курси валют. Перевірте з’єднання і спробуйте ще раз.', asOf: 'Курс на {date}',
    note: 'Суми «≈» під підсумками — оцінка за цим курсом; заявку подають у {cur}.', refresh: 'Оновити',
  });
  add('bg', {
    country: 'Държава / регион', convert: 'Преизчисли в', auto: 'Според езика ({cur})', off: 'Без преизчисляване', list: 'Други валути',
    same: 'Това е същата валута като заплатата, няма какво да се преизчислява.', needCountry: 'За да преизчислите в друга валута, първо изберете държава или регион.',
    loading: 'Зареждане на валутните курсове…', failed: 'Валутните курсове не можаха да бъдат получени. Проверете връзката и опитайте отново.', asOf: 'Курс от {date}',
    note: 'Сумите „≈“ под общите суми са приблизителни по този курс; заявката се подава в {cur}.', refresh: 'Обнови',
  });
  add('hr', {
    country: 'Država / regija', convert: 'Preračunaj u', auto: 'Prema jeziku ({cur})', off: 'Ne preračunavaj', list: 'Ostale valute',
    same: 'Ista je valuta kao plaća, nema se što preračunati.', needCountry: 'Za preračunavanje u drugu valutu najprije odaberite državu ili regiju.',
    loading: 'Dohvaćanje tečajeva…', failed: 'Tečajeve nije moguće dohvatiti. Provjerite vezu i pokušajte ponovno.', asOf: 'Tečaj od {date}',
    note: 'Iznosi „≈” ispod ukupnih iznosa procjene su po ovom tečaju; zahtjev se podnosi u {cur}.', refresh: 'Osvježi',
  });
  add('el', {
    country: 'Χώρα / περιοχή', convert: 'Μετατροπή σε', auto: 'Ανάλογα με τη γλώσσα ({cur})', off: 'Χωρίς μετατροπή', list: 'Άλλα νομίσματα',
    same: 'Είναι το ίδιο νόμισμα με τον μισθό, δεν χρειάζεται μετατροπή.', needCountry: 'Για μετατροπή σε άλλο νόμισμα, επιλέξτε πρώτα χώρα ή περιοχή.',
    loading: 'Λήψη συναλλαγματικών ισοτιμιών…', failed: 'Δεν ήταν δυνατή η λήψη ισοτιμιών. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.', asOf: 'Ισοτιμία {date}',
    note: 'Τα ποσά «≈» κάτω από τα σύνολα είναι εκτιμήσεις με αυτή την ισοτιμία· η αίτηση γίνεται σε {cur}.', refresh: 'Ανανέωση',
  });
  add('tr', {
    country: 'Ülke / bölge', convert: 'Şuna çevir', auto: 'Dile göre ({cur})', off: 'Çevirme', list: 'Diğer para birimleri',
    same: 'Maaşla aynı para birimi, çevrilecek bir şey yok.', needCountry: 'Başka bir para birimine çevirmek için önce ülke veya bölge seçin.',
    loading: 'Döviz kurları alınıyor…', failed: 'Döviz kurları alınamadı. Bağlantınızı kontrol edip yeniden deneyin.', asOf: '{date} kuru',
    note: 'Toplamların altındaki "≈" tutarlar bu kurla yapılmış tahminlerdir; başvuru {cur} cinsinden yapılır.', refresh: 'Yenile',
  });
})();
