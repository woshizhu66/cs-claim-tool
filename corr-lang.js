/* 批改的两种填法（添加 / 编辑弹窗里 Correction 的「份数 × 权重 / 直接填总数」）的文字，cor. 开头的词条。
 * 每种语言一段，直接并进各语言的词典；要排在所有语言文件之后、app.js 之前。缺的词条和其他文字一样退回英文。
 *
 * aria        这一组按钮的名称（读屏用）       split / total  两种填法
 * totalLabel  直接填总数时那一格的名字          totalHint      它旁边的说明
 * errTotal    没填总数就保存时的提示
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const KEYS = ['aria', 'split', 'total', 'totalLabel', 'totalHint', 'errTotal'];
  const add = (code, words) => {
    if (!dicts[code]) return;
    KEYS.forEach((k, i) => { dicts[code][`cor.${k}`] = words[i]; });
  };

  /* 顺序同 KEYS */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['批改的填法', '份数 × 权重', '直接填总数', '可申报 item 总数', '直接填申报网页上要填的 item 总数，不用分份数和权重', '请填写可申报的 item 总数']);
  add('zh-TW', ['批改的填法', '份數 × 權重', '直接填總數', '可申報 item 總數', '直接填申報網頁上要填的 item 總數，不用分份數和權重', '請填寫可申報的 item 總數']);
  add('ja', ['採点の入力方法', '枚数 × 重み', '合計を直接入力', '申請する item の合計', '申請サイトに入力する item の合計をそのまま入れます。枚数と重みに分ける必要はありません', '申請する item の合計を入力してください']);
  add('ko', ['채점 입력 방식', '부수 × 가중치', '합계 직접 입력', '신청할 item 합계', '신청 사이트에 입력할 item 합계를 그대로 넣습니다. 부수와 가중치로 나눌 필요가 없습니다', '신청할 item 합계를 입력하세요']);
  add('vi', ['Cách nhập chấm bài', 'Số bài × trọng số', 'Nhập tổng', 'Tổng item để kê khai', 'Nhập tổng item sẽ điền trên trang kê khai, không cần tách thành số bài và trọng số', 'Hãy nhập tổng số item để kê khai']);
  add('th', ['วิธีกรอกงานตรวจ', 'จำนวนชุด × น้ำหนัก', 'กรอกยอดรวม', 'จำนวน item รวมที่เบิก', 'กรอกจำนวน item รวมที่จะใส่ในเว็บไซต์เบิกได้เลย ไม่ต้องแยกเป็นจำนวนชุดกับน้ำหนัก', 'กรุณากรอกจำนวน item รวมที่จะเบิก']);
  add('id', ['Cara mengisi koreksi', 'Jumlah lembar × bobot', 'Langsung total', 'Total item yang diklaim', 'Isi total item yang akan dimasukkan di situs klaim, tanpa memecahnya menjadi jumlah lembar dan bobot', 'Isi total item yang diklaim']);
  add('ms', ['Cara mengisi pemeriksaan', 'Bilangan skrip × pemberat', 'Terus jumlah', 'Jumlah item untuk dituntut', 'Isi jumlah item yang akan dimasukkan di laman tuntutan, tanpa memecahkannya kepada bilangan skrip dan pemberat', 'Isi jumlah item untuk dituntut']);
  add('fil', ['Paano ilagay ang pagwawasto', 'Bilang ng papel × timbang', 'Kabuuan agad', 'Kabuuang item na ike-claim', 'Ilagay ang kabuuang item na ilalagay sa site ng claim, nang hindi hinahati sa bilang ng papel at timbang', 'Ilagay ang kabuuang item na ike-claim']);
  add('hi', ['जाँच कैसे भरें', 'कॉपियाँ × भार', 'सीधे कुल', 'दावे के कुल item', 'दावा साइट पर भरे जाने वाले कुल item सीधे भरें, कॉपियों और भार में बाँटने की ज़रूरत नहीं', 'दावे के कुल item भरें']);
  add('bn', ['খাতা দেখা কীভাবে লিখবেন', 'খাতা × ভার', 'সরাসরি মোট', 'দাবির মোট item', 'দাবির সাইটে যে মোট item লিখবেন তা সরাসরি লিখুন, খাতা ও ভারে ভাগ করতে হবে না', 'দাবির মোট item লিখুন']);
  add('ta', ['திருத்தலை எப்படி உள்ளிடுவது', 'தாள்கள் × எடை', 'நேரடியாக மொத்தம்', 'கோரும் மொத்த item', 'கோரிக்கை தளத்தில் நிரப்பும் மொத்த item-ஐ நேரடியாக உள்ளிடுக; தாள்கள், எடை எனப் பிரிக்கத் தேவையில்லை', 'கோரும் மொத்த item-ஐ உள்ளிடுக']);
  add('si', ['ලකුණු දීම ඇතුළත් කරන ආකාරය', 'පිටපත් × බර', 'කෙලින්ම එකතුව', 'ඉල්ලන මුළු item', 'හිමිකම් අඩවියේ දමන මුළු item ගණන කෙලින්ම දමන්න; පිටපත් හා බරට බෙදීම අවශ්‍ය නැත', 'ඉල්ලන මුළු item ගණන දමන්න']);
  add('ar', ['طريقة إدخال التصحيح', 'عدد الأوراق × الوزن', 'المجموع مباشرة', 'مجموع item للمطالبة', 'أدخل مجموع item الذي ستكتبه في موقع المطالبة مباشرة، دون تقسيمه إلى أوراق ووزن', 'أدخل مجموع item للمطالبة']);
  add('he', ['איך להזין בדיקה', 'מספר עבודות × משקל', 'סך הכול ישירות', 'סך item לדיווח', 'מזינים ישירות את סך ה־item שייכתב באתר הדיווח, בלי לפצל למספר עבודות ומשקל', 'יש להזין את סך ה־item לדיווח']);
  add('fa', ['روش وارد کردن تصحیح', 'تعداد برگه × وزن', 'مستقیم مجموع', 'مجموع item برای درخواست', 'مجموع item را که در سایت درخواست وارد می‌کنید مستقیم بنویسید، بدون تقسیم به تعداد برگه و وزن', 'مجموع item برای درخواست را وارد کنید']);
  add('ur', ['جانچ کیسے درج کریں', 'پرچے × وزن', 'براہِ راست کل', 'دعوے کے کل item', 'دعوے کی سائٹ پر لکھے جانے والے کل item براہِ راست درج کریں، پرچوں اور وزن میں بانٹنے کی ضرورت نہیں', 'دعوے کے کل item درج کریں']);

  /* ======================= 欧洲 ======================= */
  add('en', ['How to enter marking', 'Scripts × weight', 'Total items', 'Total items to claim', 'Enter the item total you will put on the claim site, without splitting it into scripts and weight', 'Enter the total number of items to claim']);
  add('fr', ['Saisie de la correction', 'Copies × poids', 'Total direct', 'Total d’items à déclarer', 'Saisissez directement le total d’items à indiquer sur le site de déclaration, sans le répartir en copies et poids', 'Indiquez le total d’items à déclarer']);
  add('de', ['Eingabe der Korrektur', 'Arbeiten × Gewicht', 'Summe direkt', 'Items insgesamt', 'Die Item-Summe für die Abrechnungsseite direkt eingeben, ohne sie in Arbeiten und Gewicht aufzuteilen', 'Bitte die Item-Summe eingeben']);
  add('es', ['Cómo anotar la corrección', 'Exámenes × peso', 'Total directo', 'Total de items a declarar', 'Escribe directamente el total de items que pondrás en el sitio de declaración, sin dividirlo en exámenes y peso', 'Escribe el total de items a declarar']);
  add('it', ['Come inserire la correzione', 'Elaborati × peso', 'Totale diretto', 'Totale item da dichiarare', 'Inserisci direttamente il totale di item da indicare sul sito di dichiarazione, senza dividerlo in elaborati e peso', 'Inserisci il totale di item da dichiarare']);
  add('pt', ['Como registar a correção', 'Provas × peso', 'Total direto', 'Total de items a declarar', 'Escreva diretamente o total de items a pôr no site de declaração, sem o dividir em provas e peso', 'Escreva o total de items a declarar']);
  add('nl', ['Hoe nakijken invullen', 'Werken × gewicht', 'Totaal direct', 'Totaal items om te declareren', 'Vul het totaal aan items dat je op de declaratiesite invult direct in, zonder het op te splitsen in werken en gewicht', 'Vul het totaal aan items in']);
  add('sv', ['Hur rättning fylls i', 'Skrivningar × vikt', 'Total direkt', 'Totalt antal items', 'Fyll i det totala antalet items du anger på rapportsidan direkt, utan att dela upp i skrivningar och vikt', 'Fyll i totalt antal items']);
  add('da', ['Sådan udfyldes retning', 'Opgaver × vægt', 'Total direkte', 'Items i alt', 'Udfyld det samlede antal items, du skriver på indberetningssiden, direkte uden at dele op i opgaver og vægt', 'Udfyld antal items i alt']);
  add('nb', ['Slik fyller du inn retting', 'Besvarelser × vekt', 'Total direkte', 'Items totalt', 'Fyll inn det totale antallet items du skriver på rapporteringssiden direkte, uten å dele opp i besvarelser og vekt', 'Fyll inn antall items totalt']);
  add('fi', ['Korjausten syöttötapa', 'Vastaukset × paino', 'Suoraan yhteensä', 'Itemejä yhteensä', 'Syötä ilmoitussivulle tuleva itemien summa suoraan, jakamatta sitä vastauksiin ja painoon', 'Syötä itemien summa']);
  add('pl', ['Jak wpisać sprawdzanie', 'Prace × waga', 'Suma od razu', 'Łącznie items do rozliczenia', 'Wpisz od razu łączną liczbę items, którą podasz na stronie rozliczeń, bez dzielenia na prace i wagę', 'Wpisz łączną liczbę items']);
  add('cs', ['Jak zadat opravování', 'Práce × váha', 'Rovnou součet', 'Celkem items k vykázání', 'Zadejte rovnou součet items, který vyplníte na stránce pro vykazování, bez rozdělení na práce a váhu', 'Zadejte součet items']);
  add('sk', ['Ako zadať opravovanie', 'Práce × váha', 'Rovno súčet', 'Spolu items na vykázanie', 'Zadajte rovno súčet items, ktorý vyplníte na stránke na vykazovanie, bez rozdelenia na práce a váhu', 'Zadajte súčet items']);
  add('hu', ['Javítás megadása', 'Dolgozatok × súly', 'Összeg közvetlenül', 'Elszámolandó itemek összesen', 'Írja be közvetlenül az elszámolási oldalon megadandó itemek összegét, dolgozatokra és súlyra bontás nélkül', 'Adja meg az itemek összegét']);
  add('ro', ['Cum se introduce corectarea', 'Lucrări × pondere', 'Total direct', 'Total items de raportat', 'Introdu direct totalul de items pe care îl treci pe site-ul de raportare, fără să-l împarți în lucrări și pondere', 'Introdu totalul de items']);
  add('ru', ['Как вносить проверку', 'Работы × вес', 'Сразу итог', 'Всего items к заявке', 'Введите сразу итоговое число items для сайта заявок, не разбивая на работы и вес', 'Введите итоговое число items']);
  add('uk', ['Як вносити перевірку', 'Роботи × вага', 'Одразу підсумок', 'Усього items до заявки', 'Введіть одразу підсумкове число items для сайту заявок, не розбиваючи на роботи й вагу', 'Введіть підсумкове число items']);
  add('bg', ['Как се въвежда проверката', 'Работи × тежест', 'Направо общо', 'Общо items за отчитане', 'Въведете направо общия брой items за сайта за отчитане, без да го разделяте на работи и тежест', 'Въведете общия брой items']);
  add('hr', ['Kako unijeti ispravljanje', 'Radovi × težina', 'Odmah ukupno', 'Ukupno itema za prijavu', 'Upišite odmah ukupan broj itema koji ćete unijeti na stranici za prijavu, bez dijeljenja na radove i težinu', 'Upišite ukupan broj itema']);
  add('el', ['Πώς καταχωρίζεται η διόρθωση', 'Γραπτά × βάρος', 'Απευθείας σύνολο', 'Σύνολο items για δήλωση', 'Γράψτε απευθείας το σύνολο items που θα δηλώσετε, χωρίς να το χωρίσετε σε γραπτά και βάρος', 'Γράψτε το σύνολο items']);
  add('tr', ['Değerlendirme nasıl girilir', 'Kâğıt × ağırlık', 'Doğrudan toplam', 'Bildirilecek toplam item', 'Bildirim sitesine yazacağınız toplam item sayısını, kâğıt ve ağırlığa bölmeden doğrudan girin', 'Bildirilecek toplam item sayısını girin']);
})();
