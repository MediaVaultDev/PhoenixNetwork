export const LANGS = [
  ['en','English','ltr'],['ru','Русский','ltr'],['es','Español','ltr'],['zh','中文 (简体)','ltr'],
  ['zh-tw','中文 (繁體)','ltr'],['hi','हिन्दी','ltr'],['ar','العربية','rtl'],['pt','Português','ltr'],
  ['fr','Français','ltr'],['de','Deutsch','ltr'],['ja','日本語','ltr'],['ko','한국어','ltr'],
  ['tr','Türkçe','ltr'],['it','Italiano','ltr'],['uk','Українська','ltr'],['pl','Polski','ltr'],
  ['vi','Tiếng Việt','ltr'],['th','ไทย','ltr'],['id','Bahasa Indonesia','ltr'],['ms','Bahasa Melayu','ltr'],
  ['fa','فارسی','rtl'],['he','עברית','rtl'],['bn','বাংলা','ltr'],['ur','اردو','rtl'],
  ['nl','Nederlands','ltr'],['sv','Svenska','ltr'],['no','Norsk','ltr'],['da','Dansk','ltr'],
  ['fi','Suomi','ltr'],['cs','Čeština','ltr'],['sk','Slovenčina','ltr'],['ro','Română','ltr'],
  ['hu','Magyar','ltr'],['el','Ελληνικά','ltr'],['bg','Български','ltr'],['sr','Српски','ltr'],
  ['hr','Hrvatski','ltr'],['kk','Қазақша','ltr'],['uz','Oʻzbekcha','ltr'],['sw','Kiswahili','ltr']
];
const EN = {
  search:'Search...',sparkPh:"What's new?",pubIdle:'Spark',pubReady:'Spark',article:'Article',stripMeta:'Strip metadata',titlePh:'Article title',
  nav:{profile:'Profile',notifications:'Notifications',messages:'Messages',bookmarks:'Bookmarks',media:'Media',settings:'Settings',faq:'FAQ'},
  read:'Follow',reading:'Following',posts:'Posts',following:'Following',followers:'Followers',edit:'edit',burn:'Burn session',
  langLabel:'Language',themeLabel:'Theme',dark:'Dark',light:'Light',circles:'Circles',close:'Close',
  followsYou:'Follows you',youFollow:'Following',encryptedTitle:'Following list is hidden',decryptMe:'Decrypt locally',publicView:'Public view',
  photo:'Photo',video:'Video',reposted:'reposted',statusPrompt:'New status:',replyPh:'Write a reply...',replyBtn:'Reply',replyTo:'Reply',
  secVis:'Subscriptions & Profile Visibility',optEnc:'Encrypt Following list',optHideFol:'Hide me from others’ Followers lists',
  optHideT2:'Hide profile below 2nd circle of trust',optHideGlob:'Hide profile globally from everyone',
  secDm:'Who can send direct messages',optDmAll:'Everyone',optDmFol:'Only people I follow',optDmT2:'Only 1st and 2nd circle of trust',
  secTrack:'Tracking & Metadata Protection',optMediaClick:'Load external images and links only on click',optStripAll:'Always strip hidden photo metadata before sending',
  secWal:'Zero-Fee Tip Wallets',saveWal:'Save wallets',autoLock:'Auto-lock on inactivity',off:'Off',min:'m',burnHint:'Wipe keys, cache and messages from device'
};
const KEYS = ['search','sparkPh','pubIdle','pubReady','article','stripMeta','titlePh','__nav_profile','__nav_notifications','__nav_messages','__nav_bookmarks','__nav_media','__nav_settings','__nav_faq','read','reading','posts','following','followers','edit','burn','langLabel','themeLabel','dark','light','circles','close','followsYou','youFollow','encryptedTitle','decryptMe','publicView','photo','video','reposted','statusPrompt','replyPh','replyBtn','replyTo','secVis','optEnc','optHideFol','optHideT2','optHideGlob','secDm','optDmAll','optDmFol','optDmT2','secTrack','optMediaClick','optStripAll','secWal','saveWal','autoLock','off','min','burnHint'];
const PACKS = {};
Object.assign(PACKS, {
  ru: ['Поиск...','Искра...','Пламя','Пламя','Статья','Очистить метаданные','Заголовок статьи','Профиль','Уведомления','Сообщения','Избранное','Медиатека','Настройки','FAQ','Читать','Читаю','Посты','Читаю','Читателя','изменить','Сжечь сессию','Язык интерфейса','Тема оформления','Тёмная','Светлая','Круги','Закрыть','Читает вас в ответ','Вы читаете','Список «Читаю» скрыт','Расшифровать для себя','Вид для чужих','Фото','Видео','сделал репост','Новый статус:','Написать ответ...','Отправить','Ответить','Приватность подписок и видимость профиля','Шифровать список «Читаю»','Скрывать меня из чужих списков «Читатели»','Скрывать профиль ниже 2-го круга доверия','Скрыть профиль глобально от всех','Кто может писать личные сообщения','Все пользователи','Только те, кого я читаю','Только 1-й и 2-й круг доверия','Защита от слежки и утечки данных','Загружать внешние картинки и ссылки только по нажатию','Всегда очищать скрытые данные фото перед отправкой','Кошельки для наград без комиссии','Сохранить кошельки','Автоблокировка по бездействию','Выкл',' мин','Полное стирание ключей и переписок с устройства'],
  zh: ['搜索...','有什么新鲜事？','星火','火焰','长文','清除元数据','文章标题','个人主页','通知','私信','收藏','媒体库','设置','FAQ','关注','正在关注','动态','关注','粉丝','编辑','销毁会话','界面语言','主题外观','深色','浅色','圈子','关闭','关注了你','正在关注','关注列表已隐藏','本地解密','公开视图','照片','视频','转发了','新状态：','写下回复...','发送','回复','订阅隐私与个人主页可见性','加密「正在关注」列表','在他人「粉丝」列表中隐藏我','对二度信任圈以下用户隐藏主页','对所有人全局隐藏主页','谁可以发送私信','所有用户','仅我关注的人','仅一度和二度信任圈','防追踪与元数据保护','仅在点击时加载外部图片和链接','发送前始终清除照片隐藏数据','零手续费打赏钱包','保存钱包','闲置自动锁定','关闭','分钟','从设备彻底擦除密钥、缓存与私信'],
  'zh-tw': ['搜尋...','有什麼新鮮事？','星火','火焰','長文','清除中繼資料','文章標題','個人主頁','通知','私訊','收藏','媒體庫','設定','FAQ','追蹤','追蹤中','貼文','追蹤中','粉絲','編輯','銷毀工作階段','介面語言','主題外觀','深色','淺色','圈子','關閉','追蹤了你','追蹤中','追蹤名單已隱藏','本地解密','公開檢視','相片','影片','轉發了','新狀態：','撰寫回覆...','傳送','回覆','訂閱隱私與個人主頁可見性','加密「追蹤中」名單','在他人「粉絲」名單中隱藏我','對二度信任圈以下用戶隱藏主頁','對所有人全域隱藏主頁','誰可以傳送私訊','所有用戶','僅我追蹤的人','僅一度和二度信任圈','防追蹤與中繼資料保護','僅在點擊時載入外部圖片和連結','傳送前始終清除相片隱藏資料','零手續費打賞錢包','儲存錢包','閒置自動鎖定','關閉','分鐘','從裝置徹底清除金鑰、快取與私訊'],
  es: ['Buscar...','¿Qué hay de nuevo?','Chispa','Llama','Artículo','Limpiar metadatos','Título','Perfil','Notificaciones','Mensajes','Guardados','Multimedia','Ajustes','FAQ','Seguir','Siguiendo','Publicaciones','Siguiendo','Seguidores','editar','Quemar sesión','Idioma','Tema','Oscuro','Claro','Círculos','Cerrar','Te sigue','Siguiendo','Lista oculta','Descifrar','Vista pública','Foto','Vídeo','compartió','Nuevo estado:','Escribe una respuesta...','Responder','Responder','Privacidad y visibilidad','Cifrar lista «Siguiendo»','Ocultarme en listas de seguidores','Ocultar perfil bajo 2.º círculo','Ocultar perfil globalmente','Quién puede enviar mensajes','Todos','Solo a quienes sigo','Solo 1.º y 2.º círculo','Protección contra rastreo','Cargar imágenes externas al hacer clic','Limpiar metadatos de fotos siempre','Billeteras sin comisiones','Guardar billeteras','Bloqueo automático','No',' min','Borrar claves y mensajes del dispositivo'],
  de: ['Suchen...','Was gibt’s Neues?','Funke','Flamme','Artikel','Metadaten entfernen','Artikeltitel','Profil','Mitteilungen','Nachrichten','Lesezeichen','Medien','Einstellungen','FAQ','Folgen','Folge ich','Beiträge','Folge ich','Follower','bearbeiten','Sitzung löschen','Sprache','Design','Dunkel','Hell','Kreise','Schließen','Folgt dir','Folge ich','Liste verborgen','Entschlüsseln','Öffentlich','Foto','Video','hat geteilt','Neuer Status:','Antwort schreiben...','Antworten','Antworten','Privatsphäre & Sichtbarkeit','Liste „Folge ich“ verschlüsseln','In Follower-Listen verbergen','Unter 2. Vertrauenskreis verbergen','Profil global verbergen','Wer darf Nachrichten senden','Alle','Nur Personen, denen ich folge','Nur 1. und 2. Vertrauenskreis','Tracking- & Metadatenschutz','Externe Bilder nur per Klick laden','Fotodaten immer entfernen','Gebührenfreie Wallets','Wallets speichern','Automatische Sperre','Aus',' Min','Schlüssel und Nachrichten löschen'],
  fr: ['Rechercher...','Quoi de neuf ?','Étincelle','Flamme','Article','Effacer métadonnées','Titre','Profil','Notifications','Messages','Signets','Médias','Paramètres','FAQ','Suivre','Abonné','Publications','Abonnements','Abonnés','modifier','Brûler la session','Langue','Thème','Sombre','Clair','Cercles','Fermer','Vous suit','Abonné','Liste masquée','Déchiffrer','Vue publique','Photo','Vidéo','a repartagé','Nouveau statut :','Écrire une réponse...','Répondre','Répondre','Confidentialité et visibilité','Chiffrer la liste « Abonnements »','Me masquer des listes d’abonnés','Masquer sous le 2e cercle','Masquer le profil globalement','Qui peut envoyer des messages','Tout le monde','Uniquement mes abonnements','1er et 2e cercle de confiance','Protection vie privée','Charger images externes au clic','Toujours effacer métadonnées photo','Portefeuilles sans frais','Enregistrer','Verrouillage auto','Non',' min','Effacer clés et messages de l’appareil'],
  ar: ['بحث...','ما الجديد؟','شرارة','لهب','مقال','مسح البيانات','عنوان المقال','الملف الشخصي','الإشعارات','الرسائل','المحفوظات','الوسائط','الإعدادات','FAQ','متابعة','متابَع','المنشورات','أتابع','متابعون','تعديل','حرق الجلسة','اللغة','المظهر','داكن','فاتح','الدوائر','إغلاق','يتابعك','تتابعه','القائمة مخفية','فك التشفير','العرض العام','صور','فيديو','أعاد النشر','حالة جديدة:','اكتب رداً...','رد','رد','الخصوصية والظهور','تشفير قائمة «أتابع»','إخفائي من قوائم المتابعين','إخفاء دون دائرة الثقة الثانية','إخفاء الملف بالكامل','من يمكنه المراسلة','الجميع','من أتابعهم فقط','دائرة الثقة الأولى والثانية','الحماية من التتبع','تحميل الصور الخارجية عند النقر','مسح بيانات الصور دائماً','محافظ بدون عمولة','حفظ المحافظ','القفل التلقائي','إيقاف',' د','مسح المفاتيح والرسائل من الجهاز']
});
Object.assign(PACKS, {
  ja: ['検索...','いまどうしてる？','火花','炎','記事','メタデータ削除','記事タイトル','プロフィール','通知','メッセージ','ブックマーク','メディア','設定','FAQ','フォロー','フォロー中','投稿','フォロー中','フォロワー','編集','セッション消去','言語','テーマ','ダーク','ライト','サークル','閉じる','フォローされています','フォロー中','フォローリスト非表示','ローカル復号','公開ビュー','写真','動画','リポスト','新しいステータス:','返信を書く...','返信','返信','プライバシーと公開設定','フォローリストを暗号化','フォロワー一覧から自分を隠す','第2信頼サークル未満に非表示','プロフィールを完全に非表示','DMの受信許可','全員','フォロー中のみ','第1・第2信頼サークルのみ','追跡とメタデータ保護','外部画像はクリック時のみ読込','送信前に写真データを常に削除','手数料ゼロのウォレット','ウォレット保存','自動ロック','オフ','分','端末から鍵と履歴を完全消去'],
  ko: ['검색...','무슨 일이 일어나고 있나요?','불꽃','화염','아티클','메타데이터 삭제','제목','프로필','알림','메시지','북마크','미디어','설정','FAQ','팔로우','팔로잉','게시물','팔로잉','팔로워','편집','세션 파기','언어','테마','다크','라이트','서클','닫기','나를 팔로우함','팔로잉','팔로잉 목록 숨김','로컬 복호화','공개 보기','사진','동영상','리포스트함','새 상태:','답글 작성...','답글','답글','개인정보 및 프로필 공개','팔로잉 목록 암호화','타인의 팔로워 목록에서 숨기기','2차 신뢰 서클 미만 숨기기','프로필 전체 숨기기','메시지 수신 허용','모든 사용자','내가 팔로우하는 사람만','1차 및 2차 신뢰 서클만','추적 및 메타데이터 보호','클릭 시에만 외부 이미지 로드','전송 전 사진 숨김 데이터 항상 삭제','수수료 없는 지갑','지갑 저장','자동 잠금','끔','분','기기에서 키와 대화 완전 삭제'],
  tr: ['Ara...','Neler oluyor?','Kıvılcım','Alev','Makale','Meta verileri sil','Başlık','Profil','Bildirimler','Mesajlar','Yer İşaretleri','Medya','Ayarlar','FAQ','Takip et','Takip ediliyor','Gönderiler','Takip','Takipçiler','düzenle','Oturumu yak','Dil','Tema','Koyu','Açık','Çevreler','Kapat','Seni takip ediyor','Takip ediliyor','Liste gizli','Çöz','Genel görünüm','Fotoğraf','Video','yeniden paylaştı','Yeni durum:','Yanıt yaz...','Yanıtla','Yanıtla','Gizlilik ve Görünürlük','Takip listesini şifrele','Takipçi listelerinde beni gizle','2. güven çevresi altına gizle','Profili tamamen gizle','Kimler mesaj gönderebilir','Herkes','Yalnızca takip ettiklerim','Yalnızca 1. ve 2. güven çevresi','İzleme ve Veri Koruması','Dış görselleri tıklayınca yükle','Fotoğraf verilerini her zaman temizle','Komisyonsuz Cüzdanlar','Cüzdanları kaydet','Otomatik kilit','Kapalı',' dk','Anahtarları ve mesajları cihazdan sil'],
  uk: ['Пошук...','Іскра...','Полум’я','Полум’я','Стаття','Очистити метадані','Заголовок статті','Профіль','Сповіщення','Повідомлення','Закладки','Медіатека','Налаштування','FAQ','Читати','Читаю','Дописи','Читаю','Читачі','змінити','Спалити сесію','Мова інтерфейсу','Тема оформлення','Темна','Світла','Кола','Закрити','Читає вас у відповідь','Ви читаєте','Список «Читаю» приховано','Розшифрувати для себе','Вигляд для інших','Фото','Відео','поширив','Новий статус:','Написати відповідь...','Надіслати','Відповісти','Приватність підписок і профілю','Шифрувати список «Читаю»','Приховувати мене зі списків «Читачі»','Приховувати нижче 2-го кола довіри','Приховати профіль глобально','Хто може писати повідомлення','Усі користувачі','Лише ті, кого я читаю','Лише 1-ше та 2-ге коло довіри','Захист від стеження та даних','Завантажувати зовнішні зображення за кліком','Завжди очищати приховані дані фото','Гаманці для винагород без комісії','Зберегти гаманці','Автоблокування','Вимк',' хв','Повне стирання ключів і листування з пристрою'],
  hi: ['खोजें...','क्या नया है?','चिंगारी','लौ','लेख','मेटाडेटा हटाएं','शीर्षक','प्रोफ़ाइल','सूचनाएं','संदेश','सहेजे गए','मीडिया','सेटिंग्स','FAQ','फ़ॉलो करें','फ़ॉलो कर रहे हैं','पोस्ट','फ़ॉलोइंग','फ़ॉलोअर्स','बदलें','सत्र नष्ट करें','भाषा','थीम','डार्क','लाइट','सर्कल','बंद करें','आपको फ़ॉलो करते हैं','फ़ॉलो कर रहे हैं','सूची छिपी है','डिक्रिप्ट करें','सार्वजनिक दृश्य','फ़ोटो','वीडियो','रीपोस्ट किया','नई स्थिति:','उत्तर लिखें...','भेजें','उत्तर दें','गोपनीयता और दृश्यता','फ़ॉलोइंग सूची एन्क्रिप्ट करें','दूसरों की फ़ॉलोअर्स सूची से छिपाएं','दूसरे ट्रस्ट सर्कल से नीचे छिपाएं','प्रोफ़ाइल वैश्विक रूप से छिपाएं','सीधे संदेश कौन भेज सकता है','सभी','केवल जिन्हें मैं फ़ॉलो करता हूँ','केवल पहला और दूसरा ट्रस्ट सर्कल','ट्रैकिंग सुरक्षा','क्लिक करने पर ही बाहरी चित्र लोड करें','भेजने से पहले फ़ोटो डेटा हमेशा हटाएं','शून्य-शुल्क वॉलेट','वॉलेट सहेजें','ऑटो-लॉक','बंद',' मिनट','डिवाइस से कुंजियाँ और संदेश मिटाएं'],
  pt: ['Buscar...','O que há de novo?','Faísca','Chama','Artigo','Limpar metadados','Título','Perfil','Notificações','Mensagens','Salvos','Mídia','Configurações','FAQ','Seguir','Seguindo','Posts','Seguindo','Seguidores','editar','Queimar sessão','Idioma','Tema','Escuro','Claro','Círculos','Fechar','Segue você','Seguindo','Lista oculta','Descriptografar','Visão pública','Foto','Vídeo','repostou','Novo status:','Escreva uma resposta...','Responder','Responder','Privacidade e Visibilidade','Criptografar lista Seguindo','Ocultar-me nas listas de Seguidores','Ocultar abaixo do 2º círculo de confiança','Ocultar perfil globalmente','Quem pode enviar mensagens','Todos','Apenas quem eu sigo','Apenas 1º e 2º círculo de confiança','Proteção de Rastreamento','Carregar imagens externas ao clicar','Sempre limpar metadados de fotos','Carteiras sem taxa','Salvar carteiras','Bloqueio automático','Desl.',' min','Apagar chaves e mensagens do dispositivo'],
  it: ['Cerca...','Novità?','Scintilla','Fiamma','Articolo','Rimuovi metadati','Titolo','Profilo','Notifiche','Messaggi','Segnalibri','Media','Impostazioni','FAQ','Segui','Seguiti','Post','Seguiti','Follower','modifica','Brucia sessione','Lingua','Tema','Scuro','Chiaro','Cerchie','Chiudi','Ti segue','Seguiti','Lista nascosta','Decifra','Vista pubblica','Foto','Video','ha ripubblicato','Nuovo stato:','Scrivi una risposta...','Rispondi','Rispondi','Privacy e Visibilità','Cifra lista Seguiti','Nascondimi dai Follower altrui','Nascondi sotto il 2° cerchio di fiducia','Nascondi profilo globalmente','Chi può inviare messaggi','Tutti','Solo chi seguo','Solo 1° e 2° cerchio di fiducia','Protezione Tracciamento','Carica immagini esterne al clic','Rimuovi sempre metadati foto','Portafogli senza commissioni','Salva portafogli','Blocco automatico','Off',' min','Cancella chiavi e messaggi dal dispositivo']
});

