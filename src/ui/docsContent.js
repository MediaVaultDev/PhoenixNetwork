export const DOCS_RU = {
  "tabs": {
    "faq": "FAQ",
    "philosophy": "Философия и защита",
    "legal": "Приватность и право"
  },
  "philosophy": [
    [
      "2.1. Лента без скрытого ранжирования, привилегий и перегрузки",
      "В Phoenix Network нет рекламных аукционов, скрытой сортировки и привилегированных аккаунтов: сеть не решает за вас, что поставить выше, а что спрятать. Любой новичок попадает в общий хронологический эфир на равных, а единственное преимущество здесь даёт живое общение с читателями — интересные посты, диалоги в комментариях и прямые приглашения в 1-й круг (#invite=... или QR-визитка). Лента «Читаю» (ваш 1-й круг) обновляется онлайн в реальном времени, а общий «Эфир» и массовые теги вроде #спорт, #кино или #сми подгружаются порциями по 20–30 записей при прокрутке из скользящего 7–30-дневного окна ретрансляторов — поэтому даже миллионы постов за день не перегружают телефон и браузер."
    ],
    [
      "2.2. Неубиваемость протокола и ретрансляторы без блокчейна",
      "Phoenix Network — открытый криптографический протокол (Zero-Backend) без компании-оператора и центрального сервера. Даже если основной сайт заблокируют или разработчики отойдут от дел, клиент продолжит работать локально, через зеркала IPFS или сеть Tor (.onion). В отличие от блокчейна, ретрансляторам не нужно скачивать и вечно хранить гигабайты чужих записей: каждый узел работает как лёгкий почтовый мост, хранит свежие подписанные пакеты за 7–30 дней и сам код клиента (меньше 1 МБ). Сеть не пропадает при отключении части узлов: при отправке пост уходит сразу на 3 независимых ретранслятора, узлы обмениваются пакетами друг с другом по протоколу Gossip, а читатели хранят ленту своего круга у себя в IndexedDB и могут раздать её заново при подключении к любому новому узлу."
    ],
    [
      "2.3. «Свобода речи — не обязанность слушать» и отказ от платных галочек",
      "Никто не может стереть подписанную запись с устройства автора, но и никто не обязан терпеть в своей ленте спам или угрозы. Вместо глобальных запретов сверху каждый фильтрует эфир сам — через Мьют на 30 дней, личный Блэклист и круги доверия. Платных галочек и собственного токена в сети нет: донаты (Monero, Zcash, Dash) уходят напрямую автору без комиссий протокола."
    ],
    [
      "2.4. Живой эфир по тегам и контекстный PoW без расхода батареи",
      "В общем эфире Live отображаются актуальные публикации и обсуждения по выбранным вами #тегам, а по мере появления подписок — живые ветки ваших кругов доверия. При чтении ленты устройство не тратит батарею на вычисления: проверка подписи и хэша SHA-256 занимает 0,05 мс. Внутри одной ветки спора (Reply-Chain Discount) действует минимальный базовый PoW — можно отправить десятки ответов подряд без задержек, а сложность растёт только при веерном спаме по множеству чужих постов."
    ],
    [
      "2.5. Защита от искусственного нагона аудитории и стаж ключа",
      "Односторонние подписчики попадают в «Читатели», но не в 1-й круг доверия (для него нужна взаимная подписка). Граф в виде «звезды», когда мошенник или недобросовестный субъект нагоняет тысячи пустых подписок в один день, теряет вес при расчёте репутации. Вес голоса в коллективных страйках привязан к стажу ключа: первые 30 дней аккаунт свободно публикует посты и получает донаты, но его страйки работают только локально для него самого; с 30-го по 90-й день вес плавно растёт, а после 90 дней становится полным."
    ],
    [
      "2.6. Умная верификация площадок (phx:#ТЕГ-XXXXXX), однофамильцы и защита от клонов",
      "Привязка внешних площадок добровольна: анонимный автор получает галочку живого участника за реальный стаж (240 активных часов + 120 дней) без раскрытия личности. Имя здесь — просто подпись, поэтому два полных тёзки с одинаковыми именем и фамилией оба спокойно получают галочку по стажу и своим собственным площадкам, а различаются по уникальному #ТЕГу. Чтобы публично подтвердить свой канал или сайт, в Настройках создаётся 16-символьная криптографическая метка phx:#ТЕГ-XXXXXX для соцсетей (уникальный хвост для каждой площадки без раскрытия приватного ключа) либо файл /.well-known/phoenix.json для собственного домена. Для соцсетей частоту автопроверки можно выбрать вручную (Выкл, 30, 60 или 90 дней), чтобы не держать метку в описании профиля постоянно. Спор возникает только при попытке клона занять чужой URL/домен или скопировать профиль автора из 1-го круга: клиент запускает внеочередную сверку крипто-метки, стажа ключа и возраста домена (RDAP), а массовые фермы клонов мгновенно срезает коллективный StrikeBook 1-го круга (PoW x23)."
    ],
    [
      "2.7. 12-часовой защитный таймлок при смене кошельков Reward",
      "При первой настройке кошельков Reward в основном профиле они включаются сразу, но при любой последующей замене адреса срабатывает 12-часовой защитный таймлок — это не даёт злоумышленнику при краже сессии мгновенно подменить реквизиты автора и увести донаты (для одноразовых субадресов в режиме «Мираж» таймлок не применяется)."
    ],
    [
      "2.8. Иммунитет международных СМИ старше 18 лет от массовых страйков",
      "У подтверждённых международных СМИ, чей официальный домен привязан криптографической подписью и имеет возраст более 18 лет, кнопка «Страйк на профиль» отозвана — это защищает независимые редакции от координированных политических атак и бригадинга."
    ],
    [
      "2.9. Автоматическое сжигание неактивных аккаунтов через 90 дней и защита автора-оригинала",
      "Чтобы сеть не накапливала заброшенные аккаунты и бесхозные данные, в систему вшит единый таймер: если от ключа профиля за 90 дней не появилось ни одной новой подписи, аккаунт автоматически сжигается. Локальный кэш перезаписывается нулями, индексы профиля на ретрансляторах очищаются, старый ключ теряет связь с внешними площадками, а архив прежних действий не сохраняется. При этом система защищает автора-оригинала: если человек вынужденно отсутствовал в сети (например, политический заключённый), после освобождения он может создать новый аккаунт с новым ключом и заново подтвердить его через свои прежние официальные домены и каналы — он снова получит отметку подлинности, а у возможных клонов она отзовётся. Архив прежнего аккаунта при этом не восстанавливается."
    ],
    [
      "2.10. Личные Закладки вместо вечных серверов",
      "Ретрансляторы держат общий эфир только в скользящем окне 7–30 дней и не превращаются в вечные базы чужих архивов. Всё, что вы хотите сберечь надолго, фиксируется локально на вашем устройстве в личных Закладках (IndexedDB) и при необходимости выгружается в зашифрованный снимок .phx."
    ],
    [
      "2.11. Трёхуровневая защита ЛС и метаданных (NIP-44 v2 + NIP-59 + BlindRing v1.0)",
      "Помимо сквозного шифрования содержимого (NIP-44 v2 с выравниванием размера бакетов) и герметичной обёртки метаданных отправителя (NIP-59 Gift Wrap), Phoenix Network использует открытый транспортный протокол BlindRing v1.0 (принцип криптографического «Испорченного телефона»). Приватный конверт расщепляется над полем Галуа GF(2^8) на 10 независимых осколков (порог сборки 6 из 10) и сопровождается 10 неотличимыми фантомными вспышками. Промежуточные ретрансляторы и активные узлы вслепую накладывают потоковые маски искажения на каждом прыжке, не зная ни отправителя, ни получателя. Запросы на установку прямого P2P-соединения (p2p_signal) также проходят через слепое кольцо BlindRing, скрывая сам факт связи."
    ]
  ],
  "legal": [
    [
      "3.1. Статус открытого протокола",
      "Phoenix Network — открытый программный протокол (Zero-Backend) без компании-оператора, центрального сервера и платных тарифов. Поскольку центрального оператора здесь нет, клиент распространяется по принципу «как есть» (AS IS), поэтому коммерческая публичная оферта и центральная модерация здесь неприменимы."
    ],
    [
      "3.2. Сквозное шифрование ЛС (E2EE), единое время UTC и отказ от Push-серверов Apple и Google",
      "Протокол не собирает имена, телефоны, почту или документы. Ключи создаются только в оперативной памяти устройства, а все личные сообщения, двустороннее удаление (с заменой текста на прочерк —) и очистка переписки шифруются алгоритмом ECDH P-256 + AES-256-GCM ещё до отправки на ретранслятор — узел видит только зашифрованный конверт. В постах и переписке работает единое сетевое время UTC без обращения к часовому поясу устройства и без квитанций «прочитано», чтобы не раскрывать вашу геолокацию и график активности. Фоновые push-серверы Apple (APNs) и Google (FCM) отключены намеренно, а сам клиент можно собрать в один автономный файл меньше 1 МБ с проверкой хэша SHA-256 для запуска локально с диска или флешки."
    ],
    [
      "3.3. Предупреждение о деанонимизации при верификации площадок",
      "По умолчанию ваш #ТЕГ не связан с личностью. Но если вы сами привязываете к профилю сайт, YouTube, Telegram или другую площадку, вы публично и необратимо связываете этот #ТЕГ с владельцем ресурса. Для анонимных записей держите отдельный ключ или пишите в режиме «Мираж» (#••••)."
    ],
    [
      "3.4. Резервный файл .phx и ответственность за ключи",
      "Если потерять и 12 секретных слов, и PIN-код, восстановить доступ невозможно — сбросить ключ некому. Перенести подписки, Блэклист, настройки и переписки на другое устройство можно вручную через файл .phx, зашифрованный вашим паролем (AES-256-GCM + PBKDF2) без облака; по умолчанию 12 слов в этот файл не попадают, а список сожжённых субадресов Monero при импорте объединяется с текущим. За содержание своих публикаций каждый участник отвечает самостоятельно в рамках закона своей страны."
    ],
    [
      "3.5. Границы защиты (Модель угроз)",
      "Криптография протокола защищает от удаления постов третьими лицами, подделки авторства, слежки за просмотрами и лайками, блокировки прямых переводов (XMR, ZEC, DASH) и массовых атак ботов. Но ни один браузерный клиент не спасёт от вирусов и кейлоггеров на заражённом компьютере, подглядывания за экраном, утечки IP без Tor Browser или VPN, а также от случайной публикации фото и документов, по которым можно узнать автора."
    ]
  ]
};
export const DOCS_EN = {
  "tabs": {
    "faq": "FAQ",
    "philosophy": "Philosophy & Defense",
    "legal": "Privacy & Legal"
  },
  "philosophy": [
    [
      "2.1. Feed Without Hidden Ranking, Privileges, or Overload",
      "Phoenix Network has no ad auctions, hidden post sorting, or privileged accounts: the network never decides what goes on top or gets buried. Every newcomer enters the chronological Live feed on equal footing, and growth comes solely from genuine audience interaction—engaging posts, thoughtful replies, and direct 1st-circle invites (#invite=... or QR card). Your Following feed updates live in real time, while global Live and high-volume tags like #sport, #cinema, or #media load in batches of 20–30 items as you scroll from the rolling 7–30 day relay window—so even millions of posts per day never overload your device."
    ],
    [
      "2.2. Protocol Resilience & Non-Blockchain Relays",
      "Phoenix Network is an open cryptographic protocol (Zero-Backend) with no corporate operator or central server. Even if the main domain is blocked or developers step away, the client runs locally, via IPFS mirrors, or over Tor (.onion). Unlike a blockchain, relays do not download or permanently store gigabytes of everyone's history: each node acts as a lightweight courier caching signed packets over a rolling 7–30 day window plus the static client bundle (< 1 MB). The network survives node outages via 3-relay broadcast, peer-to-peer Gossip sync, and local IndexedDB caching on reader devices."
    ],
    [
      "2.3. 'Freedom of Speech Is Not an Obligation to Listen' & Zero Paid Badges",
      "Nobody can erase a signed post from an author's device, yet nobody is forced to endure spam or threats. Instead of top-down bans, each user filters their own feed via 30-day Mute, personal Blacklist, and trust circles. There are no paid checkmarks or native tokens—donations (Monero, Zcash, Dash) move peer-to-peer with zero protocol fees."
    ],
    [
      "2.4. Live Feed by Tags & Contextual PoW Without Battery Drain",
      "Live displays timely posts and discussions across your chosen #tags, and as you follow people, active threads from your trust circles. Reading consumes zero PoW battery (SHA-256 verification takes 0.05 ms). Replies within an active debate thread (Reply-Chain Discount) use minimal base PoW—you can send dozens of replies in a row without lag, while difficulty rises only on mass fan-out spam across many unrelated posts."
    ],
    [
      "2.5. Protection Against Artificial Audience Flooding & Key Tenure",
      "One-way followers join 'Followers' but never the mutual 1st trust circle. Star-shaped follower graphs created by bad actors or scammers to simulate mass backing are discounted in reputation scoring. Strike weight scales with key tenure: for the first 30 days an account posts and receives donations freely while its strikes apply only locally; weight ramps from days 30 to 90 and reaches full strength after 90 days."
    ],
    [
      "2.6. Smart Platform Verification (phx:#TAG-XXXXXX), Namesakes & Clone Defense",
      "Linking external platforms is optional: anonymous creators earn a live-participant badge through real tenure (240 active hours + 120 days) without revealing their identity. Display names are free labels, so two people sharing the exact same first and last name can both earn badges via tenure and their own channels, distinguished by their unique #TAG. To link a channel or site, Settings generates a 16-character cryptographic tag phx:#TAG-XXXXXX for social platforms (a unique hash suffix per platform without exposing your private key) or a /.well-known/phoenix.json file for your own domain. Social recheck intervals can be set manually (Off, 30, 60, or 90 days) so you do not have to keep the tag in your bio permanently. Disputes trigger only if a clone claims an already-taken URL/domain or mimics a 1st-circle creator: the client runs an immediate proof check alongside key tenure and domain age (RDAP), while clone farms are neutralized by 1st-circle StrikeBook consensus (PoW x23)."
    ],
    [
      "2.7. 12-Hour Security Timelock on Reward Wallet Updates",
      "Initial Reward wallet setup activates immediately, while any subsequent address change triggers a 12-hour security timelock so an attacker with a stolen session cannot silently swap creator payout addresses (disposable subaddresses in Mirage mode require no timelock)."
    ],
    [
      "2.8. Immunity for Verified International Media > 18 Years Against Coordinated Strikes",
      "Verified international media outlets whose official domain is cryptographically linked and older than 18 years have the profile-strike button revoked, shielding independent newsrooms from coordinated brigading."
    ],
    [
      "2.9. Automatic Burning of Inactive Accounts After 90 Days & Original Author Protection",
      "To prevent abandoned accounts and orphaned data from accumulating, the system enforces a built-in timer: if a profile key produces zero new signatures for 90 days, the account is automatically burned. Local cache is overwritten with zeros, relay profile indexes are purged, external platform bindings expire, and past activity archives are not retained. Original creators remain protected: if someone was forced offline (such as a political prisoner), upon release they can create a new account with a new key and re-verify it via their existing official domains and channels—restoring their verified badge and revoking any impersonators. Previous archives are not restored."
    ],
    [
      "2.10. Personal Bookmarks Instead of Permanent Servers",
      "Relays hold the public stream only in a rolling 7–30 day window and never become permanent archives of user history. Everything you want to keep long-term is stored locally on your device in personal Bookmarks (IndexedDB) and can be exported in your encrypted .phx backup."
    ],
    [
      "2.11. Three-Layer DM & Metadata Protection (NIP-44 v2 + NIP-59 + BlindRing v1.0)",
      "Alongside end-to-end payload encryption (NIP-44 v2 with bucket padding) and sender metadata sealing (NIP-59 Gift Wrap), Phoenix Network integrates the open BlindRing v1.0 transport protocol (cryptographic Broken Phone routing). Private envelopes are split over GF(2^8) into 10 shards (6-of-10 reconstruction threshold) alongside 10 indistinguishable decoy chaff flares. Intermediate relays and online nodes blindly apply XOR stream masks at every hop without knowing sender, recipient, or contents. Direct P2P session handshakes (p2p_signal) traverse the blind ring before switching to direct encrypted WebRTC."
    ]
  ],
  "legal": [
    [
      "3.1. Open Protocol Status",
      "Phoenix Network is an open software protocol (Zero-Backend) with no corporate operator, central server, or paid tiers. Distributed 'AS IS', commercial public offers and centralized moderation do not apply."
    ],
    [
      "3.2. End-to-End Encrypted DMs (E2EE), Unified UTC Time & Zero Apple/Google Push Servers",
      "The protocol never collects names, phone numbers, emails, or IDs. Keys live strictly in device RAM, and all direct messages, bilateral deletions (replaced with an em-dash —), and chat clearances are encrypted with ECDH P-256 + AES-256-GCM before reaching any relay—nodes see only an opaque ciphertext envelope. Posts and chats use unified UTC network time without reading your device timezone and without read receipts, preventing leaks of your location or daily routine. Apple (APNs) and Google (FCM) push servers are intentionally omitted, and the entire client builds into a single self-contained file under 1 MB with SHA-256 verification for offline local or USB execution."
    ],
    [
      "3.3. De-Anonymization Warning Upon Platform Verification",
      "By default, your #TAG is unlinked from real-world identity. Linking a website, YouTube, Telegram, or other platform publicly and irreversibly associates that #TAG with the resource owner. Keep a separate key or use Mirage mode (#••••) for anonymous posts."
    ],
    [
      "3.4. Encrypted Backup File (.phx) & Key Responsibility",
      "Losing both your 12 secret words and PIN makes recovery impossible—nobody can reset keys. Subscriptions, Blacklist, settings, and chats can be migrated manually via a passphrase-encrypted .phx file (AES-256-GCM + PBKDF2) without cloud servers; by default the 12 words are excluded, and burned Monero subaddresses merge by union upon import. Each participant is solely responsible for content under applicable local laws."
    ],
    [
      "3.5. Protection Boundaries (Threat Model)",
      "Protocol cryptography protects against third-party post deletion, authorship forgery, view/like tracking, censorship of direct donations (XMR, ZEC, DASH), and automated bot attacks. No browser client can protect against malware/keyloggers on an infected device, shoulder-surfing, IP leaks without Tor Browser or VPN, or voluntary self-doxxing via identifiable photos or documents."
    ]
  ]
};
