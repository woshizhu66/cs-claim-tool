/* 侧边小窗（side.js）的界面文字。
 * 这个功能的词条单独放在这里，每种语言一段，加载时并进各语言的词典（键名前面加上 side.）。
 * 要排在 i18n.js 和 lang/ 里的语言文件之后、app.js 之前引入；缺的词条和其他文字一样退回英文。
 *
 * toggle / toggleDesc  设置里的开关和说明          notices  通知小窗的标题
 * add / edit           弹窗标题                    kind     类型（meeting 会议 / task 待办 / note 便签）
 * title / titlePh      标题和它的示例              text / textPh  内容和它的示例
 * time                 时间                        empty    还没有通知时的说明
 * next / nextEmpty     「接下来的工作」小窗        errTitle 没填标题时的提示
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, words) => {
    if (!dicts[code]) return;
    for (const k of Object.keys(words)) dicts[code][`side.${k}`] = words[k];
  };

  /* ======================= 亚洲 ======================= */
  add('zh-CN', {
    toggle: '侧边小窗', toggleDesc: '时钟、接下来的工作和我的通知：屏幕够宽时显示在页面两侧，不够宽时排在页面底部',
    notices: '我的通知', add: '添加通知', edit: '编辑通知',
    kind: '类型', meeting: '会议', task: '待办', note: '便签',
    title: '标题', titlePh: '例如：组会', text: '内容', textPh: '地点、链接、要准备的东西……', time: '时间',
    empty: '还没有通知。会议、要做的事、想记住的话，都可以挂在这里。',
    next: '接下来的工作', nextEmpty: '之后还没有排工作', errTitle: '请填写标题',
  });
  add('zh-TW', {
    toggle: '側邊小窗', toggleDesc: '時鐘、接下來的工作和我的通知：螢幕夠寬時顯示在頁面兩側，不夠寬時排在頁面底部',
    notices: '我的通知', add: '新增通知', edit: '編輯通知',
    kind: '類型', meeting: '會議', task: '待辦', note: '便條',
    title: '標題', titlePh: '例如：小組會議', text: '內容', textPh: '地點、連結、要準備的東西……', time: '時間',
    empty: '還沒有通知。會議、要做的事、想記住的話，都可以釘在這裡。',
    next: '接下來的工作', nextEmpty: '之後還沒有排工作', errTitle: '請填寫標題',
  });
  add('ja', {
    toggle: 'サイドパネル', toggleDesc: '時計、今後の勤務、自分のお知らせ。画面が広いときはページの両側に、狭いときはページの下に表示します',
    notices: 'お知らせ', add: 'お知らせを追加', edit: 'お知らせを編集',
    kind: '種類', meeting: '会議', task: 'やること', note: 'メモ',
    title: 'タイトル', titlePh: '例：研究室ミーティング', text: '内容', textPh: '場所、リンク、準備するものなど', time: '時刻',
    empty: 'お知らせはまだありません。会議、やること、覚えておきたいことをここに貼っておけます。',
    next: '今後の勤務', nextEmpty: '今後の勤務予定はありません', errTitle: 'タイトルを入力してください',
  });
  add('ko', {
    toggle: '사이드 패널', toggleDesc: '시계, 다가오는 근무, 내 메모를 화면이 넓으면 페이지 양옆에, 좁으면 페이지 아래에 표시합니다',
    notices: '내 메모', add: '메모 추가', edit: '메모 수정',
    kind: '종류', meeting: '회의', task: '할 일', note: '메모',
    title: '제목', titlePh: '예: 랩 미팅', text: '내용', textPh: '장소, 링크, 준비할 것 등', time: '시간',
    empty: '아직 메모가 없습니다. 회의, 할 일, 기억해 둘 내용을 여기에 붙여 두세요.',
    next: '다가오는 근무', nextEmpty: '예정된 근무가 없습니다', errTitle: '제목을 입력하세요',
  });
  add('vi', {
    toggle: 'Bảng bên', toggleDesc: 'Đồng hồ, công việc sắp tới và ghi chú của bạn: hiện hai bên trang trên màn hình rộng, hiện bên dưới trên màn hình hẹp',
    notices: 'Ghi chú của tôi', add: 'Thêm ghi chú', edit: 'Sửa ghi chú',
    kind: 'Loại', meeting: 'Cuộc họp', task: 'Việc cần làm', note: 'Ghi chú',
    title: 'Tiêu đề', titlePh: 'ví dụ: Họp nhóm', text: 'Nội dung', textPh: 'Địa điểm, liên kết, những thứ cần chuẩn bị…', time: 'Giờ',
    empty: 'Chưa có ghi chú nào. Hãy ghim cuộc họp, việc cần làm hoặc bất cứ điều gì cần nhớ vào đây.',
    next: 'Sắp tới', nextEmpty: 'Chưa có công việc nào sắp tới', errTitle: 'Vui lòng nhập tiêu đề',
  });
  add('th', {
    toggle: 'แผงด้านข้าง', toggleDesc: 'นาฬิกา งานที่กำลังจะมาถึง และโน้ตของคุณ: แสดงสองข้างของหน้าเมื่อจอกว้าง และแสดงด้านล่างเมื่อจอแคบ',
    notices: 'โน้ตของฉัน', add: 'เพิ่มโน้ต', edit: 'แก้ไขโน้ต',
    kind: 'ประเภท', meeting: 'ประชุม', task: 'สิ่งที่ต้องทำ', note: 'โน้ต',
    title: 'หัวข้อ', titlePh: 'เช่น ประชุมกลุ่ม', text: 'รายละเอียด', textPh: 'สถานที่ ลิงก์ สิ่งที่ต้องเตรียม…', time: 'เวลา',
    empty: 'ยังไม่มีโน้ต ปักหมุดการประชุม สิ่งที่ต้องทำ หรืออะไรก็ตามที่อยากจำไว้ที่นี่ได้เลย',
    next: 'กำลังจะมาถึง', nextEmpty: 'ยังไม่มีงานที่กำลังจะมาถึง', errTitle: 'กรุณากรอกหัวข้อ',
  });
  add('id', {
    toggle: 'Panel samping', toggleDesc: 'Jam, pekerjaan mendatang, dan catatan Anda: di samping halaman pada layar lebar, di bawahnya pada layar sempit',
    notices: 'Catatan saya', add: 'Tambah catatan', edit: 'Ubah catatan',
    kind: 'Jenis', meeting: 'Rapat', task: 'Tugas', note: 'Catatan',
    title: 'Judul', titlePh: 'mis. Rapat kelompok', text: 'Detail', textPh: 'Tempat, tautan, yang perlu disiapkan…', time: 'Waktu',
    empty: 'Belum ada catatan. Sematkan rapat, tugas, atau apa pun yang ingin diingat di sini.',
    next: 'Berikutnya', nextEmpty: 'Belum ada pekerjaan yang dijadwalkan', errTitle: 'Harap isi judul',
  });
  add('ms', {
    toggle: 'Panel sisi', toggleDesc: 'Jam, kerja akan datang dan nota anda: di sisi halaman pada skrin lebar, di bawahnya pada skrin sempit',
    notices: 'Nota saya', add: 'Tambah nota', edit: 'Edit nota',
    kind: 'Jenis', meeting: 'Mesyuarat', task: 'Tugasan', note: 'Nota',
    title: 'Tajuk', titlePh: 'cth. Mesyuarat kumpulan', text: 'Butiran', textPh: 'Tempat, pautan, apa yang perlu disediakan…', time: 'Masa',
    empty: 'Belum ada nota. Sematkan mesyuarat, tugasan atau apa-apa yang ingin diingati di sini.',
    next: 'Akan datang', nextEmpty: 'Tiada kerja akan datang dijadualkan', errTitle: 'Sila isi tajuk',
  });
  add('fil', {
    toggle: 'Mga panel sa gilid', toggleDesc: 'Orasan, mga paparating na trabaho at ang iyong mga tala: sa gilid ng pahina kapag malapad ang screen, sa ibaba kapag makitid',
    notices: 'Aking mga tala', add: 'Magdagdag ng tala', edit: 'I-edit ang tala',
    kind: 'Uri', meeting: 'Pulong', task: 'Gagawin', note: 'Tala',
    title: 'Pamagat', titlePh: 'hal. Pulong ng grupo', text: 'Detalye', textPh: 'Lugar, link, mga dapat ihanda…', time: 'Oras',
    empty: 'Wala pang tala. I-pin dito ang mga pulong, gagawin o anumang gustong tandaan.',
    next: 'Mga paparating', nextEmpty: 'Walang nakaiskedyul na paparating na trabaho', errTitle: 'Pakilagay ang pamagat',
  });
  add('hi', {
    toggle: 'साइड पैनल', toggleDesc: 'घड़ी, आने वाला काम और आपके नोट: चौड़ी स्क्रीन पर पेज के दोनों ओर, छोटी स्क्रीन पर पेज के नीचे',
    notices: 'मेरे नोट', add: 'नोट जोड़ें', edit: 'नोट संपादित करें',
    kind: 'प्रकार', meeting: 'मीटिंग', task: 'करने योग्य काम', note: 'नोट',
    title: 'शीर्षक', titlePh: 'जैसे: ग्रुप मीटिंग', text: 'विवरण', textPh: 'जगह, लिंक, क्या तैयार करना है…', time: 'समय',
    empty: 'अभी कोई नोट नहीं है। मीटिंग, करने योग्य काम या याद रखने लायक कोई भी बात यहाँ पिन करें।',
    next: 'आगे का काम', nextEmpty: 'आगे कोई काम तय नहीं है', errTitle: 'कृपया शीर्षक लिखें',
  });
  add('bn', {
    toggle: 'সাইড প্যানেল', toggleDesc: 'ঘড়ি, আসন্ন কাজ ও আপনার নোট: চওড়া স্ক্রিনে পৃষ্ঠার দুই পাশে, সরু স্ক্রিনে পৃষ্ঠার নিচে',
    notices: 'আমার নোট', add: 'নোট যোগ করুন', edit: 'নোট সম্পাদনা করুন',
    kind: 'ধরন', meeting: 'মিটিং', task: 'করণীয়', note: 'নোট',
    title: 'শিরোনাম', titlePh: 'যেমন: গ্রুপ মিটিং', text: 'বিবরণ', textPh: 'স্থান, লিংক, কী প্রস্তুত করতে হবে…', time: 'সময়',
    empty: 'এখনো কোনো নোট নেই। মিটিং, করণীয় বা মনে রাখার মতো যেকোনো কিছু এখানে পিন করে রাখুন।',
    next: 'আসন্ন কাজ', nextEmpty: 'সামনে কোনো কাজ নির্ধারিত নেই', errTitle: 'অনুগ্রহ করে শিরোনাম লিখুন',
  });
  add('ta', {
    toggle: 'பக்கப் பலகங்கள்', toggleDesc: 'கடிகாரம், வரவிருக்கும் வேலை, உங்கள் குறிப்புகள்: அகலமான திரையில் பக்கத்தின் இருபுறமும், குறுகிய திரையில் பக்கத்தின் கீழேயும் காட்டப்படும்',
    notices: 'என் குறிப்புகள்', add: 'குறிப்பைச் சேர்', edit: 'குறிப்பைத் திருத்து',
    kind: 'வகை', meeting: 'கூட்டம்', task: 'செய்ய வேண்டியது', note: 'குறிப்பு',
    title: 'தலைப்பு', titlePh: 'எ.கா. குழுக் கூட்டம்', text: 'விவரம்', textPh: 'இடம், இணைப்பு, தயார் செய்ய வேண்டியவை…', time: 'நேரம்',
    empty: 'இன்னும் குறிப்புகள் இல்லை. கூட்டங்கள், செய்ய வேண்டியவை அல்லது நினைவில் வைக்க வேண்டிய எதையும் இங்கே பொருத்தி வைக்கலாம்.',
    next: 'வரவிருக்கும் வேலை', nextEmpty: 'வரவிருக்கும் வேலை எதுவும் திட்டமிடப்படவில்லை', errTitle: 'தலைப்பை உள்ளிடவும்',
  });
  add('si', {
    toggle: 'පැති පුවරු', toggleDesc: 'ඔරලෝසුව, ඉදිරි වැඩ සහ ඔබේ සටහන්: පළල් තිරවල පිටුවේ දෙපැත්තේ, පටු තිරවල පිටුවට පහළින්',
    notices: 'මගේ සටහන්', add: 'සටහනක් එක් කරන්න', edit: 'සටහන සංස්කරණය කරන්න',
    kind: 'වර්ගය', meeting: 'රැස්වීම', task: 'කළ යුතු දේ', note: 'සටහන',
    title: 'මාතෘකාව', titlePh: 'උදා: කණ්ඩායම් රැස්වීම', text: 'විස්තර', textPh: 'ස්ථානය, සබැඳිය, සූදානම් කළ යුතු දේ…', time: 'වේලාව',
    empty: 'තවම සටහන් නැත. රැස්වීම්, කළ යුතු දේ හෝ මතක තබා ගත යුතු ඕනෑම දෙයක් මෙහි අමුණා තබන්න.',
    next: 'ඉදිරි වැඩ', nextEmpty: 'ඉදිරියට සැලසුම් කළ වැඩ නැත', errTitle: 'කරුණාකර මාතෘකාවක් ඇතුළත් කරන්න',
  });
  add('ar', {
    toggle: 'اللوحات الجانبية', toggleDesc: 'الساعة والعمل القادم وملاحظاتك: على جانبي الصفحة في الشاشات العريضة، وأسفلها في الشاشات الضيقة',
    notices: 'ملاحظاتي', add: 'إضافة ملاحظة', edit: 'تعديل الملاحظة',
    kind: 'النوع', meeting: 'اجتماع', task: 'مهمة', note: 'ملاحظة',
    title: 'العنوان', titlePh: 'مثال: اجتماع المجموعة', text: 'التفاصيل', textPh: 'المكان، رابط، ما يجب تحضيره…', time: 'الوقت',
    empty: 'لا توجد ملاحظات بعد. ثبّت هنا الاجتماعات والمهام وكل ما تريد تذكّره.',
    next: 'العمل القادم', nextEmpty: 'لا يوجد عمل قادم مجدول', errTitle: 'يرجى إدخال عنوان',
  });
  add('he', {
    toggle: 'חלוניות צד', toggleDesc: 'שעון, העבודה הקרובה וההערות שלך: בצדי הדף במסכים רחבים, ומתחתיו במסכים צרים',
    notices: 'ההערות שלי', add: 'הוספת הערה', edit: 'עריכת הערה',
    kind: 'סוג', meeting: 'פגישה', task: 'משימה', note: 'הערה',
    title: 'כותרת', titlePh: 'לדוגמה: פגישת קבוצה', text: 'פרטים', textPh: 'מקום, קישור, מה להכין…', time: 'שעה',
    empty: 'אין עדיין הערות. אפשר להצמיד כאן פגישות, משימות או כל דבר שכדאי לזכור.',
    next: 'העבודה הקרובה', nextEmpty: 'אין עבודה קרובה מתוכננת', errTitle: 'יש להזין כותרת',
  });
  add('fa', {
    toggle: 'پنل‌های کناری', toggleDesc: 'ساعت، کارهای پیش‌رو و یادداشت‌های شما: در صفحه‌های عریض در دو طرف صفحه و در صفحه‌های باریک زیر آن',
    notices: 'یادداشت‌های من', add: 'افزودن یادداشت', edit: 'ویرایش یادداشت',
    kind: 'نوع', meeting: 'جلسه', task: 'وظیفه', note: 'یادداشت',
    title: 'عنوان', titlePh: 'مثلاً: جلسهٔ گروه', text: 'جزئیات', textPh: 'مکان، پیوند، چیزهایی که باید آماده شود…', time: 'ساعت',
    empty: 'هنوز یادداشتی نیست. جلسه‌ها، وظیفه‌ها یا هر چیزی را که می‌خواهید یادتان بماند اینجا سنجاق کنید.',
    next: 'کارهای پیش‌رو', nextEmpty: 'کار پیش‌رویی برنامه‌ریزی نشده است', errTitle: 'لطفاً عنوان را وارد کنید',
  });
  add('ur', {
    toggle: 'سائیڈ پینل', toggleDesc: 'گھڑی، آنے والا کام اور آپ کے نوٹس: چوڑی اسکرین پر صفحے کے دونوں طرف، تنگ اسکرین پر صفحے کے نیچے',
    notices: 'میرے نوٹس', add: 'نوٹ شامل کریں', edit: 'نوٹ میں ترمیم کریں',
    kind: 'قسم', meeting: 'میٹنگ', task: 'کرنے کا کام', note: 'نوٹ',
    title: 'عنوان', titlePh: 'مثلاً: گروپ میٹنگ', text: 'تفصیل', textPh: 'جگہ، لنک، کیا تیار کرنا ہے…', time: 'وقت',
    empty: 'ابھی کوئی نوٹ نہیں۔ میٹنگز، کرنے کے کام یا یاد رکھنے کی کوئی بھی بات یہاں پِن کریں۔',
    next: 'آنے والا کام', nextEmpty: 'آگے کوئی کام طے نہیں ہے', errTitle: 'براہِ کرم عنوان درج کریں',
  });

  /* ======================= 欧洲 ======================= */
  add('en', {
    toggle: 'Side panels', toggleDesc: 'Clock, upcoming work and your notices: beside the page on wide screens, below it on narrow ones',
    notices: 'My notices', add: 'Add notice', edit: 'Edit notice',
    kind: 'Type', meeting: 'Meeting', task: 'To-do', note: 'Note',
    title: 'Title', titlePh: 'e.g. Group meeting', text: 'Details', textPh: 'Where, a link, what to prepare…', time: 'Time',
    empty: 'No notices yet. Pin meetings, things to do or anything worth remembering here.',
    next: 'Coming up', nextEmpty: 'No upcoming work scheduled', errTitle: 'Please enter a title',
  });
  add('fr', {
    toggle: 'Panneaux latéraux', toggleDesc: 'Horloge, travail à venir et vos mémos : de chaque côté de la page sur grand écran, en dessous sur petit écran',
    notices: 'Mes mémos', add: 'Ajouter un mémo', edit: 'Modifier le mémo',
    kind: 'Type', meeting: 'Réunion', task: 'À faire', note: 'Note',
    title: 'Titre', titlePh: 'p. ex. Réunion d’équipe', text: 'Détails', textPh: 'Lieu, lien, choses à préparer…', time: 'Heure',
    empty: 'Aucun mémo pour l’instant. Épinglez ici vos réunions, vos tâches ou tout ce que vous voulez garder en tête.',
    next: 'À venir', nextEmpty: 'Aucun travail prévu', errTitle: 'Veuillez saisir un titre',
  });
  add('de', {
    toggle: 'Seitenleisten', toggleDesc: 'Uhr, anstehende Arbeit und eigene Notizen: auf breiten Bildschirmen neben der Seite, auf schmalen darunter',
    notices: 'Meine Notizen', add: 'Notiz hinzufügen', edit: 'Notiz bearbeiten',
    kind: 'Art', meeting: 'Besprechung', task: 'Aufgabe', note: 'Notiz',
    title: 'Titel', titlePh: 'z. B. Gruppenmeeting', text: 'Details', textPh: 'Ort, Link, was vorzubereiten ist …', time: 'Uhrzeit',
    empty: 'Noch keine Notizen. Besprechungen, Aufgaben oder alles, was man sich merken möchte, lassen sich hier anheften.',
    next: 'Demnächst', nextEmpty: 'Keine anstehende Arbeit geplant', errTitle: 'Bitte einen Titel eingeben',
  });
  add('es', {
    toggle: 'Paneles laterales', toggleDesc: 'Reloj, próximo trabajo y tus avisos: a los lados de la página en pantallas anchas y debajo en las estrechas',
    notices: 'Mis avisos', add: 'Añadir aviso', edit: 'Editar aviso',
    kind: 'Tipo', meeting: 'Reunión', task: 'Tarea', note: 'Nota',
    title: 'Título', titlePh: 'p. ej. Reunión de grupo', text: 'Detalles', textPh: 'Lugar, enlace, qué preparar…', time: 'Hora',
    empty: 'Aún no hay avisos. Fija aquí reuniones, tareas o cualquier cosa que quieras recordar.',
    next: 'Próximamente', nextEmpty: 'No hay trabajo programado', errTitle: 'Escribe un título',
  });
  add('it', {
    toggle: 'Pannelli laterali', toggleDesc: 'Orologio, prossimi lavori e le tue note: ai lati della pagina sugli schermi larghi, sotto su quelli stretti',
    notices: 'Le mie note', add: 'Aggiungi nota', edit: 'Modifica nota',
    kind: 'Tipo', meeting: 'Riunione', task: 'Da fare', note: 'Nota',
    title: 'Titolo', titlePh: 'es. Riunione di gruppo', text: 'Dettagli', textPh: 'Luogo, link, cosa preparare…', time: 'Ora',
    empty: 'Ancora nessuna nota. Fissa qui riunioni, cose da fare o qualsiasi cosa tu voglia ricordare.',
    next: 'In arrivo', nextEmpty: 'Nessun lavoro in programma', errTitle: 'Inserisci un titolo',
  });
  add('pt', {
    toggle: 'Painéis laterais', toggleDesc: 'Relógio, próximos trabalhos e as suas notas: ao lado da página em ecrãs largos, por baixo em ecrãs estreitos',
    notices: 'As minhas notas', add: 'Adicionar nota', edit: 'Editar nota',
    kind: 'Tipo', meeting: 'Reunião', task: 'A fazer', note: 'Nota',
    title: 'Título', titlePh: 'p. ex. Reunião de grupo', text: 'Detalhes', textPh: 'Local, ligação, o que preparar…', time: 'Hora',
    empty: 'Ainda não há notas. Afixe aqui reuniões, coisas a fazer ou tudo o que queira lembrar.',
    next: 'A seguir', nextEmpty: 'Não há trabalho agendado', errTitle: 'Introduza um título',
  });
  add('nl', {
    toggle: 'Zijpanelen', toggleDesc: 'Klok, komend werk en je eigen notities: naast de pagina op brede schermen, eronder op smalle',
    notices: 'Mijn notities', add: 'Notitie toevoegen', edit: 'Notitie bewerken',
    kind: 'Type', meeting: 'Vergadering', task: 'Taak', note: 'Notitie',
    title: 'Titel', titlePh: 'bijv. Groepsoverleg', text: 'Details', textPh: 'Locatie, link, wat je moet voorbereiden…', time: 'Tijd',
    empty: 'Nog geen notities. Zet hier vergaderingen, taken of andere dingen die je wilt onthouden.',
    next: 'Binnenkort', nextEmpty: 'Geen komend werk gepland', errTitle: 'Vul een titel in',
  });
  add('sv', {
    toggle: 'Sidopaneler', toggleDesc: 'Klocka, kommande arbete och dina egna anteckningar: bredvid sidan på breda skärmar, under den på smala',
    notices: 'Mina anteckningar', add: 'Lägg till anteckning', edit: 'Redigera anteckning',
    kind: 'Typ', meeting: 'Möte', task: 'Att göra', note: 'Anteckning',
    title: 'Rubrik', titlePh: 't.ex. Gruppmöte', text: 'Detaljer', textPh: 'Plats, länk, vad som ska förberedas…', time: 'Tid',
    empty: 'Inga anteckningar ännu. Fäst möten, saker att göra eller annat du vill komma ihåg här.',
    next: 'På gång', nextEmpty: 'Inget kommande arbete inplanerat', errTitle: 'Ange en rubrik',
  });
  add('da', {
    toggle: 'Sidepaneler', toggleDesc: 'Ur, kommende arbejde og dine egne noter: ved siden af siden på brede skærme, under den på smalle',
    notices: 'Mine noter', add: 'Tilføj note', edit: 'Rediger note',
    kind: 'Type', meeting: 'Møde', task: 'Opgave', note: 'Note',
    title: 'Titel', titlePh: 'f.eks. Gruppemøde', text: 'Detaljer', textPh: 'Sted, link, hvad der skal forberedes…', time: 'Tidspunkt',
    empty: 'Ingen noter endnu. Fastgør møder, opgaver eller andet, du vil huske, her.',
    next: 'Kommende', nextEmpty: 'Intet kommende arbejde planlagt', errTitle: 'Angiv en titel',
  });
  add('nb', {
    toggle: 'Sidepaneler', toggleDesc: 'Klokke, kommende arbeid og dine egne notater: ved siden av siden på brede skjermer, under den på smale',
    notices: 'Mine notater', add: 'Legg til notat', edit: 'Rediger notat',
    kind: 'Type', meeting: 'Møte', task: 'Gjøremål', note: 'Notat',
    title: 'Tittel', titlePh: 'f.eks. Gruppemøte', text: 'Detaljer', textPh: 'Sted, lenke, hva som må forberedes…', time: 'Klokkeslett',
    empty: 'Ingen notater ennå. Fest møter, gjøremål eller annet du vil huske her.',
    next: 'Kommende', nextEmpty: 'Ikke noe kommende arbeid planlagt', errTitle: 'Skriv inn en tittel',
  });
  add('fi', {
    toggle: 'Sivupaneelit', toggleDesc: 'Kello, tulevat työt ja omat muistiinpanot: leveällä näytöllä sivun vieressä, kapealla sen alla',
    notices: 'Omat muistiinpanot', add: 'Lisää muistiinpano', edit: 'Muokkaa muistiinpanoa',
    kind: 'Tyyppi', meeting: 'Kokous', task: 'Tehtävä', note: 'Muistiinpano',
    title: 'Otsikko', titlePh: 'esim. Ryhmäpalaveri', text: 'Lisätiedot', textPh: 'Paikka, linkki, mitä pitää valmistella…', time: 'Kellonaika',
    empty: 'Ei vielä muistiinpanoja. Kiinnitä tähän kokoukset, tehtävät tai muut muistettavat asiat.',
    next: 'Tulossa', nextEmpty: 'Ei tulevia töitä', errTitle: 'Anna otsikko',
  });
  add('pl', {
    toggle: 'Panele boczne', toggleDesc: 'Zegar, nadchodząca praca i własne notatki: na szerokich ekranach obok strony, na wąskich pod nią',
    notices: 'Moje notatki', add: 'Dodaj notatkę', edit: 'Edytuj notatkę',
    kind: 'Rodzaj', meeting: 'Spotkanie', task: 'Do zrobienia', note: 'Notatka',
    title: 'Tytuł', titlePh: 'np. Spotkanie grupy', text: 'Szczegóły', textPh: 'Miejsce, link, co przygotować…', time: 'Godzina',
    empty: 'Nie ma jeszcze notatek. Przypnij tu spotkania, rzeczy do zrobienia lub cokolwiek, o czym chcesz pamiętać.',
    next: 'Nadchodzące', nextEmpty: 'Brak zaplanowanej pracy', errTitle: 'Wpisz tytuł',
  });
  add('cs', {
    toggle: 'Postranní panely', toggleDesc: 'Hodiny, nadcházející práce a vlastní poznámky: na širokých obrazovkách vedle stránky, na úzkých pod ní',
    notices: 'Moje poznámky', add: 'Přidat poznámku', edit: 'Upravit poznámku',
    kind: 'Typ', meeting: 'Schůzka', task: 'Úkol', note: 'Poznámka',
    title: 'Název', titlePh: 'např. Schůzka skupiny', text: 'Podrobnosti', textPh: 'Místo, odkaz, co připravit…', time: 'Čas',
    empty: 'Zatím žádné poznámky. Připněte si sem schůzky, úkoly nebo cokoli, co si chcete zapamatovat.',
    next: 'Nadcházející', nextEmpty: 'Žádná naplánovaná práce', errTitle: 'Zadejte název',
  });
  add('sk', {
    toggle: 'Bočné panely', toggleDesc: 'Hodiny, nadchádzajúca práca a vlastné poznámky: na širokých obrazovkách vedľa stránky, na úzkych pod ňou',
    notices: 'Moje poznámky', add: 'Pridať poznámku', edit: 'Upraviť poznámku',
    kind: 'Typ', meeting: 'Stretnutie', task: 'Úloha', note: 'Poznámka',
    title: 'Názov', titlePh: 'napr. Stretnutie skupiny', text: 'Podrobnosti', textPh: 'Miesto, odkaz, čo pripraviť…', time: 'Čas',
    empty: 'Zatiaľ žiadne poznámky. Pripnite si sem stretnutia, úlohy alebo čokoľvek, čo si chcete zapamätať.',
    next: 'Nadchádzajúce', nextEmpty: 'Žiadna naplánovaná práca', errTitle: 'Zadajte názov',
  });
  add('hu', {
    toggle: 'Oldalsó panelek', toggleDesc: 'Óra, közelgő munkák és saját jegyzetek: széles képernyőn az oldal két szélén, keskenyen az oldal alján',
    notices: 'Jegyzeteim', add: 'Jegyzet hozzáadása', edit: 'Jegyzet szerkesztése',
    kind: 'Típus', meeting: 'Megbeszélés', task: 'Teendő', note: 'Jegyzet',
    title: 'Cím', titlePh: 'pl. Csoportmegbeszélés', text: 'Részletek', textPh: 'Helyszín, link, mit kell előkészíteni…', time: 'Időpont',
    empty: 'Még nincs jegyzet. Ide kitűzheti a megbeszéléseket, teendőket vagy bármit, amit nem szeretne elfelejteni.',
    next: 'Közelgő munkák', nextEmpty: 'Nincs ütemezett közelgő munka', errTitle: 'Adjon meg egy címet',
  });
  add('ro', {
    toggle: 'Panouri laterale', toggleDesc: 'Ceas, activitățile următoare și notițele tale: lângă pagină pe ecranele late, sub ea pe cele înguste',
    notices: 'Notițele mele', add: 'Adaugă notiță', edit: 'Editează notița',
    kind: 'Tip', meeting: 'Ședință', task: 'De făcut', note: 'Notiță',
    title: 'Titlu', titlePh: 'de ex. Ședința grupului', text: 'Detalii', textPh: 'Loc, link, ce trebuie pregătit…', time: 'Ora',
    empty: 'Încă nu există notițe. Fixează aici ședințe, lucruri de făcut sau orice vrei să ții minte.',
    next: 'Urmează', nextEmpty: 'Nicio activitate programată', errTitle: 'Introdu un titlu',
  });
  add('ru', {
    toggle: 'Боковые панели', toggleDesc: 'Часы, ближайшая работа и ваши заметки: на широких экранах по бокам страницы, на узких — под ней',
    notices: 'Мои заметки', add: 'Добавить заметку', edit: 'Изменить заметку',
    kind: 'Тип', meeting: 'Встреча', task: 'Дело', note: 'Заметка',
    title: 'Заголовок', titlePh: 'например: Встреча группы', text: 'Подробности', textPh: 'Место, ссылка, что подготовить…', time: 'Время',
    empty: 'Заметок пока нет. Закрепите здесь встречи, дела или всё, что хочется не забыть.',
    next: 'Ближайшая работа', nextEmpty: 'Запланированной работы нет', errTitle: 'Введите заголовок',
  });
  add('uk', {
    toggle: 'Бічні панелі', toggleDesc: 'Годинник, найближча робота та ваші нотатки: на широких екранах обабіч сторінки, на вузьких — під нею',
    notices: 'Мої нотатки', add: 'Додати нотатку', edit: 'Змінити нотатку',
    kind: 'Тип', meeting: 'Зустріч', task: 'Справа', note: 'Нотатка',
    title: 'Заголовок', titlePh: 'наприклад: Зустріч групи', text: 'Подробиці', textPh: 'Місце, посилання, що підготувати…', time: 'Час',
    empty: 'Нотаток поки немає. Закріпіть тут зустрічі, справи або все, що хочете не забути.',
    next: 'Найближча робота', nextEmpty: 'Запланованої роботи немає', errTitle: 'Введіть заголовок',
  });
  add('bg', {
    toggle: 'Странични панели', toggleDesc: 'Часовник, предстояща работа и вашите бележки: на широки екрани отстрани на страницата, на тесни — под нея',
    notices: 'Моите бележки', add: 'Добавяне на бележка', edit: 'Редактиране на бележка',
    kind: 'Вид', meeting: 'Среща', task: 'Задача', note: 'Бележка',
    title: 'Заглавие', titlePh: 'напр. Среща на групата', text: 'Подробности', textPh: 'Място, връзка, какво да се подготви…', time: 'Час',
    empty: 'Още няма бележки. Закачете тук срещи, задачи или всичко, което искате да запомните.',
    next: 'Предстояща работа', nextEmpty: 'Няма планирана предстояща работа', errTitle: 'Въведете заглавие',
  });
  add('hr', {
    toggle: 'Bočne ploče', toggleDesc: 'Sat, nadolazeći posao i vaše bilješke: na širokim zaslonima uz stranicu, na uskima ispod nje',
    notices: 'Moje bilješke', add: 'Dodaj bilješku', edit: 'Uredi bilješku',
    kind: 'Vrsta', meeting: 'Sastanak', task: 'Zadatak', note: 'Bilješka',
    title: 'Naslov', titlePh: 'npr. Sastanak grupe', text: 'Pojedinosti', textPh: 'Mjesto, poveznica, što treba pripremiti…', time: 'Vrijeme',
    empty: 'Još nema bilješki. Ovdje prikvačite sastanke, zadatke ili bilo što što želite zapamtiti.',
    next: 'Nadolazeće', nextEmpty: 'Nema zakazanog nadolazećeg posla', errTitle: 'Unesite naslov',
  });
  add('el', {
    toggle: 'Πλαϊνά πλαίσια', toggleDesc: 'Ρολόι, επόμενες εργασίες και οι σημειώσεις σας: δίπλα στη σελίδα σε φαρδιές οθόνες, κάτω από αυτήν σε στενές',
    notices: 'Οι σημειώσεις μου', add: 'Προσθήκη σημείωσης', edit: 'Επεξεργασία σημείωσης',
    kind: 'Τύπος', meeting: 'Συνάντηση', task: 'Εκκρεμότητα', note: 'Σημείωση',
    title: 'Τίτλος', titlePh: 'π.χ. Συνάντηση ομάδας', text: 'Λεπτομέρειες', textPh: 'Τοποθεσία, σύνδεσμος, τι πρέπει να ετοιμαστεί…', time: 'Ώρα',
    empty: 'Δεν υπάρχουν ακόμη σημειώσεις. Καρφιτσώστε εδώ συναντήσεις, εκκρεμότητες ή οτιδήποτε θέλετε να θυμάστε.',
    next: 'Επόμενες εργασίες', nextEmpty: 'Δεν υπάρχει προγραμματισμένη εργασία', errTitle: 'Εισαγάγετε έναν τίτλο',
  });
  add('tr', {
    toggle: 'Yan paneller', toggleDesc: 'Saat, yaklaşan işler ve kendi notlarınız: geniş ekranlarda sayfanın iki yanında, dar ekranlarda sayfanın altında',
    notices: 'Notlarım', add: 'Not ekle', edit: 'Notu düzenle',
    kind: 'Tür', meeting: 'Toplantı', task: 'Yapılacak', note: 'Not',
    title: 'Başlık', titlePh: 'örn. Grup toplantısı', text: 'Ayrıntılar', textPh: 'Yer, bağlantı, hazırlanacaklar…', time: 'Saat',
    empty: 'Henüz not yok. Toplantıları, yapılacakları veya hatırlamak istediğiniz her şeyi buraya iğneleyin.',
    next: 'Yaklaşan işler', nextEmpty: 'Planlanmış yaklaşan iş yok', errTitle: 'Lütfen bir başlık girin',
  });
})();