export function getT(code) {
  const arr = PACKS[code];
  const out = { ...EN, nav: { ...EN.nav } };
  if (!arr) return out;
  KEYS.forEach((k, i) => {
    if (!arr[i]) return;
    if (k.startsWith('__nav_')) out.nav[k.slice(6)] = arr[i];
    else out[k] = arr[i];
  });
  return out;
}

Object.assign(PACKS, {
  el: ['Αναζήτηση...','Τι νέο υπάρχει;','Σπίθα','Φλόγα','Άρθρο','Αφαίρεση μεταδεδομένων','Τίτλος άρθρου','Προφίλ','Ειδοποιήσεις','Μηνύματα','Αποθηκευμένα','Πολυμέσα','Ρυθμίσεις','FAQ','Ακολούθησε','Ακολουθείτε','Δημοσιεύσεις','Ακολουθείτε','Ακόλουθοι','επεξεργασία','Καύση συνεδρίας','Γλώσσα','Θέμα','Σκούρο','Ανοιχτό','Κύκλοι','Κλείσιμο','Σας ακολουθεί','Ακολουθείτε','Η λίστα είναι κρυφή','Αποκρυπτογράφηση','Δημόσια προβολή','Φωτογραφία','Βίντεο','αναδημοσίευσε','Νέα κατάσταση:','Γράψτε απάντηση...','Απάντηση','Απάντηση','Απόρρητο & Ορατότητα προφίλ','Κρυπτογράφηση λίστας «Ακολουθείτε»','Απόκρυψη από λίστες ακολούθων','Απόκρυψη κάτω από τον 2ο κύκλο εμπιστοσύνης','Καθολική απόκρυψη προφίλ','Ποιος μπορεί να στείλει μηνύματα','Όλοι','Μόνο όσοι ακολουθώ','Μόνο 1ος και 2ος κύκλος εμπιστοσύνης','Προστασία παρακολούθησης','Φόρτωση εξωτερικών εικόνων με κλικ','Πάντα καθαρισμός μεταδεδομένων φωτογραφιών','Πορτοφόλια χωρίς προμήθεια','Αποθήκευση','Αυτόματο κλείδωμα','Ανενεργό',' λεπτά','Διαγραφή κλειδιών και μηνυμάτων από τη συσκευή'],
  pl: ['Szukaj...','Co nowego?','Iskra','Płomień','Artykuł','Usuń metadane','Tytuł artykułu','Profil','Powiadomienia','Wiadomości','Zapisane','Media','Ustawienia','FAQ','Obserwuj','Obserwujesz','Wpisy','Obserwowani','Obserwujący','edytuj','Spal sesję','Język','Motyw','Ciemny','Jasny','Kręgi','Zamknij','Obserwuje Cię','Obserwujesz','Lista ukryta','Odszyfruj','Widok publiczny','Zdjęcie','Wideo','podał dalej','Nowy status:','Napisz odpowiedź...','Wyślij','Odpowiedz','Prywatność i widoczność profilu','Szyfruj listę obserwowanych','Ukryj mnie na listach obserwujących','Ukryj profil poniżej 2. kręgu zaufania','Ukryj profil globalnie','Kto może wysyłać wiadomości','Wszyscy','Tylko obserwowani','Tylko 1. i 2. krąg zaufania','Ochrona przed śledzeniem','Ładuj zewnętrzne obrazy po kliknięciu','Zawsze usuwaj metadane zdjęć','Portfele bez prowizji','Zapisz portfele','Autoblokada','Wył.',' min','Wymaż klucze i wiadomości z urządzenia'],
  vi: ['Tìm kiếm...','Có gì mới?','Tia lửa','Ngọn lửa','Bài viết','Xóa siêu dữ liệu','Tiêu đề bài viết','Hồ sơ','Thông báo','Tin nhắn','Đã lưu','Đa phương tiện','Cài đặt','FAQ','Theo dõi','Đang theo dõi','Bài đăng','Đang theo dõi','Người theo dõi','sửa','Đốt phiên','Ngôn ngữ','Giao diện','Tối','Sáng','Vòng kết nối','Đóng','Theo dõi bạn','Đang theo dõi','Danh sách đã ẩn','Giải mã','Chế độ công khai','Ảnh','Video','đã đăng lại','Trạng thái mới:','Viết phản hồi...','Gửi','Trả lời','Quyền riêng tư & Hiển thị hồ sơ','Mã hóa danh sách đang theo dõi','Ẩn tôi khỏi danh sách người theo dõi','Ẩn hồ sơ dưới vòng tin cậy thứ 2','Ẩn hồ sơ toàn cầu','Ai có thể nhắn tin trực tiếp','Mọi người','Chỉ người tôi theo dõi','Chỉ vòng tin cậy 1 và 2','Chống theo dõi & Bảo vệ dữ liệu','Chỉ tải ảnh ngoài khi nhấp','Luôn xóa dữ liệu ẩn của ảnh','Ví nhận thưởng miễn phí','Lưu ví','Tự động khóa','Tắt',' phút','Xóa sạch khóa và tin nhắn khỏi thiết bị'],
  th: ['ค้นหา...','มีอะไรใหม่?','ประกายไฟ','เปลวไฟ','บทความ','ลบข้อมูลเมตา','หัวข้อบทความ','โปรไฟล์','การแจ้งเตือน','ข้อความ','ที่บันทึกไว้','สื่อ','การตั้งค่า','FAQ','ติดตาม','กำลังติดตาม','โพสต์','กำลังติดตาม','ผู้ติดตาม','แก้ไข','เผาเซสชัน','ภาษา','ธีม','มืด','สว่าง','วงสังคม','ปิด','ติดตามคุณ','กำลังติดตาม','ซ่อนรายชื่อแล้ว','ถอดรหัส','มุมมองสาธารณะ','รูปภาพ','วิดีโอ','รีโพสต์แล้ว','สถานะใหม่:','เขียนคำตอบ...','ส่ง','ตอบกลับ','ความเป็นส่วนตัวและการมองเห็น','เข้ารหัสรายชื่อกำลังติดตาม','ซ่อนฉันจากรายชื่อผู้ติดตาม','ซ่อนโปรไฟล์ต่ำกว่าวงความเชื่อใจระดับ 2','ซ่อนโปรไฟล์จากทุกคน','ใครส่งข้อความส่วนตัวได้บ้าง','ทุกคน','เฉพาะคนที่ฉันติดตาม','เฉพาะวงความเชื่อใจ 1 และ 2','ป้องกันการติดตาม','โหลดรูปภาพภายนอกเมื่อคลิก','ลบข้อมูลซ่อนในรูปเสมอ','กระเป๋าเงินไร้ค่าธรรมเนียม','บันทึกกระเป๋า','ล็อกอัตโนมัติ','ปิด',' นาที','ล้างคีย์และข้อความออกจากอุปกรณ์'],
  id: ['Cari...','Apa yang baru?','Percikan','Nyala','Artikel','Hapus metadata','Judul artikel','Profil','Notifikasi','Pesan','Tersimpan','Media','Pengaturan','FAQ','Ikuti','Mengikuti','Postingan','Mengikuti','Pengikut','ubah','Bakar sesi','Bahasa','Tema','Gelap','Terang','Lingkaran','Tutup','Mengikuti Anda','Mengikuti','Daftar disembunyikan','Dekripsi','Tampilan publik','Foto','Video','memposting ulang','Status baru:','Tulis balasan...','Kirim','Balas','Privasi & Visibilitas Profil','Enkripsi daftar Mengikuti','Sembunyikan saya dari daftar Pengikut','Sembunyikan profil di bawah lingkaran kepercayaan ke-2','Sembunyikan profil secara global','Siapa yang dapat mengirim pesan','Semua orang','Hanya yang saya ikuti','Hanya lingkaran kepercayaan ke-1 dan ke-2','Perlindungan Pelacakan','Muat gambar eksternal hanya saat diklik','Selalu hapus metadata foto','Dompet Tanpa Biaya','Simpan dompet','Kunci otomatis','Mati',' mnt','Hapus kunci dan pesan dari perangkat'],
  ms: ['Cari...','Apa yang baharu?','Percikan','Nyalaan','Artikel','Buang metadata','Tajuk artikel','Profil','Pemberitahuan','Mesej','Disimpan','Media','Tetapan','FAQ','Ikuti','Mengikuti','Siaran','Mengikuti','Pengikut','sunting','Bakar sesi','Bahasa','Tema','Gelap','Cerah','Bulatan','Tutup','Mengikuti anda','Mengikuti','Senarai disembunyikan','Nyahsulit','Paparan awam','Foto','Video','menyiarkan semula','Status baharu:','Tulis balasan...','Hantar','Balas','Privasi & Keterlihatan Profil','Sulitkan senarai Mengikuti','Sembunyikan saya daripada senarai Pengikut','Sembunyikan profil di bawah bulatan kepercayaan ke-2','Sembunyikan profil secara global','Siapa boleh menghantar mesej','Semua orang','Hanya yang saya ikuti','Hanya bulatan kepercayaan ke-1 dan ke-2','Perlindungan Penjejakan','Muatkan imej luaran apabila diklik','Sentiasa buang metadata foto','Dompet Tanpa Caj','Simpan dompet','Kunci automatik','Mati',' min','Padam kunci dan mesej dari peranti'],
  fa: ['جستجو...','چه خبر؟','جرقه','شعله','مقاله','حذف فراداده','عنوان مقاله','پروفایل','اعلان‌ها','پیام‌ها','ذخیره‌شده‌ها','رسانه','تنظیمات','FAQ','دنبال کردن','دنبال‌شده','پست‌ها','دنبال‌شوندگان','دنبال‌کنندگان','ویرایش','سوزاندن نشست','زبان','پوسته','تیره','روشن','حلقه‌ها','بستن','شما را دنبال می‌کند','دنبال می‌کنید','فهرست پنهان است','رمزگشایی','نمای عمومی','عکس','ویدیو','بازنشر کرد','وضعیت جدید:','پاسخ بنویسید...','ارسال','پاسخ','حریم خصوصی و نمایش پروفایل','رمزنگاری فهرست دنبال‌شوندگان','پنهان کردن من از فهرست دنبال‌کنندگان','پنهان کردن پایین‌تر از حلقه اعتماد دوم','پنهان کردن کامل پروفایل','چه کسانی می‌توانند پیام دهند','همه','فقط کسانی که دنبال می‌کنم','فقط حلقه اعتماد اول و دوم','محافظت در برابر ردیابی','بارگذاری تصاویر خارجی فقط با کلیک','پاکسازی همیشگی داده‌های پنهان عکس','کیف پول بدون کارمزد','ذخیره کیف پول','قفل خودکار','خاموش',' دقیقه','پاک کردن کلیدها و پیام‌ها از دستگاه']
});
Object.assign(PACKS, {
  he: ['חיפוש...','מה חדש?','ניצוץ','להבה','מאמר','הסר מטא-דאטה','כותרת המאמר','פרופיל','התראות','הודעות','שמורים','מדיה','הגדרות','FAQ','עקוב','עוקב','פוסטים','עוקב','עוקבים','עריכה','שרוף הפעלה','שפה','ערכת נושא','כהה','בהיר','מעגלים','סגור','עוקב אחריך','עוקב','הרשימה מוסתרת','פענח מקומית','תצוגה ציבורית','תמונה','וידאו','שיתף','סטטוס חדש:','כתוב תגובה...','שלח','השב','פרטיות ונראות פרופיל','הצפן רשימת נעקבים','הסתר אותי מרשימות עוקבים','הסתר פרופיל מתחת למעגל אמון 2','הסתר פרופיל גלובלית','מי יכול לשלוח הודעות','כולם','רק מי שאני עוקב אחריו','רק מעגל אמון 1 ו-2','הגנה מפני מעקב','טען תמונות חיצוניות בלחיצה בלבד','נקה תמיד נתונים נסתרים מתמונות','ארנקים ללא עמלה','שמור ארנקים','נעילה אוטומטית','כבוי',' דק׳','מחיקת מפתחות והודעות מהמכשיר'],
  bn: ['অনুসন্ধান...','নতুন কী?','স্ফুলিঙ্গ','শিখা','নিবন্ধ','মেটাডেটা মুছুন','নিবন্ধের শিরোনাম','প্রোফাইল','বিজ্ঞপ্তি','বার্তা','সংরক্ষিত','মিডিয়া','সেটিংস','FAQ','অনুসরণ করুন','অনুসরণ করছেন','পোস্ট','অনুসরণ করছেন','অনুসারী','সম্পাদনা','সেশন মুছুন','ভাষা','থিম','ডার্ক','লাইট','সার্কেল','বন্ধ করুন','আপনাকে অনুসরণ করে','অনুসরণ করছেন','তালিকা লুকানো আছে','ডিক্রিপ্ট করুন','পাবলিক ভিউ','ছবি','ভিডিও','পুনরায় পোস্ট করেছেন','নতুন স্ট্যাটাস:','উত্তর লিখুন...','পাঠান','উত্তর দিন','গোপনীয়তা ও প্রোফাইল দৃশ্যমানতা','অনুসরণ তালিকা এনক্রিপ্ট করুন','অন্যদের অনুসারী তালিকা থেকে লুকান','২য় ট্রাস্ট সার্কেলের নিচে লুকান','সবার কাছ থেকে প্রোফাইল লুকান','কে সরাসরি বার্তা পাঠাতে পারবে','সবাই','শুধুমাত্র যাদের আমি অনুসরণ করি','শুধুমাত্র ১ম ও ২য় ট্রাস্ট সার্কেল','ট্র্যাকিং সুরক্ষা','ক্লিক করলেই কেবল বাহ্যিক ছবি লোড করুন','পাঠানোর আগে ছবির গোপন তথ্য মুছুন','ফি-মুক্ত ওয়ালেট','ওয়ালেট সংরক্ষণ করুন','স্বয়ংক্রিয় লক','বন্ধ',' মিনিট','ডিভাইস থেকে কী ও বার্তা মুছে ফেলুন'],
  ur: ['تلاش کریں...','نیا کیا ہے؟','چنگاری','شعلہ','مضمون','میٹا ڈیٹا صاف کریں','مضمون کا عنوان','پروفائل','اطلاعات','پیغامات','محفوظ شدہ','میڈیا','ترتیبات','FAQ','فالو کریں','فالو کر رہے ہیں','پوسٹس','فالو کر رہے ہیں','فالورز','ترمیم','سیشن ختم کریں','زبان','تھیم','تاریک','روشن','حلقے','بند کریں','آپ کو فالو کرتے ہیں','فالو کر رہے ہیں','فہرست پوشیدہ ہے','ڈی کرپٹ کریں','عوامی منظر','تصویر','ویڈیو','ری پوسٹ کیا','نیا اسٹیٹس:','جواب لکھیں...','بھیجیں','جواب دیں','رازداری اور پروفائل کی نمائش','فالو فہرست خفیہ کریں','دوسروں کی فالورز فہرست سے چھپائیں','دوسرے حلقہ اعتماد سے نیچے چھپائیں','پروفائل عالمی سطح پر چھپائیں','کون براہ راست پیغام بھیج سکتا ہے','سب','صرف جنہیں میں فالو کرتا ہوں','صرف پہلا اور دوسرا حلقہ اعتماد','ٹریکنگ سے تحفظ','کلک کرنے پر ہی بیرونی تصاویر لوڈ کریں','بھیجنے سے پہلے تصویر کا خفیہ ڈیٹا صاف کریں','بغیر فیس والٹس','والٹس محفوظ کریں','خودکار لاک','بند',' منٹ','ڈیوائس سے چابیاں اور پیغامات مٹا دیں'],
  nl: ['Zoeken...','Wat is er nieuw?','Vonk','Vlam','Artikel','Metadata wissen','Artikeltitel','Profiel','Meldingen','Berichten','Opgeslagen','Media','Instellingen','FAQ','Volgen','Volgend','Berichten','Volgend','Volgers','bewerken','Sessie wissen','Taal','Thema','Donker','Licht','Kringen','Sluiten','Volgt jou','Volgend','Lijst verborgen','Ontsleutelen','Openbaar','Foto','Video','heeft gedeeld','Nieuwe status:','Schrijf een reactie...','Verzenden','Beantwoorden','Privacy en profielzichtbaarheid','Volglijst versleutelen','Verberg mij in volgerslijsten','Verberg onder 2e vertrouwenskring','Profiel globaal verbergen','Wie mag berichten sturen','Iedereen','Alleen mensen die ik volg','Alleen 1e en 2e vertrouwenskring','Trackingbescherming','Externe afbeeldingen pas na klik laden','Fotogegevens altijd wissen','Kosteloze wallets','Wallets opslaan','Automatisch vergrendelen','Uit',' min','Sleutels en berichten van apparaat wissen'],
  sv: ['Sök...','Vad händer?','Gnista','Flamma','Artikel','Rensa metadata','Artikelrubrik','Profil','Aviseringar','Meddelanden','Sparat','Media','Inställningar','FAQ','Följ','Följer','Inlägg','Följer','Följare','ändra','Bränn session','Språk','Tema','Mörkt','Ljust','Cirklar','Stäng','Följer dig','Följer','Listan är dold','Dekryptera','Offentlig vy','Foto','Video','delade','Ny status:','Skriv ett svar...','Skicka','Svara','Sekretess och profilsynlighet','Kryptera följarlista','Dölj mig i andras följarlistor','Dölj under 2:a förtroendecirkeln','Dölj profil globalt','Vem kan skicka direktmeddelanden','Alla','Endast de jag följer','Endast 1:a och 2:a förtroendecirkeln','Spårningsskydd','Ladda externa bilder vid klick','Rensa alltid fotodata före sändning','Avgiftsfria plånböcker','Spara plånböcker','Automatisk låsning','Av',' min','Radera nycklar och meddelanden från enheten'],
  no: ['Søk...','Hva skjer?','Gnist','Flamme','Artikkel','Fjern metadata','Artikkeltittel','Profil','Varsler','Meldinger','Lagret','Media','Innstillinger','FAQ','Følg','Følger','Innlegg','Følger','Følgere','endre','Brenn økt','Språk','Tema','Mørk','Lys','Sirkler','Lukk','Følger deg','Følger','Listen er skjult','Dekrypter','Offentlig visning','Bilde','Video','delte','Ny status:','Skriv et svar...','Send','Svar','Personvern og profilsynlighet','Krypter følgerliste','Skjul meg i andres følgerlister','Skjul under 2. tillitssirkel','Skjul profil globalt','Hvem kan sende direktemeldinger','Alle','Kun de jeg følger','Kun 1. og 2. tillitssirkel','Sporingsbeskyttelse','Last eksterne bilder ved klikk','Fjern alltid bildedata før sending','Gebyrfrie lommebøker','Lagre lommebøker','Automatisk lås','Av',' min','Slett nøkler og meldinger fra enheten']
});
Object.assign(PACKS, {
  da: ['Søg...','Hvad sker der?','Gnist','Flamme','Artikel','Fjern metadata','Artikeltitel','Profil','Notifikationer','Beskeder','Gemt','Medier','Indstillinger','FAQ','Følg','Følger','Opslag','Følger','Følgere','rediger','Brænd session','Sprog','Tema','Mørkt','Lyst','Cirkler','Luk','Følger dig','Følger','Listen er skjult','Dekrypter','Offentlig visning','Foto','Video','delte','Ny status:','Skriv et svar...','Send','Svar','Privatliv og profilsynlighed','Krypter følgerliste','Skjul mig i andres følgerlister','Skjul under 2. tillidscirkel','Skjul profil globalt','Hvem kan sende direkte beskeder','Alle','Kun dem jeg følger','Kun 1. og 2. tillidscirkel','Sporingsbeskyttelse','Indlæs eksterne billeder ved klik','Fjern altid billeddata før afsendelse','Gebyrfri tegnebøger','Gem tegnebøger','Automatisk lås','Fra',' min','Slet nøgler og beskeder fra enheden'],
  fi: ['Haku...','Mitä kuuluu?','Kipinä','Liekki','Artikkeli','Poista metatiedot','Artikkelin otsikko','Profiili','Ilmoitukset','Viestit','Tallennetut','Media','Asetukset','FAQ','Seuraa','Seurataan','Julkaisut','Seurataan','Seuraajat','muokkaa','Polta istunto','Kieli','Teema','Tumma','Vaalea','Piirit','Sulje','Seuraa sinua','Seurataan','Lista on piilotettu','Pura salaus','Julkinen näkymä','Kuva','Video','jakoi uudelleen','Uusi tila:','Kirjoita vastaus...','Lähetä','Vastaa','Yksityisyys ja profiilin näkyvyys','Salaa seurattavien lista','Piilota minut muiden seuraajalistoilta','Piilota 2. luottamuspiirin alapuolelta','Piilota profiili kaikilta','Kuka voi lähettää yksityisviestejä','Kaikki','Vain seuraamani henkilöt','Vain 1. ja 2. luottamuspiiri','Seurantasuoja','Lataa ulkoiset kuvat vain klikkaamalla','Poista kuvien piilotiedot aina','Kuluttomat lompakot','Tallenna lompakot','Automaattinen lukitus','Pois',' min','Poista avaimet ja viestit laitteelta'],
  cs: ['Hledat...','Co je nového?','Jiskra','Plamen','Článek','Odstranit metadata','Název článku','Profil','Oznámení','Zprávy','Uložené','Média','Nastavení','FAQ','Sledovat','Sleduji','Příspěvky','Sleduji','Sledující','upravit','Spálit relaci','Jazyk','Vzhled','Tmavý','Světlý','Kruhy','Zavřít','Sleduje vás','Sleduji','Seznam je skrytý','Dešifrovat','Veřejný pohled','Foto','Video','sdílel','Nový stav:','Napsat odpověď...','Odeslat','Odpovědět','Soukromí a viditelnost profilu','Šifrovat seznam sledovaných','Skrýt mě v seznamech sledujících','Skrýt pod 2. kruh důvěry','Skrýt profil globálně','Kdo může posílat zprávy','Všichni','Pouze lidé, které sleduji','Pouze 1. a 2. kruh důvěry','Ochrana proti sledování','Načítat externí obrázky po kliknutí','Vždy mazat skrytá data fotografií','Peněženky bez poplatků','Uložit peněženky','Automatické uzamčení','Vyp.',' min','Smazat klíče a zprávy ze zařízení'],
  sk: ['Hľadať...','Čo je nové?','Iskra','Plameň','Článok','Odstrániť metadáta','Názov článku','Profil','Oznámenia','Správy','Uložené','Médiá','Nastavenia','FAQ','Sledovať','Sledujem','Príspevky','Sledujem','Sledujúci','upraviť','Spáliť reláciu','Jazyk','Téma','Tmavá','Svetlá','Kruhy','Zavrieť','Sleduje vás','Sledujem','Zoznam je skrytý','Dešifrovať','Verejný pohľad','Foto','Video','zdieľal','Nový stav:','Napísať odpoveď...','Odoslať','Odpovedať','Súkromie a viditeľnosť profilu','Šifrovať zoznam sledovaných','Skryť ma v zoznamoch sledujúcich','Skryť pod 2. kruh dôvery','Skryť profil globálne','Kto môže posielať správy','Všetci','Iba ľudia, ktorých sledujem','Iba 1. a 2. kruh dôvery','Ochrana pred sledovaním','Načítať externé obrázky po kliknutí','Vždy mazať skryté údaje fotografií','Peňaženky bez poplatkov','Uložiť peňaženky','Automatické uzamknutie','Vyp.',' min','Vymazať kľúče a správy zo zariadenia'],
  ro: ['Căutare...','Ce mai e nou?','Scânteie','Flacără','Articol','Elimină metadatele','Titlul articolului','Profil','Notificări','Mesaje','Salvate','Media','Setări','FAQ','Urmărește','Urmărești','Postări','Urmăriri','Urmăritori','editează','Arde sesiunea','Limbă','Temă','Întunecată','Luminoasă','Cercuri','Închide','Te urmărește','Urmărești','Lista este ascunsă','Decriptează','Vizualizare publică','Foto','Video','a repostat','Stare nouă:','Scrie un răspuns...','Trimite','Răspunde','Confidențialitate și vizibilitate','Criptează lista de urmăriri','Ascunde-mă din listele de urmăritori','Ascunde sub cercul 2 de încredere','Ascunde profilul global','Cine poate trimite mesaje','Toți','Doar cei pe care îi urmăresc','Doar cercul 1 și 2 de încredere','Protecție împotriva urmăririi','Încarcă imaginile externe la clic','Șterge mereu datele ascunse ale pozelor','Portofele fără comision','Salvează portofelele','Blocare automată','Oprit',' min','Șterge cheile și mesajele de pe dispozitiv'],
  hu: ['Keresés...','Mi újság?','Szikra','Láng','Cikk','Metaadatok törlése','Cikk címe','Profil','Értesítések','Üzenetek','Mentett','Média','Beállítások','FAQ','Követés','Követve','Bejegyzések','Követések','Követők','szerkesztés','Munkamenet törlése','Nyelv','Téma','Sötét','Világos','Körök','Bezárás','Követ téged','Követve','A lista rejtett','Visszafejtés','Nyilvános nézet','Fotó','Videó','megosztotta','Új állapot:','Írj választ...','Küldés','Válasz','Adatvédelem és láthatóság','Követési lista titkosítása','Elrejtés mások követői listájából','Elrejtés a 2. bizalmi kör alatt','Profil globális elrejtése','Ki küldhet üzenetet','Mindenki','Csak akiket követek','Csak az 1. és 2. bizalmi kör','Követés elleni védelem','Külső képek betöltése kattintásra','Fotók rejtett adatainak törlése','Díjmentes tárcák','Tárcák mentése','Automatikus zárolás','Ki',' perc','Kulcsok és üzenetek törlése az eszközről']
});
Object.assign(PACKS, {
  bg: ['Търсене...','Какво ново?','Искра','Пламък','Статия','Изчисти метаданни','Заглавие на статията','Профил','Известия','Съобщения','Запазени','Медия','Настройки','FAQ','Последвай','Следвате','Публикации','Следвани','Последователи','редактирай','Изгори сесията','Език','Тема','Тъмна','Светла','Кръгове','Затвори','Следва ви','Следвате','Списъкът е скрит','Декриптирай','Публичен изглед','Снимка','Видео','сподели','Нов статус:','Напишете отговор...','Изпрати','Отговори','Поверителност и видимост','Шифрирай списъка „Следвани“','Скрий ме от списъците с последователи','Скрий под 2-ри кръг на доверие','Скрий профила глобално','Кой може да изпраща съобщения','Всички','Само тези, които следвам','Само 1-ви и 2-ри кръг на доверие','Защита от проследяване','Зареждай външни снимки при клик','Винаги изчиствай данните на снимките','Портфейли без такса','Запази портфейлите','Автоматично заключване','Изкл.',' мин','Изтрий ключовете и съобщенията от устройството'],
  sr: ['Претрага...','Шта има ново?','Искра','Пламен','Чланак','Уклони метаподатке','Наслов чланка','Профил','Обавештења','Поруке','Сачувано','Медији','Подешавања','FAQ','Прати','Пратите','Објаве','Праћења','Пратиоци','измени','Спали сесију','Језик','Тема','Тамна','Светла','Кругови','Затвори','Прати вас','Пратите','Листа је сакривена','Дешифруј','Јавни приказ','Фото','Видео','је поделио','Нови статус:','Напишите одговор...','Пошаљи','Одговори','Приватност и видљивост','Шифруј листу праћења','Сакриј ме из листа пратилаца','Сакриј испод 2. круга поверења','Сакриј профил глобално','Ко може да шаље поруке','Сви','Само они које пратим','Само 1. и 2. круг поверења','Заштита од праћења','Учитавај спољне слике на клик','Увек очисти скривене податке слика','Новчаници без провизије','Сачувај новчанике','Аутоматско закључавање','Искљ.',' мин','Обриши кључеве и поруке са уређаја'],
  hr: ['Pretraži...','Što ima novo?','Iskra','Plamen','Članak','Ukloni metapodatke','Naslov članka','Profil','Obavijesti','Poruke','Spremljeno','Mediji','Postavke','FAQ','Prati','Pratite','Objave','Praćenja','Pratitelji','uredi','Spali sesiju','Jezik','Tema','Tamna','Svijetla','Krugovi','Zatvori','Prati vas','Pratite','Popis je skriven','Dešifriraj','Javni prikaz','Foto','Video','podijelio je','Novi status:','Napiši odgovor...','Pošalji','Odgovori','Privatnost i vidljivost','Šifriraj popis praćenja','Sakrij me s popisa pratitelja','Sakrij ispod 2. kruga povjerenja','Sakrij profil globalno','Tko može slati poruke','Svi','Samo oni koje pratim','Samo 1. i 2. krug povjerenja','Zaštita od praćenja','Učitaj vanjske slike na klik','Uvijek očisti skrivene podatke slika','Novčanici bez naknade','Spremi novčanike','Automatsko zaključavanje','Isklj.',' min','Izbriši ključeve i poruke s uređaja'],
  kk: ['Іздеу...','Не жаңалық?','Ұшқын','Жалын','Мақала','Метадеректерді өшіру','Мақала тақырыбы','Профиль','Хабарламалар','Хаттар','Сақталғандар','Медиа','Баптаулар','FAQ','Оқу','Оқимын','Жазбалар','Оқимын','Оқырмандар','өзгерту','Сессияны өртеу','Тіл','Тақырып','Қараңғы','Жарық','Шеңберлер','Жабу','Сізді оқиды','Оқисыз','Тізім жасырылған','Шифрды ашу','Жалпы көрініс','Фото','Видео','бөлісті','Жаңа күй:','Жауап жазу...','Жіберу','Жауап беру','Құпиялылық және профиль көрінуі','«Оқимын» тізімін шифрлау','Өзгелердің оқырмандар тізімінен жасыру','2-ші сенім шеңберінен төмен жасыру','Профильді жаһандық жасыру','Кім жеке хат жаза алады','Барлығы','Тек мен оқитындар','Тек 1-ші және 2-ші сенім шеңбері','Бақылаудан қорғау','Сыртқы суреттерді басқанда ғана жүктеу','Фотоның жасырын деректерін әрдайым өшіру','Комиссиясыз әмияндар','Әмияндарды сақтау','Автоқұлыптау','Өшірулі',' мин','Құрылғыдан кілттер мен хаттарды толық өшіру'],
  uz: ['Qidirish...','Nima yangilik?','Uchqun','Alanga','Maqola','Metamaʼlumotlarni tozalash','Maqola sarlavhasi','Profil','Bildirishnomalar','Xabarlar','Saqlanganlar','Media','Sozlamalar','FAQ','Kuzatish','Kuzatilmoqda','Postlar','Kuzatilayotganlar','Kuzatuvchilar','tahrirlash','Sessiyani yoqish','Til','Mavzu','Tungi','Kunduzgi','Doiralar','Yopish','Sizni kuzatadi','Kuzatasiz','Roʻyxat yashirilgan','Shifrni ochish','Ommaviy koʻrinish','Rasm','Video','ulashdi','Yangi holat:','Javob yozing...','Yuborish','Javob berish','Maxfiylik va profil koʻrinishi','Kuzatilayotganlar roʻyxatini shifrlash','Boshqalarning kuzatuvchilar roʻyxatidan yashirish','2-ishonch doirasidan pastda yashirish','Profilni global yashirish','Kim shaxsiy xabar yozishi mumkin','Barcha','Faqat men kuzatadiganlar','Faqat 1 va 2-ishonch doirasi','Kuzatuvdan himoya','Tashqi rasmlarni bosilganda yuklash','Rasm yashirin maʼlumotlarini doim tozalash','Komissiyasiz hamyonlar','Hamyonlarni saqlash','Avtoqulflash','Oʻchiq',' daq','Qurilmadan kalitlar va xabarlarni oʻchirish'],
  sw: ['Tafuta...','Kuna nini kipya?','Cheche','Moto','Makala','Futa metadata','Kichwa cha makala','Wasifu','Arifa','Ujumbe','Zilizohifadhiwa','Media','Mipangilio','FAQ','Fuata','Unafuata','Machapisho','Unafuata','Wafuasi','hariri','Choma kipindi','Lugha','Mandhari','Giza','Mwanga','Midura','Funga','Anakufuata','Unafuata','Orodha imefichwa','Fungua usimbaji','Mwonekano wa umma','Picha','Video','ameshiriki','Hali mpya:','Andika jibu...','Tuma','Jibu','Faragha na Mwonekano wa Wasifu','Simba orodha ya Unafuata','Nifiche kwenye orodha za wafuasi','Ficha chini ya mduara wa 2 wa uaminifu','Ficha wasifu kwa wote','Nani anaweza kutuma ujumbe','Wote','Wale tu ninaowafuata','Mduara wa 1 na 2 wa uaminifu tu','Ulinzi dhidi ya ufuatiliaji','Pakia picha za nje kwa kubofya tu','Futa data iliyofichwa ya picha kila wakati','Pochi bila ada','Hifadhi pochi','Kufunga kiotomatiki','Zima',' dak','Futa funguo na ujumbe kwenye kifaa']
});

