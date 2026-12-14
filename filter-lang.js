/* 日历上「按工作类型筛选」那一排按钮，和每一页底部「申报网页」链接的文字。
 * 每种语言一段，直接并进各语言的词典（键名带 flt. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。三种工作本身的名字（Invigilation 等）不翻译，和申报网页上一致。
 *
 * flt.aria  这一排按钮的名称（读屏用）      flt.all  「全部」按钮
 *
 * 每一页底部「申报网页」那一栏（index.html 的 .claim-links）也放在这里，键名带 lnk. 前缀：
 * lnk.title  这一栏的标题                   lnk.newTab  链接的提示「在新标签页打开」
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, [aria, all, title, newTab]) => {
    if (!dicts[code]) return;
    Object.assign(dicts[code], { 'flt.aria': aria, 'flt.all': all, 'lnk.title': title, 'lnk.newTab': newTab });
  };

  /* 顺序：flt.aria, flt.all, lnk.title, lnk.newTab */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['按工作类型筛选', '全部', '申报网页', '在新标签页打开']);
  add('zh-TW', ['依工作類型篩選', '全部', '申報網頁', '在新分頁開啟']);
  add('ja', ['仕事の種類で絞り込む', 'すべて', '申請サイト', '新しいタブで開く']);
  add('ko', ['업무 유형별로 보기', '전체', '신청 사이트', '새 탭에서 열기']);
  add('vi', ['Lọc theo loại công việc', 'Tất cả', 'Trang kê khai', 'Mở trong thẻ mới']);
  add('th', ['กรองตามประเภทงาน', 'ทั้งหมด', 'เว็บไซต์ยื่นเบิก', 'เปิดในแท็บใหม่']);
  add('id', ['Saring menurut jenis pekerjaan', 'Semua', 'Situs klaim', 'Buka di tab baru']);
  add('ms', ['Tapis mengikut jenis kerja', 'Semua', 'Laman tuntutan', 'Buka dalam tab baharu']);
  add('fil', ['I-filter ayon sa uri ng trabaho', 'Lahat', 'Mga site ng claim', 'Buksan sa bagong tab']);
  add('hi', ['काम के प्रकार से छाँटें', 'सभी', 'दावा वेबसाइटें', 'नए टैब में खोलें']);
  add('bn', ['কাজের ধরন অনুযায়ী বাছাই', 'সব', 'দাবির ওয়েবসাইট', 'নতুন ট্যাবে খুলুন']);
  add('ta', ['வேலை வகைப்படி வடிகட்டு', 'அனைத்தும்', 'கோரிக்கை இணையதளங்கள்', 'புதிய தாவலில் திற']);
  add('si', ['වැඩ වර්ගය අනුව පෙරන්න', 'සියල්ල', 'හිමිකම් වෙබ් අඩවි', 'නව ටැබයක විවෘත කරන්න']);
  add('ar', ['التصفية حسب نوع العمل', 'الكل', 'مواقع المطالبة', 'يفتح في علامة تبويب جديدة']);
  add('he', ['סינון לפי סוג העבודה', 'הכול', 'אתרי הדיווח', 'נפתח בכרטיסייה חדשה']);
  add('fa', ['فیلتر بر اساس نوع کار', 'همه', 'سایت‌های درخواست', 'در زبانهٔ جدید باز می‌شود']);
  add('ur', ['کام کی قسم کے لحاظ سے فلٹر', 'سب', 'دعوے کی ویب سائٹس', 'نئے ٹیب میں کھلتا ہے']);

  /* ======================= 欧洲 ======================= */
  add('en', ['Filter by type of work', 'All', 'Claim websites', 'Opens in a new tab']);
  add('fr', ['Filtrer par type de travail', 'Tout', 'Sites de déclaration', 'S’ouvre dans un nouvel onglet']);
  add('de', ['Nach Art der Arbeit filtern', 'Alle', 'Abrechnungsseiten', 'Öffnet in einem neuen Tab']);
  add('es', ['Filtrar por tipo de trabajo', 'Todo', 'Sitios de declaración', 'Se abre en una pestaña nueva']);
  add('it', ['Filtra per tipo di lavoro', 'Tutto', 'Siti per la dichiarazione', 'Si apre in una nuova scheda']);
  add('pt', ['Filtrar por tipo de trabalho', 'Tudo', 'Sites de declaração', 'Abre num novo separador']);
  add('nl', ['Filteren op soort werk', 'Alles', 'Declaratiesites', 'Opent in een nieuw tabblad']);
  add('sv', ['Filtrera efter typ av arbete', 'Alla', 'Webbplatser för rapportering', 'Öppnas i en ny flik']);
  add('da', ['Filtrér efter type arbejde', 'Alle', 'Indberetningssider', 'Åbner i en ny fane']);
  add('nb', ['Filtrer etter type arbeid', 'Alle', 'Sider for timeføring', 'Åpnes i en ny fane']);
  add('fi', ['Suodata työn tyypin mukaan', 'Kaikki', 'Ilmoitussivustot', 'Avautuu uudelle välilehdelle']);
  add('pl', ['Filtruj według rodzaju pracy', 'Wszystko', 'Strony do rozliczeń', 'Otwiera się w nowej karcie']);
  add('cs', ['Filtrovat podle druhu práce', 'Vše', 'Stránky pro vykazování', 'Otevře se na nové kartě']);
  add('sk', ['Filtrovať podľa druhu práce', 'Všetko', 'Stránky na vykazovanie', 'Otvorí sa na novej karte']);
  add('hu', ['Szűrés munkatípus szerint', 'Összes', 'Elszámolási oldalak', 'Új lapon nyílik meg']);
  add('ro', ['Filtrează după tipul de muncă', 'Toate', 'Site-uri de raportare', 'Se deschide într-o filă nouă']);
  add('ru', ['Фильтр по виду работы', 'Все', 'Сайты для отчётов', 'Откроется в новой вкладке']);
  add('uk', ['Фільтр за видом роботи', 'Усі', 'Сайти для звітів', 'Відкриється в новій вкладці']);
  add('bg', ['Филтър по вид работа', 'Всички', 'Сайтове за отчитане', 'Отваря се в нов раздел']);
  add('hr', ['Filtriraj prema vrsti posla', 'Sve', 'Stranice za prijavu sati', 'Otvara se u novoj kartici']);
  add('el', ['Φιλτράρισμα ανά είδος εργασίας', 'Όλα', 'Ιστότοποι δήλωσης', 'Ανοίγει σε νέα καρτέλα']);
  add('tr', ['İş türüne göre filtrele', 'Tümü', 'Bildirim siteleri', 'Yeni sekmede açılır']);
})();
