/* 计划页（plans.js）的界面文字。
 * 这个功能的词条单独放在这里，每种语言一段，加载时并进各语言的词典（键名前面加上 plan.）。
 * 要排在 i18n.js 和 lang/ 里的语言文件之后、app.js 之前引入；缺的词条和其他文字一样退回英文。
 *
 * tab        顶栏的标签名                  addPh / add   添加输入框的提示和按钮
 * progress   进度（{done} 做完的条数，{n} 一共几条）
 * empty      这一天还没有计划时的说明      allDone       都打了勾时的一句话
 * clearDone / clearTitle  清除做完的（按钮 / 确认框标题）
 * leftover   以前没做完的（小卡片标题）    moveToday / moveAll / moved  挪到今天（按钮 / 全部 / 提示）
 * coming     接下来几天的计划（小卡片标题）work          这一天在日历里排的工作（小卡片标题）
 * edit       修改（点文字修改时的提示）    goDate        跳到某一天的日期框
 * impNote    导入备份的确认框里补的一句：备份里有几条计划（{a}），会替换这台设备上的几条（{b}）
 * 时间、保存、取消、删除等沿用已有的词条（side.time、btn.*、toast.*）。
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, words) => {
    if (!dicts[code]) return;
    for (const k of Object.keys(words)) dicts[code][`plan.${k}`] = words[k];
  };

  /* ======================= 亚洲 ======================= */
  add('zh-CN', {
    tab: '计划', addPh: '这一天要做什么？', add: '添加', progress: '已完成 {done} / {n}',
    empty: '这一天还没有计划。在上面写下第一件要做的事。', allDone: '都做完了，干得漂亮！',
    clearDone: '清除已完成', clearTitle: '清除这一天已完成的计划？',
    leftover: '以前没做完的', moveToday: '挪到今天', moveAll: '全部挪到今天', moved: '已挪到今天',
    coming: '接下来', work: '这一天的工作', edit: '修改', goDate: '跳到日期',
    impNote: '备份里有 {a} 条计划，导入后也会替换当前的 {b} 条计划。',
  });
  add('zh-TW', {
    tab: '計畫', addPh: '這一天要做什麼？', add: '新增', progress: '已完成 {done} / {n}',
    empty: '這一天還沒有計畫。在上面寫下第一件要做的事。', allDone: '都完成了，做得好！',
    clearDone: '清除已完成', clearTitle: '清除這一天已完成的計畫？',
    leftover: '之前沒做完的', moveToday: '移到今天', moveAll: '全部移到今天', moved: '已移到今天',
    coming: '接下來', work: '這一天的工作', edit: '修改', goDate: '跳到日期',
    impNote: '備份裡有 {a} 筆計畫，匯入後也會取代目前的 {b} 筆計畫。',
  });
  add('ja', {
    tab: '予定', addPh: 'この日にやることは？', add: '追加', progress: '{n} 件中 {done} 件完了',
    empty: 'この日の予定はまだありません。上に最初のひとつを書きましょう。', allDone: 'すべて完了しました。お疲れさまでした！',
    clearDone: '完了したものを削除', clearTitle: 'この日の完了した予定を削除しますか？',
    leftover: '以前のやり残し', moveToday: '今日に移動', moveAll: 'すべて今日に移動', moved: '今日に移動しました',
    coming: 'この先の予定', work: 'この日の勤務', edit: '編集', goDate: '日付へ移動',
    impNote: 'バックアップには {a} 件の予定があり、現在の {b} 件の予定も置き換えられます。',
  });
  add('ko', {
    tab: '계획', addPh: '이날 무엇을 할 계획인가요?', add: '추가', progress: '{n}개 중 {done}개 완료',
    empty: '이날은 아직 계획이 없습니다. 위에 첫 할 일을 적어 보세요.', allDone: '모두 끝냈어요. 수고하셨습니다!',
    clearDone: '완료한 항목 지우기', clearTitle: '이날 완료한 계획을 지울까요?',
    leftover: '이전에 못 끝낸 일', moveToday: '오늘로 옮기기', moveAll: '모두 오늘로 옮기기', moved: '오늘로 옮겼습니다',
    coming: '다가오는 계획', work: '이날의 근무', edit: '수정', goDate: '날짜로 이동',
    impNote: '백업에 계획 {a}개가 있으며, 현재 계획 {b}개도 바뀝니다.',
  });
  add('vi', {
    tab: 'Kế hoạch', addPh: 'Bạn định làm gì?', add: 'Thêm', progress: 'Xong {done}/{n}',
    empty: 'Chưa có kế hoạch nào cho ngày này. Hãy thêm việc đầu tiên ở trên.', allDone: 'Xong hết rồi. Làm tốt lắm!',
    clearDone: 'Xóa mục đã xong', clearTitle: 'Xóa các kế hoạch đã xong của ngày này?',
    leftover: 'Việc còn dang dở', moveToday: 'Chuyển sang hôm nay', moveAll: 'Chuyển tất cả sang hôm nay', moved: 'Đã chuyển sang hôm nay',
    coming: 'Sắp tới', work: 'Công việc trong ngày', edit: 'Sửa', goDate: 'Đến ngày',
    impNote: 'Bản sao lưu có {a} kế hoạch; các kế hoạch hiện tại ({b}) cũng sẽ bị thay thế.',
  });
  add('th', {
    tab: 'แผน', addPh: 'วางแผนจะทำอะไรบ้าง?', add: 'เพิ่ม', progress: 'เสร็จแล้ว {done}/{n}',
    empty: 'ยังไม่มีแผนสำหรับวันนั้น เพิ่มสิ่งแรกที่ต้องทำด้านบนได้เลย', allDone: 'ทำครบทุกอย่างแล้ว เยี่ยมมาก!',
    clearDone: 'ล้างรายการที่เสร็จแล้ว', clearTitle: 'ล้างแผนที่เสร็จแล้วของวันนั้น?',
    leftover: 'ค้างจากวันก่อน', moveToday: 'ย้ายมาวันนี้', moveAll: 'ย้ายทั้งหมดมาวันนี้', moved: 'ย้ายมาวันนี้แล้ว',
    coming: 'แผนที่กำลังจะมาถึง', work: 'งานในวันนั้น', edit: 'แก้ไข', goDate: 'ไปยังวันที่',
    impNote: 'ข้อมูลสำรองมีแผน {a} รายการ และจะแทนที่แผนปัจจุบัน {b} รายการด้วย',
  });
  add('id', {
    tab: 'Rencana', addPh: 'Apa yang ingin Anda kerjakan?', add: 'Tambah', progress: '{done} dari {n} selesai',
    empty: 'Belum ada rencana untuk tanggal ini. Tambahkan yang pertama di atas.', allDone: 'Semua selesai. Kerja bagus!',
    clearDone: 'Hapus yang selesai', clearTitle: 'Hapus rencana yang sudah selesai pada tanggal ini?',
    leftover: 'Belum selesai dari sebelumnya', moveToday: 'Pindahkan ke hari ini', moveAll: 'Pindahkan semua ke hari ini', moved: 'Dipindahkan ke hari ini',
    coming: 'Berikutnya', work: 'Pekerjaan pada tanggal ini', edit: 'Ubah', goDate: 'Ke tanggal',
    impNote: 'Rencana dalam cadangan: {a}. Rencana Anda saat ini ({b}) juga akan diganti.',
  });
  add('ms', {
    tab: 'Rancangan', addPh: 'Apa yang anda rancang untuk buat?', add: 'Tambah', progress: '{done} daripada {n} selesai',
    empty: 'Belum ada rancangan untuk tarikh ini. Tambah yang pertama di atas.', allDone: 'Semua selesai. Syabas!',
    clearDone: 'Kosongkan yang selesai', clearTitle: 'Kosongkan rancangan yang selesai pada tarikh ini?',
    leftover: 'Belum selesai dari sebelum ini', moveToday: 'Pindah ke hari ini', moveAll: 'Pindah semua ke hari ini', moved: 'Dipindahkan ke hari ini',
    coming: 'Akan datang', work: 'Kerja pada tarikh ini', edit: 'Edit', goDate: 'Pergi ke tarikh',
    impNote: 'Rancangan dalam sandaran: {a}. Rancangan semasa anda ({b}) juga akan digantikan.',
  });
  add('fil', {
    tab: 'Mga plano', addPh: 'Ano ang balak mong gawin?', add: 'Idagdag', progress: '{done} sa {n} ang tapos',
    empty: 'Wala pang plano sa araw na ito. Idagdag ang una sa itaas.', allDone: 'Tapos na lahat. Magaling!',
    clearDone: 'Alisin ang mga tapos na', clearTitle: 'Alisin ang mga tapos nang plano sa araw na ito?',
    leftover: 'Hindi pa tapos mula noon', moveToday: 'Ilipat sa ngayon', moveAll: 'Ilipat lahat sa ngayon', moved: 'Inilipat sa ngayon',
    coming: 'Paparating', work: 'Trabaho sa araw na ito', edit: 'I-edit', goDate: 'Pumunta sa petsa',
    impNote: 'Mga plano sa backup: {a}. Papalitan din ang kasalukuyang mga plano ({b}).',
  });
  add('hi', {
    tab: 'योजनाएँ', addPh: 'आप क्या करने की योजना बना रहे हैं?', add: 'जोड़ें', progress: '{n} में से {done} पूरे',
    empty: 'इस दिन के लिए अभी कोई योजना नहीं है। ऊपर पहला काम जोड़ें।', allDone: 'सब पूरा हो गया। बढ़िया!',
    clearDone: 'पूरे हुए हटाएँ', clearTitle: 'इस दिन की पूरी हुई योजनाएँ हटाएँ?',
    leftover: 'पहले के अधूरे काम', moveToday: 'आज पर ले जाएँ', moveAll: 'सभी को आज पर ले जाएँ', moved: 'आज पर ले जाया गया',
    coming: 'आने वाली योजनाएँ', work: 'इस दिन का काम', edit: 'संपादित करें', goDate: 'तारीख पर जाएँ',
    impNote: 'बैकअप में योजनाएँ: {a}। आपकी मौजूदा योजनाएँ ({b}) भी बदल दी जाएँगी।',
  });
  add('bn', {
    tab: 'পরিকল্পনা', addPh: 'আপনি কী করার পরিকল্পনা করছেন?', add: 'যোগ করুন', progress: '{n}টির মধ্যে {done}টি সম্পন্ন',
    empty: 'এই দিনের জন্য এখনও কোনো পরিকল্পনা নেই। উপরে প্রথম কাজটি যোগ করুন।', allDone: 'সব শেষ। দারুণ!',
    clearDone: 'সম্পন্নগুলো মুছুন', clearTitle: 'এই দিনের সম্পন্ন পরিকল্পনাগুলো মুছবেন?',
    leftover: 'আগের অসমাপ্ত কাজ', moveToday: 'আজকে সরান', moveAll: 'সব আজকে সরান', moved: 'আজকে সরানো হয়েছে',
    coming: 'আসন্ন', work: 'এই দিনের কাজ', edit: 'সম্পাদনা', goDate: 'তারিখে যান',
    impNote: 'ব্যাকআপে পরিকল্পনা আছে: {a}টি। আপনার বর্তমান পরিকল্পনাগুলিও ({b}টি) প্রতিস্থাপিত হবে।',
  });
  add('ta', {
    tab: 'திட்டங்கள்', addPh: 'என்ன செய்யத் திட்டமிடுகிறீர்கள்?', add: 'சேர்', progress: '{n} இல் {done} முடிந்தது',
    empty: 'இந்த நாளுக்கு இன்னும் திட்டம் இல்லை. மேலே முதல் வேலையைச் சேர்க்கவும்.', allDone: 'எல்லாம் முடிந்தது. அருமை!',
    clearDone: 'முடிந்தவற்றை அழி', clearTitle: 'இந்த நாளில் முடிந்த திட்டங்களை அழிக்கவா?',
    leftover: 'முன்பு முடிக்காதவை', moveToday: 'இன்றைக்கு நகர்த்து', moveAll: 'அனைத்தையும் இன்றைக்கு நகர்த்து', moved: 'இன்றைக்கு நகர்த்தப்பட்டது',
    coming: 'வரவிருப்பவை', work: 'இந்த நாளின் வேலை', edit: 'திருத்து', goDate: 'தேதிக்குச் செல்',
    impNote: 'காப்புப்பிரதியில் உள்ள திட்டங்கள்: {a}. உங்கள் தற்போதைய திட்டங்களும் ({b}) மாற்றப்படும்.',
  });
  add('si', {
    tab: 'සැලසුම්', addPh: 'ඔබ කිරීමට සැලසුම් කරන්නේ කුමක්ද?', add: 'එක් කරන්න', progress: '{n} න් {done} ක් අවසන්',
    empty: 'මෙම දිනයට තවම සැලසුම් නැත. පළමු කාර්යය ඉහළින් එක් කරන්න.', allDone: 'සියල්ල අවසන්. නියමයි!',
    clearDone: 'අවසන් වූ ඒවා ඉවත් කරන්න', clearTitle: 'මෙම දිනයේ අවසන් වූ සැලසුම් ඉවත් කරන්නද?',
    leftover: 'කලින් අවසන් නොකළ ඒවා', moveToday: 'අදට ගෙන යන්න', moveAll: 'සියල්ල අදට ගෙන යන්න', moved: 'අදට ගෙන ගියා',
    coming: 'ඉදිරියට', work: 'මෙම දිනයේ වැඩ', edit: 'සංස්කරණය', goDate: 'දිනයට යන්න',
    impNote: 'උපස්ථයේ ඇති සැලසුම්: {a}. ඔබගේ වත්මන් සැලසුම් ({b}) ද ප්‍රතිස්ථාපනය වේ.',
  });
  add('ar', {
    tab: 'الخطط', addPh: 'ماذا تخطط أن تفعل؟', add: 'إضافة', progress: 'تم {done} من {n}',
    empty: 'لا توجد خطط لهذا اليوم بعد. أضف أول مهمة في الأعلى.', allDone: 'أنجزت كل شيء. أحسنت!',
    clearDone: 'مسح المكتملة', clearTitle: 'مسح الخطط المكتملة لهذا اليوم؟',
    leftover: 'غير مكتملة من قبل', moveToday: 'نقل إلى اليوم', moveAll: 'نقل الكل إلى اليوم', moved: 'نُقلت إلى اليوم',
    coming: 'القادم', work: 'العمل في هذا اليوم', edit: 'تعديل', goDate: 'الانتقال إلى تاريخ',
    impNote: 'عدد الخطط في النسخة الاحتياطية: {a}. ستُستبدل خططك الحالية ({b}) أيضًا.',
  });
  add('he', {
    tab: 'תוכניות', addPh: 'מה בתוכנית?', add: 'הוספה', progress: '{done} מתוך {n} הושלמו',
    empty: 'אין עדיין תוכניות ליום הזה. הוסיפו את הראשונה למעלה.', allDone: 'הכול הושלם. כל הכבוד!',
    clearDone: 'ניקוי הושלמו', clearTitle: 'לנקות את התוכניות שהושלמו ביום הזה?',
    leftover: 'לא הושלמו מקודם', moveToday: 'העברה להיום', moveAll: 'העברת הכול להיום', moved: 'הועבר להיום',
    coming: 'בקרוב', work: 'עבודה ביום הזה', edit: 'עריכה', goDate: 'מעבר לתאריך',
    impNote: 'תוכניות בגיבוי: {a}. גם התוכניות הנוכחיות ({b}) יוחלפו.',
  });
  add('fa', {
    tab: 'برنامه‌ها', addPh: 'چه برنامه‌ای دارید؟', add: 'افزودن', progress: '{done} از {n} انجام شد',
    empty: 'هنوز برای این روز برنامه‌ای نیست. اولین کار را بالا اضافه کنید.', allDone: 'همه انجام شد. آفرین!',
    clearDone: 'پاک کردن انجام‌شده‌ها', clearTitle: 'برنامه‌های انجام‌شدهٔ این روز پاک شوند؟',
    leftover: 'ناتمام از قبل', moveToday: 'انتقال به امروز', moveAll: 'انتقال همه به امروز', moved: 'به امروز منتقل شد',
    coming: 'پیش رو', work: 'کار این روز', edit: 'ویرایش', goDate: 'رفتن به تاریخ',
    impNote: 'برنامه‌های پشتیبان: {a}. برنامه‌های فعلی شما ({b}) هم جایگزین می‌شوند.',
  });
  add('ur', {
    tab: 'منصوبے', addPh: 'آپ کیا کرنے کا ارادہ رکھتے ہیں؟', add: 'شامل کریں', progress: '{n} میں سے {done} مکمل',
    empty: 'اس دن کے لیے ابھی کوئی منصوبہ نہیں۔ اوپر پہلا کام شامل کریں۔', allDone: 'سب مکمل ہو گیا۔ شاباش!',
    clearDone: 'مکمل شدہ ہٹائیں', clearTitle: 'اس دن کے مکمل شدہ منصوبے ہٹائیں؟',
    leftover: 'پہلے کے نامکمل', moveToday: 'آج پر منتقل کریں', moveAll: 'سب آج پر منتقل کریں', moved: 'آج پر منتقل ہو گیا',
    coming: 'آنے والے', work: 'اس دن کا کام', edit: 'ترمیم', goDate: 'تاریخ پر جائیں',
    impNote: 'بیک اپ میں منصوبے: {a}۔ آپ کے موجودہ منصوبے ({b}) بھی بدل جائیں گے۔',
  });

  /* ======================= 欧洲 ======================= */
  add('en', {
    tab: 'Plans', addPh: 'What do you plan to do?', add: 'Add', progress: '{done} of {n} done',
    empty: 'Nothing planned for this day yet. Add the first thing above.', allDone: 'All done. Nice work!',
    clearDone: 'Clear completed', clearTitle: 'Clear completed plans for this day?',
    leftover: 'Unfinished from earlier', moveToday: 'Move to today', moveAll: 'Move all to today', moved: 'Moved to today',
    coming: 'Coming up', work: 'Work this day', edit: 'Edit', goDate: 'Go to date',
    impNote: 'Plans in the backup: {a}. Importing also replaces your current plans ({b}).',
  });
  add('fr', {
    tab: 'Planning', addPh: 'Que prévoyez-vous de faire ?', add: 'Ajouter', progress: 'Terminé : {done}/{n}',
    empty: 'Rien de prévu pour ce jour. Ajoutez la première tâche ci-dessus.', allDone: 'Tout est fait. Bravo !',
    clearDone: 'Effacer les terminés', clearTitle: 'Effacer les éléments terminés de ce jour ?',
    leftover: 'Non terminés auparavant', moveToday: 'Déplacer à aujourd’hui', moveAll: 'Tout déplacer à aujourd’hui', moved: 'Déplacé à aujourd’hui',
    coming: 'À venir', work: 'Travail ce jour-là', edit: 'Modifier', goDate: 'Aller à la date',
    impNote: 'Éléments du planning dans la sauvegarde : {a}. L’import remplacera aussi ceux de votre planning actuel ({b}).',
  });
  add('de', {
    tab: 'Pläne', addPh: 'Was steht an?', add: 'Hinzufügen', progress: '{done} von {n} erledigt',
    empty: 'Für diesen Tag ist noch nichts geplant. Oben lässt sich der erste Punkt hinzufügen.', allDone: 'Alles erledigt. Gut gemacht!',
    clearDone: 'Erledigte entfernen', clearTitle: 'Erledigte Pläne dieses Tages entfernen?',
    leftover: 'Unerledigt von früher', moveToday: 'Auf heute verschieben', moveAll: 'Alle auf heute verschieben', moved: 'Auf heute verschoben',
    coming: 'Demnächst', work: 'Arbeit an diesem Tag', edit: 'Bearbeiten', goDate: 'Zu Datum springen',
    impNote: 'Pläne in der Sicherung: {a}. Der Import ersetzt auch die aktuellen Pläne ({b}).',
  });
  add('es', {
    tab: 'Planes', addPh: '¿Qué tienes pensado hacer?', add: 'Añadir', progress: '{done} de {n} hechas',
    empty: 'Aún no hay nada planeado para este día. Añade lo primero arriba.', allDone: 'Todo hecho. ¡Buen trabajo!',
    clearDone: 'Borrar completadas', clearTitle: '¿Borrar los planes completados de este día?',
    leftover: 'Pendientes de antes', moveToday: 'Pasar a hoy', moveAll: 'Pasar todo a hoy', moved: 'Pasado a hoy',
    coming: 'Próximamente', work: 'Trabajo de este día', edit: 'Editar', goDate: 'Ir a la fecha',
    impNote: 'Planes en la copia: {a}. Al importar también se reemplazarán los planes actuales ({b}).',
  });
  add('it', {
    tab: 'Piani', addPh: 'Cosa hai in programma?', add: 'Aggiungi', progress: '{done} di {n} completati',
    empty: 'Ancora niente in programma per questo giorno. Aggiungi la prima cosa qui sopra.', allDone: 'Tutto fatto. Ottimo lavoro!',
    clearDone: 'Cancella completati', clearTitle: 'Cancellare i piani completati di questo giorno?',
    leftover: 'Non completati in precedenza', moveToday: 'Sposta a oggi', moveAll: 'Sposta tutto a oggi', moved: 'Spostato a oggi',
    coming: 'In arrivo', work: 'Lavoro in questo giorno', edit: 'Modifica', goDate: 'Vai alla data',
    impNote: 'Piani nel backup: {a}. L’importazione sostituisce anche i piani attuali ({b}).',
  });
  add('pt', {
    tab: 'Planos', addPh: 'O que planeia fazer?', add: 'Adicionar', progress: '{done} de {n} concluídos',
    empty: 'Ainda não há nada planeado para este dia. Adicione o primeiro acima.', allDone: 'Tudo feito. Bom trabalho!',
    clearDone: 'Limpar concluídos', clearTitle: 'Limpar os planos concluídos deste dia?',
    leftover: 'Por terminar de antes', moveToday: 'Mover para hoje', moveAll: 'Mover tudo para hoje', moved: 'Movido para hoje',
    coming: 'Próximos', work: 'Trabalho neste dia', edit: 'Editar', goDate: 'Ir para a data',
    impNote: 'Planos na cópia: {a}. A importação também substitui os planos atuais ({b}).',
  });
  add('nl', {
    tab: 'Planning', addPh: 'Wat ben je van plan?', add: 'Toevoegen', progress: '{done} van {n} klaar',
    empty: 'Nog niets gepland voor deze dag. Voeg hierboven het eerste toe.', allDone: 'Alles klaar. Goed gedaan!',
    clearDone: 'Voltooide wissen', clearTitle: 'Voltooide plannen van deze dag wissen?',
    leftover: 'Onafgemaakt van eerder', moveToday: 'Naar vandaag', moveAll: 'Alles naar vandaag', moved: 'Naar vandaag verplaatst',
    coming: 'Binnenkort', work: 'Werk op deze dag', edit: 'Bewerken', goDate: 'Naar datum',
    impNote: 'Plannen in de back-up: {a}. Importeren vervangt ook je huidige plannen ({b}).',
  });
  add('sv', {
    tab: 'Planer', addPh: 'Vad planerar du att göra?', add: 'Lägg till', progress: '{done} av {n} klara',
    empty: 'Inget planerat för den här dagen än. Lägg till det första ovan.', allDone: 'Allt klart. Bra jobbat!',
    clearDone: 'Rensa klara', clearTitle: 'Rensa klara planer för den här dagen?',
    leftover: 'Ej klart sedan tidigare', moveToday: 'Flytta till idag', moveAll: 'Flytta alla till idag', moved: 'Flyttat till idag',
    coming: 'Kommande', work: 'Arbete den här dagen', edit: 'Redigera', goDate: 'Gå till datum',
    impNote: 'Planer i säkerhetskopian: {a}. Importen ersätter även dina nuvarande planer ({b}).',
  });
  add('da', {
    tab: 'Planer', addPh: 'Hvad planlægger du at lave?', add: 'Tilføj', progress: '{done} af {n} færdige',
    empty: 'Intet planlagt for denne dag endnu. Tilføj det første ovenfor.', allDone: 'Alt er klaret. Godt gået!',
    clearDone: 'Ryd færdige', clearTitle: 'Ryd færdige planer for denne dag?',
    leftover: 'Ikke færdigt fra tidligere', moveToday: 'Flyt til i dag', moveAll: 'Flyt alle til i dag', moved: 'Flyttet til i dag',
    coming: 'Kommende', work: 'Arbejde denne dag', edit: 'Rediger', goDate: 'Gå til dato',
    impNote: 'Planer i sikkerhedskopien: {a}. Importen erstatter også dine nuværende planer ({b}).',
  });
  add('nb', {
    tab: 'Planer', addPh: 'Hva planlegger du å gjøre?', add: 'Legg til', progress: '{done} av {n} ferdige',
    empty: 'Ingenting planlagt for denne dagen ennå. Legg til det første ovenfor.', allDone: 'Alt er gjort. Godt jobbet!',
    clearDone: 'Fjern ferdige', clearTitle: 'Fjerne ferdige planer for denne dagen?',
    leftover: 'Uferdig fra tidligere', moveToday: 'Flytt til i dag', moveAll: 'Flytt alle til i dag', moved: 'Flyttet til i dag',
    coming: 'Kommende', work: 'Arbeid denne dagen', edit: 'Rediger', goDate: 'Gå til dato',
    impNote: 'Planer i sikkerhetskopien: {a}. Importen erstatter også de nåværende planene ({b}).',
  });
  add('fi', {
    tab: 'Suunnitelmat', addPh: 'Mitä aiot tehdä?', add: 'Lisää', progress: '{done}/{n} tehty',
    empty: 'Tälle päivälle ei ole vielä suunnitelmia. Lisää ensimmäinen yllä.', allDone: 'Kaikki tehty. Hienoa!',
    clearDone: 'Tyhjennä tehdyt', clearTitle: 'Tyhjennetäänkö päivän tehdyt suunnitelmat?',
    leftover: 'Kesken aiemmilta päiviltä', moveToday: 'Siirrä tämän päivän listaan', moveAll: 'Siirrä kaikki tämän päivän listaan', moved: 'Siirretty tämän päivän listaan',
    coming: 'Tulossa', work: 'Päivän työt', edit: 'Muokkaa', goDate: 'Siirry päivämäärään',
    impNote: 'Suunnitelmia varmuuskopiossa: {a}. Tuonti korvaa myös nykyiset suunnitelmat ({b}).',
  });
  add('pl', {
    tab: 'Plany', addPh: 'Co planujesz zrobić?', add: 'Dodaj', progress: 'Zrobione: {done}/{n}',
    empty: 'Na ten dzień nic jeszcze nie zaplanowano. Dodaj pierwszą rzecz powyżej.', allDone: 'Wszystko zrobione. Świetna robota!',
    clearDone: 'Usuń zrobione', clearTitle: 'Usunąć zrobione plany z tego dnia?',
    leftover: 'Niezrobione z wcześniej', moveToday: 'Przenieś na dziś', moveAll: 'Przenieś wszystko na dziś', moved: 'Przeniesiono na dziś',
    coming: 'Nadchodzące', work: 'Praca w tym dniu', edit: 'Edytuj', goDate: 'Przejdź do daty',
    impNote: 'Plany w kopii: {a}. Import zastąpi też obecne plany ({b}).',
  });
  add('cs', {
    tab: 'Plány', addPh: 'Co máte v plánu?', add: 'Přidat', progress: 'Hotovo: {done}/{n}',
    empty: 'Na tento den zatím nic není naplánováno. Přidejte první věc výše.', allDone: 'Vše hotovo. Skvělá práce!',
    clearDone: 'Smazat hotové', clearTitle: 'Smazat hotové plány tohoto dne?',
    leftover: 'Nedokončené z dřívějška', moveToday: 'Přesunout na dnešek', moveAll: 'Přesunout vše na dnešek', moved: 'Přesunuto na dnešek',
    coming: 'Nadcházející', work: 'Práce v tento den', edit: 'Upravit', goDate: 'Přejít na datum',
    impNote: 'Plány v záloze: {a}. Import nahradí i stávající plány ({b}).',
  });
  add('sk', {
    tab: 'Plány', addPh: 'Čo máte v pláne?', add: 'Pridať', progress: 'Hotovo: {done}/{n}',
    empty: 'Na tento deň zatiaľ nič nie je naplánované. Pridajte prvú vec vyššie.', allDone: 'Všetko hotové. Skvelá práca!',
    clearDone: 'Vymazať hotové', clearTitle: 'Vymazať hotové plány tohto dňa?',
    leftover: 'Nedokončené z predtým', moveToday: 'Presunúť na dnes', moveAll: 'Presunúť všetko na dnes', moved: 'Presunuté na dnes',
    coming: 'Nadchádzajúce', work: 'Práca v tento deň', edit: 'Upraviť', goDate: 'Prejsť na dátum',
    impNote: 'Plány v zálohe: {a}. Import nahradí aj aktuálne plány ({b}).',
  });
  add('hu', {
    tab: 'Tervek', addPh: 'Mit tervez?', add: 'Hozzáadás', progress: 'Kész: {done}/{n}',
    empty: 'Erre a napra még nincs terv. Fent adhatja hozzá az elsőt.', allDone: 'Minden kész. Szép munka!',
    clearDone: 'Készek törlése', clearTitle: 'Törli a nap kész terveit?',
    leftover: 'Korábbról befejezetlen', moveToday: 'Áthelyezés mára', moveAll: 'Mind áthelyezése mára', moved: 'Áthelyezve mára',
    coming: 'Következő', work: 'Munka ezen a napon', edit: 'Szerkesztés', goDate: 'Ugrás dátumra',
    impNote: 'Tervek a mentésben: {a}. Az importálás a jelenlegi terveket ({b}) is felülírja.',
  });
  add('ro', {
    tab: 'Planuri', addPh: 'Ce plănuiești să faci?', add: 'Adaugă', progress: 'Gata: {done}/{n}',
    empty: 'Nimic planificat pentru această zi încă. Adaugă primul lucru mai sus.', allDone: 'Totul e gata. Bravo!',
    clearDone: 'Șterge cele gata', clearTitle: 'Ștergi planurile terminate din această zi?',
    leftover: 'Neterminate de dinainte', moveToday: 'Mută pe azi', moveAll: 'Mută tot pe azi', moved: 'Mutat pe azi',
    coming: 'Urmează', work: 'Lucru în această zi', edit: 'Editează', goDate: 'Mergi la dată',
    impNote: 'Planuri în copie: {a}. Importul va înlocui și planurile actuale ({b}).',
  });
  add('ru', {
    tab: 'Планы', addPh: 'Что вы планируете сделать?', add: 'Добавить', progress: 'Сделано: {done} из {n}',
    empty: 'На этот день пока ничего не запланировано. Добавьте первое дело выше.', allDone: 'Всё сделано. Отличная работа!',
    clearDone: 'Очистить выполненные', clearTitle: 'Удалить выполненные планы на этот день?',
    leftover: 'Не сделано ранее', moveToday: 'Перенести на сегодня', moveAll: 'Перенести всё на сегодня', moved: 'Перенесено на сегодня',
    coming: 'Предстоящие', work: 'Работа в этот день', edit: 'Изменить', goDate: 'Перейти к дате',
    impNote: 'Планов в копии: {a}. Импорт заменит и текущие планы ({b}).',
  });
  add('uk', {
    tab: 'Плани', addPh: 'Що ви плануєте зробити?', add: 'Додати', progress: 'Зроблено: {done} з {n}',
    empty: 'На цей день ще нічого не заплановано. Додайте першу справу вище.', allDone: 'Усе зроблено. Чудова робота!',
    clearDone: 'Очистити виконані', clearTitle: 'Видалити виконані плани на цей день?',
    leftover: 'Не зроблено раніше', moveToday: 'Перенести на сьогодні', moveAll: 'Перенести все на сьогодні', moved: 'Перенесено на сьогодні',
    coming: 'Найближчі', work: 'Робота цього дня', edit: 'Змінити', goDate: 'Перейти до дати',
    impNote: 'Планів у копії: {a}. Імпорт замінить і поточні плани ({b}).',
  });
  add('bg', {
    tab: 'Планове', addPh: 'Какво планирате да направите?', add: 'Добави', progress: 'Готови: {done} от {n}',
    empty: 'Още няма планове за този ден. Добавете първата задача по-горе.', allDone: 'Всичко е готово. Браво!',
    clearDone: 'Изчисти готовите', clearTitle: 'Да се изчистят ли готовите планове за този ден?',
    leftover: 'Незавършени от преди', moveToday: 'Премести за днес', moveAll: 'Премести всички за днес', moved: 'Преместено за днес',
    coming: 'Предстоящи', work: 'Работа в този ден', edit: 'Редактиране', goDate: 'Към дата',
    impNote: 'Планове в копието: {a}. Импортът ще замени и текущите планове ({b}).',
  });
  add('hr', {
    tab: 'Planovi', addPh: 'Što planirate napraviti?', add: 'Dodaj', progress: 'Gotovo: {done}/{n}',
    empty: 'Za ovaj dan još ništa nije planirano. Dodajte prvu stavku iznad.', allDone: 'Sve je gotovo. Bravo!',
    clearDone: 'Očisti gotove', clearTitle: 'Očistiti gotove planove za ovaj dan?',
    leftover: 'Nedovršeno od ranije', moveToday: 'Premjesti na danas', moveAll: 'Premjesti sve na danas', moved: 'Premješteno na danas',
    coming: 'Nadolazeće', work: 'Rad ovog dana', edit: 'Uredi', goDate: 'Idi na datum',
    impNote: 'Planova u kopiji: {a}. Uvoz zamjenjuje i trenutačne planove ({b}).',
  });
  add('el', {
    tab: 'Σχέδια', addPh: 'Τι σκοπεύετε να κάνετε;', add: 'Προσθήκη', progress: 'Ολοκληρώθηκαν {done} από {n}',
    empty: 'Δεν υπάρχει ακόμη τίποτα προγραμματισμένο για αυτή την ημέρα. Προσθέστε το πρώτο παραπάνω.', allDone: 'Όλα έγιναν. Μπράβο!',
    clearDone: 'Απαλοιφή ολοκληρωμένων', clearTitle: 'Απαλοιφή των ολοκληρωμένων σχεδίων αυτής της ημέρας;',
    leftover: 'Ανολοκλήρωτα από πριν', moveToday: 'Μεταφορά στο σήμερα', moveAll: 'Μεταφορά όλων στο σήμερα', moved: 'Μεταφέρθηκε στο σήμερα',
    coming: 'Επερχόμενα', work: 'Εργασία αυτή την ημέρα', edit: 'Επεξεργασία', goDate: 'Μετάβαση σε ημερομηνία',
    impNote: 'Σχέδια στο αντίγραφο: {a}. Η εισαγωγή αντικαθιστά και τα τρέχοντα σχέδια ({b}).',
  });
  add('tr', {
    tab: 'Planlar', addPh: 'Ne yapmayı planlıyorsunuz?', add: 'Ekle', progress: '{n} işten {done} tanesi bitti',
    empty: 'Bu gün için henüz plan yok. İlk işi yukarıdan ekleyin.', allDone: 'Hepsi bitti. Harika iş!',
    clearDone: 'Bitenleri temizle', clearTitle: 'Bu günün biten planları temizlensin mi?',
    leftover: 'Önceden kalanlar', moveToday: 'Bugüne taşı', moveAll: 'Hepsini bugüne taşı', moved: 'Bugüne taşındı',
    coming: 'Yaklaşanlar', work: 'Bu günkü iş', edit: 'Düzenle', goDate: 'Tarihe git',
    impNote: 'Yedekteki plan sayısı: {a}. İçe aktarma mevcut planlarınızı ({b}) da değiştirir.',
  });
})();