const REW_PACKS = {
  en: ['Ring signatures and stealth addresses enabled by default.','InstantSend: transaction confirmed in 1–2 seconds.','Shielded Unified addresses with encrypted memo.','Copy','Wallet'],
  ru: ['Кольцевые подписи и скрытые адреса по умолчанию.','InstantSend: подтверждение перевода за 1–2 секунды.','Защищённые Unified-адреса с заметкой memo.','Скопировать','Кошелёк'],
  zh: ['默认启用环签名与隐身地址保护隐私。','InstantSend：1–2 秒内完成即时交易确认。','支持加密备注的统一屏蔽地址。','复制','钱包'],
  'zh-tw': ['預設啟用環狀簽章與隱身地址保護隱私。','InstantSend：1–2 秒內完成即時交易確認。','支援加密備註的統一屏蔽地址。','複製','錢包'],
  es: ['Firmas de anillo y direcciones ocultas por defecto.','InstantSend: confirmación en 1–2 segundos.','Direcciones blindadas unificadas con nota memo.','Copiar','Billetera'],
  de: ['Ringsignaturen und Tarnadressen standardmäßig aktiv.','InstantSend: Bestätigung in 1–2 Sekunden.','Abgeschirmte Unified-Adressen mit Memo.','Kopieren','Wallet'],
  fr: ['Signatures en anneau et adresses furtives par défaut.','InstantSend : confirmation en 1–2 secondes.','Adresses blindées unifiées avec mémo.','Copier','Portefeuille'],
  ar: ['توقيعات حلقية وعناوين مخفية بشكل افتراضي.','InstantSend: تأكيد التحويل خلال ثانية إلى ثانيتين.','عناوين موحدة محمية مع ملاحظة مشفرة.','نسخ','المحفظة'],
  ja: ['リング署名とステルスアドレスがデフォルトで有効です。','InstantSend：1〜2秒で送金が確認されます。','暗号化メモ付きのシールド統合アドレス。','コピー','ウォレット'],
  ko: ['링 서명과 스텔스 주소가 기본으로 활성화됩니다.','InstantSend: 1~2초 내에 전송이 확인됩니다.','암호화된 메모가 포함된 통합 보안 주소.','복사','지갑'],
  tr: ['Halka imzalar ve gizli adresler varsayılan olarak etkindir.','InstantSend: 1-2 saniyede işlem onayı.','Şifreli not içeren korumalı Unified adresler.','Kopyala','Cüzdan'],
  uk: ['Кільцеві підписи та приховані адреси за замовчуванням.','InstantSend: підтвердження переказу за 1–2 секунди.','Захищені Unified-адреси з нотаткою memo.','Скопіювати','Гаманець'],
  hi: ['रिंग सिग्नेचर और स्टील्थ पते डिफ़ॉल्ट रूप से सक्रिय हैं।','InstantSend: 1–2 सेकंड में लेनदेन की पुष्टि।','एन्क्रिप्टेड मेमो के साथ सुरक्षित Unified पते।','कॉपी करें','वॉलेट'],
  pt: ['Assinaturas em anel e endereços furtivos ativados por padrão.','InstantSend: confirmação em 1–2 segundos.','Endereços unificados protegidos com nota memo.','Copiar','Carteira'],
  it: ['Firme ad anello e indirizzi nascosti attivi di default.','InstantSend: conferma in 1–2 secondi.','Indirizzi unificati schermati con memo.','Copia','Portafogli'],
  el: ['Δακτυλιοειδείς υπογραφές και κρυφές διευθύνσεις από προεπιλογή.','InstantSend: επιβεβαίωση σε 1–2 δευτερόλεπτα.','Προστατευμένες διευθύνσεις Unified με σημείωση memo.','Αντιγραφή','Πορτοφόλι'],
  pl: ['Podpisy pierścieniowe i ukryte adresy domyślnie włączone.','InstantSend: potwierdzenie w 1–2 sekundy.','Chronione adresy Unified z notatką memo.','Kopiuj','Portfel'],
  vi: ['Chữ ký vòng và địa chỉ ẩn được bật mặc định.','InstantSend: xác nhận giao dịch sau 1–2 giây.','Địa chỉ hợp nhất được bảo vệ kèm ghi chú mã hóa.','Sao chép','Ví'],
  th: ['เปิดใช้งานลายเซ็นวงแหวนและที่อยู่ซ่อนตามค่าเริ่มต้น','InstantSend: ยืนยันธุรกรรมภายใน 1–2 วินาที','ที่อยู่แบบรวมที่ได้รับการปกป้องพร้อมบันทึกเข้ารหัส','คัดลอก','กระเป๋าเงิน'],
  id: ['Tanda tangan cincin dan alamat siluman aktif secara default.','InstantSend: transaksi dikonfirmasi dalam 1–2 detik.','Alamat Terpadu terlindungi dengan memo terenkripsi.','Salin','Dompet'],
  ms: ['Tandatangan cincin dan alamat senyap diaktifkan secara lalai.','InstantSend: pengesahan dalam 1–2 saat.','Alamat Bersepadu dilindungi dengan memo tersulit.','Salin','Dompet'],
  fa: ['امضاهای حلقوی و آدرس‌های مخفی به‌طور پیش‌فرض فعال‌اند.','InstantSend: تأیید تراکنش در ۱ تا ۲ ثانیه.','آدرس‌های یکپارچه محافظت‌شده با یادداشت رمزنگاری‌شده.','کپی','کیف پول'],
  he: ['חתימות טבעת וכתובות חשאיות מופעלות כברירת מחדל.','InstantSend: אישור העברה תוך 1–2 שניות.','כתובות מאוחדות מוגנות עם הערה מוצפנת.','העתק','ארנק'],
  bn: ['রিং সিগনেচার এবং স্টিলথ ঠিকানা ডিফল্টভাবে সক্রিয়।','InstantSend: ১–২ সেকেন্ডে লেনদেন নিশ্চিত হয়।','এনক্রিপ্ট করা মেমোসহ সুরক্ষিত Unified ঠিকানা।','কপি','ওয়ালেট'],
  ur: ['رنگ سگنیچر اور خفیہ پتے بطور ڈیفالٹ فعال ہیں۔','InstantSend: 1 سے 2 سیکنڈ میں تصدیق۔','خفیہ میمو کے ساتھ محفوظ Unified پتے۔','کاپی کریں','والٹ'],
  nl: ['Ringhandtekeningen en stealth-adressen standaard actief.','InstantSend: bevestiging binnen 1–2 seconden.','Afgeschermde Unified-adressen met memo.','Kopiëren','Wallet'],
  sv: ['Ringsignaturer och dolda adresser aktiverade som standard.','InstantSend: bekräftelse inom 1–2 sekunder.','Skyddade Unified-adresser med krypterat memo.','Kopiera','Plånbok'],
  no: ['Ringsignaturer og skjulte adresser aktivert som standard.','InstantSend: bekreftelse på 1–2 sekunder.','Skjermede Unified-adresser med kryptert memo.','Kopier','Lommebok'],
  da: ['Ringsignaturer og skjulte adresser aktiveret som standard.','InstantSend: bekræftelse på 1–2 sekunder.','Skærmede Unified-adresser med krypteret memo.','Kopiér','Tegnebog'],
  fi: ['Rengasallekirjoitukset ja piilo-osoitteet käytössä oletuksena.','InstantSend: vahvistus 1–2 sekunnissa.','Suojatut Unified-osoitteet salatulla viestillä.','Kopioi','Lompakko'],
  cs: ['Kruhové podpisy a skryté adresy jsou ve výchozím nastavení zapnuté.','InstantSend: potvrzení do 1–2 sekund.','Chráněné adresy Unified se šifrovanou poznámkou.','Kopírovat','Peněženka'],
  sk: ['Kruhové podpisy a skryté adresy sú predvolene zapnuté.','InstantSend: potvrdenie do 1–2 sekúnd.','Chránené adresy Unified so šifrovanou poznámkou.','Kopírovať','Peňaženka'],
  ro: ['Semnături inelare și adrese ascunse activate implicit.','InstantSend: confirmare în 1–2 secunde.','Adrese Unified protejate cu notă criptată.','Copiază','Portofel'],
  hu: ['Gyűrűs aláírások és rejtett címek alapértelmezés szerint aktívak.','InstantSend: megerősítés 1–2 másodpercen belül.','Védett Unified címek titkosított megjegyzéssel.','Másolás','Tárca'],
  bg: ['Пръстенови подписи и скрити адреси по подразбиране.','InstantSend: потвърждение за 1–2 секунди.','Защитени Unified адреси с криптирана бележка.','Копирай','Портфейл'],
  sr: ['Прстенасти потписи и скривене адресе подразумевано укључени.','InstantSend: потврда за 1–2 секунде.','Заштићене Unified адресе са шифрованом белешком.','Копирај','Новчаник'],
  hr: ['Prstenasti potpisi i skrivene adrese zadano su uključeni.','InstantSend: potvrda za 1–2 sekunde.','Zaštićene Unified adrese sa šifriranom bilješkom.','Kopiraj','Novčanik'],
  kk: ['Сақиналы қолтаңбалар мен жасырын мекенжайлар әдепкі бойынша қосулы.','InstantSend: 1–2 секундта расталады.','Шифрланған жазбасы бар қорғалған Unified мекенжайлар.','Көшіру','Әмиян'],
  uz: ['Halqali imzolar va yashirin manzillar sukut boʻyicha yoqilgan.','InstantSend: 1–2 soniyada tasdiqlanadi.','Shifrlangan eslatmali himoyalangan Unified manzillar.','Nusxalash','Hamyon'],
  sw: ['Sahihi za pete na anwani fiche zimewashwa kwa chaguomsingi.','InstantSend: uthibitisho ndani ya sekunde 1–2.','Anwani zilizolindwa za Unified zenye ujumbe fiche.','Nakili','Pochi']
};

