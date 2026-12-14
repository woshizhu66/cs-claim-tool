/* 设置里「提醒声音」一行的文字（sound.js）。
 * 每种语言一段，直接并进各语言的词典（键名带 snd. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。
 *
 * snd.label  这一行的名称        snd.desc  说明（什么时候响；手机推送的声音和振动在手机设置里改）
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
  add('zh-CN', ['提醒声音', '开始前的提示弹出时响一下：只在这台设备、页面开着时（打开页面后要先点一下页面）。手机锁屏收到的推送，声音和振动在手机的通知设置里改。',
    '不响', '叮咚', '嘀嘀', '轻柔', '试听']);
  add('zh-TW', ['提醒聲音', '開始前的提示彈出時響一下：只在這台裝置、頁面開著時（開啟頁面後要先點一下頁面）。手機鎖定時收到的推播，聲音和震動在手機的通知設定裡改。',
    '不響', '叮咚', '嗶嗶', '輕柔', '試聽']);
  add('ja', ['お知らせ音', '開始前のお知らせが表示されたときに鳴らします（この端末でページを開いているときだけ。開いたら一度ページをクリックしてください）。ロック中のスマホに届くプッシュ通知の音とバイブは、スマホの通知設定で変えます。',
    '鳴らさない', 'チャイム', 'ピピッ', 'やさしい音', '試聴']);
  add('ko', ['알림 소리', '시작 전 알림 창이 뜰 때 소리를 냅니다(이 기기에서 페이지가 열려 있을 때만, 페이지를 연 뒤 한 번 클릭해 주세요). 잠긴 휴대폰에 오는 푸시 알림의 소리와 진동은 휴대폰 알림 설정에서 바꿉니다.',
    '소리 없음', '딩동', '삐삐', '부드러운 소리', '미리 듣기']);
  add('vi', ['Âm thanh nhắc', 'Phát âm thanh khi lời nhắc trước giờ bắt đầu bật lên, trên thiết bị này khi trang đang mở (sau khi mở trang, hãy nhấp vào trang một lần). Âm thanh và rung của thông báo đẩy trên điện thoại đang khóa được chỉnh trong cài đặt thông báo của điện thoại.',
    'Tắt tiếng', 'Ding-dong', 'Bíp bíp', 'Nhẹ nhàng', 'Nghe thử']);
  add('th', ['เสียงแจ้งเตือน', 'ส่งเสียงเมื่อการแจ้งเตือนก่อนเริ่มเด้งขึ้น บนอุปกรณ์นี้ขณะเปิดหน้าเว็บอยู่ (หลังเปิดหน้าแล้วให้คลิกหน้าเว็บหนึ่งครั้ง) เสียงและการสั่นของการแจ้งเตือนแบบพุชบนโทรศัพท์ที่ล็อกอยู่ ให้ตั้งในการตั้งค่าการแจ้งเตือนของโทรศัพท์',
    'ไม่มีเสียง', 'ติ๊งต่อง', 'บี๊บ บี๊บ', 'นุ่มนวล', 'ลองฟัง']);
  add('id', ['Suara pengingat', 'Berbunyi saat pengingat sebelum mulai muncul, di perangkat ini selama halaman terbuka (klik halaman sekali setelah membukanya). Suara dan getaran notifikasi push di ponsel yang terkunci diatur di pengaturan notifikasi ponsel.',
    'Tanpa suara', 'Ding-dong', 'Bip-bip', 'Lembut', 'Coba dengar']);
  add('ms', ['Bunyi peringatan', 'Berbunyi apabila peringatan sebelum mula muncul, pada peranti ini semasa halaman dibuka (klik halaman sekali selepas membukanya). Bunyi dan getaran pemberitahuan tolak pada telefon yang dikunci ditetapkan dalam tetapan pemberitahuan telefon.',
    'Tiada bunyi', 'Ding-dong', 'Bip-bip', 'Lembut', 'Cuba dengar']);
  add('fil', ['Tunog ng paalala', 'Tumutunog kapag lumabas ang paalala bago magsimula, sa device na ito habang bukas ang page (i-click ang page nang isang beses pagkabukas). Ang tunog at vibration ng mga push notification sa naka-lock na phone ay itinatakda sa notification settings ng phone.',
    'Walang tunog', 'Ding-dong', 'Beep-beep', 'Mahina', 'Pakinggan']);
  add('hi', ['रिमाइंडर की आवाज़', 'शुरू होने से पहले वाला रिमाइंडर खुलने पर आवाज़ करता है — इसी डिवाइस पर, जब पेज खुला हो (पेज खोलने के बाद उस पर एक बार क्लिक करें)। लॉक फ़ोन पर आने वाली पुश सूचनाओं की आवाज़ और वाइब्रेशन फ़ोन की सूचना सेटिंग में बदलें।',
    'कोई आवाज़ नहीं', 'डिंग-डॉन्ग', 'बीप-बीप', 'मधुर', 'सुनें']);
  add('bn', ['রিমাইন্ডারের শব্দ', 'শুরুর আগের রিমাইন্ডার দেখালে শব্দ হয় — এই ডিভাইসে, পেজ খোলা থাকলে (পেজ খোলার পর একবার পেজে ক্লিক করুন)। লক করা ফোনে আসা পুশ নোটিফিকেশনের শব্দ ও ভাইব্রেশন ফোনের নোটিফিকেশন সেটিংসে বদলান।',
    'শব্দ নেই', 'ডিং-ডং', 'বিপ-বিপ', 'কোমল', 'শুনুন']);
  add('ta', ['நினைவூட்டல் ஒலி', 'தொடங்கும் முன் நினைவூட்டல் தோன்றும்போது ஒலிக்கும் — இந்தச் சாதனத்தில், பக்கம் திறந்திருக்கும்போது மட்டும் (பக்கத்தைத் திறந்த பின் ஒருமுறை கிளிக் செய்யுங்கள்). பூட்டிய தொலைபேசியில் வரும் புஷ் அறிவிப்புகளின் ஒலி, அதிர்வை தொலைபேசியின் அறிவிப்பு அமைப்புகளில் மாற்றுங்கள்.',
    'ஒலி இல்லை', 'டிங்-டாங்', 'பீப்-பீப்', 'மென்மை', 'கேளுங்கள்']);
  add('si', ['මතක් කිරීමේ ශබ්දය', 'ආරම්භයට පෙර මතක් කිරීම පෙනෙන විට ශබ්දයක් නගයි — මෙම උපාංගයේ, පිටුව විවෘතව ඇති විට පමණි (පිටුව විවෘත කළ පසු එක් වරක් ක්ලික් කරන්න). අගුළු දැමූ දුරකථනයට එන තල්ලු දැනුම්දීම්වල ශබ්දය සහ කම්පනය දුරකථනයේ දැනුම්දීම් සැකසීම්වලින් වෙනස් කරන්න.',
    'ශබ්දයක් නැත', 'ඩිං-ඩොං', 'බීප්-බීප්', 'මෘදු', 'අසන්න']);
  add('ar', ['صوت التذكير', 'يُصدر صوتًا عند ظهور تذكير ما قبل البدء، على هذا الجهاز أثناء فتح الصفحة (انقر على الصفحة مرة بعد فتحها). صوت إشعارات الدفع واهتزازها على الهاتف المقفل يُضبطان من إعدادات الإشعارات في الهاتف.',
    'بلا صوت', 'دينغ دونغ', 'صفير', 'هادئ', 'استماع']);
  add('he', ['צליל תזכורת', 'משמיע צליל כשתזכורת לפני ההתחלה קופצת, במכשיר הזה כשהדף פתוח (לחצו על הדף פעם אחת אחרי שפתחתם אותו). צליל ורטט של התראות פוש בטלפון נעול נקבעים בהגדרות ההתראות של הטלפון.',
    'ללא צליל', 'דינג-דונג', 'צפצופים', 'עדין', 'השמעה']);
  add('fa', ['صدای یادآور', 'وقتی یادآور پیش از شروع باز می‌شود صدا پخش می‌کند، روی همین دستگاه و وقتی صفحه باز است (بعد از باز کردن صفحه یک بار روی آن کلیک کنید). صدا و لرزش اعلان‌های پوش روی گوشی قفل‌شده در تنظیمات اعلان گوشی تعیین می‌شود.',
    'بی‌صدا', 'دینگ‌دانگ', 'بیپ بیپ', 'ملایم', 'پخش آزمایشی']);
  add('ur', ['یاد دہانی کی آواز', 'شروع سے پہلے والی یاد دہانی کھلنے پر آواز آتی ہے، اسی ڈیوائس پر جب صفحہ کھلا ہو (صفحہ کھولنے کے بعد اس پر ایک بار کلک کریں)۔ لاک فون پر آنے والی پش اطلاعات کی آواز اور وائبریشن فون کی اطلاعات کی ترتیبات میں بدلیں۔',
    'کوئی آواز نہیں', 'ڈنگ ڈانگ', 'بیپ بیپ', 'نرم', 'سنیں']);

  /* ======================= 欧洲及其他 ======================= */
  add('en', ['Reminder sound', 'Plays when a start reminder pops up, on this device while the page is open (click the page once after opening it). Sound and vibration of push notifications on a locked phone are set in the phone’s notification settings.',
    'No sound', 'Chime', 'Beeps', 'Soft', 'Test']);
  add('fr', ['Son du rappel', 'Joue un son quand un rappel avant le début s’affiche, sur cet appareil quand la page est ouverte (cliquez une fois sur la page après l’avoir ouverte). Le son et la vibration des notifications push sur un téléphone verrouillé se règlent dans les réglages de notifications du téléphone.',
    'Aucun son', 'Carillon', 'Bips', 'Doux', 'Écouter']);
  add('de', ['Erinnerungston', 'Spielt einen Ton, wenn eine Erinnerung vor Beginn erscheint – auf diesem Gerät, solange die Seite geöffnet ist (nach dem Öffnen einmal auf die Seite klicken). Ton und Vibration von Push-Mitteilungen auf einem gesperrten Handy stellen Sie in den Mitteilungseinstellungen des Handys ein.',
    'Kein Ton', 'Gong', 'Pieptöne', 'Sanft', 'Anhören']);
  add('es', ['Sonido del aviso', 'Suena cuando aparece un aviso antes del inicio, en este dispositivo mientras la página está abierta (haz clic una vez en la página después de abrirla). El sonido y la vibración de las notificaciones push en un móvil bloqueado se ajustan en la configuración de notificaciones del móvil.',
    'Sin sonido', 'Campanilla', 'Pitidos', 'Suave', 'Probar']);
  add('it', ['Suono del promemoria', 'Suona quando compare un promemoria prima dell’inizio, su questo dispositivo mentre la pagina è aperta (dopo averla aperta, fai clic una volta sulla pagina). Suono e vibrazione delle notifiche push sul telefono bloccato si impostano nelle impostazioni di notifica del telefono.',
    'Nessun suono', 'Campanello', 'Bip', 'Delicato', 'Ascolta']);
  add('pt', ['Som do lembrete', 'Toca quando aparece um lembrete antes do início, neste dispositivo enquanto a página está aberta (clique uma vez na página depois de a abrir). O som e a vibração das notificações push num telemóvel bloqueado definem-se nas definições de notificações do telemóvel.',
    'Sem som', 'Carrilhão', 'Bipes', 'Suave', 'Ouvir']);
  add('nl', ['Herinneringsgeluid', 'Speelt een geluid wanneer een herinnering vóór de start verschijnt, op dit apparaat zolang de pagina open is (klik na het openen één keer op de pagina). Geluid en trillen van pushmeldingen op een vergrendelde telefoon stel je in bij de meldingsinstellingen van de telefoon.',
    'Geen geluid', 'Gong', 'Piepjes', 'Zacht', 'Afspelen']);
  add('sv', ['Påminnelseljud', 'Spelar ett ljud när en påminnelse före start visas, på den här enheten medan sidan är öppen (klicka en gång på sidan efter att du öppnat den). Ljud och vibration för pushnotiser på en låst telefon ställs in i telefonens notisinställningar.',
    'Inget ljud', 'Pling-plong', 'Pip', 'Mjukt', 'Lyssna']);
  add('da', ['Påmindelseslyd', 'Afspiller en lyd, når en påmindelse før start dukker op, på denne enhed mens siden er åben (klik én gang på siden, efter du har åbnet den). Lyd og vibration for pushnotifikationer på en låst telefon indstilles i telefonens notifikationsindstillinger.',
    'Ingen lyd', 'Ding-dong', 'Bip', 'Blød', 'Lyt']);
  add('nb', ['Påminnelseslyd', 'Spiller en lyd når en påminnelse før start dukker opp, på denne enheten mens siden er åpen (klikk én gang på siden etter at du har åpnet den). Lyd og vibrering for pushvarsler på en låst telefon stilles inn i telefonens varslingsinnstillinger.',
    'Ingen lyd', 'Ding-dong', 'Pip', 'Mykt', 'Lytt']);
  add('fi', ['Muistutusääni', 'Soittaa äänen, kun ennen alkua tuleva muistutus avautuu, tällä laitteella sivun ollessa auki (napsauta sivua kerran avaamisen jälkeen). Lukitun puhelimen push-ilmoitusten ääni ja värinä asetetaan puhelimen ilmoitusasetuksista.',
    'Ei ääntä', 'Gongi', 'Piippaus', 'Pehmeä', 'Kuuntele']);
  add('pl', ['Dźwięk przypomnienia', 'Odtwarza dźwięk, gdy pojawi się przypomnienie przed rozpoczęciem — na tym urządzeniu, gdy strona jest otwarta (po otwarciu kliknij raz stronę). Dźwięk i wibracje powiadomień push na zablokowanym telefonie ustawia się w ustawieniach powiadomień telefonu.',
    'Bez dźwięku', 'Gong', 'Pikanie', 'Łagodny', 'Odsłuchaj']);
  add('cs', ['Zvuk připomínky', 'Zazní, když se objeví připomínka před začátkem — na tomto zařízení, když je stránka otevřená (po otevření na stránku jednou klikněte). Zvuk a vibrace push oznámení na zamčeném telefonu se nastavují v nastavení oznámení telefonu.',
    'Bez zvuku', 'Gong', 'Pípání', 'Jemný', 'Přehrát']);
  add('sk', ['Zvuk pripomienky', 'Zaznie, keď sa zobrazí pripomienka pred začiatkom — na tomto zariadení, keď je stránka otvorená (po otvorení na stránku raz kliknite). Zvuk a vibrácie push upozornení na zamknutom telefóne sa nastavujú v nastaveniach upozornení telefónu.',
    'Bez zvuku', 'Gong', 'Pípanie', 'Jemný', 'Prehrať']);
  add('hu', ['Emlékeztető hangja', 'Hangot ad, amikor megjelenik a kezdés előtti emlékeztető – ezen az eszközön, amíg az oldal nyitva van (megnyitás után kattintson egyszer az oldalra). A lezárt telefonra érkező push-értesítések hangját és rezgését a telefon értesítési beállításaiban lehet módosítani.',
    'Nincs hang', 'Csengő', 'Sípolás', 'Lágy', 'Meghallgatás']);
  add('ro', ['Sunet memento', 'Redă un sunet când apare un memento înainte de început, pe acest dispozitiv cât pagina este deschisă (după deschidere, faceți o dată clic pe pagină). Sunetul și vibrația notificărilor push pe un telefon blocat se setează din setările de notificări ale telefonului.',
    'Fără sunet', 'Clopoțel', 'Bipuri', 'Blând', 'Ascultă']);
  add('ru', ['Звук напоминания', 'Звучит, когда появляется напоминание перед началом — на этом устройстве, пока страница открыта (после открытия один раз нажмите на страницу). Звук и вибрацию push-уведомлений на заблокированном телефоне настраивают в настройках уведомлений телефона.',
    'Без звука', 'Колокольчик', 'Сигнал', 'Мягкий', 'Прослушать']);
  add('uk', ['Звук нагадування', 'Звучить, коли з’являється нагадування перед початком — на цьому пристрої, поки сторінка відкрита (після відкриття один раз натисніть на сторінку). Звук і вібрацію push-сповіщень на заблокованому телефоні налаштовують у налаштуваннях сповіщень телефона.',
    'Без звуку', 'Дзвіночок', 'Сигнал', 'М’який', 'Прослухати']);
  add('bg', ['Звук на напомнянето', 'Звучи, когато се появи напомняне преди началото – на това устройство, докато страницата е отворена (след отваряне щракнете веднъж върху страницата). Звукът и вибрацията на push известията на заключен телефон се настройват в настройките за известия на телефона.',
    'Без звук', 'Звънче', 'Бипкане', 'Мек', 'Чуй']);
  add('hr', ['Zvuk podsjetnika', 'Oglašava se kad se pojavi podsjetnik prije početka — na ovom uređaju dok je stranica otvorena (nakon otvaranja jednom kliknite na stranicu). Zvuk i vibracija push obavijesti na zaključanom telefonu postavljaju se u postavkama obavijesti telefona.',
    'Bez zvuka', 'Zvono', 'Pištanje', 'Blag', 'Poslušaj']);
  add('el', ['Ήχος υπενθύμισης', 'Παίζει ήχο όταν εμφανίζεται υπενθύμιση πριν από την έναρξη, σε αυτή τη συσκευή όσο η σελίδα είναι ανοιχτή (μετά το άνοιγμα, κάντε μία φορά κλικ στη σελίδα). Ο ήχος και η δόνηση των ειδοποιήσεων push σε κλειδωμένο τηλέφωνο ρυθμίζονται από τις ρυθμίσεις ειδοποιήσεων του τηλεφώνου.',
    'Χωρίς ήχο', 'Καμπανάκι', 'Μπιπ', 'Απαλό', 'Ακρόαση']);
  add('tr', ['Hatırlatma sesi', 'Başlamadan önceki hatırlatma açıldığında ses çalar; bu cihazda, sayfa açıkken (sayfayı açtıktan sonra bir kez sayfaya tıklayın). Kilitli telefondaki anlık bildirimlerin sesi ve titreşimi telefonun bildirim ayarlarından değiştirilir.',
    'Ses yok', 'Zil', 'Bip sesi', 'Yumuşak', 'Dinle']);
})();
