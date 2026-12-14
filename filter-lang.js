/* 日历上「按工作类型筛选」那一排按钮的文字（app.js 的 renderFilter）。
 * 每种语言一段，直接并进各语言的词典（键名带 flt. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。三种工作本身的名字（Invigilation 等）不翻译，和申报网页上一致。
 *
 * flt.aria  这一排按钮的名称（读屏用）      flt.all  「全部」按钮
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, [aria, all]) => {
    if (!dicts[code]) return;
    Object.assign(dicts[code], { 'flt.aria': aria, 'flt.all': all });
  };

  /* 顺序：aria, all */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['按工作类型筛选', '全部']);
  add('zh-TW', ['依工作類型篩選', '全部']);
  add('ja', ['仕事の種類で絞り込む', 'すべて']);
  add('ko', ['업무 유형별로 보기', '전체']);
  add('vi', ['Lọc theo loại công việc', 'Tất cả']);
  add('th', ['กรองตามประเภทงาน', 'ทั้งหมด']);
  add('id', ['Saring menurut jenis pekerjaan', 'Semua']);
  add('ms', ['Tapis mengikut jenis kerja', 'Semua']);
  add('fil', ['I-filter ayon sa uri ng trabaho', 'Lahat']);
  add('hi', ['काम के प्रकार से छाँटें', 'सभी']);
  add('bn', ['কাজের ধরন অনুযায়ী বাছাই', 'সব']);
  add('ta', ['வேலை வகைப்படி வடிகட்டு', 'அனைத்தும்']);
  add('si', ['වැඩ වර්ගය අනුව පෙරන්න', 'සියල්ල']);
  add('ar', ['التصفية حسب نوع العمل', 'الكل']);
  add('he', ['סינון לפי סוג העבודה', 'הכול']);
  add('fa', ['فیلتر بر اساس نوع کار', 'همه']);
  add('ur', ['کام کی قسم کے لحاظ سے فلٹر', 'سب']);

  /* ======================= 欧洲 ======================= */
  add('en', ['Filter by type of work', 'All']);
  add('fr', ['Filtrer par type de travail', 'Tout']);
  add('de', ['Nach Art der Arbeit filtern', 'Alle']);
  add('es', ['Filtrar por tipo de trabajo', 'Todo']);
  add('it', ['Filtra per tipo di lavoro', 'Tutto']);
  add('pt', ['Filtrar por tipo de trabalho', 'Tudo']);
  add('nl', ['Filteren op soort werk', 'Alles']);
  add('sv', ['Filtrera efter typ av arbete', 'Alla']);
  add('da', ['Filtrér efter type arbejde', 'Alle']);
  add('nb', ['Filtrer etter type arbeid', 'Alle']);
  add('fi', ['Suodata työn tyypin mukaan', 'Kaikki']);
  add('pl', ['Filtruj według rodzaju pracy', 'Wszystko']);
  add('cs', ['Filtrovat podle druhu práce', 'Vše']);
  add('sk', ['Filtrovať podľa druhu práce', 'Všetko']);
  add('hu', ['Szűrés munkatípus szerint', 'Összes']);
  add('ro', ['Filtrează după tipul de muncă', 'Toate']);
  add('ru', ['Фильтр по виду работы', 'Все']);
  add('uk', ['Фільтр за видом роботи', 'Усі']);
  add('bg', ['Филтър по вид работа', 'Всички']);
  add('hr', ['Filtriraj prema vrsti posla', 'Sve']);
  add('el', ['Φιλτράρισμα ανά είδος εργασίας', 'Όλα']);
  add('tr', ['İş türüne göre filtrele', 'Tümü']);
})();