export function getRewardT(code) {
  const a = REW_PACKS[code] || REW_PACKS.en;
  return { XMR: a[0], DASH: a[1], ZEC: a[2], copy: a[3], wallet: a[4] };
}

const EXTRA_PACKS = {
  en: ['Show more','Show less','{n} days ago','Share post via gateway','Copy','Share...'],
  ru: ['Развернуть','Свернуть','{n} дней назад','Поделиться постом через шлюз','Скопировать','Отправить...'],
  zh: ['展开','收起','{n} 天前','通过网关分享动态','复制','分享...'],
  'zh-tw': ['展開','收起','{n} 天前','透過閘道分享貼文','複製','分享...'],
  es: ['Mostrar más','Mostrar menos','hace {n} días','Compartir mediante pasarela','Copiar','Compartir...'],
  de: ['Mehr anzeigen','Weniger anzeigen','vor {n} Tagen','Über Gateway teilen','Kopieren','Teilen...'],
  fr: ['Afficher plus','Afficher moins','il y a {n} jours','Partager via une passerelle','Copier','Partager...'],
  ar: ['عرض المزيد','عرض أقل','منذ {n} يوم','مشاركة المنشور عبر بوابة','نسخ','مشاركة...'],
  ja: ['さらに表示','表示を減らす','{n} 日前','ゲートウェイ経由で共有','コピー','共有...'],
  ko: ['더 보기','접기','{n}일 전','게이트웨이로 게시물 공유','복사','공유...'],
  tr: ['Daha fazla göster','Daha az göster','{n} gün önce','Ağ geçidi üzerinden paylaş','Kopyala','Paylaş...'],
  uk: ['Розгорнути','Згорнути','{n} днів тому','Поділитися через шлюз','Скопіювати','Надіслати...'],
  hi: ['और दिखाएं','कम दिखाएं','{n} दिन पहले','गेटवे के माध्यम से साझा करें','कॉपी करें','साझा करें...'],
  pt: ['Mostrar mais','Mostrar menos','há {n} dias','Compartilhar via gateway','Copiar','Compartilhar...'],
  it: ['Mostra altro','Mostra meno','{n} giorni fa','Condividi tramite gateway','Copia','Condividi...'],
  el: ['Εμφάνιση περισσότερων','Εμφάνιση λιγότερων','πριν από {n} ημέρες','Κοινοποίηση μέσω πύλης','Αντιγραφή','Κοινοποίηση...'],
  pl: ['Pokaż więcej','Pokaż mniej','{n} dni temu','Udostępnij przez bramkę','Kopiuj','Udostępnij...'],
  vi: ['Xem thêm','Thu gọn','{n} ngày trước','Chia sẻ qua cổng kết nối','Sao chép','Chia sẻ...'],
  th: ['แสดงเพิ่มเติม','แสดงน้อยลง','{n} วันที่แล้ว','แชร์โพสต์ผ่านเกตเวย์','คัดลอก','แชร์...'],
  id: ['Tampilkan lebih banyak','Tampilkan lebih sedikit','{n} hari yang lalu','Bagikan melalui gateway','Salin','Bagikan...'],
  ms: ['Tunjukkan lagi','Tunjukkan kurang','{n} hari lalu','Kongsi melalui gerbang','Salin','Kongsi...'],
  fa: ['نمایش بیشتر','نمایش کمتر','{n} روز پیش','اشتراک‌گذاری از طریق درگاه','کپی','اشتراک‌گذاری...'],
  he: ['הצג עוד','הצג פחות','לפני {n} ימים','שתף פוסט דרך שער','העתק','שתף...'],
  bn: ['আরও দেখুন','কম দেখুন','{n} দিন আগে','গেটওয়ের মাধ্যমে শেয়ার করুন','কপি','শেয়ার...'],
  ur: ['مزید دکھائیں','کم دکھائیں','{n} دن پہلے','گیٹ وے کے ذریعے شیئر کریں','کاپی کریں','شیئر کریں...'],
  nl: ['Meer weergeven','Minder weergeven','{n} dagen geleden','Delen via gateway','Kopiëren','Delen...'],
  sv: ['Visa mer','Visa mindre','för {n} dagar sedan','Dela via gateway','Kopiera','Dela...'],
  no: ['Vis mer','Vis mindre','for {n} dager siden','Del via gateway','Kopier','Del...'],
  da: ['Vis mere','Vis mindre','for {n} dage siden','Del via gateway','Kopiér','Del...'],
  fi: ['Näytä lisää','Näytä vähemmän','{n} päivää sitten','Jaa yhdyskäytävän kautta','Kopioi','Jaa...'],
  cs: ['Zobrazit více','Zobrazit méně','před {n} dny','Sdílet přes bránu','Kopírovat','Sdílet...'],
  sk: ['Zobraziť viac','Zobraziť menej','pred {n} dňami','Zdieľať cez bránu','Kopírovať','Zdieľať...'],
  ro: ['Afișează mai mult','Afișează mai puțin','acum {n} zile','Distribuie prin gateway','Copiază','Distribuie...'],
  hu: ['Több megjelenítése','Kevesebb megjelenítése','{n} nappal ezelőtt','Megosztás átjárón keresztül','Másolás','Megosztás...'],
  bg: ['Покажи повече','Покажи по-малко','преди {n} дни','Сподели чрез шлюз','Копирай','Сподели...'],
  sr: ['Прикажи више','Прикажи мање','пре {n} дана','Подели преко гејтвеја','Копирај','Подели...'],
  hr: ['Prikaži više','Prikaži manje','prije {n} dana','Podijeli putem pristupnika','Kopiraj','Podijeli...'],
  kk: ['Толығырақ','Жасыру','{n} күн бұрын','Шлюз арқылы бөлісу','Көшіру','Бөлісу...'],
  uz: ['Koʻproq koʻrsatish','Kamroq koʻrsatish','{n} kun oldin','Shlyuz orqali ulashish','Nusxalash','Ulashish...'],
  sw: ['Onyesha zaidi','Onyesha kidogo','siku {n} zilizopita','Shiriki kupitia lango','Nakili','Shiriki...']
};

