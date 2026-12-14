/* 星标（重要）的文字：工作和通知表单抬头的开关（index.html）、日历右键菜单（quick.js）、星星的读屏名称（app.js）、
 * 日历和申报统计页筛选栏里的「重要」按钮（只看加了星标的）。
 * 每种语言一段，直接并进各语言的词典（键名带 star. 前缀）；要排在所有语言文件之后、app.js 之前。
 * 缺的词条和其他文字一样退回英文。
 *
 * star.label   开关上的字，也是星星的读屏名称     star.tip      开关的悬停说明
 * star.mark    右键菜单：加星标                   star.unmark   右键菜单：去掉星标
 * star.marked  加好以后的提示                     star.unmarked 去掉以后的提示
 * star.only    筛选栏「重要」按钮的悬停说明
 */
(() => {
  'use strict';

  const dicts = (window.I18N && window.I18N.strings) || {};
  const add = (code, w) => {
    if (!dicts[code]) return;
    const [label, tip, mark, unmark, marked, unmarked, only] = w;
    Object.assign(dicts[code], {
      'star.label': label, 'star.tip': tip, 'star.mark': mark,
      'star.unmark': unmark, 'star.marked': marked, 'star.unmarked': unmarked, 'star.only': only,
    });
  };

  /* 顺序：label, tip, mark, unmark, marked, unmarked, only */

  /* ======================= 亚洲 ======================= */
  add('zh-CN', ['重要', '加星标：在日历和提醒里突出显示', '加星标（重要）', '去掉星标', '已加星标', '已去掉星标', '只看加了星标的']);
  add('zh-TW', ['重要', '加星號：在日曆和提醒裡突出顯示', '加星號（重要）', '移除星號', '已加星號', '已移除星號', '只看加了星號的']);
  add('ja', ['重要', 'スターを付けると、カレンダーやお知らせで目立つように表示します', 'スターを付ける（重要）', 'スターを外す', 'スターを付けました', 'スターを外しました', 'スター付きだけを表示']);
  add('ko', ['중요', '별표를 달면 캘린더와 알림에서 눈에 띄게 표시됩니다', '별표 달기(중요)', '별표 해제', '별표를 달았습니다', '별표를 해제했습니다', '별표 단 항목만 보기']);
  add('vi', ['Quan trọng', 'Gắn sao để mục này nổi bật trên lịch và trong lời nhắc', 'Gắn sao (quan trọng)', 'Bỏ gắn sao', 'Đã gắn sao', 'Đã bỏ gắn sao', 'Chỉ xem mục đã gắn sao']);
  add('th', ['สำคัญ', 'ติดดาวเพื่อให้รายการนี้เด่นในปฏิทินและการแจ้งเตือน', 'ติดดาว (สำคัญ)', 'เอาดาวออก', 'ติดดาวแล้ว', 'เอาดาวออกแล้ว', 'ดูเฉพาะรายการที่ติดดาว']);
  add('id', ['Penting', 'Beri bintang agar menonjol di kalender dan pengingat', 'Beri bintang (penting)', 'Hapus bintang', 'Bintang ditambahkan', 'Bintang dihapus', 'Tampilkan yang berbintang saja']);
  add('ms', ['Penting', 'Bintangkan supaya ia menonjol dalam kalendar dan peringatan', 'Bintangkan (penting)', 'Buang bintang', 'Bintang ditambah', 'Bintang dibuang', 'Tunjukkan yang berbintang sahaja']);
  add('fil', ['Mahalaga', 'Lagyan ng bituin para mapansin ito sa kalendaryo at sa mga paalala', 'Lagyan ng bituin (mahalaga)', 'Alisin ang bituin', 'Nalagyan ng bituin', 'Inalis ang bituin', 'Ipakita lang ang may bituin']);
  add('hi', ['ज़रूरी', 'तारा लगाएँ ताकि यह कैलेंडर और रिमाइंडर में अलग से दिखे', 'तारा लगाएँ (ज़रूरी)', 'तारा हटाएँ', 'तारा लगाया गया', 'तारा हटाया गया', 'सिर्फ़ तारे वाले दिखाएँ']);
  add('bn', ['গুরুত্বপূর্ণ', 'তারা দিলে এটি ক্যালেন্ডারে ও রিমাইন্ডারে আলাদা করে চোখে পড়বে', 'তারা দিন (গুরুত্বপূর্ণ)', 'তারা সরান', 'তারা দেওয়া হয়েছে', 'তারা সরানো হয়েছে', 'শুধু তারা দেওয়াগুলো দেখান']);
  add('ta', ['முக்கியம்', 'நட்சத்திரமிட்டால் நாட்காட்டியிலும் நினைவூட்டல்களிலும் தனித்துத் தெரியும்', 'நட்சத்திரமிடு (முக்கியம்)', 'நட்சத்திரத்தை நீக்கு', 'நட்சத்திரமிடப்பட்டது', 'நட்சத்திரம் நீக்கப்பட்டது', 'நட்சத்திரமிட்டவற்றை மட்டும் காட்டு']);
  add('si', ['වැදගත්', 'තරුවක් දැමූ විට දින දර්ශනයේ සහ සිහිකැඳවීම්වල කැපී පෙනේ', 'තරුවක් දමන්න (වැදගත්)', 'තරුව ඉවත් කරන්න', 'තරුවක් දැමුවා', 'තරුව ඉවත් කළා', 'තරුව දැමූ ඒවා පමණක් පෙන්වන්න']);
  add('ar', ['مهم', 'ضع نجمة ليبرز في التقويم والتذكيرات', 'وضع نجمة (مهم)', 'إزالة النجمة', 'تمت إضافة نجمة', 'تمت إزالة النجمة', 'عرض المميّز بنجمة فقط']);
  add('he', ['חשוב', 'סמנו בכוכב כדי שיבלוט בלוח השנה ובתזכורות', 'סימון בכוכב (חשוב)', 'הסרת הכוכב', 'סומן בכוכב', 'הכוכב הוסר', 'הצגת המסומנים בכוכב בלבד']);
  add('fa', ['مهم', 'ستاره بزنید تا در تقویم و یادآورها برجسته دیده شود', 'ستاره زدن (مهم)', 'برداشتن ستاره', 'ستاره زده شد', 'ستاره برداشته شد', 'فقط ستاره‌دارها را نشان بده']);
  add('ur', ['اہم', 'ستارہ لگائیں تاکہ یہ کیلنڈر اور یاد دہانیوں میں نمایاں نظر آئے', 'ستارہ لگائیں (اہم)', 'ستارہ ہٹائیں', 'ستارہ لگا دیا گیا', 'ستارہ ہٹا دیا گیا', 'صرف ستارے والے دکھائیں']);

  /* ======================= 欧洲 ======================= */
  add('en', ['Important', 'Star it to make it stand out on the calendar and in reminders', 'Star (important)', 'Remove star', 'Starred', 'Star removed', 'Show only starred']);
  add('fr', ['Important', 'Ajoutez une étoile pour le faire ressortir dans le calendrier et les rappels', 'Ajouter une étoile (important)', 'Retirer l’étoile', 'Étoile ajoutée', 'Étoile retirée', 'Afficher seulement les éléments avec étoile']);
  add('de', ['Wichtig', 'Mit einem Stern markieren, damit es im Kalender und in Erinnerungen hervorsticht', 'Mit Stern markieren (wichtig)', 'Stern entfernen', 'Mit Stern markiert', 'Stern entfernt', 'Nur mit Stern markierte anzeigen']);
  add('es', ['Importante', 'Márcalo con una estrella para que destaque en el calendario y en los avisos', 'Marcar con estrella (importante)', 'Quitar estrella', 'Marcado con estrella', 'Estrella quitada', 'Mostrar solo los marcados con estrella']);
  add('it', ['Importante', 'Aggiungi una stella per farlo risaltare nel calendario e nei promemoria', 'Aggiungi stella (importante)', 'Togli stella', 'Stella aggiunta', 'Stella tolta', 'Mostra solo quelli con la stella']);
  add('pt', ['Importante', 'Marque com estrela para que sobressaia no calendário e nos lembretes', 'Marcar com estrela (importante)', 'Remover estrela', 'Marcado com estrela', 'Estrela removida', 'Mostrar só os marcados com estrela']);
  add('nl', ['Belangrijk', 'Geef een ster om het te laten opvallen in de agenda en in herinneringen', 'Ster geven (belangrijk)', 'Ster weghalen', 'Ster gegeven', 'Ster weggehaald', 'Alleen met ster tonen']);
  add('sv', ['Viktigt', 'Stjärnmärk så att det syns tydligt i kalendern och i påminnelser', 'Stjärnmärk (viktigt)', 'Ta bort stjärna', 'Stjärnmärkt', 'Stjärna borttagen', 'Visa bara stjärnmärkta']);
  add('da', ['Vigtigt', 'Stjernemarkér, så det skiller sig ud i kalenderen og i påmindelser', 'Stjernemarkér (vigtigt)', 'Fjern stjerne', 'Stjernemarkeret', 'Stjerne fjernet', 'Vis kun stjernemarkerede']);
  add('nb', ['Viktig', 'Stjernemerk så det skiller seg ut i kalenderen og i påminnelser', 'Stjernemerk (viktig)', 'Fjern stjerne', 'Stjernemerket', 'Stjerne fjernet', 'Vis bare stjernemerkede']);
  add('fi', ['Tärkeä', 'Merkitse tähdellä, niin se erottuu kalenterissa ja muistutuksissa', 'Merkitse tähdellä (tärkeä)', 'Poista tähti', 'Merkitty tähdellä', 'Tähti poistettu', 'Näytä vain tähdellä merkityt']);
  add('pl', ['Ważne', 'Oznacz gwiazdką, aby wyróżniało się w kalendarzu i przypomnieniach', 'Oznacz gwiazdką (ważne)', 'Usuń gwiazdkę', 'Oznaczono gwiazdką', 'Usunięto gwiazdkę', 'Pokaż tylko oznaczone gwiazdką']);
  add('cs', ['Důležité', 'Označte hvězdičkou, aby to vynikalo v kalendáři a připomenutích', 'Označit hvězdičkou (důležité)', 'Odebrat hvězdičku', 'Označeno hvězdičkou', 'Hvězdička odebrána', 'Zobrazit jen označené hvězdičkou']);
  add('sk', ['Dôležité', 'Označte hviezdičkou, aby to vynikalo v kalendári a pripomienkach', 'Označiť hviezdičkou (dôležité)', 'Odobrať hviezdičku', 'Označené hviezdičkou', 'Hviezdička odobratá', 'Zobraziť len označené hviezdičkou']);
  add('hu', ['Fontos', 'Csillagozza meg, hogy kiemelkedjen a naptárban és az emlékeztetőkben', 'Csillagozás (fontos)', 'Csillag eltávolítása', 'Megcsillagozva', 'Csillag eltávolítva', 'Csak a csillagozottak mutatása']);
  add('ro', ['Important', 'Marcați cu stea ca să iasă în evidență în calendar și în mementouri', 'Marchează cu stea (important)', 'Elimină steaua', 'Marcat cu stea', 'Stea eliminată', 'Arată doar cele marcate cu stea']);
  add('ru', ['Важно', 'Отметьте звёздочкой, чтобы выделить в календаре и напоминаниях', 'Отметить звёздочкой (важно)', 'Снять звёздочку', 'Отмечено звёздочкой', 'Звёздочка снята', 'Показать только отмеченные звёздочкой']);
  add('uk', ['Важливо', 'Позначте зірочкою, щоб виділити в календарі та нагадуваннях', 'Позначити зірочкою (важливо)', 'Зняти зірочку', 'Позначено зірочкою', 'Зірочку знято', 'Показати лише позначені зірочкою']);
  add('bg', ['Важно', 'Отбележете със звезда, за да изпъква в календара и в напомнянията', 'Отбележи със звезда (важно)', 'Премахни звездата', 'Отбелязано със звезда', 'Звездата е премахната', 'Покажи само отбелязаните със звезда']);
  add('hr', ['Važno', 'Označite zvjezdicom da se ističe u kalendaru i podsjetnicima', 'Označi zvjezdicom (važno)', 'Ukloni zvjezdicu', 'Označeno zvjezdicom', 'Zvjezdica uklonjena', 'Prikaži samo označene zvjezdicom']);
  add('el', ['Σημαντικό', 'Βάλτε αστέρι για να ξεχωρίζει στο ημερολόγιο και στις υπενθυμίσεις', 'Προσθήκη αστεριού (σημαντικό)', 'Αφαίρεση αστεριού', 'Προστέθηκε αστέρι', 'Αφαιρέθηκε το αστέρι', 'Εμφάνιση μόνο όσων έχουν αστέρι']);
  add('tr', ['Önemli', 'Takvimde ve hatırlatmalarda öne çıkması için yıldız ekleyin', 'Yıldız ekle (önemli)', 'Yıldızı kaldır', 'Yıldız eklendi', 'Yıldız kaldırıldı', 'Yalnızca yıldızlıları göster']);
})();
