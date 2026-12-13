/* 侧边小窗（side.js）的界面文字。
 * 这个功能的词条单独放在这里，每种语言一段，加载时并进各语言的词典（键名前面加上 side.）。
 * 要排在 i18n.js 和 lang/ 里的语言文件之后、app.js 之前引入；缺的词条和其他文字一样退回英文。
 *
 * alertLead / alertLeadDesc / alertOff  设置里「开始前提醒」的名称、说明和「不提醒」   alertTitle  开始前弹出的提示窗口的标题
 * toggle / toggleDesc  设置里的开关和说明
 * add / edit           弹窗标题                    kind     类型（meeting 会议 / task 待办 / note 便签）
 * title / titlePh      标题和它的示例              text / textPh  内容和它的示例
 * time                 时间                        empty    「接下来」里什么也没有时的说明
 * next                 「接下来」小窗（工作和通知）的标题    errTitle 没填标题时的提示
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
    toggle: '侧边小窗', toggleDesc: '时钟和「接下来」（工作和我的通知）：屏幕够宽时显示在页面两侧，不够宽时排在页面底部',
    add: '添加通知', edit: '编辑通知',
    kind: '类型', meeting: '会议', task: '待办', note: '便签',
    title: '标题', titlePh: '例如：组会', text: '内容', textPh: '地点、链接、要准备的东西……', time: '时间',
    empty: '接下来还没有安排。工作、会议、要做的事、想记住的话，都可以加在这里。',
    next: '接下来', errTitle: '请填写标题',
    alertLead: '开始前提醒', alertOff: '不提醒', alertTitle: '马上要开始了',
    alertLeadDesc: '带时间的通知和日历里的工作，开始前这么久弹出提示窗口（页面开着时）。',
  });
  add('zh-TW', {
    toggle: '側邊小窗', toggleDesc: '時鐘和「接下來」（工作和我的通知）：螢幕夠寬時顯示在頁面兩側，不夠寬時排在頁面底部',
    add: '新增通知', edit: '編輯通知',
    kind: '類型', meeting: '會議', task: '待辦', note: '便條',
    title: '標題', titlePh: '例如：小組會議', text: '內容', textPh: '地點、連結、要準備的東西……', time: '時間',
    empty: '接下來還沒有安排。工作、會議、要做的事、想記住的話，都可以加在這裡。',
    next: '接下來', errTitle: '請填寫標題',
    alertLead: '開始前提醒', alertOff: '不提醒', alertTitle: '快要開始了',
    alertLeadDesc: '有設定時間的通知和日曆裡的工作，開始前這麼久跳出提示視窗（頁面開著時）。',
  });
  add('ja', {
    toggle: 'サイドパネル', toggleDesc: '時計と「これからの予定」（勤務と自分のお知らせ）。画面が広いときはページの両側に、狭いときはページの下に表示します',
    add: 'お知らせを追加', edit: 'お知らせを編集',
    kind: '種類', meeting: '会議', task: 'やること', note: 'メモ',
    title: 'タイトル', titlePh: '例：研究室ミーティング', text: '内容', textPh: '場所、リンク、準備するものなど', time: '時刻',
    empty: 'これからの予定はまだありません。勤務、会議、やること、覚えておきたいことをここに追加できます。',
    next: 'これからの予定', errTitle: 'タイトルを入力してください',
    alertLead: '開始前のお知らせ', alertOff: '知らせない', alertTitle: 'まもなく始まります',
    alertLeadDesc: '時刻を設定したお知らせとカレンダーの勤務を、開始のこの時間前にポップアップで知らせます（ページを開いているとき）。',
  });
  add('ko', {
    toggle: '사이드 패널', toggleDesc: '시계와 다가오는 일정(근무와 내 메모)을 화면이 넓으면 페이지 양옆에, 좁으면 페이지 아래에 표시합니다',
    add: '메모 추가', edit: '메모 수정',
    kind: '종류', meeting: '회의', task: '할 일', note: '메모',
    title: '제목', titlePh: '예: 랩 미팅', text: '내용', textPh: '장소, 링크, 준비할 것 등', time: '시간',
    empty: '아직 다가오는 일정이 없습니다. 근무, 회의, 할 일, 기억해 둘 내용을 여기에 추가하세요.',
    next: '다가오는 일정', errTitle: '제목을 입력하세요',
    alertLead: '시작 전 알림', alertOff: '알리지 않음', alertTitle: '곧 시작합니다',
    alertLeadDesc: '시간이 정해진 메모와 캘린더의 근무를 시작하기 이만큼 전에 팝업으로 알려 줍니다(페이지가 열려 있을 때).',
  });
  add('vi', {
    toggle: 'Bảng bên', toggleDesc: 'Đồng hồ và mục Sắp tới (công việc và ghi chú của bạn): hiện hai bên trang trên màn hình rộng, hiện bên dưới trên màn hình hẹp',
    add: 'Thêm ghi chú', edit: 'Sửa ghi chú',
    kind: 'Loại', meeting: 'Cuộc họp', task: 'Việc cần làm', note: 'Ghi chú',
    title: 'Tiêu đề', titlePh: 'ví dụ: Họp nhóm', text: 'Nội dung', textPh: 'Địa điểm, liên kết, những thứ cần chuẩn bị…', time: 'Giờ',
    empty: 'Chưa có gì sắp tới. Hãy thêm công việc, cuộc họp, việc cần làm hoặc bất cứ điều gì cần nhớ vào đây.',
    next: 'Sắp tới', errTitle: 'Vui lòng nhập tiêu đề',
    alertLead: 'Nhắc trước khi bắt đầu', alertOff: 'Không nhắc', alertTitle: 'Sắp bắt đầu',
    alertLeadDesc: 'Ghi chú có giờ và công việc trong lịch sẽ hiện cửa sổ nhắc trước giờ bắt đầu chừng này thời gian (khi trang đang mở).',
  });
  add('th', {
    toggle: 'แผงด้านข้าง', toggleDesc: 'นาฬิกา และรายการที่กำลังจะมาถึง (งานและโน้ตของคุณ): แสดงสองข้างของหน้าเมื่อจอกว้าง และแสดงด้านล่างเมื่อจอแคบ',
    add: 'เพิ่มโน้ต', edit: 'แก้ไขโน้ต',
    kind: 'ประเภท', meeting: 'ประชุม', task: 'สิ่งที่ต้องทำ', note: 'โน้ต',
    title: 'หัวข้อ', titlePh: 'เช่น ประชุมกลุ่ม', text: 'รายละเอียด', textPh: 'สถานที่ ลิงก์ สิ่งที่ต้องเตรียม…', time: 'เวลา',
    empty: 'ยังไม่มีอะไรที่กำลังจะมาถึง เพิ่มงาน การประชุม สิ่งที่ต้องทำ หรืออะไรก็ตามที่อยากจำไว้ที่นี่ได้เลย',
    next: 'กำลังจะมาถึง', errTitle: 'กรุณากรอกหัวข้อ',
    alertLead: 'เตือนก่อนเริ่ม', alertOff: 'ไม่เตือน', alertTitle: 'ใกล้จะเริ่มแล้ว',
    alertLeadDesc: 'โน้ตที่ระบุเวลาและงานในปฏิทินจะเด้งหน้าต่างเตือนก่อนเริ่มตามเวลานี้ (เมื่อเปิดหน้าเว็บไว้)',
  });
  add('id', {
    toggle: 'Panel samping', toggleDesc: 'Jam dan Berikutnya (pekerjaan serta catatan Anda): di samping halaman pada layar lebar, di bawahnya pada layar sempit',
    add: 'Tambah catatan', edit: 'Ubah catatan',
    kind: 'Jenis', meeting: 'Rapat', task: 'Tugas', note: 'Catatan',
    title: 'Judul', titlePh: 'mis. Rapat kelompok', text: 'Detail', textPh: 'Tempat, tautan, yang perlu disiapkan…', time: 'Waktu',
    empty: 'Belum ada yang dijadwalkan. Tambahkan pekerjaan, rapat, tugas, atau apa pun yang ingin diingat di sini.',
    next: 'Berikutnya', errTitle: 'Harap isi judul',
    alertLead: 'Pengingat sebelum mulai', alertOff: 'Tidak diingatkan', alertTitle: 'Segera dimulai',
    alertLeadDesc: 'Catatan berjam dan pekerjaan di kalender memunculkan jendela pengingat sekian lama sebelum dimulai (saat halaman terbuka).',
  });
  add('ms', {
    toggle: 'Panel sisi', toggleDesc: 'Jam dan Akan datang (kerja serta nota anda): di sisi halaman pada skrin lebar, di bawahnya pada skrin sempit',
    add: 'Tambah nota', edit: 'Edit nota',
    kind: 'Jenis', meeting: 'Mesyuarat', task: 'Tugasan', note: 'Nota',
    title: 'Tajuk', titlePh: 'cth. Mesyuarat kumpulan', text: 'Butiran', textPh: 'Tempat, pautan, apa yang perlu disediakan…', time: 'Masa',
    empty: 'Belum ada apa-apa yang akan datang. Tambah kerja, mesyuarat, tugasan atau apa-apa yang ingin diingati di sini.',
    next: 'Akan datang', errTitle: 'Sila isi tajuk',
    alertLead: 'Peringatan sebelum mula', alertOff: 'Tiada peringatan', alertTitle: 'Akan bermula tidak lama lagi',
    alertLeadDesc: 'Nota yang bermasa dan kerja dalam kalendar akan memaparkan tetingkap peringatan selama ini sebelum bermula (semasa halaman dibuka).',
  });
  add('fil', {
    toggle: 'Mga panel sa gilid', toggleDesc: 'Orasan at Mga paparating (trabaho at ang iyong mga tala): sa gilid ng pahina kapag malapad ang screen, sa ibaba kapag makitid',
    add: 'Magdagdag ng tala', edit: 'I-edit ang tala',
    kind: 'Uri', meeting: 'Pulong', task: 'Gagawin', note: 'Tala',
    title: 'Pamagat', titlePh: 'hal. Pulong ng grupo', text: 'Detalye', textPh: 'Lugar, link, mga dapat ihanda…', time: 'Oras',
    empty: 'Wala pang paparating. Idagdag dito ang trabaho, mga pulong, gagawin o anumang gustong tandaan.',
    next: 'Mga paparating', errTitle: 'Pakilagay ang pamagat',
    alertLead: 'Paalala bago magsimula', alertOff: 'Walang paalala', alertTitle: 'Malapit nang magsimula',
    alertLeadDesc: 'Ang mga tala na may oras at ang trabaho sa kalendaryo ay magpapakita ng paalalang window ganito katagal bago magsimula (habang bukas ang page).',
  });
  add('hi', {
    toggle: 'साइड पैनल', toggleDesc: 'घड़ी और आगे क्या है (काम और आपके नोट): चौड़ी स्क्रीन पर पेज के दोनों ओर, छोटी स्क्रीन पर पेज के नीचे',
    add: 'नोट जोड़ें', edit: 'नोट संपादित करें',
    kind: 'प्रकार', meeting: 'मीटिंग', task: 'करने योग्य काम', note: 'नोट',
    title: 'शीर्षक', titlePh: 'जैसे: ग्रुप मीटिंग', text: 'विवरण', textPh: 'जगह, लिंक, क्या तैयार करना है…', time: 'समय',
    empty: 'अभी आगे कुछ तय नहीं है। काम, मीटिंग, करने योग्य काम या याद रखने लायक कोई भी बात यहाँ जोड़ें।',
    next: 'आगे क्या है', errTitle: 'कृपया शीर्षक लिखें',
    alertLead: 'शुरू होने से पहले याद दिलाएँ', alertOff: 'याद न दिलाएँ', alertTitle: 'जल्द शुरू होने वाला है',
    alertLeadDesc: 'समय वाले नोट और कैलेंडर के काम शुरू होने से इतनी देर पहले याद दिलाने वाली खिड़की खुलेगी (जब पेज खुला हो)।',
  });
  add('bn', {
    toggle: 'সাইড প্যানেল', toggleDesc: 'ঘড়ি ও আসন্ন (কাজ ও আপনার নোট): চওড়া স্ক্রিনে পৃষ্ঠার দুই পাশে, সরু স্ক্রিনে পৃষ্ঠার নিচে',
    add: 'নোট যোগ করুন', edit: 'নোট সম্পাদনা করুন',
    kind: 'ধরন', meeting: 'মিটিং', task: 'করণীয়', note: 'নোট',
    title: 'শিরোনাম', titlePh: 'যেমন: গ্রুপ মিটিং', text: 'বিবরণ', textPh: 'স্থান, লিংক, কী প্রস্তুত করতে হবে…', time: 'সময়',
    empty: 'এখনো আসন্ন কিছু নেই। কাজ, মিটিং, করণীয় বা মনে রাখার মতো যেকোনো কিছু এখানে যোগ করুন।',
    next: 'আসন্ন', errTitle: 'অনুগ্রহ করে শিরোনাম লিখুন',
    alertLead: 'শুরুর আগে মনে করান', alertOff: 'মনে করাবেন না', alertTitle: 'শিগগিরই শুরু হবে',
    alertLeadDesc: 'সময় দেওয়া নোট ও ক্যালেন্ডারের কাজ শুরুর এতক্ষণ আগে মনে করিয়ে দেওয়ার উইন্ডো খুলবে (পেজ খোলা থাকলে)।',
  });
  add('ta', {
    toggle: 'பக்கப் பலகங்கள்', toggleDesc: 'கடிகாரம், வரவிருப்பவை (வேலை, உங்கள் குறிப்புகள்): அகலமான திரையில் பக்கத்தின் இருபுறமும், குறுகிய திரையில் பக்கத்தின் கீழேயும் காட்டப்படும்',
    add: 'குறிப்பைச் சேர்', edit: 'குறிப்பைத் திருத்து',
    kind: 'வகை', meeting: 'கூட்டம்', task: 'செய்ய வேண்டியது', note: 'குறிப்பு',
    title: 'தலைப்பு', titlePh: 'எ.கா. குழுக் கூட்டம்', text: 'விவரம்', textPh: 'இடம், இணைப்பு, தயார் செய்ய வேண்டியவை…', time: 'நேரம்',
    empty: 'இன்னும் வரவிருப்பவை எதுவும் இல்லை. வேலை, கூட்டங்கள், செய்ய வேண்டியவை அல்லது நினைவில் வைக்க வேண்டிய எதையும் இங்கே சேர்க்கலாம்.',
    next: 'வரவிருப்பவை', errTitle: 'தலைப்பை உள்ளிடவும்',
    alertLead: 'தொடங்கும் முன் நினைவூட்டு', alertOff: 'நினைவூட்ட வேண்டாம்', alertTitle: 'விரைவில் தொடங்கும்',
    alertLeadDesc: 'நேரம் குறித்த குறிப்புகளும் நாள்காட்டியில் உள்ள பணிகளும் தொடங்குவதற்கு இவ்வளவு நேரம் முன் நினைவூட்டல் சாளரமாகத் தோன்றும் (பக்கம் திறந்திருக்கும்போது).',
  });
  add('si', {
    toggle: 'පැති පුවරු', toggleDesc: 'ඔරලෝසුව සහ ඉදිරි කටයුතු (වැඩ සහ ඔබේ සටහන්): පළල් තිරවල පිටුවේ දෙපැත්තේ, පටු තිරවල පිටුවට පහළින්',
    add: 'සටහනක් එක් කරන්න', edit: 'සටහන සංස්කරණය කරන්න',
    kind: 'වර්ගය', meeting: 'රැස්වීම', task: 'කළ යුතු දේ', note: 'සටහන',
    title: 'මාතෘකාව', titlePh: 'උදා: කණ්ඩායම් රැස්වීම', text: 'විස්තර', textPh: 'ස්ථානය, සබැඳිය, සූදානම් කළ යුතු දේ…', time: 'වේලාව',
    empty: 'තවම ඉදිරි කටයුතු කිසිවක් නැත. වැඩ, රැස්වීම්, කළ යුතු දේ හෝ මතක තබා ගත යුතු ඕනෑම දෙයක් මෙහි එක් කරන්න.',
    next: 'ඉදිරි කටයුතු', errTitle: 'කරුණාකර මාතෘකාවක් ඇතුළත් කරන්න',
    alertLead: 'ආරම්භයට පෙර සිහිකැඳවීම', alertOff: 'සිහිකැඳවන්න එපා', alertTitle: 'ඉක්මනින් ආරම්භ වේ',
    alertLeadDesc: 'වේලාවක් සහිත සටහන් සහ දින දර්ශනයේ වැඩ ආරම්භයට මෙපමණ කලකට පෙර සිහිකැඳවීම් කවුළුවක් ලෙස පෙන්වයි (පිටුව විවෘතව ඇති විට).',
  });
  add('ar', {
    toggle: 'اللوحات الجانبية', toggleDesc: 'الساعة و«القادم» (العمل وملاحظاتك): على جانبي الصفحة في الشاشات العريضة، وأسفلها في الشاشات الضيقة',
    add: 'إضافة ملاحظة', edit: 'تعديل الملاحظة',
    kind: 'النوع', meeting: 'اجتماع', task: 'مهمة', note: 'ملاحظة',
    title: 'العنوان', titlePh: 'مثال: اجتماع المجموعة', text: 'التفاصيل', textPh: 'المكان، رابط، ما يجب تحضيره…', time: 'الوقت',
    empty: 'لا شيء قادم بعد. أضف هنا العمل والاجتماعات والمهام وكل ما تريد تذكّره.',
    next: 'القادم', errTitle: 'يرجى إدخال عنوان',
    alertLead: 'تنبيه قبل البدء', alertOff: 'بلا تنبيه', alertTitle: 'يبدأ قريبًا',
    alertLeadDesc: 'تظهر نافذة تنبيه للملاحظات المحددة بوقت ولأعمال التقويم قبل بدئها بهذه المدة (عندما تكون الصفحة مفتوحة).',
  });
  add('he', {
    toggle: 'חלוניות צד', toggleDesc: 'שעון ו״בקרוב״ (עבודה וההערות שלך): בצדי הדף במסכים רחבים, ומתחתיו במסכים צרים',
    add: 'הוספת הערה', edit: 'עריכת הערה',
    kind: 'סוג', meeting: 'פגישה', task: 'משימה', note: 'הערה',
    title: 'כותרת', titlePh: 'לדוגמה: פגישת קבוצה', text: 'פרטים', textPh: 'מקום, קישור, מה להכין…', time: 'שעה',
    empty: 'אין עדיין שום דבר קרוב. אפשר להוסיף כאן עבודה, פגישות, משימות או כל דבר שכדאי לזכור.',
    next: 'בקרוב', errTitle: 'יש להזין כותרת',
    alertLead: 'תזכורת לפני ההתחלה', alertOff: 'בלי תזכורת', alertTitle: 'מתחיל בקרוב',
    alertLeadDesc: 'הערות עם שעה ועבודות ביומן יקפיצו חלון תזכורת זמן כזה לפני שהן מתחילות (כשהדף פתוח).',
  });
  add('fa', {
    toggle: 'پنل‌های کناری', toggleDesc: 'ساعت و «پیش‌رو» (کارها و یادداشت‌های شما): در صفحه‌های عریض در دو طرف صفحه و در صفحه‌های باریک زیر آن',
    add: 'افزودن یادداشت', edit: 'ویرایش یادداشت',
    kind: 'نوع', meeting: 'جلسه', task: 'وظیفه', note: 'یادداشت',
    title: 'عنوان', titlePh: 'مثلاً: جلسهٔ گروه', text: 'جزئیات', textPh: 'مکان، پیوند، چیزهایی که باید آماده شود…', time: 'ساعت',
    empty: 'هنوز چیزی پیش‌رو نیست. کار، جلسه‌ها، وظیفه‌ها یا هر چیزی را که می‌خواهید یادتان بماند اینجا اضافه کنید.',
    next: 'پیش‌رو', errTitle: 'لطفاً عنوان را وارد کنید',
    alertLead: 'یادآوری پیش از شروع', alertOff: 'یادآوری نشود', alertTitle: 'به‌زودی شروع می‌شود',
    alertLeadDesc: 'برای یادداشت‌های زمان‌دار و کارهای تقویم، این مدت پیش از شروع یک پنجرهٔ یادآوری باز می‌شود (وقتی صفحه باز است).',
  });
  add('ur', {
    toggle: 'سائیڈ پینل', toggleDesc: 'گھڑی اور آگے کیا ہے (کام اور آپ کے نوٹس): چوڑی اسکرین پر صفحے کے دونوں طرف، تنگ اسکرین پر صفحے کے نیچے',
    add: 'نوٹ شامل کریں', edit: 'نوٹ میں ترمیم کریں',
    kind: 'قسم', meeting: 'میٹنگ', task: 'کرنے کا کام', note: 'نوٹ',
    title: 'عنوان', titlePh: 'مثلاً: گروپ میٹنگ', text: 'تفصیل', textPh: 'جگہ، لنک، کیا تیار کرنا ہے…', time: 'وقت',
    empty: 'ابھی آگے کچھ طے نہیں۔ کام، میٹنگز، کرنے کے کام یا یاد رکھنے کی کوئی بھی بات یہاں شامل کریں۔',
    next: 'آگے کیا ہے', errTitle: 'براہِ کرم عنوان درج کریں',
    alertLead: 'شروع ہونے سے پہلے یاد دہانی', alertOff: 'یاد دہانی نہیں', alertTitle: 'جلد شروع ہونے والا ہے',
    alertLeadDesc: 'وقت والے نوٹس اور کیلنڈر کے کام شروع ہونے سے اتنی دیر پہلے یاد دہانی کی کھڑکی کھلے گی (جب صفحہ کھلا ہو)۔',
  });

  /* ======================= 欧洲 ======================= */
  add('en', {
    toggle: 'Side panels', toggleDesc: 'Clock and Coming up (your work and notices): beside the page on wide screens, below it on narrow ones',
    add: 'Add notice', edit: 'Edit notice',
    kind: 'Type', meeting: 'Meeting', task: 'To-do', note: 'Note',
    title: 'Title', titlePh: 'e.g. Group meeting', text: 'Details', textPh: 'Where, a link, what to prepare…', time: 'Time',
    empty: 'Nothing coming up yet. Add work, meetings, things to do or anything worth remembering here.',
    next: 'Coming up', errTitle: 'Please enter a title',
    alertLead: 'Remind me before', alertOff: 'Off', alertTitle: 'Starting soon',
    alertLeadDesc: 'Notices with a time and work in the calendar pop up a reminder window this long before they start (while the page is open).',
  });
  add('fr', {
    toggle: 'Panneaux latéraux', toggleDesc: 'Horloge et À venir (votre travail et vos mémos) : de chaque côté de la page sur grand écran, en dessous sur petit écran',
    add: 'Ajouter un mémo', edit: 'Modifier le mémo',
    kind: 'Type', meeting: 'Réunion', task: 'À faire', note: 'Note',
    title: 'Titre', titlePh: 'p. ex. Réunion d’équipe', text: 'Détails', textPh: 'Lieu, lien, choses à préparer…', time: 'Heure',
    empty: 'Rien à venir pour l’instant. Ajoutez ici votre travail, vos réunions, vos tâches ou tout ce que vous voulez garder en tête.',
    next: 'À venir', errTitle: 'Veuillez saisir un titre',
    alertLead: 'Rappel avant le début', alertOff: 'Aucun rappel', alertTitle: 'Bientôt',
    alertLeadDesc: 'Les mémos avec une heure et le travail du calendrier ouvrent une fenêtre de rappel ce délai avant de commencer (tant que la page est ouverte).',
  });
  add('de', {
    toggle: 'Seitenleisten', toggleDesc: 'Uhr und „Demnächst“ (Arbeit und eigene Notizen): auf breiten Bildschirmen neben der Seite, auf schmalen darunter',
    add: 'Notiz hinzufügen', edit: 'Notiz bearbeiten',
    kind: 'Art', meeting: 'Besprechung', task: 'Aufgabe', note: 'Notiz',
    title: 'Titel', titlePh: 'z. B. Gruppenmeeting', text: 'Details', textPh: 'Ort, Link, was vorzubereiten ist …', time: 'Uhrzeit',
    empty: 'Noch nichts geplant. Arbeit, Besprechungen, Aufgaben oder alles, was man sich merken möchte, lassen sich hier hinzufügen.',
    next: 'Demnächst', errTitle: 'Bitte einen Titel eingeben',
    alertLead: 'Vorher erinnern', alertOff: 'Aus', alertTitle: 'Beginnt bald',
    alertLeadDesc: 'Notizen mit Uhrzeit und Arbeit im Kalender öffnen so lange vor Beginn ein Erinnerungsfenster (solange die Seite geöffnet ist).',
  });
  add('es', {
    toggle: 'Paneles laterales', toggleDesc: 'Reloj y «Próximamente» (trabajo y tus avisos): a los lados de la página en pantallas anchas y debajo en las estrechas',
    add: 'Añadir aviso', edit: 'Editar aviso',
    kind: 'Tipo', meeting: 'Reunión', task: 'Tarea', note: 'Nota',
    title: 'Título', titlePh: 'p. ej. Reunión de grupo', text: 'Detalles', textPh: 'Lugar, enlace, qué preparar…', time: 'Hora',
    empty: 'Aún no hay nada próximo. Añade aquí trabajo, reuniones, tareas o cualquier cosa que quieras recordar.',
    next: 'Próximamente', errTitle: 'Escribe un título',
    alertLead: 'Avisar antes', alertOff: 'No avisar', alertTitle: 'Empieza pronto',
    alertLeadDesc: 'Los avisos con hora y el trabajo del calendario abren una ventana de recordatorio con esta antelación (mientras la página esté abierta).',
  });
  add('it', {
    toggle: 'Pannelli laterali', toggleDesc: 'Orologio e «In arrivo» (lavori e le tue note): ai lati della pagina sugli schermi larghi, sotto su quelli stretti',
    add: 'Aggiungi nota', edit: 'Modifica nota',
    kind: 'Tipo', meeting: 'Riunione', task: 'Da fare', note: 'Nota',
    title: 'Titolo', titlePh: 'es. Riunione di gruppo', text: 'Dettagli', textPh: 'Luogo, link, cosa preparare…', time: 'Ora',
    empty: 'Ancora niente in arrivo. Aggiungi qui lavori, riunioni, cose da fare o qualsiasi cosa tu voglia ricordare.',
    next: 'In arrivo', errTitle: 'Inserisci un titolo',
    alertLead: 'Avvisa prima', alertOff: 'Nessun avviso', alertTitle: 'Sta per iniziare',
    alertLeadDesc: 'Le note con orario e il lavoro nel calendario aprono una finestra di promemoria con questo anticipo (mentre la pagina è aperta).',
  });
  add('pt', {
    toggle: 'Painéis laterais', toggleDesc: 'Relógio e «A seguir» (trabalhos e as suas notas): ao lado da página em ecrãs largos, por baixo em ecrãs estreitos',
    add: 'Adicionar nota', edit: 'Editar nota',
    kind: 'Tipo', meeting: 'Reunião', task: 'A fazer', note: 'Nota',
    title: 'Título', titlePh: 'p. ex. Reunião de grupo', text: 'Detalhes', textPh: 'Local, ligação, o que preparar…', time: 'Hora',
    empty: 'Ainda não há nada a seguir. Adicione aqui trabalhos, reuniões, coisas a fazer ou tudo o que queira lembrar.',
    next: 'A seguir', errTitle: 'Introduza um título',
    alertLead: 'Lembrar antes', alertOff: 'Sem lembrete', alertTitle: 'Começa em breve',
    alertLeadDesc: 'As notas com hora e o trabalho no calendário abrem uma janela de lembrete com esta antecedência (enquanto a página estiver aberta).',
  });
  add('nl', {
    toggle: 'Zijpanelen', toggleDesc: 'Klok en Binnenkort (werk en je eigen notities): naast de pagina op brede schermen, eronder op smalle',
    add: 'Notitie toevoegen', edit: 'Notitie bewerken',
    kind: 'Type', meeting: 'Vergadering', task: 'Taak', note: 'Notitie',
    title: 'Titel', titlePh: 'bijv. Groepsoverleg', text: 'Details', textPh: 'Locatie, link, wat je moet voorbereiden…', time: 'Tijd',
    empty: 'Nog niets gepland. Voeg hier werk, vergaderingen, taken of andere dingen die je wilt onthouden toe.',
    next: 'Binnenkort', errTitle: 'Vul een titel in',
    alertLead: 'Vooraf herinneren', alertOff: 'Uit', alertTitle: 'Begint zo',
    alertLeadDesc: 'Notities met een tijd en werk in de agenda tonen zo lang vóór de start een herinneringsvenster (zolang de pagina open is).',
  });
  add('sv', {
    toggle: 'Sidopaneler', toggleDesc: 'Klocka och På gång (arbete och dina egna anteckningar): bredvid sidan på breda skärmar, under den på smala',
    add: 'Lägg till anteckning', edit: 'Redigera anteckning',
    kind: 'Typ', meeting: 'Möte', task: 'Att göra', note: 'Anteckning',
    title: 'Rubrik', titlePh: 't.ex. Gruppmöte', text: 'Detaljer', textPh: 'Plats, länk, vad som ska förberedas…', time: 'Tid',
    empty: 'Inget på gång än. Lägg till arbete, möten, saker att göra eller annat du vill komma ihåg här.',
    next: 'På gång', errTitle: 'Ange en rubrik',
    alertLead: 'Påminn innan', alertOff: 'Av', alertTitle: 'Börjar snart',
    alertLeadDesc: 'Anteckningar med tid och arbete i kalendern visar ett påminnelsefönster så här långt innan de börjar (medan sidan är öppen).',
  });
  add('da', {
    toggle: 'Sidepaneler', toggleDesc: 'Ur og Kommende (arbejde og dine egne noter): ved siden af siden på brede skærme, under den på smalle',
    add: 'Tilføj note', edit: 'Rediger note',
    kind: 'Type', meeting: 'Møde', task: 'Opgave', note: 'Note',
    title: 'Titel', titlePh: 'f.eks. Gruppemøde', text: 'Detaljer', textPh: 'Sted, link, hvad der skal forberedes…', time: 'Tidspunkt',
    empty: 'Intet kommende endnu. Tilføj arbejde, møder, opgaver eller andet, du vil huske, her.',
    next: 'Kommende', errTitle: 'Angiv en titel',
    alertLead: 'Påmind før', alertOff: 'Fra', alertTitle: 'Starter snart',
    alertLeadDesc: 'Noter med klokkeslæt og arbejde i kalenderen viser et påmindelsesvindue så længe før start (mens siden er åben).',
  });
  add('nb', {
    toggle: 'Sidepaneler', toggleDesc: 'Klokke og Kommende (arbeid og dine egne notater): ved siden av siden på brede skjermer, under den på smale',
    add: 'Legg til notat', edit: 'Rediger notat',
    kind: 'Type', meeting: 'Møte', task: 'Gjøremål', note: 'Notat',
    title: 'Tittel', titlePh: 'f.eks. Gruppemøte', text: 'Detaljer', textPh: 'Sted, lenke, hva som må forberedes…', time: 'Klokkeslett',
    empty: 'Ingenting kommende ennå. Legg til arbeid, møter, gjøremål eller annet du vil huske her.',
    next: 'Kommende', errTitle: 'Skriv inn en tittel',
    alertLead: 'Påminn før', alertOff: 'Av', alertTitle: 'Starter snart',
    alertLeadDesc: 'Notater med klokkeslett og arbeid i kalenderen viser et påminnelsesvindu så lenge før start (mens siden er åpen).',
  });
  add('fi', {
    toggle: 'Sivupaneelit', toggleDesc: 'Kello ja Tulossa (työt ja omat muistiinpanot): leveällä näytöllä sivun vieressä, kapealla sen alla',
    add: 'Lisää muistiinpano', edit: 'Muokkaa muistiinpanoa',
    kind: 'Tyyppi', meeting: 'Kokous', task: 'Tehtävä', note: 'Muistiinpano',
    title: 'Otsikko', titlePh: 'esim. Ryhmäpalaveri', text: 'Lisätiedot', textPh: 'Paikka, linkki, mitä pitää valmistella…', time: 'Kellonaika',
    empty: 'Ei vielä mitään tulossa. Lisää tähän työt, kokoukset, tehtävät tai muut muistettavat asiat.',
    next: 'Tulossa', errTitle: 'Anna otsikko',
    alertLead: 'Muistuta ennen', alertOff: 'Ei muistutusta', alertTitle: 'Alkaa pian',
    alertLeadDesc: 'Kellonajalliset muistiinpanot ja kalenterin työt avaavat muistutusikkunan näin paljon ennen alkua (kun sivu on auki).',
  });
  add('pl', {
    toggle: 'Panele boczne', toggleDesc: 'Zegar i Nadchodzące (praca i własne notatki): na szerokich ekranach obok strony, na wąskich pod nią',
    add: 'Dodaj notatkę', edit: 'Edytuj notatkę',
    kind: 'Rodzaj', meeting: 'Spotkanie', task: 'Do zrobienia', note: 'Notatka',
    title: 'Tytuł', titlePh: 'np. Spotkanie grupy', text: 'Szczegóły', textPh: 'Miejsce, link, co przygotować…', time: 'Godzina',
    empty: 'Na razie nic nie nadchodzi. Dodaj tu pracę, spotkania, rzeczy do zrobienia lub cokolwiek, o czym chcesz pamiętać.',
    next: 'Nadchodzące', errTitle: 'Wpisz tytuł',
    alertLead: 'Przypomnij przed', alertOff: 'Wyłączone', alertTitle: 'Wkrótce się zacznie',
    alertLeadDesc: 'Notatki z godziną i praca w kalendarzu wyświetlą okno przypomnienia z takim wyprzedzeniem (gdy strona jest otwarta).',
  });
  add('cs', {
    toggle: 'Postranní panely', toggleDesc: 'Hodiny a Nadcházející (práce a vlastní poznámky): na širokých obrazovkách vedle stránky, na úzkých pod ní',
    add: 'Přidat poznámku', edit: 'Upravit poznámku',
    kind: 'Typ', meeting: 'Schůzka', task: 'Úkol', note: 'Poznámka',
    title: 'Název', titlePh: 'např. Schůzka skupiny', text: 'Podrobnosti', textPh: 'Místo, odkaz, co připravit…', time: 'Čas',
    empty: 'Zatím nic nadcházejícího. Přidejte si sem práci, schůzky, úkoly nebo cokoli, co si chcete zapamatovat.',
    next: 'Nadcházející', errTitle: 'Zadejte název',
    alertLead: 'Připomenout předem', alertOff: 'Nepřipomínat', alertTitle: 'Brzy začíná',
    alertLeadDesc: 'Poznámky s časem a práce v kalendáři otevřou okno s připomenutím s tímto předstihem (když je stránka otevřená).',
  });
  add('sk', {
    toggle: 'Bočné panely', toggleDesc: 'Hodiny a Nadchádzajúce (práca a vlastné poznámky): na širokých obrazovkách vedľa stránky, na úzkych pod ňou',
    add: 'Pridať poznámku', edit: 'Upraviť poznámku',
    kind: 'Typ', meeting: 'Stretnutie', task: 'Úloha', note: 'Poznámka',
    title: 'Názov', titlePh: 'napr. Stretnutie skupiny', text: 'Podrobnosti', textPh: 'Miesto, odkaz, čo pripraviť…', time: 'Čas',
    empty: 'Zatiaľ nič nadchádzajúce. Pridajte si sem prácu, stretnutia, úlohy alebo čokoľvek, čo si chcete zapamätať.',
    next: 'Nadchádzajúce', errTitle: 'Zadajte názov',
    alertLead: 'Pripomenúť vopred', alertOff: 'Nepripomínať', alertTitle: 'Čoskoro začína',
    alertLeadDesc: 'Poznámky s časom a práca v kalendári otvoria okno s pripomenutím s týmto predstihom (keď je stránka otvorená).',
  });
  add('hu', {
    toggle: 'Oldalsó panelek', toggleDesc: 'Óra és Közelgő (munkák és saját jegyzetek): széles képernyőn az oldal két szélén, keskenyen az oldal alján',
    add: 'Jegyzet hozzáadása', edit: 'Jegyzet szerkesztése',
    kind: 'Típus', meeting: 'Megbeszélés', task: 'Teendő', note: 'Jegyzet',
    title: 'Cím', titlePh: 'pl. Csoportmegbeszélés', text: 'Részletek', textPh: 'Helyszín, link, mit kell előkészíteni…', time: 'Időpont',
    empty: 'Még nincs semmi közelgő. Ide felveheti a munkákat, megbeszéléseket, teendőket vagy bármit, amit nem szeretne elfelejteni.',
    next: 'Közelgő', errTitle: 'Adjon meg egy címet',
    alertLead: 'Emlékeztető előtte', alertOff: 'Ki', alertTitle: 'Hamarosan kezdődik',
    alertLeadDesc: 'Az időponthoz kötött jegyzetek és a naptárbeli munkák ennyivel a kezdés előtt emlékeztető ablakot nyitnak (amíg az oldal nyitva van).',
  });
  add('ro', {
    toggle: 'Panouri laterale', toggleDesc: 'Ceas și Urmează (activități și notițele tale): lângă pagină pe ecranele late, sub ea pe cele înguste',
    add: 'Adaugă notiță', edit: 'Editează notița',
    kind: 'Tip', meeting: 'Ședință', task: 'De făcut', note: 'Notiță',
    title: 'Titlu', titlePh: 'de ex. Ședința grupului', text: 'Detalii', textPh: 'Loc, link, ce trebuie pregătit…', time: 'Ora',
    empty: 'Încă nu urmează nimic. Adaugă aici activități, ședințe, lucruri de făcut sau orice vrei să ții minte.',
    next: 'Urmează', errTitle: 'Introdu un titlu',
    alertLead: 'Amintire înainte', alertOff: 'Fără amintire', alertTitle: 'Începe curând',
    alertLeadDesc: 'Notițele cu oră și munca din calendar deschid o fereastră de amintire cu atât timp înainte de început (cât pagina e deschisă).',
  });
  add('ru', {
    toggle: 'Боковые панели', toggleDesc: 'Часы и «Ближайшее» (работа и ваши заметки): на широких экранах по бокам страницы, на узких — под ней',
    add: 'Добавить заметку', edit: 'Изменить заметку',
    kind: 'Тип', meeting: 'Встреча', task: 'Дело', note: 'Заметка',
    title: 'Заголовок', titlePh: 'например: Встреча группы', text: 'Подробности', textPh: 'Место, ссылка, что подготовить…', time: 'Время',
    empty: 'Пока ничего не запланировано. Добавьте сюда работу, встречи, дела или всё, что хочется не забыть.',
    next: 'Ближайшее', errTitle: 'Введите заголовок',
    alertLead: 'Напомнить заранее', alertOff: 'Не напоминать', alertTitle: 'Скоро начнётся',
    alertLeadDesc: 'Заметки со временем и работа в календаре покажут окно напоминания за столько до начала (пока страница открыта).',
  });
  add('uk', {
    toggle: 'Бічні панелі', toggleDesc: 'Годинник і «Найближче» (робота та ваші нотатки): на широких екранах обабіч сторінки, на вузьких — під нею',
    add: 'Додати нотатку', edit: 'Змінити нотатку',
    kind: 'Тип', meeting: 'Зустріч', task: 'Справа', note: 'Нотатка',
    title: 'Заголовок', titlePh: 'наприклад: Зустріч групи', text: 'Подробиці', textPh: 'Місце, посилання, що підготувати…', time: 'Час',
    empty: 'Поки нічого не заплановано. Додайте сюди роботу, зустрічі, справи або все, що хочете не забути.',
    next: 'Найближче', errTitle: 'Введіть заголовок',
    alertLead: 'Нагадати заздалегідь', alertOff: 'Не нагадувати', alertTitle: 'Скоро почнеться',
    alertLeadDesc: 'Нотатки з часом і робота в календарі покажуть вікно нагадування за стільки до початку (поки сторінку відкрито).',
  });
  add('bg', {
    toggle: 'Странични панели', toggleDesc: 'Часовник и „Предстоящо“ (работа и вашите бележки): на широки екрани отстрани на страницата, на тесни — под нея',
    add: 'Добавяне на бележка', edit: 'Редактиране на бележка',
    kind: 'Вид', meeting: 'Среща', task: 'Задача', note: 'Бележка',
    title: 'Заглавие', titlePh: 'напр. Среща на групата', text: 'Подробности', textPh: 'Място, връзка, какво да се подготви…', time: 'Час',
    empty: 'Още няма нищо предстоящо. Добавете тук работа, срещи, задачи или всичко, което искате да запомните.',
    next: 'Предстоящо', errTitle: 'Въведете заглавие',
    alertLead: 'Напомняне предварително', alertOff: 'Без напомняне', alertTitle: 'Започва скоро',
    alertLeadDesc: 'Бележките с час и работата в календара показват прозорец с напомняне толкова време преди началото (докато страницата е отворена).',
  });
  add('hr', {
    toggle: 'Bočne ploče', toggleDesc: 'Sat i Nadolazeće (posao i vaše bilješke): na širokim zaslonima uz stranicu, na uskima ispod nje',
    add: 'Dodaj bilješku', edit: 'Uredi bilješku',
    kind: 'Vrsta', meeting: 'Sastanak', task: 'Zadatak', note: 'Bilješka',
    title: 'Naslov', titlePh: 'npr. Sastanak grupe', text: 'Pojedinosti', textPh: 'Mjesto, poveznica, što treba pripremiti…', time: 'Vrijeme',
    empty: 'Još nema ničeg nadolazećeg. Ovdje dodajte posao, sastanke, zadatke ili bilo što što želite zapamtiti.',
    next: 'Nadolazeće', errTitle: 'Unesite naslov',
    alertLead: 'Podsjeti unaprijed', alertOff: 'Isključeno', alertTitle: 'Uskoro počinje',
    alertLeadDesc: 'Bilješke s vremenom i posao u kalendaru otvaraju prozor s podsjetnikom ovoliko prije početka (dok je stranica otvorena).',
  });
  add('el', {
    toggle: 'Πλαϊνά πλαίσια', toggleDesc: 'Ρολόι και «Επόμενα» (εργασίες και οι σημειώσεις σας): δίπλα στη σελίδα σε φαρδιές οθόνες, κάτω από αυτήν σε στενές',
    add: 'Προσθήκη σημείωσης', edit: 'Επεξεργασία σημείωσης',
    kind: 'Τύπος', meeting: 'Συνάντηση', task: 'Εκκρεμότητα', note: 'Σημείωση',
    title: 'Τίτλος', titlePh: 'π.χ. Συνάντηση ομάδας', text: 'Λεπτομέρειες', textPh: 'Τοποθεσία, σύνδεσμος, τι πρέπει να ετοιμαστεί…', time: 'Ώρα',
    empty: 'Δεν υπάρχει ακόμη τίποτα προγραμματισμένο. Προσθέστε εδώ εργασίες, συναντήσεις, εκκρεμότητες ή οτιδήποτε θέλετε να θυμάστε.',
    next: 'Επόμενα', errTitle: 'Εισαγάγετε έναν τίτλο',
    alertLead: 'Υπενθύμιση πριν', alertOff: 'Όχι', alertTitle: 'Ξεκινά σύντομα',
    alertLeadDesc: 'Οι σημειώσεις με ώρα και η εργασία στο ημερολόγιο ανοίγουν παράθυρο υπενθύμισης τόσο νωρίτερα (όσο η σελίδα είναι ανοιχτή).',
  });
  add('tr', {
    toggle: 'Yan paneller', toggleDesc: 'Saat ve Yaklaşanlar (işler ve kendi notlarınız): geniş ekranlarda sayfanın iki yanında, dar ekranlarda sayfanın altında',
    add: 'Not ekle', edit: 'Notu düzenle',
    kind: 'Tür', meeting: 'Toplantı', task: 'Yapılacak', note: 'Not',
    title: 'Başlık', titlePh: 'örn. Grup toplantısı', text: 'Ayrıntılar', textPh: 'Yer, bağlantı, hazırlanacaklar…', time: 'Saat',
    empty: 'Henüz yaklaşan bir şey yok. İşleri, toplantıları, yapılacakları veya hatırlamak istediğiniz her şeyi buraya ekleyin.',
    next: 'Yaklaşanlar', errTitle: 'Lütfen bir başlık girin',
    alertLead: 'Önceden hatırlat', alertOff: 'Kapalı', alertTitle: 'Birazdan başlıyor',
    alertLeadDesc: 'Saati olan notlar ve takvimdeki işler, başlamadan bu kadar önce bir hatırlatma penceresi açar (sayfa açıkken).',
  });
})();