export function getExtraT(code) {
  const a = EXTRA_PACKS[code] || EXTRA_PACKS.en;
  return { more: a[0], less: a[1], daysTpl: a[2], shareTitle: a[3], copy: a[4], sysShare: a[5] };
}

const UI_POLISH = {
  en: ['just now','{n}m ago','{n}h ago','Pin to profile','Unpin from profile','Delete post','Pinned','No bookmarks yet','No media files yet'],
  ru: ['сейчас','{n} мин назад','{n} ч назад','Закрепить в профиле','Открепить из профиля','Удалить пост','Закреплено','В избранном пока пусто','В медиатеке пока пусто'],
  zh: ['刚刚','{n} 分钟前','{n} 小时前','置顶到主页','取消置顶','删除动态','已置顶','暂无收藏内容','暂无媒体文件'],
  'zh-tw': ['剛剛','{n} 分鐘前','{n} 小時前','釘選到主頁','取消釘選','刪除貼文','已釘選','尚無收藏內容','尚無媒體檔案'],
  es: ['ahora','hace {n} min','hace {n} h','Fijar en el perfil','Desfijar del perfil','Eliminar publicación','Fijado','Aún no hay guardados','Aún no hay multimedia'],
  de: ['gerade eben','vor {n} Min.','vor {n} Std.','Im Profil anheften','Vom Profil lösen','Beitrag löschen','Angeheftet','Noch keine Lesezeichen','Noch keine Medien'],
  fr: ['à l’instant','il y a {n} min','il y a {n} h','Épingler au profil','Désépingler du profil','Supprimer','Épinglé','Aucun signet','Aucun média'],
  ar: ['الآن','منذ {n} د','منذ {n} س','تثبيت في الملف','إلغاء التثبيت','حذف المنشور','مثبّت','لا توجد محفوظات بعد','لا توجد وسائط بعد'],
  ja: ['たった今','{n}分前','{n}時間前','プロフィールに固定','固定を解除','投稿を削除','固定済み','ブックマークはまだありません','メディアはまだありません'],
  ko: ['방금','{n}분 전','{n}시간 전','프로필에 고정','고정 해제','게시물 삭제','고정됨','북마크가 없습니다','미디어가 없습니다'],
  tr: ['şimdi','{n} dk önce','{n} sa önce','Profile sabitle','Sabitlemeyi kaldır','Gönderiyi sil','Sabitlendi','Henüz yer işareti yok','Henüz medya yok'],
  uk: ['щойно','{n} хв тому','{n} год тому','Закріпити в профілі','Відкріпити','Видалити допис','Закріплено','У закладках поки порожньо','У медіатеці поки порожньо'],
  hi: ['अभी','{n} मि पहले','{n} घं पहले','प्रोफ़ाइल पर पिन करें','पिन हटाएं','पोस्ट हटाएं','पिन किया गया','अभी कोई बुकमार्क नहीं','अभी कोई मीडिया नहीं'],
  pt: ['agora','há {n} min','há {n} h','Fixar no perfil','Desafixar do perfil','Excluir post','Fixado','Nenhum item salvo','Nenhuma mídia ainda'],
  it: ['adesso','{n} min fa','{n} ore fa','Fissa nel profilo','Rimuovi dal profilo','Elimina post','Fissato','Nessun segnalibro','Nessun media'],
  el: ['μόλις τώρα','πριν από {n} λεπτά','πριν από {n} ώρες','Καρφίτσωμα στο προφίλ','Ξεκαρφίτσωμα','Διαγραφή','Καρφιτσωμένο','Δεν υπάρχουν αποθηκευμένα','Δεν υπάρχουν πολυμέσα'],
  pl: ['teraz','{n} min temu','{n} godz. temu','Przypnij do profilu','Odepnij z profilu','Usuń wpis','Przypięto','Brak zapisanych wpisów','Brak plików multimedialnych'],
  vi: ['vừa xong','{n} phút trước','{n} giờ trước','Ghim lên hồ sơ','Bỏ ghim','Xóa bài đăng','Đã ghim','Chưa có mục đã lưu','Chưa có tệp đa phương tiện'],
  th: ['เมื่อสักครู่','{n} นาทีที่แล้ว','{n} ชั่วโมงที่แล้ว','ปักหมุดที่โปรไฟล์','เลิกปักหมุด','ลบโพสต์','ปักหมุดแล้ว','ยังไม่มีรายการที่บันทึก','ยังไม่มีไฟล์สื่อ'],
  id: ['baru saja','{n} mnt lalu','{n} jam lalu','Sematkan ke profil','Lepas sematan','Hapus postingan','Disematkan','Belum ada tersimpan','Belum ada media'],
  ms: ['baru sahaja','{n} min lalu','{n} jam lalu','Sematkan ke profil','Nyahsemat','Padam siaran','Disematkan','Tiada simpanan lagi','Tiada media lagi'],
  fa: ['هم‌اکنون','{n} دقیقه پیش','{n} ساعت پیش','سنجاق به پروفایل','برداشتن سنجاق','حذف پست','سنجاق‌شده','هنوز موردی ذخیره نشده','هنوز رسانه‌ای وجود ندارد'],
  he: ['עכשיו','לפני {n} דק׳','לפני {n} שע׳','הצמד לפרופיל','בטל הצמדה','מחק פוסט','מוצמד','אין שמורים עדיין','אין מדיה עדיין'],
  bn: ['এইমাত্র','{n} মি আগে','{n} ঘন্টা আগে','প্রোফাইলে পিন করুন','পিন সরান','পোস্ট মুছুন','পিন করা','এখনও কোনো বুকমার্ক নেই','এখনও কোনো মিডিয়া নেই'],
  ur: ['ابھی','{n} منٹ پہلے','{n} گھنٹے پہلے','پروفائل پر پن کریں','پن ہٹائیں','پوسٹ حذف کریں','پن شدہ','ابھی کوئی محفوظ شدہ نہیں','ابھی کوئی میڈیا نہیں'],
  nl: ['zojuist','{n} min geleden','{n} u geleden','Vastmaken aan profiel','Losmaken van profiel','Bericht verwijderen','Vastgemaakt','Nog geen bladwijzers','Nog geen media'],
  sv: ['nyss','{n} min sedan','{n} tim sedan','Fäst på profil','Lossa från profil','Ta bort inlägg','Fäst','Inga bokmärken än','Inga mediafiler än'],
  no: ['nå nettopp','{n} min siden','{n} t siden','Fest til profil','Løsne fra profil','Slett innlegg','Festet','Ingen bokmerker ennå','Ingen mediefiler ennå'],
  da: ['lige nu','{n} min siden','{n} t siden','Fastgør til profil','Frigør fra profil','Slet opslag','Fastgjort','Ingen bogmærker endnu','Ingen mediefiler endnu'],
  fi: ['juuri nyt','{n} min sitten','{n} t sitten','Kiinnitä profiiliin','Poista kiinnitys','Poista julkaisu','Kiinnitetty','Ei kirjanmerkkejä vielä','Ei mediatiedostoja vielä'],
  cs: ['právě teď','před {n} min','před {n} hod','Připnout na profil','Odepnout z profilu','Smazat příspěvek','Připnuto','Zatím žádné záložky','Zatím žádná média'],
  sk: ['práve teraz','pred {n} min','pred {n} hod','Pripnúť na profil','Odopnúť z profilu','Zmazať príspevok','Pripnuté','Zatiaľ žiadne záložky','Zatiaľ žiadne médiá'],
  ro: ['chiar acum','acum {n} min','acum {n} ore','Fixează pe profil','Anulează fixarea','Șterge postarea','Fixat','Niciun element salvat','Niciun fișier media'],
  hu: ['épp most','{n} perce','{n} órája','Kitűzés a profilra','Kitűzés feloldása','Bejegyzés törlése','Kitűzve','Még nincsenek könyvjelzők','Még nincsenek médiafájlok'],
  bg: ['току-що','преди {n} мин','преди {n} ч','Закачи в профила','Откачи','Изтрий публикацията','Закачено','Все още няма запазени','Все още няма медия'],
  sr: ['управо сада','пре {n} мин','пре {n} ч','Закачи на профил','Откачи са профила','Обриши објаву','Закачено','Још нема сачуваних','Још нема медија'],
  hr: ['upravo sada','prije {n} min','prije {n} h','Prikvači na profil','Otkvači s profila','Izbriši objavu','Prikvačeno','Još nema spremljenih','Još nema medija'],
  kk: ['жаңа ғана','{n} мин бұрын','{n} сағ бұрын','Профильге бекіту','Бекітуді алу','Жазбаны өшіру','Бекітілген','Сақталғандар әзірге бос','Медиа әзірге бос'],
  uz: ['hozirgina','{n} daq oldin','{n} soat oldin','Profilga qadash','Qadashni olish','Postni oʻchirish','Qadalgan','Saqlanganlar hozircha boʻsh','Media hozircha boʻsh'],
  sw: ['sasa hivi','dakika {n} zilizopita','saa {n} zilizopita','Bandika kwenye wasifu','Bandua','Futa chapisho','Imebandikwa','Hakuna alamisho bado','Hakuna faili za media bado']
};

