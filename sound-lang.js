/* 设置里「提醒声音」一行的文字（sound.js）。
 * 每种语言一段，直接并进各语言的词典（键名带 snd. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。
 *
 * snd.label  这一行的名称        snd.desc  说明（提示窗口在眼前弹出时响；要开着「推送提醒」；推送的声音和振动在系统设置里改）
 * snd.off    不响                snd.chime / snd.beeps / snd.soft  三种声音的名字
 * snd.test   试听按钮
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, w) => {
    if (!dicts[code]) return;
    const [label, desc, off, chime, beeps, soft, test] = w;
    Object.assign(dicts[code], {
      'snd.label': label, 'snd.desc': desc, 'snd.off': off,
      'snd.chime': chime, 'snd.beeps': beeps, 'snd.soft': soft, 'snd.test': test,
    });
  };

  /* 顺序：label, desc, off, chime, beeps, soft, test */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['提醒声音', '开始前的提示窗口在眼前弹出时响一下（在这台设备上；打开页面后要先点一下页面）。要先打开「推送提醒」才会响。页面不在眼前或手机锁屏时，由推送通知提醒，它的声音和振动在手机或电脑的通知设置里改。',
    '不响', '叮咚', '嘀嘀', '轻柔', '试听']);
  add('zh-TW', ['提醒聲音', '開始前的提示視窗在眼前彈出時響一下（在這台裝置上；開啟頁面後要先點一下頁面）。要先開啟「推播提醒」才會響。頁面不在眼前或手機鎖定時，由推播通知提醒，它的聲音和震動在手機或電腦的通知設定裡改。',
    '不響', '叮咚', '嗶嗶', '輕柔', '試聽']);
  add('ja', ['お知らせ音', '開始前のお知らせ画面が目の前に表示されたときに鳴らします（この端末で。ページを開いたら一度クリックしてください）。「プッシュ通知」をオンにしているときだけ鳴ります。ページが前面にないときやスマホがロック中のときはプッシュ通知でお知らせし、その音とバイブはスマホやパソコンの通知設定で変えます。',
    '鳴らさない', 'チャイム', 'ピピッ', 'やさしい音', '試聴']);
  add('ko', ['알림 소리', '시작 전 알림 창이 눈앞에 뜰 때 소리를 냅니다(이 기기에서, 페이지를 연 뒤 한 번 클릭해 주세요). ‘푸시 알림’을 켜 두었을 때만 울립니다. 페이지가 앞에 없거나 휴대폰이 잠겨 있을 때는 푸시 알림으로 알려 주며, 그 소리와 진동은 휴대폰이나 컴퓨터의 알림 설정에서 바꿉니다.',
    '소리 없음', '딩동', '삐삐', '부드러운 소리', '미리 듣기']);
  add('vi', ['Âm thanh nhắc', 'Phát âm thanh khi cửa sổ nhắc trước giờ bắt đầu bật lên trước mắt bạn, trên thiết bị này (sau khi mở trang, hãy nhấp vào trang một lần). Chỉ kêu khi đã bật “Thông báo đẩy”. Khi trang không ở phía trước hoặc điện thoại đang khóa, thông báo đẩy sẽ nhắc bạn; âm thanh và rung của nó chỉnh trong cài đặt thông báo của điện thoại hoặc máy tính.',
    'Tắt tiếng', 'Ding-dong', 'Bíp bíp', 'Nhẹ nhàng', 'Nghe thử']);
  add('th', ['เสียงแจ้งเตือน', 'ส่งเสียงเมื่อหน้าต่างแจ้งเตือนก่อนเริ่มเด้งขึ้นตรงหน้า บนอุปกรณ์นี้ (หลังเปิดหน้าแล้วให้คลิกหน้าเว็บหนึ่งครั้ง) จะดังเฉพาะเมื่อเปิด “การแจ้งเตือนแบบพุช” ไว้ เมื่อหน้าเว็บไม่ได้อยู่ข้างหน้าหรือโทรศัพท์ล็อกอยู่ การแจ้งเตือนแบบพุชจะเตือนแทน เสียงและการสั่นของมันตั้งได้ในการตั้งค่าการแจ้งเตือนของโทรศัพท์หรือคอมพิวเตอร์',
    'ไม่มีเสียง', 'ติ๊งต่อง', 'บี๊บ บี๊บ', 'นุ่มนวล', 'ลองฟัง']);
  add('id', ['Suara pengingat', 'Berbunyi saat jendela pengingat sebelum mulai muncul di depan Anda, di perangkat ini (klik halaman sekali setelah membukanya). Hanya berbunyi jika “Notifikasi push” aktif. Saat halaman tidak di depan atau ponsel terkunci, notifikasi push yang mengingatkan; suara dan getarannya diatur di pengaturan notifikasi ponsel atau komputer.',
    'Tanpa suara', 'Ding-dong', 'Bip-bip', 'Lembut', 'Coba dengar']);
  add('ms', ['Bunyi peringatan', 'Berbunyi apabila tetingkap peringatan sebelum mula muncul di hadapan anda, pada peranti ini (klik halaman sekali selepas membukanya). Hanya berbunyi jika “Pemberitahuan tolak” dihidupkan. Apabila halaman tiada di hadapan atau telefon dikunci, pemberitahuan tolak yang mengingatkan anda; bunyi dan getarannya ditetapkan dalam tetapan pemberitahuan telefon atau komputer.',
    'Tiada bunyi', 'Ding-dong', 'Bip-bip', 'Lembut', 'Cuba dengar']);
  add('fil', ['Tunog ng paalala', 'Tumutunog kapag lumitaw sa harap mo ang window ng paalala bago magsimula, sa device na ito (i-click nang isang beses ang page pagkabukas nito). Tutunog lang kapag naka-on ang “Push na paalala”. Kapag wala sa harap ang page o naka-lock ang phone, ang push notification ang magpapaalala; ang tunog at vibration nito ay nasa notification settings ng phone o computer.',
    'Walang tunog', 'Ding-dong', 'Beep-beep', 'Mahina', 'Pakinggan']);
  add('hi', ['रिमाइंडर की आवाज़', 'शुरू होने से पहले की सूचना वाली विंडो आपके सामने खुलने पर आवाज़ आती है, इस डिवाइस पर (पेज खोलने के बाद उस पर एक बार क्लिक करें)। यह तभी बजती है जब “पुश रिमाइंडर” चालू हो। पेज सामने न हो या फ़ोन लॉक हो, तब पुश सूचना याद दिलाती है; उसकी आवाज़ और कंपन फ़ोन या कंप्यूटर की सूचना सेटिंग में बदलें।',
    'कोई आवाज़ नहीं', 'डिंग-डॉन्ग', 'बीप-बीप', 'मधुर', 'सुनें']);
  add('bn', ['রিমাইন্ডারের শব্দ', 'শুরুর আগের রিমাইন্ডার উইন্ডো আপনার সামনে খুললে শব্দ হয়, এই ডিভাইসে (পেজ খোলার পর একবার পেজে ক্লিক করুন)। “পুশ রিমাইন্ডার” চালু থাকলেই কেবল বাজে। পেজ সামনে না থাকলে বা ফোন লক থাকলে পুশ বিজ্ঞপ্তি মনে করিয়ে দেয়; তার শব্দ ও কম্পন ফোন বা কম্পিউটারের বিজ্ঞপ্তি সেটিংসে বদলান।',
    'শব্দ নেই', 'ডিং-ডং', 'বিপ-বিপ', 'কোমল', 'শুনুন']);
  add('ta', ['நினைவூட்டல் ஒலி', 'தொடங்கும் முன் வரும் நினைவூட்டல் சாளரம் உங்கள் முன் தோன்றும்போது ஒலிக்கும், இந்தச் சாதனத்தில் (பக்கத்தைத் திறந்தபின் ஒருமுறை கிளிக் செய்யவும்). “புஷ் நினைவூட்டல்” இயக்கத்தில் இருந்தால் மட்டுமே ஒலிக்கும். பக்கம் முன்னால் இல்லாதபோது அல்லது ஃபோன் பூட்டியிருக்கும்போது புஷ் அறிவிப்பு நினைவூட்டும்; அதன் ஒலியும் அதிர்வும் ஃபோன் அல்லது கணினியின் அறிவிப்பு அமைப்புகளில் மாற்றலாம்.',
    'ஒலி இல்லை', 'டிங்-டாங்', 'பீப்-பீப்', 'மென்மை', 'கேளுங்கள்']);
  add('si', ['මතක් කිරීමේ ශබ්දය', 'ආරම්භයට පෙර සිහිකැඳවීම් කවුළුව ඔබ ඉදිරියේ මතු වූ විට නාද වේ, මෙම උපාංගයේ (පිටුව විවෘත කළ පසු එක් වරක් ක්ලික් කරන්න). “තල්ලු සිහිකැඳවීම්” සක්‍රිය නම් පමණක් නාද වේ. පිටුව ඉදිරියේ නැති විට හෝ දුරකථනය අගුළු දමා ඇති විට තල්ලු දැනුම්දීම මතක් කරයි; එහි ශබ්දය සහ කම්පනය දුරකථනයේ හෝ පරිගණකයේ දැනුම්දීම් සැකසීම්වල වෙනස් කරන්න.',
    'ශබ්දයක් නැත', 'ඩිං-ඩොං', 'බීප්-බීප්', 'මෘදු', 'අසන්න']);
  add('ar', ['صوت التذكير', 'يصدر صوتًا عندما تظهر نافذة التذكير قبل البدء أمامك، على هذا الجهاز (انقر على الصفحة مرة بعد فتحها). لا يعمل إلا إذا كانت «تذكيرات الإشعارات الفورية» مفعّلة. عندما لا تكون الصفحة أمامك أو يكون الهاتف مقفلًا، يذكّرك الإشعار الفوري؛ ويُضبط صوته واهتزازه في إعدادات الإشعارات في الهاتف أو الكمبيوتر.',
    'بلا صوت', 'دينغ دونغ', 'صفير', 'هادئ', 'استماع']);
  add('he', ['צליל תזכורת', 'מושמע צליל כשחלון התזכורת לפני ההתחלה קופץ מולכם, במכשיר הזה (אחרי פתיחת הדף לחצו עליו פעם אחת). הצליל פועל רק כש„תזכורות בדחיפה” מופעלות. כשהדף לא מולכם או שהטלפון נעול, התראת הדחיפה מזכירה לכם; את הצליל והרטט שלה משנים בהגדרות ההתראות של הטלפון או המחשב.',
    'ללא צליל', 'דינג-דונג', 'צפצופים', 'עדין', 'השמעה']);
  add('fa', ['صدای یادآور', 'وقتی پنجرهٔ یادآوری پیش از شروع جلوی چشمتان باز می‌شود صدا پخش می‌شود، روی همین دستگاه (پس از باز کردن صفحه یک بار روی آن کلیک کنید). فقط وقتی «یادآوری با اعلان فوری» روشن باشد صدا پخش می‌شود. وقتی صفحه جلوی چشم نیست یا گوشی قفل است، اعلان فوری یادآوری می‌کند؛ صدا و لرزش آن در تنظیمات اعلان گوشی یا رایانه تغییر می‌کند.',
    'بی‌صدا', 'دینگ‌دانگ', 'بیپ بیپ', 'ملایم', 'پخش آزمایشی']);
  add('ur', ['یاد دہانی کی آواز', 'شروع سے پہلے کی یاد دہانی والی ونڈو آپ کے سامنے کھلنے پر آواز آتی ہے، اسی ڈیوائس پر (صفحہ کھولنے کے بعد ایک بار اس پر کلک کریں)۔ یہ تبھی بجتی ہے جب «پش یاد دہانی» آن ہو۔ صفحہ سامنے نہ ہو یا فون لاک ہو تو پش اطلاع یاد دلاتی ہے؛ اس کی آواز اور وائبریشن فون یا کمپیوٹر کی اطلاعات کی سیٹنگز میں بدلیں۔',
    'کوئی آواز نہیں', 'ڈنگ ڈانگ', 'بیپ بیپ', 'نرم', 'سنیں']);

  /* ======================= 欧洲及其他 ======================= */
  add('en', ['Reminder sound', 'Plays when the start-alert window pops up in front of you on this device (click the page once after opening it). It only plays while “Push reminders” is on. When the page isn’t in front or the phone is locked, the push notification alerts you instead; its sound and vibration follow your phone or computer’s notification settings.',
    'No sound', 'Chime', 'Beeps', 'Soft', 'Test']);
  add('fr', ['Son du rappel', 'Sonne quand la fenêtre de rappel avant le début s’affiche devant vous, sur cet appareil (cliquez une fois sur la page après l’avoir ouverte). Ne sonne que si les « Rappels push » sont activés. Quand la page n’est pas au premier plan ou que le téléphone est verrouillé, c’est la notification push qui vous prévient ; son son et sa vibration se règlent dans les paramètres de notification du téléphone ou de l’ordinateur.',
    'Aucun son', 'Carillon', 'Bips', 'Doux', 'Écouter']);
  add('de', ['Erinnerungston', 'Ertönt, wenn das Erinnerungsfenster vor dem Beginn vor Ihnen erscheint, auf diesem Gerät (nach dem Öffnen einmal auf die Seite klicken). Nur wenn „Push-Erinnerungen“ eingeschaltet sind. Ist die Seite nicht im Vordergrund oder das Handy gesperrt, erinnert die Push-Benachrichtigung; deren Ton und Vibration stellen Sie in den Benachrichtigungseinstellungen von Handy oder Computer ein.',
    'Kein Ton', 'Gong', 'Pieptöne', 'Sanft', 'Anhören']);
  add('es', ['Sonido del aviso', 'Suena cuando la ventana de aviso antes del inicio aparece delante de ti, en este dispositivo (haz clic una vez en la página después de abrirla). Solo suena si los «Recordatorios push» están activados. Cuando la página no está delante o el móvil está bloqueado, te avisa la notificación push; su sonido y vibración se cambian en los ajustes de notificaciones del móvil o del ordenador.',
    'Sin sonido', 'Campanilla', 'Pitidos', 'Suave', 'Probar']);
  add('it', ['Suono del promemoria', 'Suona quando la finestra di avviso prima dell’inizio compare davanti a te, su questo dispositivo (fai clic una volta sulla pagina dopo averla aperta). Suona solo se i «Promemoria push» sono attivi. Quando la pagina non è in primo piano o il telefono è bloccato, ti avvisa la notifica push; il suo suono e la vibrazione si impostano nelle notifiche del telefono o del computer.',
    'Nessun suono', 'Campanello', 'Bip', 'Delicato', 'Ascolta']);
  add('pt', ['Som do lembrete', 'Toca quando a janela de aviso antes do início aparece à sua frente, neste dispositivo (clique uma vez na página depois de a abrir). Só toca se os «Lembretes push» estiverem ligados. Quando a página não está à frente ou o telemóvel está bloqueado, é a notificação push que avisa; o som e a vibração dela mudam-se nas definições de notificações do telemóvel ou do computador.',
    'Sem som', 'Carrilhão', 'Bipes', 'Suave', 'Ouvir']);
  add('nl', ['Herinneringsgeluid', 'Klinkt wanneer het herinneringsvenster vóór de start voor je opent, op dit apparaat (klik na het openen één keer op de pagina). Klinkt alleen als „Pushherinneringen” aan staan. Staat de pagina niet vooraan of is de telefoon vergrendeld, dan waarschuwt de pushmelding je; geluid en trillen daarvan stel je in bij de meldingsinstellingen van je telefoon of computer.',
    'Geen geluid', 'Gong', 'Piepjes', 'Zacht', 'Afspelen']);
  add('sv', ['Påminnelseljud', 'Hörs när påminnelsefönstret före start dyker upp framför dig, på den här enheten (klicka en gång på sidan när du har öppnat den). Hörs bara när ”Pushpåminnelser” är på. När sidan inte är framme eller telefonen är låst påminner pushnotisen i stället; dess ljud och vibration styrs av aviseringsinställningarna i telefonen eller datorn.',
    'Inget ljud', 'Pling-plong', 'Pip', 'Mjukt', 'Lyssna']);
  add('da', ['Påmindelseslyd', 'Lyder, når påmindelsesvinduet før start dukker op foran dig, på denne enhed (klik én gang på siden, efter du har åbnet den). Lyder kun, når “Push-påmindelser” er slået til. Når siden ikke er fremme, eller telefonen er låst, er det push-notifikationen, der minder dig; dens lyd og vibration styres i notifikationsindstillingerne på telefonen eller computeren.',
    'Ingen lyd', 'Ding-dong', 'Bip', 'Blød', 'Lyt']);
  add('nb', ['Påminnelseslyd', 'Høres når påminnelsesvinduet før start dukker opp foran deg, på denne enheten (klikk én gang på siden etter at du har åpnet den). Høres bare når «Push-påminnelser» er slått på. Når siden ikke er fremme eller telefonen er låst, er det push-varselet som minner deg på; lyd og vibrering for det styres i varslingsinnstillingene på telefonen eller datamaskinen.',
    'Ingen lyd', 'Ding-dong', 'Pip', 'Mykt', 'Lytt']);
  add('fi', ['Muistutusääni', 'Soi, kun alkua edeltävä muistutusikkuna avautuu eteesi tällä laitteella (napsauta sivua kerran avattuasi sen). Soi vain, kun ”Push-muistutukset” ovat päällä. Kun sivu ei ole edessä tai puhelin on lukittu, push-ilmoitus muistuttaa; sen äänen ja värinän voi muuttaa puhelimen tai tietokoneen ilmoitusasetuksista.',
    'Ei ääntä', 'Gongi', 'Piippaus', 'Pehmeä', 'Kuuntele']);
  add('pl', ['Dźwięk przypomnienia', 'Odtwarza dźwięk, gdy okno przypomnienia przed rozpoczęciem pojawi się przed Tobą, na tym urządzeniu (po otwarciu strony kliknij ją raz). Działa tylko wtedy, gdy „Przypomnienia push” są włączone. Gdy strona nie jest na wierzchu albo telefon jest zablokowany, przypomina powiadomienie push; jego dźwięk i wibracje ustawisz w ustawieniach powiadomień telefonu lub komputera.',
    'Bez dźwięku', 'Gong', 'Pikanie', 'Łagodny', 'Odsłuchaj']);
  add('cs', ['Zvuk připomínky', 'Zazní, když se okno připomenutí před začátkem objeví před vámi, na tomto zařízení (po otevření stránky na ni jednou klikněte). Zazní jen tehdy, když je zapnuté „Push připomenutí“. Když stránka není vepředu nebo je telefon zamčený, připomene vám to push oznámení; jeho zvuk a vibrace nastavíte v oznámeních telefonu nebo počítače.',
    'Bez zvuku', 'Gong', 'Pípání', 'Jemný', 'Přehrát']);
  add('sk', ['Zvuk pripomienky', 'Zaznie, keď sa okno pripomenutia pred začiatkom objaví pred vami, na tomto zariadení (po otvorení stránky na ňu raz kliknite). Zaznie len vtedy, keď sú zapnuté „Push pripomenutia“. Keď stránka nie je vpredu alebo je telefón zamknutý, pripomenie vám to push upozornenie; jeho zvuk a vibrácie nastavíte v upozorneniach telefónu alebo počítača.',
    'Bez zvuku', 'Gong', 'Pípanie', 'Jemný', 'Prehrať']);
  add('hu', ['Emlékeztető hangja', 'Megszólal, amikor a kezdés előtti emlékeztető ablak megjelenik Ön előtt, ezen az eszközön (megnyitás után kattintson egyszer az oldalra). Csak akkor szól, ha a „Push-emlékeztetők” be vannak kapcsolva. Ha az oldal nincs elöl, vagy a telefon zárolva van, a push-értesítés emlékeztet; ennek hangját és rezgését a telefon vagy a számítógép értesítési beállításaiban módosíthatja.',
    'Nincs hang', 'Csengő', 'Sípolás', 'Lágy', 'Meghallgatás']);
  add('ro', ['Sunet memento', 'Sună când fereastra de memento dinainte de început apare în fața dvs., pe acest dispozitiv (dați clic o dată pe pagină după ce o deschideți). Sună doar dacă „Mementouri push” sunt activate. Când pagina nu e în față sau telefonul e blocat, vă anunță notificarea push; sunetul și vibrația ei se setează în setările de notificări ale telefonului sau ale computerului.',
    'Fără sunet', 'Clopoțel', 'Bipuri', 'Blând', 'Ascultă']);
  add('ru', ['Звук напоминания', 'Звучит, когда окно напоминания перед началом появляется перед вами, на этом устройстве (после открытия страницы один раз нажмите на неё). Звучит, только если включены «Push-напоминания». Когда страница не на переднем плане или телефон заблокирован, напомнит push-уведомление; его звук и вибрация настраиваются в параметрах уведомлений телефона или компьютера.',
    'Без звука', 'Колокольчик', 'Сигнал', 'Мягкий', 'Прослушать']);
  add('uk', ['Звук нагадування', 'Лунає, коли вікно нагадування перед початком з’являється перед вами, на цьому пристрої (після відкриття сторінки один раз натисніть на неї). Лунає, лише якщо ввімкнено «Push-нагадування». Коли сторінка не на передньому плані або телефон заблоковано, нагадає push-сповіщення; його звук і вібрацію налаштовують у параметрах сповіщень телефона чи комп’ютера.',
    'Без звуку', 'Дзвіночок', 'Сигнал', 'М’який', 'Прослухати']);
  add('bg', ['Звук на напомнянето', 'Звучи, когато прозорецът за напомняне преди началото се появи пред вас, на това устройство (след като отворите страницата, щракнете веднъж върху нея). Звучи само ако „Push напомняния“ са включени. Когато страницата не е отпред или телефонът е заключен, напомня push известието; звукът и вибрацията му се настройват в известията на телефона или компютъра.',
    'Без звук', 'Звънче', 'Бипкане', 'Мек', 'Чуй']);
  add('hr', ['Zvuk podsjetnika', 'Oglašava se kad se prozor podsjetnika prije početka pojavi pred vama, na ovom uređaju (nakon otvaranja stranice jednom kliknite na nju). Oglašava se samo ako su uključeni „Push podsjetnici”. Kad stranica nije sprijeda ili je telefon zaključan, podsjeća vas push obavijest; njezin zvuk i vibracija postavljaju se u postavkama obavijesti telefona ili računala.',
    'Bez zvuka', 'Zvono', 'Pištanje', 'Blag', 'Poslušaj']);
  add('el', ['Ήχος υπενθύμισης', 'Ακούγεται όταν το παράθυρο υπενθύμισης πριν από την έναρξη εμφανίζεται μπροστά σας, σε αυτή τη συσκευή (μετά το άνοιγμα της σελίδας κάντε κλικ μία φορά πάνω της). Ακούγεται μόνο όταν είναι ενεργές οι «Υπενθυμίσεις push». Όταν η σελίδα δεν είναι μπροστά ή το τηλέφωνο είναι κλειδωμένο, σας ειδοποιεί η ειδοποίηση push· ο ήχος και η δόνησή της ρυθμίζονται στις ειδοποιήσεις του τηλεφώνου ή του υπολογιστή.',
    'Χωρίς ήχο', 'Καμπανάκι', 'Μπιπ', 'Απαλό', 'Ακρόαση']);
  add('tr', ['Hatırlatma sesi', 'Başlamadan önceki hatırlatma penceresi önünüzde açıldığında çalar, bu cihazda (sayfayı açtıktan sonra bir kez tıklayın). Yalnızca “Anlık hatırlatmalar” açıkken çalar. Sayfa önde değilken ya da telefon kilitliyken anlık bildirim hatırlatır; sesi ve titreşimi telefonun ya da bilgisayarın bildirim ayarlarından değiştirilir.',
    'Ses yok', 'Zil', 'Bip sesi', 'Yumuşak', 'Dinle']);
})();