export function getPolishT(code) {
  const a = UI_POLISH[code] || UI_POLISH.en;
  return { now: a[0], minTpl: a[1], hrTpl: a[2], pin: a[3], unpin: a[4], del: a[5], pinned: a[6], emptyBm: a[7], emptyMedia: a[8] };
}

function formatUtcShort(ms) {
  const d = new Date(ms);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dd = pad(d.getUTCDate());
  const mm = pad(d.getUTCMonth() + 1);
  const hh = pad(d.getUTCHours());
  const mi = pad(d.getUTCMinutes());
  if (d.getUTCFullYear() !== now.getUTCFullYear()) {
    const yy = String(d.getUTCFullYear()).slice(-2);
    return `${dd}.${mm}.${yy} ${hh}:${mi} UTC`;
  }
  return `${dd}.${mm} ${hh}:${mi} UTC`;
}

export function formatPostTime(raw, code, ts = null) {
  const p = getPolishT(code);
  let ageMin = null;
  if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
    ageMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  } else if (!raw || raw === 'now' || raw === 'сейчас') {
    return p.now;
  } else {
    const m = String(raw).match(/^(\d+)\s*(мин|min|m|ч|h|д|d)/i);
    if (m) {
      const n = Number(m[1]), u = m[2].toLowerCase();
      ageMin = (u === 'д' || u === 'd') ? n * 1440 : ((u === 'ч' || u === 'h') ? n * 60 : n);
    } else {
      return raw;
    }
  }
  if (ageMin < 1) return p.now;
  if (ageMin < 5) return p.minTpl.replace('{n}', '1');
  if (ageMin < 15) return p.minTpl.replace('{n}', '5');
  if (ageMin < 30) return p.minTpl.replace('{n}', '15');
  if (ageMin < 60) return p.minTpl.replace('{n}', '30');
  const ageHr = Math.floor(ageMin / 60);
  if (ageHr < 2) return p.hrTpl.replace('{n}', '1');
  if (ageHr < 4) return p.hrTpl.replace('{n}', '2');
  if (ageHr < 8) return p.hrTpl.replace('{n}', '4');
  if (ageHr < 12) return p.hrTpl.replace('{n}', '8');
  if (ageHr < 24) return p.hrTpl.replace('{n}', '12');
  const targetMs = (typeof ts === 'number' && ts > 0) ? ts : (Date.now() - ageMin * 60000);
  return formatUtcShort(targetMs);
}

const PROF_EXT = {
  en: ['Back','1st trust circle','2nd trust circle','Outside trust circles'],
  ru: ['Назад','1-й круг доверия','2-й круг доверия','Вне кругов доверия'],
  zh: ['返回','一度信任圈','二度信任圈','信任圈之外'],
  'zh-tw': ['返回','一度信任圈','二度信任圈','信任圈之外'],
  es: ['Volver','1.er círculo de confianza','2.º círculo de confianza','Fuera de los círculos'],
  de: ['Zurück','1. Vertrauenskreis','2. Vertrauenskreis','Außerhalb der Kreise'],
  fr: ['Retour','1er cercle de confiance','2e cercle de confiance','Hors cercles de confiance'],
  ar: ['رجوع','دائرة الثقة الأولى','دائرة الثقة الثانية','خارج دوائر الثقة'],
  ja: ['戻る','第1信頼サークル','第2信頼サークル','信頼サークル外'],
  ko: ['뒤로','1차 신뢰 서클','2차 신뢰 서클','신뢰 서클 외'],
  tr: ['Geri','1. güven çevresi','2. güven çevresi','Güven çevreleri dışında'],
  uk: ['Назад','1-ше коло довіри','2-ге коло довіри','Поза колами довіри'],
  hi: ['वापस','पहला ट्रस्ट सर्कल','दूसरा ट्रस्ट सर्कल','ट्रस्ट सर्कल से बाहर'],
  pt: ['Voltar','1º círculo de confiança','2º círculo de confiança','Fora dos círculos'],
  it: ['Indietro','1° cerchio di fiducia','2° cerchio di fiducia','Fuori dalle cerchie'],
  el: ['Πίσω','1ος κύκλος εμπιστοσύνης','2ος κύκλος εμπιστοσύνης','Εκτός κύκλων εμπιστοσύνης'],
  pl: ['Wstecz','1. krąg zaufania','2. krąg zaufania','Poza kręgami zaufania'],
  vi: ['Quay lại','Vòng tin cậy thứ 1','Vòng tin cậy thứ 2','Ngoài vòng tin cậy'],
  th: ['กลับ','วงความเชื่อใจระดับ 1','วงความเชื่อใจระดับ 2','นอกวงความเชื่อใจ'],
  id: ['Kembali','Lingkaran kepercayaan ke-1','Lingkaran kepercayaan ke-2','Di luar lingkaran'],
  ms: ['Kembali','Bulatan kepercayaan ke-1','Bulatan kepercayaan ke-2','Di luar bulatan'],
  fa: ['بازگشت','حلقه اعتماد اول','حلقه اعتماد دوم','خارج از حلقه‌های اعتماد'],
  he: ['חזרה','מעגל אמון 1','מעגל אמון 2','מחוץ למעגלי האמון'],
  bn: ['ফিরে যান','১ম ট্রাস্ট সার্কেল','২য় ট্রাস্ট সার্কেল','ট্রাস্ট সার্কেলের বাইরে'],
  ur: ['واپس','پہلا حلقہ اعتماد','دوسرا حلقہ اعتماد','حلقہ اعتماد سے باہر'],
  nl: ['Terug','1e vertrouwenskring','2e vertrouwenskring','Buiten vertrouwenskringen'],
  sv: ['Tillbaka','1:a förtroendecirkeln','2:a förtroendecirkeln','Utanför cirklarna'],
  no: ['Tilbake','1. tillitssirkel','2. tillitssirkel','Utenfor sirklene'],
  da: ['Tilbage','1. tillidscirkel','2. tillidscirkel','Uden for cirklerne'],
  fi: ['Takaisin','1. luottamuspiiri','2. luottamuspiiri','Luottamuspiirien ulkopuolella'],
  cs: ['Zpět','1. kruh důvěry','2. kruh důvěry','Mimo kruhy důvěry'],
  sk: ['Späť','1. kruh dôvery','2. kruh dôvery','Mimo kruhov dôvery'],
  ro: ['Înapoi','Cercul 1 de încredere','Cercul 2 de încredere','În afara cercurilor'],
  hu: ['Vissza','1. bizalmi kör','2. bizalmi kör','Bizalmi körökön kívül'],
  bg: ['Назад','1-ви кръг на доверие','2-ри кръг на доверие','Извън кръговете'],
  sr: ['Назад','1. круг поверења','2. круг поверења','Ван кругова поверења'],
  hr: ['Natrag','1. krug povjerenja','2. krug povjerenja','Izvan krugova povjerenja'],
  kk: ['Артқа','1-ші сенім шеңбері','2-ші сенім шеңбері','Сенім шеңберінен тыс'],
  uz: ['Orqaga','1-ishonch doirasi','2-ishonch doirasi','Ishonch doirasidan tashqari'],
  sw: ['Rudi','Mduara wa 1 wa uaminifu','Mduara wa 2 wa uaminifu','Nje ya midura ya uaminifu']
};

export function getProfExtT(code) {
  const a = PROF_EXT[code] || PROF_EXT.en;
  return { back: a[0], c1: a[1], c2: a[2], cOut: a[3] };
}

const FEED_TABS = {
  en: 'Blaze', ru: 'Горячее', zh: '热门', 'zh-tw': '熱門', es: 'En llamas',
  de: 'Heiß', fr: 'En feu', ar: 'رائج', ja: '注目', ko: '인기',
  tr: 'Gündem', uk: 'Гаряче', hi: 'चर्चित', pt: 'Em alta', it: 'Caldo',
  el: 'Καυτό', pl: 'Gorące', vi: 'Nổi bật', th: 'มาแรง', id: 'Populer',
  ms: 'Hangat', fa: 'داغ', he: 'חם', bn: 'জনপ্রিয়', ur: 'مقبول',
  nl: 'Populair', sv: 'Hetast', no: 'Hett', da: 'Hot', fi: 'Kuumaa',
  cs: 'Žhavé', sk: 'Horúce', ro: 'Fierbinte', hu: 'Forró', bg: 'Горещо',
  sr: 'Вруће', hr: 'Vruće', kk: 'Қызу', uz: 'Qaynoq', sw: 'Moto'
};

export function getBlazeLabel(code) {
  return FEED_TABS[code] || FEED_TABS.en;
}

const LIVE_TABS = {
  en: 'Live', ru: 'Эфир', zh: '实时', 'zh-tw': '即時', es: 'En vivo',
  de: 'Live', fr: 'En direct', ar: 'مباشر', ja: 'ライブ', ko: '라이브',
  tr: 'Canlı', uk: 'Ефір', hi: 'लाइव', pt: 'Ao vivo', it: 'Dal vivo',
  el: 'Ζωντανά', pl: 'Na żywo', vi: 'Trực tiếp', th: 'สด', id: 'Langsung',
  ms: 'Langsung', fa: 'زنده', he: 'חי', bn: 'লাইভ', ur: 'لائیو',
  nl: 'Live', sv: 'Direkt', no: 'Direkte', da: 'Live', fi: 'Suora',
  cs: 'Živě', sk: 'Naživo', ro: 'Live', hu: 'Élő', bg: 'На живо',
  sr: 'Уживо', hr: 'Uživo', kk: 'Тікелей эфир', uz: 'Jonli', sw: 'Mubashara'
};

export function getLiveLabel(code) {
  return LIVE_TABS[code] || LIVE_TABS.en;
}
