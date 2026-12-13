// ==UserScript==
// @name         CustomLogs — Rodina RP
// @namespace    customlogs.rodina
// @version      5.7.0
// @description  Пробив, Вирты, баны по датам, логирование, администрация по серверам и профиль
// @match        https://rodina.logsparser.info/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      forum.rodina-rp.com
// @connect      ipwho.is
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/customkaa/customlogs/main/customlogs.user.js
// @downloadURL  https://raw.githubusercontent.com/customkaa/customlogs/main/customlogs.user.js
// ==/UserScript==

(function () {
  'use strict';

  if (GM_getValue('cl_deleted', false)) return;

  /* =========================================================
     НАСТРОЙКИ
     ========================================================= */
  const VERSION = 'v5.8.0';
  const VERSION_NUM = '5.8.0';
  const UPDATE_URL = 'https://raw.githubusercontent.com/customkaa/customlogs/main/customlogs.user.js';
  const FORUM_URL = 'https://forum.rodina-rp.com/threads/1144/post-6319999';
  const OWNER_NICK = 'without_custom';
  const OWNER_PASS = '124578';

  const IDLE_MS = 7 * 60 * 1000;
  const UPD_CHECK_MS = 30 * 60 * 1000;
  const UPD_BLOCK_MS = 24 * 60 * 60 * 1000;   // через 24 часа после выхода версии скрипт не работает
  const STREAK_RESET_DAYS = 7;
  const STREAK_PROTECT = 200;
  const ROW_CAP = 500000;
  const MAX_RENDER = 3000;
  const JOBS_CAP = 30;
  const SAVE_EVERY = 5;
  const DAY_MS = 86400000;
  const POPUP_MS = 15000;
  const WARN_MS = 3000;
  const FILE_CD_MS = 5000;
  const MAX_UPLOAD_MB = 20;
  const CD_MIN = 0.5, CD_MAX = 60, CD_DEF = 5;
  const QUOTE_MS = 2 * 60 * 1000;
  const WAIT_MS = 5 * 60 * 1000;               // ошибка сайта (409/429/503): ждём 5 минут
  const MAX_WAITS = 6;

  const WARN_TEXT = 'Скрипт — неофициальное дополнение к сайту логов. Автор скрипта не несёт ответственности за последствия его использования. Не злоупотребляй массовыми запросами, соблюдай правила сервера и не передавай свой аккаунт посторонним.';
  const WELCOME_TXT = 'Буду стараться и дальше улучшать скрипт, спасибо что выбрали наш продукт.\nС уважением, Разработчик CustomLogs!';

  /* ---------- Фразы персонажа ---------- */
  const PHRASE = {
    ready: 'Охаешечки, твои файлики готовы 🤍',
    busy: 'Еще думаю.... ⏳',
    error: 'ой, что то не так, меня поставили на колени',
    streak: 'Хозяин, ваш огонек стал другим, проверьте',
  };
  const QUOTES = [
    ['Пока есть цель, дорога никогда не бывает слишком длинной.', 'Макима'],
    ['Сомневаешься — значит, ещё не выбрал, ради чего идти дальше.', 'Айзен'],
    ['Если боишься тьмы, то никогда не увидишь, что за ней.', 'Канеки'],
    ['Силу даёт не оружие, а то, ради кого ты готов стоять до конца.', 'Ребекка'],
    ['Каждый проигрыш — это просто пауза перед следующей попыткой.', 'Макима'],
    ['Не отводи взгляд: именно там, где страшно, и спрятан ответ.', 'Канеки'],
    ['Мир не ждёт, пока ты будешь готов. Начни — и готовность придёт.', 'Айзен'],
    ['Тот, кто сражается, может проиграть. Тот, кто не сражается, уже проиграл.', 'Ребекка'],
  ];

  /* ---------- Персонажи ----------
     fx — анимация меню: Айзен — сакура, Канеки — звёздочки, остальные без анимации */
  const CHARS = [
    { id: 'makima', name: 'Макима', short: 'Макима', img: 'https://i.imgur.com/TOxkAtu.png', bg: '#7f1d1d',
      theme: { accent: '#7f1d1d', panel: '#000000', hover: '#7f1d1d' }, fx: 'off' },
    { id: 'aizen', name: 'Айзен Соскэ', short: 'Айзен', img: 'https://i.imgur.com/IrDzzcC.png', bg: '#f9a8d4',
      theme: { accent: '#f472b6', panel: '#000000', hover: '#f472b6' }, fx: 'sakura' },
    { id: 'kaneki', name: 'Кен Канеки', short: 'Канеки', img: 'https://i.imgur.com/3PNi6gP.png', bg: '#7f1d1d',
      theme: { accent: '#ef4444', panel: '#000000', hover: '#ef4444' }, fx: 'stars' },
    { id: 'rebecca', name: 'Ребекка', short: 'Ребекка', img: 'https://usmall.ru/image/1598/08/10/231b6625d9e394c744dc67e03221551d.png', bg: '#166534',
      theme: { accent: { g: true, c1: '#166534', c2: '#4ade80' }, panel: '#052e16', hover: '#4ade80' }, fx: 'off' },
  ];

  /* ---------- Администрация (пост с форума, по уровням) ----------
     Используется для подсветки админов в результатах проверок.
     [ник, короткое имя, должность] */
  const ADMIN_STAFF = [
    { title: 'Руководство сервера', people: [
      ['Iya_Greys', 'Greys', 'ГА'],
      ['Britney_Spears', 'Britney', 'Заместитель ГА'],
      ['Sofia_Kudriavkina', 'Kudriavkina', 'Куратор'],
      ['Young_Nakamura', 'Nakamura', 'Тех. Куратор'],
      ['Without_Custom', 'Custom', 'Куратор'],
    ] },
    { title: 'Администраторы 4-го уровня', people: [
      ['Kent_Dairo', 'Dairo', 'ГС НО/Спёрсы/Гл.Шортсмейкер'],
      ['Artem_Dantis', 'Dantis', 'ГС ГОСС | ЗГС Event Отдела'],
      ['Dima_Kostrov', 'Kostrov', 'Слеж. за хелперами/Тех.адм./ЗГС Слетов'],
      ['Dmitry_Limonov', 'Limonov', 'След. ГОС/Гл.ред.группы ВК'],
      ['Adam_Kingsman', 'adam', 'Администратор'],
      ['Kseniya_Shelby', 'Shelby', 'ГС ЦА | Event'],
    ] },
    { title: 'Администраторы 3-го уровня', people: [
      ['Amadeus_Mozart', 'A.Mozart', 'ГС Мафия'],
      ['Denis_Jent', 'Jent', 'ГС СС'],
      ['Leonid_Kuznetsov', 'Kuznetsov', 'ЗГС СС'],
      ['Maksim_Lipach', 'Lipach', 'Следящий ЦА'],
      ['Nikita_Bears', 'Bears', 'Ст. Модератор'],
      ['Ekaterina_Nikishina', 'Nikishina', 'Мл. Администратор'],
      ['Joym_Pull', 'Pull', 'Мл.Администратор'],
    ] },
    { title: 'Администраторы 2-го уровня', people: [
      ['Danzik_Avrorov', 'Danzik', 'Хелпер'],
      ['Alan_Verstappen', 'Verstappen', 'Хелпер'],
      ['Richard_Limonov', 'Richard', 'Помощник СС'],
      ['Ulyana_Zakharova', 'Zakharova', 'Хелпер'],
      ['Artemio_Armstrong', 'Артемио', 'Хелпер'],
      ['Murga_Moore', 'Moore', 'Хелпер'],
      ['Volker_Frolov', 'Frolov', 'Хелпер'],
    ] },
    { title: 'Администраторы 1-го уровня', people: [
      ['Ohaksu_Lakshert', 'Lakshert', 'Хелпер'],
    ] },
  ];

  /* ---------- Администрация по серверам (вкладка «Администрация») ----------
     Заполняется так: groups: [{ title: 'Куратор', people: [['Ник_Фамилия', 'Короткое', 'Должность'], ...] }]
     title группы — это должность; цвет группы берётся по ней, а если у человека должность
     записана нестандартно, он окрашивается цветом своей группы. */
  const ADMIN_SERVERS = [
    { id: '501', title: 'Центральный', groups: [] },
    { id: '502', title: 'Южный', groups: [] },
    { id: '503', title: 'Северный', groups: [] },
    { id: '504', title: 'Восточный', groups: [] },
    { id: '505', title: 'Западный', groups: [] },
    { id: '506', title: 'Приморский', groups: [] },
    { id: '507', title: 'Федеральный', groups: [] },
    { id: '601', title: 'Москва', groups: [] },
    { id: '602', title: 'Санкт-Петербург', groups: [] },
  ];
  const ADMIN_FORUM_POSTS = [
    { id: '501', postId: '1144', url: 'https://forum.rodina-rp.com/threads/1144/' },
    { id: '502', postId: '232756', url: 'https://forum.rodina-rp.com/threads/1144/post-232756' },
    { id: '503', postId: '327643', url: 'https://forum.rodina-rp.com/threads/1144/post-327643' },
    { id: '504', postId: '525255', url: 'https://forum.rodina-rp.com/threads/1144/post-525255' },
    { id: '505', postId: '3059312', url: 'https://forum.rodina-rp.com/threads/1144/post-3059312' },
    { id: '506', postId: '4065528', url: 'https://forum.rodina-rp.com/threads/1144/post-4065528' },
    { id: '507', postId: '4495532', url: 'https://forum.rodina-rp.com/threads/1144/post-4495532' },
    { id: '601', postId: '5652704', url: 'https://forum.rodina-rp.com/threads/1144/post-5652704' },
    { id: '602', postId: '6319999', url: 'https://forum.rodina-rp.com/threads/1144/post-6319999' },
  ];
  // Цвета должностей в списке администрации
  const POS_COL = {
    'главный администратор': '#228B22', 'га': '#228B22',
    'заместитель га': '#7CFC00', 'зам. га': '#7CFC00', 'зга': '#7CFC00',
    'куратор': '#8A2BE2',
    'администратор': '#4169E1',
    'мл. администратор': '#FFD700', 'мл.администратор': '#FFD700', 'младший администратор': '#FFD700',
    'хелпер': '#87CEFA',
  };
  const posColor = p => POS_COL[String(p || '').toLowerCase().replace(/\s+/g, ' ').trim()] || '';

  /* ---------- Списки ---------- */
  const TIERS = [
    { d: 0, c: '#6b7280', id: 'dim', name: 'огонёк ещё не набран' },
    { d: 10, c: '#9ca3af', id: 'grey', name: 'серый' },
    { d: 25, c: '#3b82f6', id: 'blue', name: 'синий' },
    { d: 50, c: '#22c55e', id: 'green', name: 'зелёный' },
    { d: 100, c: '#facc15', id: 'yellow', name: 'жёлтый' },
    { d: 200, c: '#ef4444', id: 'red', name: 'красный' },
    { d: 365, c: '#ef4444', id: 'grad', name: 'разноцветный' },
  ];
  const SELF_POSITIONS = ['Администратор', 'Куратор'];
  const POS_VER = 2;
  const ROLE_COLOR = {
    'Разработчик': ['#FF0000', '#8B0000'],
    'Главный Администратор': ['#228B22', '#008000'],
    'Заместитель ГА': ['#7CFC00', '#ADFF2F'],
    'Куратор': ['#8A2BE2', '#9370DB'],
    'Администратор': ['#4169E1', '#6495ED'],
    'Пользователь': ['#9ca3af', '#6b7280'],
  };
  const filtersFor = role => ['probiv', 'virt', 'bans'];
  const LIMITS = [100, 500, 1000];
  const PER_OPTIONS = [100, 200, 500, 1000];
  const SERVERS = [
    ['501', 'Центральный'], ['502', 'Южный'], ['503', 'Северный'], ['504', 'Восточный'],
    ['505', 'Западный'], ['506', 'Приморский'], ['507', 'Федеральный'],
    ['601', 'Москва (Mobile)'], ['602', 'Санкт-Петербург (Mobile)'],
  ];
  const PALETTE = [
    ['Черный', '#000000'], ['Белый', '#ffffff'], ['Красный', '#ef4444'],
    ['Темно-синий', '#1e3a8a'], ['Розовый', '#ec4899'], ['Фиолетовый', '#8b5cf6'],
  ];
  const DEF_THEME = {
    accent: { g: false, c1: '#000000', c2: '#3b82f6' },
    panel: { g: false, c1: '#ffffff', c2: '#e5e7eb' },
    hover: { g: false, c1: '#000000', c2: '#ec4899' },
  };
  const STOCK_THEME = {
    accent: { g: false, c1: '#ffffff', c2: '#ffffff' },
    panel: { g: false, c1: '#000000', c2: '#000000' },
    hover: { g: false, c1: '#ffffff', c2: '#ffffff' },
  };
  const THEME_LABELS = { accent: 'Цвет менюшки', panel: 'Фон менюшки', hover: 'Наведение' };
  const FX_TYPES = [
    ['off', 'Выкл', ''], ['bow', 'Бантики', '🎀'], ['bolt', 'Молнии', '⚡'],
    ['snow', 'Снежинки', '❄️'], ['bat', 'Летучие мыши', '🦇'], ['sakura', 'Сакура', '🌸'],
    ['stars', 'Звёздочки', '✦'],
  ];
  const FX_EMOJI = { bow: '🎀', bolt: '⚡', snow: '❄️', bat: '🦇', sakura: '🌸' };
  const FX_COLORS = [
    ['auto', 'Авто (под фон)'], ['#ffffff', 'Белый'], ['#000000', 'Чёрный'], ['#9ca3af', 'Серый'],
    ['#ef4444', 'Красный'], ['#3b82f6', 'Синий'], ['#8b5cf6', 'Фиолетовый'], ['#ec4899', 'Розовый'],
    ['#facc15', 'Жёлтый'], ['#22c55e', 'Зелёный'],
  ];
  const PMODES = {
    nick: { label: 'Ник игрока' },
    kw: { label: 'Ключевые слова' },
    type: { label: 'Тип запроса' },
  };
  const MECH_FIELDS = [
    ['auto', 'Продажа авто'], ['biz', 'Продажа бизнеса'], ['acc', 'Продажа аксессуара'],
    ['trans', 'Перевод'], ['lvl', 'Уровень игрока'],
  ];
  const MSG_ID = { probiv: '#cl-msg-p', mech: '#cl-msg-m', virt: '#cl-msg-v', bans: '#cl-msg-b' };
  const KIND_TITLE = { virt: 'Вирты', probiv: 'Пробив', mech: 'Махинации', bans: 'Баны' };
  const BRANDS = ['Tesla', 'Ferrari', 'Porsche', 'Mitsubishi', 'BMW', 'Mercedes', 'Lada', 'Kia', 'Toyota', 'Nissan',
    'Mazda', 'Hyundai', 'Audi', 'IVECO', 'ВАЗ', 'ГАЗ', 'УАЗ', 'Ford', 'Honda', 'Volkswagen', 'Skoda', 'Lexus',
    'Chevrolet', 'Jeep', 'Subaru', 'Renault', 'Peugeot', 'Opel', 'Volvo', 'Land Rover', 'Jaguar', 'Mini'];

  const TRANSFER_RE = /(передал|перевел|отправил|перевод)/i;
  const SALE_RE = /(продал|продажа|продажу)/i;
  const CAR_RE = new RegExp(`(т\\/с|транспорт|автомоб|машин|\\bавто\\b|${BRANDS.map(b => b.replace(/ /g, '\\s')).join('|')})`, 'i');
  const BIZ_RE = /бизнес/i;
  const ACC_RE = /аксесс/i;
  const EARN_RE = /(получил|заработал|выручк|продал|доход|выигрыш)/i;
  const SPEND_RE = /(потратил|оплатил|заплатил|штраф|купил|отдал|передал|перевел)/i;
  const IP_RE = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
  const MONEY_TXT_RE = /\d(?:[\d ,]*\d)?\s*(?:руб\.?|денег|AZ[\s-]?Coins?|AZ\b|\$)/gi;

  /* ---------- История версий ---------- */
  const CHANGELOG = [
    { version: '5.8.0', date: '11.12.2026', global: true, items: [
      { type: 'Исправлено', text: 'Администрация загружается раздельно по девяти серверным постам форума' },
      { type: 'Удалено', text: 'Махинатор убран из меню поиска и логирования' },
      { type: 'Добавлено', text: 'Поиск банов за выбранную дату с отметкой и подсказкой по бану' },
      { type: 'Добавлено', text: 'Аватар профиля используется как кнопка запуска; без аватара показывается первая буква ника' },
      { type: 'Добавлено', text: 'Быстрые переключатели скрытия IP, денег и даты рядом с кнопкой применения' },
      { type: 'Добавлено', text: 'Поиск общих IP у аккаунтов и примерное расстояние между геолокациями IP' },
      { type: 'Изменено', text: 'Упрощены переходы и внешний вид интерфейса; кнопки остановки выровнены по центру' },
    ] },
    { version: '5.7.0', date: '01.11.2026', global: true, items: [
      { type: 'Добавлено', text: 'Администрация разделена по серверам: 9 раскрывающихся списков, список по центру' },
      { type: 'Добавлено', text: 'Сердечко рядом с ником администратора с женским ником' },
      { type: 'Изменено', text: 'В списке администрации цветом выделена должность, а не ник' },
      { type: 'Изменено', text: 'Цвета должностей: ГА, зам. ГА, куратор, администратор, мл. администратор, хелпер; нестандартная должность берёт цвет своей группы' },
      { type: 'Изменено', text: 'Вкладка «Администрация» перемещена под «Главная»' },
      { type: 'Изменено', text: 'Персонаж на кнопке запуска больше не качается вверх-вниз' },
      { type: 'Исправлено', text: 'Ошибка запуска: лишняя переменная в конце скрипта прерывала инициализацию' },
    ] },
    { version: '5.6.0', date: '15.10.2026', global: true, items: [
      { type: 'Добавлено', text: 'Вкладка «Администрация» со списком по уровням и кнопкой обновления' },
      { type: 'Изменено', text: 'Админы подсвечиваются в результатах красным' },
      { type: 'Изменено', text: 'Деньги: получено зелёным, потрачено красным; марка и модель машины жёлтым' },
      { type: 'Изменено', text: 'ID скина и машины окрашены одинаково, без подсветки обычных цифр' },
      { type: 'Исправлено', text: 'Скрытие денег больше не прячет суммы в результатах проверки' },
      { type: 'Добавлено', text: 'Копирование строк ЛКМ: в пробиве, махинаторе и логах, без IP' },
      { type: 'Изменено', text: 'Махинатор по ключевым словам ищет похожие слова во всей строке' },
      { type: 'Исправлено', text: 'Проверка продолжается после ошибок сайта: ждёт 5 минут и продолжает' },
      { type: 'Изменено', text: 'Скрипт без обновления 24 часов перестаёт работать' },
      { type: 'Изменено', text: 'Фразы персонажа и цитаты каждые 2 минуты' },
    ] },
    { version: '5.5.0', date: '14.10.2026', items: [
      { type: 'Изменено', text: 'Фон меню блокирует цвета менюшки; стоковый вид' },
    ] },
  ];

  const KEY = {
    btnPos: 'cl_btn_pos', panelPos: 'cl_panel_pos', panelSize: 'cl_panel_size',
    menuBg: 'cl_menu_bg', menuBgPrev: 'cl_menu_bg_prev',
    bgUrl: 'cl_bg_url', bgPrev: 'cl_bg_prev', banner: 'cl_banner', blur: 'cl_blur',
    theme: 'cl_theme', ipHide: 'cl_ip_hide', dateHide: 'cl_date_hide', moneyHide: 'cl_money_hide',
    limit: 'cl_limit', limitOn: 'cl_limit_on', accounts: 'cl_accounts', session: 'cl_session',
    streak: 'cl_streak', tierSeen: 'cl_tier_seen', updRemote: 'cl_upd_remote', outdated: 'cl_outdated',
    autoUpd: 'cl_auto_upd', autoTried: 'cl_auto_tried', lastSeen: 'cl_last_seen',
    perReq: 'cl_per_req', cd: 'cl_cd', cdVer: 'cl_cd_ver',
    saveLogs: 'cl_save_logs', saveFile: 'cl_save_file', allowDl: 'cl_allow_dl',
    fx: 'cl_fx', jobs: 'cl_jobs', mechF: 'cl_mech_f', adminCache: 'cl_admin_cache', adminServers: 'cl_admin_servers',
    posVer: 'cl_pos_ver', ownerInit: 'cl_owner_init', roleFix: 'cl_role_fix',
    char: 'cl_char', charTheme: 'cl_char_theme', btnScale: 'cl_btn_scale', warnOff: 'cl_warn_off',
  };
  const DEF = {
    btnPos: null, panelPos: null, panelSize: null,
    menuBg: '', menuBgPrev: '', bgUrl: '', bgPrev: '', banner: '', blur: 0,
    theme: {}, ipHide: true, dateHide: false, moneyHide: false,
    limit: 100, limitOn: false, accounts: {}, session: null,
    streak: { last: '', days: 0 }, tierSeen: '', updRemote: '', outdated: null,
    autoUpd: true, autoTried: '', lastSeen: '',
    perReq: 1000, cd: CD_DEF, cdVer: 0,
    saveLogs: false, saveFile: false, allowDl: false,
    fx: { type: 'snow', count: 10, speed: 10, color: 'auto', size: 100 },
    jobs: [], adminCache: null, adminServers: {},
    mechF: { brand: '', accName: '', type: '', auto: [0, 0], biz: [0, 0], acc: [0, 0], trans: [0, 0], lvl: [0, 0] },
    posVer: 0, ownerInit: 0, roleFix: 0, char: 'makima', charTheme: true, btnScale: 1, warnOff: false,
  };

  /* =========================================================
     СТИЛИ
     ========================================================= */
  const CSS = `
  :host{--cl-accent:#000;--cl-accent-fill:#000;--cl-title-fill:#000;--cl-panel:#fff;--cl-panel-fill:#fff;
    --cl-hover:#000;--cl-hover-soft:rgba(0,0,0,.13);--cl-text:#14121c;--cl-muted:#5b5670;--cl-head:#0b0a12;
    --cl-field-bg:rgba(0,0,0,.05);--cl-field-text:#14121c;--cl-on-accent:#fff;
    --cl-ok:#22c55e;--cl-off:#ef4444;--cl-warn:#f59e0b;--cl-ease:cubic-bezier(.16,1,.3,1);--cl-fxc:#000;--cl-star:#fff;
    font-family:'Nunito','Segoe UI',system-ui,sans-serif;font-size:15px;line-height:1.55;letter-spacing:.2px}
  button,input,select,textarea{font:inherit;color:inherit}
  *{box-sizing:border-box}
  @keyframes clLoop{0%{background-position:0% 50%}100%{background-position:100% 50%}}
  @keyframes clPane{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @keyframes clPulseOk{0%,100%{box-shadow:0 0 0 0 rgba(34,197,94,.55)}50%{box-shadow:0 0 0 7px rgba(34,197,94,0)}}
  @keyframes clPulseOff{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,.55)}50%{box-shadow:0 0 0 7px rgba(239,68,68,0)}}
  @keyframes clPulseWarn{0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,.6)}50%{box-shadow:0 0 0 7px rgba(245,158,11,0)}}
  @keyframes clZ{0%{opacity:0;transform:translate(0,0) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translate(14px,-24px) scale(1)}}
  @keyframes clFl1{0%,100%{transform:scale(1,1) skewX(0)}30%{transform:scale(.94,1.08) skewX(-3deg)}60%{transform:scale(1.04,.96) skewX(3deg)}}
  @keyframes clFl2{0%,100%{transform:scale(1,1)}40%{transform:scale(.9,1.12)}70%{transform:scale(1.06,.94)}}
  @keyframes clFl3{0%,100%{transform:scale(1,1);opacity:1}50%{transform:scale(.8,1.2);opacity:.8}}
  @keyframes clFlick{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
  @keyframes clHue{from{filter:hue-rotate(0deg)}to{filter:hue-rotate(360deg)}}
  @keyframes clBar{from{width:0}to{width:100%}}
  @keyframes clFallFx{from{transform:translateY(0) rotate(0deg)}to{transform:translateY(780px) rotate(200deg)}}
  @keyframes clCometRun{0%{transform:translate3d(0,-60px,0);opacity:0}4%{opacity:1}24%{opacity:0;transform:translate3d(0,320px,0)}100%{opacity:0;transform:translate3d(0,320px,0)}}
  @keyframes clTwinkle{0%,88%,100%{opacity:.35;transform:scale(1)}92%{opacity:1;transform:scale(1.8)}96%{opacity:.6;transform:scale(1.2)}}
  @keyframes clPop{0%,100%{transform:scale(1)}50%{transform:scale(1.22)}}
  @keyframes clQuote{0%{opacity:0;transform:translateY(6px)}10%,90%{opacity:1;transform:none}100%{opacity:0}}

  #cl-btn{position:fixed;top:120px;right:24px;cursor:pointer;user-select:none;touch-action:none}
  #cl-btn img{display:block;width:auto;pointer-events:none;-webkit-user-drag:none;filter:drop-shadow(0 4px 10px rgba(0,0,0,.6));
    transition:transform .4s var(--cl-ease)}
  #cl-btn:hover img{transform:scale(1.12)}
  #cl-btn.sleep img{filter:drop-shadow(0 3px 8px rgba(0,0,0,.6)) brightness(.7)}
  #cl-btn{width:72px;height:72px;display:flex;align-items:center;justify-content:center;border-radius:50%;overflow:visible;transition:filter .25s ease,transform .25s var(--cl-ease)}
  #cl-btn:hover{transform:scale(1.045)}
  #cl-btn.sleep img{filter:none}
  #cl-launch-avatar{width:64px;height:64px;display:flex;align-items:center;justify-content:center;border-radius:50%;overflow:hidden;
    filter:drop-shadow(0 4px 10px rgba(0,0,0,.52));pointer-events:none}
  #cl-launch-avatar .cl-ring{padding:3px;max-width:100%;max-height:100%}
  #cl-launch-avatar .cl-avimg,#cl-launch-avatar .cl-avl{width:100%!important;height:100%!important;max-width:100%;max-height:100%;object-fit:cover;border:0!important}
  #cl-launch-avatar .cl-avl{display:flex;align-items:center;justify-content:center;font-size:28px!important;font-weight:900}
  #cl-btn.sleep #cl-launch-avatar{filter:drop-shadow(0 3px 8px rgba(0,0,0,.6)) brightness(.8)}
  #cl-btn.b-yellow::after,#cl-btn.b-red::after{content:'';position:absolute;top:0;right:0;width:14px;height:14px;border-radius:50%;box-shadow:0 0 0 2px #000;animation:clPulseWarn 2s infinite}
  #cl-btn.b-yellow::after{background:var(--cl-warn)}
  #cl-btn.b-red::after{background:var(--cl-off);animation:clPulseOff 2s infinite}
  #cl-btn.alt{cursor:move}
  #cl-btn.dragging{cursor:grabbing}
  .cl-zzz{position:absolute;left:70%;top:-6px;pointer-events:none;display:none;font:800 14px/1 'Nunito',sans-serif;color:#c4b5fd}
  .cl-zzz span{position:absolute;animation:clZ 2.4s ease-in infinite;opacity:0}
  .cl-zzz span:nth-child(2){animation-delay:.8s;font-size:11px}
  .cl-zzz span:nth-child(3){animation-delay:1.6s;font-size:9px}
  #cl-btn.sleep .cl-zzz{display:block}

  .cl-bubble{position:fixed;pointer-events:none;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;
    width:max-content;max-width:min(320px,92vw);background:#0a0a0d;color:#ebe8f5;border:1px solid rgba(255,255,255,.35);
    box-shadow:0 8px 24px rgba(0,0,0,.6);font-size:13px;font-weight:700;line-height:1.5;opacity:0;visibility:hidden;
    transition:opacity .6s var(--cl-ease),visibility 0s .6s}
  .cl-bubble.show{opacity:1;visibility:visible;transition:opacity .5s var(--cl-ease),visibility 0s}
  #cl-bubble-text{white-space:pre-line;min-width:0}
  .cl-dot{width:10px;height:10px;border-radius:50%;flex:0 0 10px;background:var(--cl-ok);animation:clPulseOk 2s infinite}
  .cl-dot.off{background:var(--cl-off);animation:clPulseOff 2s infinite}
  .cl-dot.warn{background:var(--cl-warn);animation:clPulseWarn 2s infinite}
  .cl-dot.static{animation:none!important}

  #cl-warn,#cl-upopup,#cl-del,#cl-dead{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);backdrop-filter:blur(3px);
    opacity:0;visibility:hidden;transition:opacity .45s var(--cl-ease),visibility 0s .45s}
  #cl-warn,#cl-del,#cl-dead{z-index:2147483647}
  #cl-upopup{z-index:2147483600;background:transparent;backdrop-filter:none;pointer-events:none}
  #cl-warn.open,#cl-upopup.open,#cl-del.open,#cl-dead.open{opacity:1;visibility:visible;transition:opacity .45s var(--cl-ease),visibility 0s}
  #cl-upopup .cl-upbox{pointer-events:auto}
  .cl-box{width:min(460px,92vw);padding:26px;border-radius:18px;background:var(--cl-panel);color:var(--cl-text);
    border:1px solid color-mix(in srgb,var(--cl-accent) 50%,transparent);box-shadow:0 24px 70px rgba(0,0,0,.8)}
  .cl-box.center{text-align:center}
  .cl-warn-ico{width:52px;height:52px;margin:0 auto 12px;border-radius:50%;display:flex;align-items:center;justify-content:center;
    font-size:26px;font-weight:800;background:color-mix(in srgb,var(--cl-warn) 22%,transparent);color:var(--cl-warn)}
  .cl-box h3{margin:0 0 10px;color:var(--cl-head);font-size:19px;font-weight:800}
  .cl-box p{margin:0 0 16px;color:var(--cl-muted);font-size:14px;line-height:1.6}
  .cl-upbox{width:min(480px,92vw);padding:22px 24px;border-radius:18px;background:var(--cl-panel);color:var(--cl-text);
    border:1px solid color-mix(in srgb,var(--cl-accent) 50%,transparent);box-shadow:0 24px 70px rgba(0,0,0,.8)}
  .cl-upbox h3{margin:0 0 4px;color:var(--cl-head);font-size:19px;font-weight:800}
  .cl-upglobal{display:inline-block;margin:0 0 10px;padding:3px 9px;border-radius:7px;font-size:12px;font-weight:800;background:var(--cl-accent-fill);color:var(--cl-on-accent)}
  .cl-upbody{max-height:240px;overflow:auto;margin-bottom:10px}
  .cl-upend{white-space:pre-line;color:var(--cl-muted);font-size:13px;margin:10px 0 12px;line-height:1.6}
  .cl-upbar{height:4px;border-radius:4px;background:color-mix(in srgb,var(--cl-text) 10%,transparent);overflow:hidden;margin:0 0 12px}
  .cl-upbar i{display:block;height:100%;background:var(--cl-accent-fill);animation:clBar 8s linear forwards}
  .cl-del-steps{font-size:13px;color:var(--cl-muted);margin-bottom:6px}
  .cl-del-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px}
  .cl-del-row .cl-btnp{width:auto;margin-top:0;min-width:140px}

  #cl-panel{position:fixed;width:min(1060px,96vw);height:min(600px,86vh);min-width:640px;min-height:420px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);
    display:flex;flex-direction:column;overflow:hidden;
    color:var(--cl-text);background:var(--cl-panel-fill);border:1px solid color-mix(in srgb,var(--cl-accent) 45%,transparent);border-radius:20px;
    box-shadow:0 30px 80px rgba(0,0,0,.75);opacity:0;visibility:hidden;transform:translateY(18px) scale(.96);
    transition:opacity .6s var(--cl-ease),transform .7s var(--cl-ease),visibility 0s .7s}
  #cl-panel.open{opacity:1;visibility:visible;transform:none;transition:opacity .5s var(--cl-ease),transform .6s var(--cl-ease),visibility 0s}
  #cl-panel.cl-ag .cl-btnp,#cl-panel.cl-ag .cl-mode.act,#cl-panel.cl-ag .cl-subtab.act,#cl-panel.cl-ag .cl-tab.act,
  #cl-panel.cl-ag .cl-seg label:has(input:checked),#cl-panel.cl-ag .fx-chips label:has(input:checked),
  #cl-panel.cl-ag .cl-sw input:checked,#cl-panel.cl-ag .cl-beta{background-size:200% 100%;animation:clLoop 4s linear infinite}
  #cl-panel.cl-pg{background-size:200% 100%;animation:clLoop 4s linear infinite}
  .cl-resize{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;z-index:5;touch-action:none;
    background:linear-gradient(135deg,transparent 50%,color-mix(in srgb,var(--cl-accent) 55%,transparent) 50%,color-mix(in srgb,var(--cl-accent) 55%,transparent) 58%,transparent 58%,transparent 70%,color-mix(in srgb,var(--cl-accent) 55%,transparent) 70%,color-mix(in srgb,var(--cl-accent) 55%,transparent) 78%,transparent 78%)}
  #cl-panel:not(.logged) .cl-nav{display:none}
  #cl-panel:not(.logged) .cl-pane{display:none!important}
  #cl-panel:not(.logged) .cl-pane[data-pane=auth]{display:block!important;animation:clPane .55s var(--cl-ease)}
  #cl-panel.logged .cl-pane[data-pane=auth]{display:none!important}
  #cl-panel.blocked .cl-tab:not([data-tab=update]),#cl-panel.blocked .cl-profbtn{display:none!important}
  #cl-panel.blocked .cl-pane:not([data-pane=update]){display:none!important}
  #cl-fx{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
  .fxp{position:absolute;top:-50px;opacity:.55;pointer-events:none;animation-name:clFallFx;animation-timing-function:linear;animation-iteration-count:infinite}
  .fxp span{display:block;color:transparent;text-shadow:0 0 0 var(--cl-fxc)}
  .fxs{position:absolute;width:3px;height:3px;border-radius:50%;background:var(--cl-fxc);box-shadow:0 0 6px 2px var(--cl-fxc);opacity:0;animation:clTwinkle 7s ease-in-out infinite}
  .cl-head,.cl-main{position:relative;z-index:1}

  .cl-head{display:flex;align-items:center;justify-content:space-between;padding:13px 22px;cursor:move;user-select:none;
    background:transparent;border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 30%,transparent)}
  .cl-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .cl-title b{font-size:16px;font-weight:800;background-image:var(--cl-title-fill);background-size:200% 100%;
    -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:clLoop 4s linear infinite}
  .cl-title > span{font-size:13px;color:var(--cl-muted)}
  .cl-beta{font:800 10px/1 'Nunito',sans-serif;letter-spacing:1px;padding:5px 8px;border-radius:6px;background:var(--cl-accent-fill);color:var(--cl-on-accent)}
  .cl-homever{font:700 12px/1 Consolas,monospace;color:var(--cl-muted);padding:5px 8px;border-radius:7px;border:1px solid color-mix(in srgb,var(--cl-accent) 35%,transparent)}
  .cl-x{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--cl-muted);transition:background .3s,color .3s,transform .4s var(--cl-ease)}
  .cl-x:hover{background:var(--cl-hover-soft);color:var(--cl-text);transform:rotate(90deg)}
  .cl-main{flex:1;display:flex;min-height:0}
  .cl-nav{width:210px;padding:18px 14px;display:flex;flex-direction:column;gap:9px;border-right:1px solid color-mix(in srgb,var(--cl-accent) 18%,transparent);overflow:auto;position:relative;z-index:1}
  .cl-tab{display:flex;align-items:center;gap:11px;padding:10px 13px;border-radius:11px;cursor:pointer;color:var(--cl-muted);font-weight:700;
    transition:background .35s var(--cl-ease),color .35s var(--cl-ease),transform .35s var(--cl-ease)}
  .cl-tab svg{width:18px;height:18px;flex:0 0 18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .45s var(--cl-ease)}
  .cl-tab:hover{background:var(--cl-hover-soft);color:var(--cl-text);transform:translateX(3px)}
  .cl-tab:hover svg{transform:scale(1.35) rotate(-10deg)}
  .cl-tab.act{background:color-mix(in srgb,var(--cl-accent) 22%,transparent);color:var(--cl-text);box-shadow:inset 3px 0 0 var(--cl-accent)}
  .cl-tab.act svg{animation:clPop 1.6s ease-in-out infinite}
  .cl-tab.upd::after{content:'NEW';margin-left:auto;font:800 10px/1 'Nunito',sans-serif;padding:3px 6px;border-radius:6px;background:var(--cl-warn);color:#111}
  .cl-navend{margin-top:auto}
  .cl-profbtn{position:absolute;left:14px;bottom:14px;display:flex;align-items:center;justify-content:center;padding:0;border:0;background:none;cursor:pointer;z-index:2}
  .cl-body{flex:1;padding:24px 32px;overflow:auto;min-width:0;display:flex;flex-direction:column;position:relative;z-index:1}
  .cl-pane{display:none}
  .cl-pane.act{display:block;animation:clPane .55s var(--cl-ease)}
  .cl-pane.act.leaving{opacity:0;transform:translateY(6px);transition:opacity .2s ease,transform .2s ease;animation:none}
  .cl-pane.act.cl-home{display:flex;flex-direction:column;flex:1;min-height:0;position:relative;overflow:hidden}
  .cl-pane.act.cl-col{display:flex;flex-direction:column;flex:1;min-height:0}

  .cl-stars{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
  .cl-star{position:absolute;top:0;width:2px;height:2px;border-radius:50%;background:var(--cl-star);opacity:0;
    box-shadow:0 0 6px 2px color-mix(in srgb,var(--cl-star) 55%,transparent);animation:clTwinkle 7s ease-in-out infinite}
  .cl-comet{position:absolute;top:0;width:2px;height:2px;border-radius:50%;background:var(--cl-star);opacity:0;
    box-shadow:0 0 6px 2px color-mix(in srgb,var(--cl-star) 55%,transparent);animation:clCometRun 2.4s linear 1 forwards}
  .cl-comet::after{content:'';position:absolute;left:0;top:-38px;width:2px;height:38px;border-radius:2px;background:linear-gradient(to top,var(--cl-star),transparent)}
  .cl-hero{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;position:relative;z-index:1}
  .cl-hero h2{margin:0 0 14px;font-size:36px;font-weight:800;line-height:1.2;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)}
  .cl-hero h2 em{font-style:normal;color:#fff}
  .cl-hero p{margin:0 0 26px;color:#fff;font-size:17px;text-shadow:0 1px 3px rgba(0,0,0,.6)}
  .cl-status{display:inline-flex;align-items:center;gap:10px;padding:10px 18px;border-radius:999px;max-width:560px;text-align:left;
    background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);font-weight:700;font-size:14px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)}

  .cl-profcard{position:relative;overflow:hidden;border-radius:20px;border:1px solid color-mix(in srgb,var(--cl-accent) 25%,transparent);background:var(--cl-field-bg);margin:0 6px 14px}
  .cl-cover{position:absolute;left:0;right:0;top:0;height:200px;background:var(--cl-panel-fill) center/cover no-repeat;border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 25%,transparent);z-index:0}
  .cl-gear{position:absolute;top:12px;right:12px;z-index:2;display:flex;align-items:center;gap:7px;padding:8px 14px;border-radius:10px;cursor:pointer;font-weight:800;font-size:13px;
    background:color-mix(in srgb,var(--cl-panel) 82%,transparent);color:var(--cl-text);border:1px solid color-mix(in srgb,var(--cl-text) 30%,transparent);transition:all .3s var(--cl-ease)}
  .cl-gear:hover{background:var(--cl-hover-soft);transform:translateY(-1px)}
  .cl-gear svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .cl-cbody{position:relative;z-index:1;padding:132px 24px 20px}
  .cl-prow{display:flex;align-items:flex-end;gap:16px}
  .cl-pinfo{min-width:0;padding-bottom:14px}
  .cl-nick{font-size:26px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:360px;color:var(--cl-head);text-shadow:0 1px 6px rgba(0,0,0,.25)}
  .cl-nick.role{background-size:200% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:clLoop 4s linear infinite;text-shadow:none}
  .cl-avl,.cl-avimg{border-radius:50%;flex:0 0 auto;border:4px solid var(--cl-panel);object-fit:cover}
  .cl-avl{display:flex;align-items:center;justify-content:center;font-weight:800}
  .cl-ring{display:inline-flex;padding:3px;border-radius:50%;background-size:200% 100%;animation:clLoop 3s linear infinite;flex:0 0 auto}
  .cl-ring .cl-avl,.cl-ring .cl-avimg{border-width:0}
  .cl-badge{display:inline-block;margin-top:6px;padding:4px 11px;border-radius:8px;font-size:12px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;
    color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.6);background-size:200% 100%;animation:clLoop 3s linear infinite}
  .cl-conn{margin-top:16px;padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--cl-text) 4%,transparent)}
  .cl-conn .cl-sec{margin-bottom:6px}
  .cl-cline{display:flex;gap:10px;padding:3px 0;min-width:0}
  .cl-cline span{flex:0 0 70px;color:var(--cl-muted);font-weight:700}
  .cl-cline b{color:var(--cl-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
  .cl-cline a{color:var(--cl-text);text-decoration:underline}
  .cl-flamewrap{position:relative;display:inline-flex;align-items:center;gap:8px;margin-top:22px;padding:6px 14px 6px 8px;border-radius:14px;
    background:color-mix(in srgb,var(--cl-text) 4%,transparent)}
  .cl-flamewrap b{font-size:16px;font-weight:800;color:var(--cl-head)}
  .cl-flametip{position:absolute;left:0;bottom:calc(100% + 10px);width:310px;padding:14px 16px;border-radius:14px;z-index:20;
    background:var(--cl-panel);color:var(--cl-text);border:1px solid color-mix(in srgb,var(--cl-accent) 45%,transparent);box-shadow:0 14px 40px rgba(0,0,0,.45);
    opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .3s var(--cl-ease),transform .3s var(--cl-ease),visibility 0s .3s}
  .cl-flamewrap:hover .cl-flametip{opacity:1;visibility:visible;transform:none;transition:opacity .3s var(--cl-ease),transform .3s var(--cl-ease),visibility 0s}
  .cl-tline{display:flex;align-items:center;gap:10px;padding:3px 0;font-size:13px;font-weight:700}
  .cl-tline em{font-style:normal;color:var(--cl-muted);font-weight:700;min-width:62px}
  .cl-tnote{margin-top:8px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--cl-accent) 20%,transparent);color:var(--cl-muted);font-size:12px;line-height:1.5}
  .cl-tnote p{margin:0 0 4px}
  .flame{display:block;overflow:visible;animation:clFlick 2s ease-in-out infinite}
  .fl-o,.fl-m,.fl-c{transform-box:fill-box;transform-origin:50% 100%}
  .fl-o{animation:clFl1 1.2s ease-in-out infinite}
  .fl-m{animation:clFl2 .9s ease-in-out infinite}
  .fl-c{animation:clFl3 .6s ease-in-out infinite}
  .fl-grad .fl-o{animation:clFl1 1.2s ease-in-out infinite,clHue 5s linear infinite}
  .fl-grad .fl-m{animation:clFl2 .9s ease-in-out infinite,clHue 5s linear infinite reverse}

  .cl-card{background:color-mix(in srgb,var(--cl-text) 3%,transparent);border:1px solid color-mix(in srgb,var(--cl-accent) 20%,transparent);
    border-radius:16px;padding:14px 18px;margin:14px 6px 0;transition:border-color .45s var(--cl-ease)}
  .cl-card:hover{border-color:color-mix(in srgb,var(--cl-accent) 35%,transparent)}
  .cl-sec{font-weight:800;color:var(--cl-head);margin-bottom:8px;font-size:14px}
  .cl-secrow{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
  .cl-lbl{display:block;margin:12px 0 6px;color:var(--cl-muted);font-size:13px;font-weight:700}
  .cl-in{width:100%;padding:10px 13px;border-radius:10px;border:1px solid color-mix(in srgb,var(--cl-accent) 28%,transparent);background:var(--cl-field-bg);
    color:var(--cl-field-text);outline:none;transition:border-color .35s,box-shadow .35s;font-size:15px;font-weight:600}
  .cl-in:focus{border-color:var(--cl-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--cl-accent) 22%,transparent)}
  .cl-in::placeholder{color:var(--cl-muted);opacity:.8}
  select.cl-in option{background:var(--cl-panel);color:var(--cl-text)}
  .cl-sw{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 4px;cursor:pointer;color:var(--cl-text);font-size:15px;font-weight:700}
  .cl-sw.dis{opacity:.4;pointer-events:none}
  .cl-sw input{appearance:none;-webkit-appearance:none;width:42px;height:23px;border-radius:999px;background:color-mix(in srgb,var(--cl-text) 18%,transparent);
    border:2px solid var(--cl-accent);position:relative;cursor:pointer;transition:background .4s var(--cl-ease);flex:0 0 42px}
  .cl-sw input::after{content:'';position:absolute;top:1px;left:1px;width:17px;height:17px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.4);transition:left .4s var(--cl-ease)}
  .cl-sw input:checked{background:var(--cl-accent-fill)}
  .cl-sw input:checked::after{left:21px}
  .cl-prop{margin-top:14px}
  .cl-prophead{display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:14px;color:var(--cl-head)}
  .cl-prophead em{font-style:normal;min-width:60px;text-align:center;padding:4px 11px;border-radius:999px;background:var(--cl-accent-fill);color:var(--cl-on-accent);font-size:13px}
  .cl-range{-webkit-appearance:none;appearance:none;width:100%;height:8px;border-radius:999px;margin:12px 0 2px;outline:none;cursor:pointer;
    background:color-mix(in srgb,var(--cl-text) 14%,transparent)}
  .cl-range::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:var(--cl-accent-fill);border:3px solid var(--cl-panel);box-shadow:0 2px 8px rgba(0,0,0,.45);cursor:pointer;transition:transform .3s var(--cl-ease)}
  .cl-range::-webkit-slider-thumb:hover{transform:scale(1.18)}
  .cl-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--cl-accent);border:3px solid var(--cl-panel);cursor:pointer}
  .cl-seg{display:flex;gap:8px;margin:8px 0 6px;flex-wrap:wrap}
  .cl-seg label{flex:1;min-width:80px;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px 8px;border-radius:11px;
    border:1px solid color-mix(in srgb,var(--cl-accent) 30%,transparent);background:var(--cl-field-bg);cursor:pointer;color:var(--cl-text);font-weight:700;transition:all .35s var(--cl-ease)}
  .cl-seg label:hover{background:var(--cl-hover-soft)}
  .cl-seg input{display:none}
  .cl-seg label:has(input:checked){background:var(--cl-accent-fill);border-color:var(--cl-accent);color:var(--cl-on-accent)}

  .cl-btnp{width:100%;margin-top:10px;padding:11px 14px;border:1px solid transparent;border-radius:11px;cursor:pointer;color:var(--cl-on-accent);font-weight:800;font-size:15px;
    background:var(--cl-accent-fill);display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.2;
    transition:background .35s var(--cl-ease),border-color .35s,color .35s,transform .3s var(--cl-ease)}
  .cl-btnp:hover{background:var(--cl-hover-soft);border-color:color-mix(in srgb,var(--cl-accent) 45%,transparent);color:var(--cl-text);transform:translateY(-1px)}
  .cl-btnp:active{transform:scale(.98)}
  .cl-btnp:disabled{opacity:.5;cursor:default;transform:none}
  .cl-btnp.sec{background:color-mix(in srgb,var(--cl-text) 6%,transparent);border-color:color-mix(in srgb,var(--cl-accent) 35%,transparent);color:var(--cl-text)}
  .cl-btnp.small{width:auto;padding:9px 16px;margin-top:0}
  .cl-btnp.danger:hover{border-color:#ef4444;color:#ef4444}
  .cl-msg{margin-top:12px;color:var(--cl-accent);font-size:14px;min-height:18px;font-weight:700}
  .cl-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:center}
  .cl-row.left{justify-content:flex-start}
  .cl-row .cl-btnp{margin-top:8px}
  .cl-center{display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:14px}
  .cl-center .cl-btnp{width:auto;margin-top:0;min-width:170px;padding:11px 26px}
  .cl-stop,.cl-res,.cl-pf{display:none!important}
  .cl-stop.on,.cl-res.on,.cl-pf.on{display:flex!important}
  .cl-auth{max-width:420px;margin:0 auto;padding-top:12px}
  .cl-auth h2{margin:0 0 4px;font-size:24px;font-weight:800;color:var(--cl-head)}
  .cl-auth .cl-hint{margin:0 0 16px;color:var(--cl-muted);font-size:14px}
  .cl-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .cl-grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
  .cl-hint2{color:var(--cl-muted);font-size:13px;margin-top:8px;line-height:1.5}
  .cl-cap{color:var(--cl-muted);font-size:13px;margin:2px 0 10px}
  .cl-top{display:flex;align-items:center;gap:12px;margin:0 6px 6px}
  .cl-top .cl-title-sm{font-size:20px;font-weight:800;color:var(--cl-head)}
  .cl-tsub{display:flex;gap:8px;margin:0 6px 14px;flex-wrap:wrap}
  .cl-subtab{flex:1;min-width:100px;text-align:center;padding:10px 8px;border-radius:11px;cursor:pointer;font-weight:800;color:var(--cl-muted);
    border:1px solid color-mix(in srgb,var(--cl-accent) 25%,transparent);background:var(--cl-field-bg);transition:all .35s var(--cl-ease)}
  .cl-subtab.act{background:var(--cl-accent-fill);border-color:var(--cl-accent);color:var(--cl-on-accent)}

  .cl-setrow{display:grid;grid-template-columns:200px 1fr;gap:20px;padding:16px 6px;border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 14%,transparent)}
  .cl-setlbl{font-weight:800;color:var(--cl-head);padding-top:8px;font-size:15px}
  .cl-avbig{width:112px;height:112px;border-radius:50%;overflow:hidden;cursor:pointer;border:2px dashed color-mix(in srgb,var(--cl-accent) 60%,transparent)}
  .cl-avbig .cl-avl,.cl-avbig .cl-avimg{border:0;width:100%;height:100%}
  .cl-bnwide{width:100%;height:150px;border-radius:14px;overflow:hidden;cursor:pointer;border:2px dashed color-mix(in srgb,var(--cl-accent) 60%,transparent)}
  .cl-fit{display:grid;gap:6px;margin:10px 0 2px;font-size:13px;color:var(--cl-muted);font-weight:700}
  .cl-fit label{display:grid;gap:4px}
  .cl-fit input{width:100%;accent-color:var(--cl-accent)}
  .cl-urlrow{display:flex;gap:8px;margin-top:10px;align-items:stretch}
  .cl-urlrow .cl-in{flex:1}
  .cl-urlrow .cl-btnp{width:auto;margin-top:0;padding:10px 16px;white-space:nowrap}
  .cl-rng{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}
  .cl-rng-lbl{color:var(--cl-head);font-weight:800;font-size:14px;margin-top:14px}
  .cl-bgbtns{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
  .cl-bgbtns .cl-btnp{width:auto;margin-top:0}

  .t-view,.f-view{display:none}
  .t-view.act,.f-view.act{display:block;animation:clPane .45s var(--cl-ease)}
  .t-view.menu-center.act,.f-view.menu-center.act{display:flex;flex:1;align-items:center;justify-content:center}
  .tcards{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin:14px 6px 0}
  .tcard{width:230px;padding:26px 18px;border-radius:18px;cursor:pointer;text-align:center;border:1px solid color-mix(in srgb,var(--cl-accent) 25%,transparent);
    background:var(--cl-field-bg);transition:all .4s var(--cl-ease);display:flex;flex-direction:column;align-items:center;gap:12px}
  .tcard:hover{background:var(--cl-hover-soft);transform:translateY(-3px)}
  .tcard svg{width:34px;height:34px;stroke:var(--cl-head);fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .45s var(--cl-ease)}
  .tcard:hover svg{transform:scale(1.25) rotate(-8deg)}
  .tcard b{font-size:17px;font-weight:800;color:var(--cl-head)}

  .fcards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;width:100%;max-width:760px;margin:0 auto;padding:0 6px}
  .fcard{padding:26px 14px;border-radius:18px;cursor:pointer;text-align:center;border:1px solid color-mix(in srgb,var(--cl-accent) 25%,transparent);
    background:var(--cl-field-bg);transition:all .4s var(--cl-ease);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}
  .fcard:hover{background:var(--cl-hover-soft);transform:translateY(-3px)}
  .fico{width:56px;height:56px;display:flex;align-items:center;justify-content:center;font-size:34px}
  .fico svg{width:44px;height:44px;stroke:var(--cl-head);fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;transition:transform .45s var(--cl-ease)}
  .fcard:hover .fico svg{transform:scale(1.25) rotate(-8deg)}
  .fcard b{display:block;font-size:17px;font-weight:800;color:var(--cl-head)}
  .cl-modes{display:flex;gap:8px;margin:10px 6px 4px;flex-wrap:wrap}
  .cl-mode{flex:1;min-width:130px;display:flex;align-items:center;justify-content:center;padding:10px 12px;border-radius:12px;cursor:pointer;font-weight:700;color:var(--cl-muted);
    border:1px solid color-mix(in srgb,var(--cl-accent) 25%,transparent);background:var(--cl-field-bg);transition:all .35s var(--cl-ease)}
  .cl-mode:hover{background:var(--cl-hover-soft);color:var(--cl-text)}
  .cl-mode.act{background:var(--cl-accent-fill);border-color:var(--cl-accent);color:var(--cl-on-accent)}

  .th-sec{margin:14px 6px 0;padding:14px 18px;border-radius:16px;border:1px solid color-mix(in srgb,var(--cl-accent) 20%,transparent);background:color-mix(in srgb,var(--cl-text) 3%,transparent)}
  .th-row{display:flex;align-items:center;gap:12px;margin-top:10px;flex-wrap:wrap}
  .th-lab{width:70px;color:var(--cl-muted);font-size:13px;font-weight:700}
  .th-sw{display:flex;gap:10px;flex-wrap:wrap}
  .th-c{width:38px;height:38px;min-width:38px;border-radius:50%;border:2px solid color-mix(in srgb,var(--cl-text) 25%,transparent);cursor:pointer;transition:transform .3s var(--cl-ease);position:relative;overflow:hidden;padding:0;display:inline-block}
  .th-c:hover{transform:scale(1.12)}
  .th-c.on{box-shadow:0 0 0 3px var(--cl-panel),0 0 0 5px var(--cl-accent)}
  .th-custom{background:conic-gradient(#ef4444,#facc15,#22c55e,#06b6d4,#3b82f6,#a855f7,#ef4444)}
  .th-c input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0;margin:0;border-radius:50%}
  .th-reset{width:auto;margin-top:0;padding:7px 12px;font-size:13px}
  .th-locked{opacity:.4;pointer-events:none;filter:grayscale(.6)}
  .fx-chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
  .fx-chips label{padding:8px 12px;border-radius:11px;cursor:pointer;font-weight:700;color:var(--cl-text);
    border:1px solid color-mix(in srgb,var(--cl-accent) 28%,transparent);background:var(--cl-field-bg);transition:all .3s var(--cl-ease)}
  .fx-chips input{display:none}
  .fx-chips label:has(input:checked){background:var(--cl-accent-fill);border-color:var(--cl-accent);color:var(--cl-on-accent)}
  .chars{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:8px}
  .chars label{display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 6px;border-radius:12px;cursor:pointer;text-align:center;font-size:13px;font-weight:700;
    border:1px solid color-mix(in srgb,var(--cl-accent) 28%,transparent);background:var(--cl-field-bg);transition:all .3s var(--cl-ease)}
  .chars input{display:none}
  .chars img{height:84px;width:auto;max-width:100%;object-fit:contain;border-radius:8px;transition:transform .4s var(--cl-ease)}
  .chars label:hover img{transform:scale(1.08)}
  .chars label:has(input:checked){border-color:var(--cl-accent);box-shadow:0 0 0 2px var(--cl-accent)}

  .cl-offer h2{margin:0 0 6px;font-size:24px;font-weight:800;color:var(--cl-head);text-align:center}
  .cl-offer .cl-hint{margin:0 0 14px;color:var(--cl-muted);font-size:15px;text-align:center}
  .cl-list{margin:0 auto 10px;padding-left:20px;color:var(--cl-text);max-width:440px;font-size:15px}
  .cl-contacts{display:flex;flex-direction:column;align-items:center;gap:10px;margin-top:10px}
  .cl-link{display:inline-block;min-width:320px;text-align:center;padding:12px 18px;border-radius:12px;text-decoration:none;
    color:var(--cl-text);font-weight:800;border:1px solid color-mix(in srgb,var(--cl-accent) 35%,transparent);background:var(--cl-field-bg)}
  .cl-verbig{font-size:26px;font-weight:800;color:var(--cl-head)}

  .ver{border-radius:14px;border:1px solid color-mix(in srgb,var(--cl-accent) 22%,transparent);background:var(--cl-field-bg);margin:8px 6px 0;overflow:hidden}
  .ver summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:12px 16px;font-weight:800;color:var(--cl-head);gap:10px}
  .ver summary::-webkit-details-marker{display:none}
  .ver summary::after{content:'▾';font-size:18px;color:var(--cl-accent)}
  .ver summary small{margin-left:auto;color:var(--cl-muted);font-weight:700;font-size:13px}
  .ver-body{padding:0 16px 12px}
  .glob{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:7px;font-size:11px;font-weight:800;background:var(--cl-warn);color:#111;vertical-align:middle}
  .ch-item{display:flex;align-items:flex-start;gap:10px;padding:6px 0;border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 10%,transparent);font-size:14px}
  .tag{flex:0 0 auto;font-size:12px;font-weight:800;padding:3px 8px;border-radius:7px;border:1px solid transparent}
  .t-Добавлено{background:rgba(34,197,94,.15);color:#16a34a;border-color:rgba(34,197,94,.35)}
  .t-Изменено{background:rgba(250,204,21,.18);color:#a16207;border-color:rgba(250,204,21,.45)}
  .t-Удалено{background:rgba(239,68,68,.15);color:#dc2626;border-color:rgba(239,68,68,.35)}
  .t-Исправлено{background:rgba(168,85,247,.15);color:#9333ea;border-color:rgba(168,85,247,.35)}
  .upd-line{font-size:14px;color:var(--cl-muted);margin-top:4px}
  .autoupd-note{font-size:13px;color:var(--cl-muted);line-height:1.5;margin-top:4px}

  .job{display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;margin:10px 6px 0;
    border:1px solid color-mix(in srgb,var(--cl-accent) 22%,transparent);background:var(--cl-field-bg)}
  .jdate{flex:0 0 130px;font:700 13px/1.4 Consolas,monospace;color:var(--cl-muted)}
  .job-main{flex:1;min-width:0}
  .job-main b{display:block;color:var(--cl-head);font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .job-main span{display:block;color:var(--cl-muted);font-size:13px;margin-top:2px}
  .job-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
  .job-act .cl-btnp{margin-top:0;width:auto;padding:8px 12px}

  .ev-card{margin:10px 6px 0;border-radius:14px;border:1px solid color-mix(in srgb,var(--cl-accent) 22%,transparent);background:var(--cl-field-bg);overflow:hidden}
  .ev-sum{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;font-weight:800;color:var(--cl-head)}
  .ev-sum small{color:var(--cl-muted);font-weight:700;font-size:13px}
  .ev-body{padding:4px 16px 12px;color:var(--cl-text);font-size:14px;line-height:1.7}
  .adm-center{text-align:center;padding-top:2px}
  .adm-gt{margin:12px 0 4px;font-weight:800;font-size:13px;letter-spacing:.4px;text-transform:uppercase}
  .adm-p{padding:3px 0;font-size:14px;color:var(--cl-text)}
  .adm-n{font-weight:800;color:var(--cl-head)}
  .adm-p b{font-weight:800}

  #cl-win{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) scale(.97);width:min(1000px,94vw);height:min(640px,86vh);
    display:flex;flex-direction:column;overflow:hidden;color:var(--cl-text);border-radius:18px;background:var(--cl-panel-fill);
    border:1px solid color-mix(in srgb,var(--cl-accent) 45%,transparent);box-shadow:0 24px 70px rgba(0,0,0,.75);
    opacity:0;visibility:hidden;transition:opacity .5s var(--cl-ease),transform .6s var(--cl-ease),visibility 0s .6s}
  #cl-win.open{opacity:1;visibility:visible;transform:translate(-50%,-50%);transition:opacity .45s var(--cl-ease),transform .5s var(--cl-ease),visibility 0s}
  .cl-whead-btns{display:flex;gap:8px;align-items:center}
  .cl-whead-btns .cl-btnp{margin-top:0;width:auto}
  #cl-win .cl-wbody{overflow:auto;flex:1;padding:0 0 14px;font-size:15px;line-height:1.6;color:var(--cl-text);user-select:none}
  .found{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;font-weight:800;color:var(--cl-head);
    border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 30%,transparent);background:var(--cl-field-bg)}
  .found span{font-weight:700;color:var(--cl-muted);font-size:13px}
  .r{display:grid;grid-template-columns:186px 1fr;gap:16px;padding:10px 22px;border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 12%,transparent);transition:background .25s}
  .r:hover{background:var(--cl-hover-soft)}
  .r.sel-able{cursor:pointer}
  .r.sel{background:color-mix(in srgb,#3b82f6 28%,transparent);box-shadow:inset 3px 0 0 #3b82f6}
  .d{color:var(--cl-muted);font:13px/1.8 Consolas,monospace;padding-top:1px}
  .t{word-break:break-word;color:var(--cl-text)}
  .mn{color:#32CD32;font-weight:800}
  .sp{color:#FF0000;font-weight:800}
  .az{color:#facc15;font-weight:800}
  .car{color:#FFD700;font-weight:800}
  .sid{color:#FFDEAD;font-weight:800}
  .adm{color:#FF0000;font-weight:800}
  .ip{color:#fca5a5;opacity:.75;font-weight:700}
  .nk{color:var(--cl-head);font-weight:800}
  .plus{color:#32CD32;font-weight:800;margin-left:8px;white-space:nowrap}
  .minus{color:#FF0000;font-weight:800;margin-left:8px;white-space:nowrap}
  .sec{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;padding:11px 22px;
    font-weight:800;color:var(--cl-head);background:var(--cl-panel-fill);border-bottom:1px solid color-mix(in srgb,var(--cl-accent) 30%,transparent)}
  .sec i{font-style:normal;color:var(--cl-muted);font-weight:700}
  .info{padding:26px 22px;color:var(--cl-muted);text-align:center}
  .note{padding:10px 22px;color:var(--cl-muted);font-size:13px;text-align:center}
  .sum{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:16px 22px}
  .sum div{border-radius:14px;padding:14px 16px;border:1px solid}
  .sum div:nth-child(1){background:rgba(50,205,50,.1);border-color:rgba(50,205,50,.45)}
  .sum div:nth-child(2){background:rgba(255,0,0,.08);border-color:rgba(255,0,0,.4)}
  .sum div:nth-child(3){background:rgba(250,204,21,.1);border-color:rgba(250,204,21,.45)}
  .sum span{display:block;color:var(--cl-muted);font-size:14px}
  .sum b{font-size:22px;font-weight:800}
  .sum .earn{color:#32CD32}
  .sum .spend{color:#FF0000}
  .sum .diff{color:#ca8a04}
  .cl-deadtxt{font-size:15px;line-height:1.6;color:var(--cl-text);margin:0 0 12px}
  /* Более спокойные переходы и минималистичные состояния */
  #cl-panel{transition:opacity .28s ease,transform .32s var(--cl-ease),visibility 0s .32s}
  #cl-panel.open{transition:opacity .28s ease,transform .32s var(--cl-ease),visibility 0s}
  .cl-pane.act{animation:clPane .28s ease}
  .cl-tab,.cl-btnp,.cl-mode,.cl-subtab,.tcard,.fcard,.cl-gear,.ver,.cl-card{transition-duration:.2s!important}
  .cl-tab:hover,.tcard:hover,.fcard:hover{transform:none}
  .cl-tab:hover svg,.tcard:hover svg,.fcard:hover .fico svg{transform:none}
  .cl-tab.act svg{animation:none}
  .cl-btnp.cl-stop{display:flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;
    padding-left:18px!important;padding-right:18px!important;line-height:1.2!important}
  .cl-stop{letter-spacing:.35px}
  .cl-simwrap{position:relative;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
  .cl-simicon{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;
    color:#fff;background:#7c3aed;font-size:10px;font-style:normal;font-weight:900;cursor:help}
  .cl-simtip{position:absolute;left:100%;top:50%;z-index:20;min-width:190px;max-width:300px;padding:9px 11px;margin-left:7px;
    transform:translateY(-50%) translateX(-3px);opacity:0;visibility:hidden;white-space:normal;pointer-events:none;
    border-radius:9px;background:#15131d;color:#fff;border:1px solid rgba(255,255,255,.16);box-shadow:0 8px 26px rgba(0,0,0,.3);
    font:600 12px/1.5 'Segoe UI',sans-serif;transition:opacity .18s ease,transform .18s ease,visibility 0s .18s}
  .cl-simwrap:hover .cl-simtip{opacity:1;visibility:visible;transform:translateY(-50%);transition-delay:0s}
  .ban-row{margin:8px 18px;padding:12px 14px;border:1px solid color-mix(in srgb,var(--cl-accent) 20%,transparent);border-radius:11px;background:var(--cl-field-bg)}
  .ban-head{display:flex;align-items:center;gap:8px;font-weight:800;color:var(--cl-head)}
  .ban-head small{margin-left:auto;color:var(--cl-muted);font-size:12px;font-weight:700}
  .ban-mark{display:inline-flex;align-items:center;justify-content:center;cursor:help;font-size:16px}
  .ban-detail{margin-top:5px;color:var(--cl-muted);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
  .cl-ip-distance-panel{margin:10px 18px;padding:12px 14px;border:1px solid color-mix(in srgb,var(--cl-accent) 30%,transparent);border-radius:12px;background:var(--cl-field-bg)}
  .cl-ip-distance-panel b{color:var(--cl-head)}
  .cl-ip-distance-panel p{margin:5px 0;color:var(--cl-muted);font-size:13px}
  .cl-ip-distance-row{padding:5px 0;border-top:1px solid color-mix(in srgb,var(--cl-accent) 12%,transparent);font-size:13px}
  #f-mech,#f-mechf,.fcard[data-f="mech"]{display:none!important}
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
  `;

  const ICON = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    logs: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c3 0 5 1.6 5 4.5"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></svg>',
    dollar: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-2.5-1.5c-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2A2.5 2.5 0 0 1 9.5 15M12 6v1.5M12 16.5V18"/></svg>',
    sliders: '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    brush: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-9 9H5v-6z"/><path d="M12 6l6 6"/></svg>',
    wand: '<svg viewBox="0 0 24 24"><path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 12l.7 1.3L21 14l-1.3.7L19 16l-.7-1.3L17 14l1.3-.7z"/></svg>',
    film: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>',
    chain: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  };
/* =========================================================
     УТИЛИТЫ
     ========================================================= */
  const cache = {};
  const cfg = k => (k in cache ? cache[k] : (cache[k] = GM_getValue(KEY[k], DEF[k])));
  const setCfg = (k, v) => { cache[k] = v; GM_setValue(KEY[k], v); };
  // Общее сохранение: файлы сохраняются и в скрипте, и на ПК; отдельные тумблеры при этом выключены
  const logOn = () => !!(cfg('allowDl') || cfg('saveLogs'));
  const pcOn = () => !!(cfg('allowDl') || cfg('saveFile'));
  const getMechF = () => ({ ...DEF.mechF, ...(cfg('mechF') || {}) });
  const cdSec = () => { const v = Number(cfg('cd')); return v >= CD_MIN && v <= CD_MAX ? v : CD_DEF; };
  const perReq = () => (PER_OPTIONS.includes(+cfg('perReq')) ? +cfg('perReq') : 1000);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad = n => String(n).padStart(2, '0');
  const fmtSite = d =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dayDiff = (a, b) => {
    const [y1, m1, d1] = a.split('-').map(Number);
    const [y2, m2, d2] = b.split('-').map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
  };
  const parseDT = s => {
    const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    return isNaN(d) ? null : d;
  };
  const normDT = s => { const d = parseDT(s); return d ? fmtSite(d) : ''; };
  const addSec = (s, sec) => { const d = parseDT(s); return d ? fmtSite(new Date(d.getTime() + sec * 1000)) : s; };
  // Неделя по умолчанию: с 00:00:00 семи дней назад до 00:00:00 сегодня
  const weekRange = () => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return [fmtSite(new Date(t.getTime() - 7 * DAY_MS)), fmtSite(t)];
  };
  const fileDate = ms => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
  };
  const dateTimeRu = ms => {
    const d = new Date(ms);
    return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  const serverName = n => (SERVERS.find(s => s[0] === n) || [])[1] || '';
  const cmpVer = (a, b) => {
    const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  };
  const whoOf = a => (a.match(/(?:Игрок|Игроку)\s+(\S+)/) || [])[1] || '?';
  const parseMoney = t => {
    const m = t.match(/(\d[\d ,]*)\s*(?:руб|денег)/i);
    return m ? Number(m[1].replace(/[ ,]/g, '')) || 0 : 0;
  };
  const fmtPlain = v => `${Math.round(v).toLocaleString('ru-RU')} руб.`;
  const fmtDur = sec => {
    sec = Math.max(0, Math.round(sec));
    return `${Math.floor(sec / 3600)} ч ${Math.floor((sec % 3600) / 60)} мин ${sec % 60} сек`;
  };
  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkHtml = v => /^https?:\/\//i.test(v)
    ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>` : esc(v);
  const splitKw = s => s.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const plural = (n, f) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return f[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return f[1];
    return f[2];
  };
  // Женский ник: имя (часть до первого «_», «.» или «-») оканчивается на а/я/ia/ya
  const isFemale = nick => /(?:а|я|ia|ya|a)$/i.test(String(nick).split(/[_.\-]/)[0]);
  const inRange = (amt, r) => (!r[0] || amt >= r[0]) && (!r[1] || amt <= r[1]);
  const numIn = sel => { const v = q(sel).value.trim(); return v ? Number(v.replace(/[ ,]/g, '')) || 0 : 0; };
  const charById = id => CHARS.find(c => c.id === id) || CHARS[0];
  const currentChar = () => charById(cfg('char'));
  const charImg = c => c.img;
  const hexLum = hex => {
    const n = parseInt(String(hex).slice(1), 16);
    return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  };
  const hexRgba = (hex, a) => {
    const n = parseInt(String(hex).slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const mixHex = (a, b, t) => {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const ch = s => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
    return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
  };
  // Переливание без стыка: фон 200%, движение 0%→100% = один полный период
  const loopGrad2 = (c1, c2) => `linear-gradient(90deg,${c1} 0%,${c2} 25%,${c1} 50%,${c2} 75%,${c1} 100%)`;
  const roleGrad = name => {
    const [a, b] = ROLE_COLOR[name] || ROLE_COLOR['Пользователь'];
    return loopGrad2(a, b);
  };
  const browserFresh = () => !/(?:^|;\s*)cl_browser=1/.test(document.cookie);
  const markBrowser = () => { document.cookie = 'cl_browser=1; path=/; SameSite=Lax'; };

  let stopFlag = false;
  const pause = ms => new Promise(res => {
    const end = Date.now() + ms;
    const t = setInterval(() => { if (stopFlag || Date.now() >= end) { clearInterval(t); res(); } }, 200);
  });

  // Расстояние Левенштейна для опечаток в ключевых словах
  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  // Ключевое слово находит формы слова и опечатки: «бочка» — «бочки», «бочкой», «бочку»
  const kwStem = k => (k.length <= 4 ? k : k.slice(0, k.length - 2));
  function fuzzyHit(low, kws) {
    const toks = low.split(/[^A-Za-zА-Яа-яЁё0-9]+/).filter(Boolean);
    return kws.some(k => toks.some(t => t.startsWith(kwStem(k)) || (k.length > 3 && lev(t, k) <= (k.length > 6 ? 2 : 1))));
  }

  function makeDrag(el, handle) {
    let on = false, sx = 0, sy = 0, tx = 0, ty = 0;
    const apply = () => {
      el.style.translate = `${tx}px ${ty}px`;
      const r = el.getBoundingClientRect();
      let fx = 0, fy = 0;
      if (r.left < 0) fx = -r.left; else if (r.right > innerWidth) fx = innerWidth - r.right;
      if (r.top < 0) fy = -r.top; else if (r.bottom > innerHeight) fy = innerHeight - r.bottom;
      if (fx || fy) { tx += fx; ty += fy; el.style.translate = `${tx}px ${ty}px`; }
    };
    handle.style.cursor = 'move';
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('button,.cl-x,input,select,textarea,a')) return;
      on = true; sx = e.clientX - tx; sy = e.clientY - ty;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', e => { if (!on) return; tx = e.clientX - sx; ty = e.clientY - sy; apply(); });
    handle.addEventListener('pointerup', () => { on = false; });
  }

  /* =========================================================
     АДМИНИСТРАЦИЯ: подсветка в результатах
     ========================================================= */
  // Для подсветки в результатах берём встроенный список, списки по серверам и список с форума
  function serverAdminGroups(server) {
    const saved = cfg('adminServers') || {};
    const groups = saved[server.id];
    return Array.isArray(groups) && groups.length ? groups : server.groups;
  }
  function allAdmins() {
    const out = [];
    ADMIN_STAFF.forEach(g => g.people.forEach(p => out.push(p)));
    ADMIN_SERVERS.forEach(server => serverAdminGroups(server).forEach(g => g.people.forEach(p => out.push(p))));
    const old = cfg('adminCache');
    if (old && old.length) old.forEach(g => g.people.forEach(p => out.push(p)));
    return out;
  }
  const W = 'A-Za-zА-Яа-яЁё0-9_';
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Регулярка подсветки строится заново: ники админов, марки, ID, деньги и т.д.
  let HL_CACHE = null;
  let SIMILAR_BY_NICK = {};
  let SIMILAR_NICKS = [];
  function buildSimilarAccountIndex(job) {
    const byIp = new Map();
    (job.rows || []).forEach(row => {
      const action = String(row.a || '');
      const ips = [...new Set([...(row.ips || []), ...(action.match(IP_RE) || [])])];
      if (!ips.length) return;
      const names = new Set();
      const re = /(?:игрок(?:у|а)?|аккаунт(?:у|а)?)\s+([A-Za-z][\w.-]{2,})/gi;
      let m;
      while ((m = re.exec(action))) names.add(m[1]);
      const legacy = whoOf(action);
      if (legacy && legacy !== '?') names.add(legacy);
      if (!names.size) return;
      ips.forEach(ip => {
        if (!byIp.has(ip)) byIp.set(ip, new Map());
        names.forEach(name => byIp.get(ip).set(name.toLowerCase(), name));
      });
    });
    SIMILAR_BY_NICK = {};
    byIp.forEach((names, ip) => {
      if (names.size < 2) return;
      const list = [...names.values()];
      list.forEach(name => {
        const key = name.toLowerCase();
        if (!SIMILAR_BY_NICK[key]) SIMILAR_BY_NICK[key] = { accounts: new Set(), ips: new Set() };
        list.filter(other => other.toLowerCase() !== key).forEach(other => SIMILAR_BY_NICK[key].accounts.add(other));
        SIMILAR_BY_NICK[key].ips.add(ip);
      });
    });
    SIMILAR_NICKS = Object.keys(SIMILAR_BY_NICK).sort((a, b) => b.length - a.length);
  }
  function hlRe() {
    if (HL_CACHE) return HL_CACHE;
    const names = new Set();
    allAdmins().forEach(p => { names.add(p[0]); names.add(p[1]); });
    const admList = [...names].sort((a, b) => b.length - a.length).map(escRe).join('|') || '(?!)';
    const similarList = SIMILAR_NICKS.map(escRe).join('|') || '(?!)';
    const brands = BRANDS.map(b => escRe(b).replace(/ /g, '\\s+')).join('|');
    const src =
      `(\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b)` +                                 // 1 IP
      `|(\\d(?:[\\d ,]*\\d)?\\s*(?:руб\\.?|денег))` +                          // 2 деньги
      `|((?<![${W}])AZ(?:[\\s-]?Coins?)?(?![${W}]))` +                          // 3 AZ Coins
      `|(\\((?:ID|id):\\s*\\d+\\))` +                                          // 4 ID скина и машины
      `|((?<![${W}])(?:${admList})(?![${W}]))` +                                // 5 администратор по нику
      `|((?<![${W}])(?:${brands})(?![${W}])(?:\\s+[A-Za-zА-Яа-я]{0,4}\\d[\\w-]*)*)` + // 6 марка и модель
      `|(Администратор\\s+)([^\\s,.:;()\\[\\]<>]+)` +                             // 7-8 Администратор ник
      `|((?<![${W}])(?:${similarList})(?![${W}]))`;                               // 9 схожие аккаунты по IP
    HL_CACHE = new RegExp(src, 'gi');
    return HL_CACHE;
  }
  function resetHl() { HL_CACHE = null; }

  /* =========================================================
     САЙТ: оформление логов (только после входа и если не обновлён)
     ========================================================= */
  const siteStyle = document.createElement('style');
  siteStyle.id = 'cl-site';
  document.head.appendChild(siteStyle);
  const TXT_SEL = 'td,th,label,h1,h2,h3,h4,h5,p,span,.navbar,.navbar-brand,.nav-link,.dropdown-item,.app-nav-menu__item-link,.app-content-body-title,.table-description,.text-muted';
  const CODE_SELS = [
    'input[autocomplete="one-time-code"]', 'input[name*="code" i]', 'input[name*="otp" i]',
    'input[name*="2fa" i]', 'input[name*="token" i]', 'input[id*="code" i]', 'input[placeholder*="код" i]',
  ];
  let curIdx = null, lastIdx = null;

  function colIdx() {
    const row = document.querySelector('table tr');
    if (!row) return null;
    const ths = [...row.children];
    const find = test => {
      const i = ths.findIndex(c => test(c.textContent.replace(/\s+/g, ' ').trim().toLowerCase()));
      return i < 0 ? 0 : i + 1;
    };
    return {
      ip: find(t => /ip/.test(t) && /адрес/.test(t)),
      money: find(t => t.startsWith('данные')),
      date: find(t => /дата|время/.test(t)) || 1,
    };
  }

  function buildSiteCss(idx) {
    const fieldSelectors = [
      'form.filter input', 'form.filter select', 'form.filter textarea',
      'form.filter .form-control', 'form.filter .form-select',
      '.js_toolbar input', '.js_toolbar select', '.js_toolbar .form-select',
      '.select2-container', '.select2-container--default .select2-selection',
      '.select2-selection__rendered', '.select2-selection__arrow', '.select2-search__field',
    ].map(s => `body.cl-bg-on ${s}`).join(',\n');
    const codeRule = CODE_SELS.map(s => `body.cl-bg-on ${s}`).join(',\n') +
      ' { background: #000 !important; background-color: #000 !important; color: #fff !important; -webkit-text-fill-color: #fff !important; border: 1px solid #fff !important; box-shadow: none !important; }';
    let css = `
      html:has(body.cl-bg-on), body.cl-bg-on, body.cl-bg-on html { background: transparent !important; }
      body.cl-bg-on :is(div,section,nav,main,table,thead,tbody,tr,td,th,.card,.card-body,.navbar,.app-sidebar,
        .app-content,.app-content-body,.app-nav,.dropdown-menu,.modal-content,.bg-white,.bg-dark,.bg-light,.shadow-sm) {
        background-color: transparent !important; background-image: none !important; box-shadow: none !important; }
      body.cl-bg-on :is(${TXT_SEL}) { color: #fff !important; }
      ${fieldSelectors} {
        background: transparent !important; background-color: transparent !important; background-image: none !important;
        -webkit-appearance: none !important; appearance: none !important;
        color: #fff !important; -webkit-text-fill-color: #fff !important;
        border: 1px solid rgba(255,255,255,.35) !important; box-shadow: none !important; border-radius: 4px !important; }
      body.cl-bg-on .select2-dropdown { background: #1b1530 !important; }
      body.cl-bg-on .select2-results__option { background: transparent !important; color: #fff !important; }
      body.cl-bg-on form.filter option, body.cl-bg-on select option { background: #1b1530 !important; color: #fff !important; }
      body.cl-bg-on .pagination .page-link, body.cl-bg-on .pagination .page-item > span, body.cl-bg-on .page-link {
        background: transparent !important; background-color: transparent !important;
        color: #fff !important; border: 1px solid rgba(255,255,255,.45) !important; box-shadow: none !important; }
      body.cl-bg-on .pagination .page-item.active .page-link, body.cl-bg-on .pagination .page-item.active > span {
        background-color: #c0392b !important; border-color: #c0392b !important; color: #fff !important; }
      body.cl-ip-hide [data-cl-ip] { filter: blur(6px) !important; }
      body.cl-ip-hide [data-cl-ip], body.cl-ip-hide [data-cl-ip] * { pointer-events: none !important; user-select: none !important; cursor: default !important; }
      ${codeRule}`;
    if (idx) {
      if (idx.money) css += `body.cl-money-hide table tr > :nth-child(${idx.money}) { display: none !important; }`;
      if (idx.date) css += `body.cl-date-hide table tr > :nth-child(${idx.date}) { display: none !important; }`;
      if (idx.ip) css += `body.cl-ip-hide table tr > :nth-child(${idx.ip}) { pointer-events: none !important; user-select: none !important; }`;
    }
    return css;
  }

  const IP_CLS = '.table-secondary,.table-danger,.bg-secondary,.bg-danger,.badge-secondary,.badge-danger,.text-secondary,.text-danger';
  function isGrayRed(el) {
    if (el.matches(IP_CLS)) return true;
    const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (!m) return false;
    const r = +m[1], g = +m[2], b = +m[3], a = m[4] === undefined ? 1 : +m[4];
    if (a < 0.3) return false;
    return (Math.max(r, g, b) - Math.min(r, g, b) < 20 && r > 70 && r < 225) || (r > 150 && g < 120 && b < 120);
  }
  function markIp(idx) {
    document.querySelectorAll('[data-cl-ip]').forEach(e => e.removeAttribute('data-cl-ip'));
    if (!working() || !idx || !idx.ip) return;
    const cells = [...document.querySelectorAll('table tbody tr')].map(tr => tr.children[idx.ip - 1]).filter(Boolean);
    let n = 0;
    cells.forEach(c => [c, ...c.querySelectorAll('*')].forEach(el => {
      if (isGrayRed(el)) { el.setAttribute('data-cl-ip', '1'); n++; }
    }));
    if (!n) cells.forEach(c => c.setAttribute('data-cl-ip', '1'));
  }
  function bgMode() {
    if (!working()) return '';
    const b = cfg('banner');
    if (b === 'custom') return cfg('bgUrl') ? 'img' : '';
    return b === 'black' ? 'black' : '';
  }
  function syncBody() {
    document.body.classList.toggle('cl-bg-on', !!bgMode());
    document.body.classList.toggle('cl-ip-hide', working() && cfg('ipHide'));
    document.body.classList.toggle('cl-money-hide', working() && cfg('moneyHide'));
    document.body.classList.toggle('cl-date-hide', working() && cfg('dateHide'));
  }
  function ensureQuickPrivacyControls() {
    if (!working()) return;
    const candidates = [...document.querySelectorAll('button,input[type=submit],input[type=button]')];
    const apply = candidates.find(el => /применить|apply/i.test(String(el.innerText || el.value || el.textContent || '').trim()));
    if (!apply) return;
    let wrap = document.querySelector('.cl-quick-privacy[data-cl-privacy="1"]');
    if (!wrap || !wrap.isConnected) {
      wrap = document.createElement('span');
      wrap.className = 'cl-quick-privacy';
      wrap.dataset.clPrivacy = '1';
      wrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0 6px 8px;vertical-align:middle';
      wrap.addEventListener('click', event => {
        const button = event.target.closest('button[data-cl-toggle]');
        if (!button) return;
        const key = ({ ip: 'ipHide', money: 'moneyHide', date: 'dateHide' })[button.dataset.clToggle];
        if (!key) return;
        setCfg(key, !cfg(key));
        syncSite(true);
      });
      apply.insertAdjacentElement('afterend', wrap);
    }
    const labels = [['ip', 'IP'], ['money', 'Деньги'], ['date', 'Дата']];
    labels.forEach(([key, label]) => {
      let button = wrap.querySelector(`button[data-cl-toggle="${key}"]`);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.dataset.clToggle = key;
        button.style.cssText = 'appearance:none;border:1px solid rgba(120,120,120,.35);border-radius:7px;padding:6px 9px;background:rgba(127,127,127,.09);color:inherit;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer';
        wrap.appendChild(button);
      }
      const hidden = !!cfg(({ ip: 'ipHide', money: 'moneyHide', date: 'dateHide' })[key]);
      const caption = `${label}: ${hidden ? 'скрыты' : 'видны'}`;
      if (button.textContent !== caption) button.textContent = caption;
      button.setAttribute('aria-pressed', String(hidden));
      button.title = `${hidden ? 'Показать' : 'Скрыть'} ${label.toLowerCase()}`;
      button.style.borderColor = hidden ? 'rgba(124,58,237,.7)' : 'rgba(120,120,120,.35)';
      button.style.background = hidden ? 'rgba(124,58,237,.13)' : 'rgba(127,127,127,.09)';
    });
  }
  function syncSite(force) {
    syncBody();
    ensureQuickPrivacyControls();
    const idx = working() ? colIdx() : null;
    curIdx = idx;
    const key = idx ? `${idx.ip}|${idx.money}|${idx.date}` : '';
    if (force || key !== lastIdx) {
      lastIdx = key;
      siteStyle.textContent = working() ? buildSiteCss(idx) : '';
    }
    markIp(idx);
  }

  const bgHost = document.createElement('div');
  bgHost.id = 'cl-bg-host';
  bgHost.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;display:none';
  document.body.appendChild(bgHost);
  const bgRoot = bgHost.attachShadow({ mode: 'open' });
  bgRoot.innerHTML = '<div id="layer" style="position:fixed;inset:-20px;background-size:cover;background-position:center;background-repeat:no-repeat;will-change:filter"></div>';

  function applyBg() {
    const m = bgMode();
    const layer = bgRoot.getElementById('layer');
    layer.style.backgroundImage = m === 'img' ? `url("${cfg('bgUrl')}")` : 'none';
    layer.style.backgroundColor = m === 'black' ? '#000000' : 'transparent';
    layer.style.filter = m === 'img' && cfg('blur') ? `blur(${cfg('blur')}px)` : 'none';
    bgHost.style.display = m ? 'block' : 'none';
    syncSite(true);
  }
  document.addEventListener('click', e => {
    if (!working() || !cfg('ipHide') || !curIdx || !curIdx.ip) return;
    const td = e.target.closest && e.target.closest('td,th');
    if (!td || !td.parentElement) return;
    if ([...td.parentElement.children].indexOf(td) === curIdx.ip - 1) {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);

  /* =========================================================
     ОКНО СКРИПТА: состояние
     ========================================================= */
  const uiHost = document.createElement('div');
  uiHost.id = 'cl-ui-host';
  uiHost.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483646';
  document.body.appendChild(uiHost);
  const ui = uiHost.attachShadow({ mode: 'open' });
  const q = s => ui.querySelector(s);
  const qa = (s, r = ui) => [...r.querySelectorAll(s)];

  let panel, btn, bubble, sayTimer = null, pending = null, sleeping = false, doneBadge = false;
  let busy = false, curKind = 'probiv', pMode = 'nick', typeOpts = [];
  let shownJob = null, selSet = new Set(), fileLoading = false, tabToken = 0, logsKind = 'virt';
  let flameUid = 0, quoteTimer = null, syncTimer = null;
  const isBusy = () => busy;

  const prop = (id, label, min, max, step, val, unit = '') =>
    `<div class="cl-prop"><div class="cl-prophead"><span>${label}</span><em id="${id}v">${val}${unit}</em></div>` +
    `<input class="cl-range" type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
  const setRange = (id, unit, v) => {
    const el = q('#' + id);
    if (!el) return;
    el.value = v;
    q('#' + id + 'v').textContent = v + unit;
  };
  const bindRange = (id, unit, fn) => {
    const el = q('#' + id);
    el.addEventListener('input', () => {
      q('#' + id + 'v').textContent = el.value + unit;
      fn(+el.value);
    });
  };

  /* =========================================================
     ОБНОВЛЕНИЯ: состояние «не работает» через 24 часа
     ========================================================= */
  function updState() {
    const remote = cfg('updRemote');
    const outdated = !!remote && cmpVer(remote, VERSION_NUM) > 0;
    if (!outdated) return { remote, outdated: false, dead: false, red: false };
    const rec = cfg('outdated');
    const since = rec && rec.ver === remote ? rec.since : Date.now();
    const age = Date.now() - since;
    return { remote, outdated: true, dead: age >= UPD_BLOCK_MS, red: age >= UPD_BLOCK_MS, since };
  }
  // Скрипт работает только для вошедшего пользователя и только при актуальной версии
  function working() { return isLogged() && !updState().dead; }

  /* =========================================================
     ТЕМА
     ========================================================= */
  function getTheme() {
    const raw = cfg('theme') || {};
    const out = {};
    for (const k of Object.keys(DEF_THEME)) {
      let v = raw[k];
      if (typeof v === 'string') v = { g: false, c1: v, c2: v };
      out[k] = { ...DEF_THEME[k], ...(v || {}) };
    }
    return out;
  }
  const fillOf = t => (t.g ? loopGrad2(t.c1, t.c2) : t.c1);
  function applyTheme() {
    const t = getTheme();
    const panelLight = hexLum(t.panel.c1) > 0.6;
    const accLight = hexLum(t.accent.c1) > 0.7;
    const set = (k, v) => uiHost.style.setProperty(k, v);
    set('--cl-accent', t.accent.c1);
    set('--cl-accent-fill', fillOf(t.accent));
    set('--cl-title-fill', t.accent.g ? loopGrad2(t.accent.c1, t.accent.c2) : `linear-gradient(${t.accent.c1},${t.accent.c1})`);
    set('--cl-panel', t.panel.c1);
    set('--cl-panel-fill', fillOf(t.panel));
    set('--cl-hover', t.hover.c1);
    set('--cl-hover-soft', hexRgba(t.hover.c1, 0.13));
    set('--cl-text', panelLight ? '#14121c' : '#ffffff');
    set('--cl-muted', panelLight ? '#5b5670' : '#c4bfd6');
    set('--cl-head', panelLight ? '#0b0a12' : '#ffffff');
    set('--cl-field-bg', panelLight ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)');
    set('--cl-field-text', panelLight ? '#14121c' : '#ffffff');
    set('--cl-on-accent', accLight ? '#000000' : '#ffffff');
    set('--cl-star', panelLight ? '#000000' : '#ffffff');
    const fc = (cfg('fx') || DEF.fx).color || 'auto';
    set('--cl-fxc', fc === 'auto' ? (panelLight ? '#000000' : '#ffffff') : fc);
    if (panel) panel.classList.toggle('cl-ag', !!(t.accent.g || t.hover.g));
    applyMenuBg();
    if (q('#cl-profbtn')) renderProfile();
  }
  // Свой фон меню: цвет и фон менюшки блокируются, надписи белые
  function applyMenuBg() {
    if (!panel) return;
    const u = cfg('menuBg');
    panel.style.backgroundImage = u ? `linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.55)),url("${u}")` : '';
    panel.style.backgroundSize = u ? 'cover' : '';
    panel.style.backgroundPosition = u ? 'center' : '';
    panel.classList.toggle('cl-pg', !u && !!getTheme().panel.g);
    if (u) {
      uiHost.style.setProperty('--cl-text', '#ffffff');
      uiHost.style.setProperty('--cl-head', '#ffffff');
      uiHost.style.setProperty('--cl-muted', '#e5e7eb');
    }
    qa('.th-sec[data-key="accent"],.th-sec[data-key="panel"]').forEach(s => s.classList.toggle('th-locked', !!u));
  }
  function saveTheme(patch) {
    setCfg('theme', { ...getTheme(), ...patch });
    applyTheme();
  }
  const toTh = v => (typeof v === 'string' ? { g: false, c1: v, c2: v } : { ...v });
  function renderThemeSecs() {
    const t = getTheme();
    qa('.th-sec[data-key]').forEach(sec => {
      const key = sec.dataset.key, v = t[key];
      const grad = sec.querySelector('.th-grad');
      if (grad) grad.checked = !!v.g;
      let html;
      if (v.g) {
        html = '<div class="th-row"><span class="th-lab">Цвета</span><div class="th-sw">' + [1, 2].map(slot => {
          const cur = slot === 1 ? v.c1 : v.c2;
          return `<label class="th-c" style="background:${cur}"><input type="color" class="th-picker" data-key="${key}" data-slot="${slot}" value="${cur}"></label>`;
        }).join('') + '</div></div>';
      } else {
        const cur = (v.c1 || '').toLowerCase();
        html = `<div class="th-row"><span class="th-lab">Цвет</span><div class="th-sw">${PALETTE.map(([n, c]) =>
          `<button class="th-c${cur === c ? ' on' : ''}" style="background:${c}" title="${n}" data-key="${key}" data-slot="1" data-c="${c}"></button>`).join('')}
          <label class="th-c th-custom" title="Свой цвет"><input type="color" class="th-picker" data-key="${key}" data-slot="1" value="${cur}"></label></div></div>`;
      }
      const rows = sec.querySelector('.th-rows');
      if (rows) rows.innerHTML = html;
    });
  }
  function setThemePart(key, slot, color) {
    const part = slot === '2' ? 'c2' : 'c1';
    saveTheme({ [key]: { ...getTheme()[key], [part]: color } });
  }

  /* =========================================================
     АНИМАЦИИ, ГЛАВНАЯ, ПЕРСОНАЖ, ФРАЗЫ
     ========================================================= */
  function buildFx(fx, sc) {
    let html = '';
    for (let i = 0; i < fx.count; i++) {
      const left = Math.random() * 100;
      const size = (14 + Math.random() * 12) * sc;
      const dur = fx.speed * (0.8 + Math.random() * 0.4);
      const delay = -Math.random() * fx.speed;
      if (fx.type === 'stars') {
        const s = (2 + Math.random() * 3) * sc;
        html += `<div class="fxs" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;width:${s}px;height:${s}px;animation-duration:${(5 + Math.random() * 6).toFixed(1)}s;animation-delay:${(-Math.random() * 7).toFixed(1)}s"></div>`;
        continue;
      }
      html += `<div class="fxp" style="left:${left}%;animation-duration:${dur}s;animation-delay:${delay}s"><span style="font-size:${size}px">${FX_EMOJI[fx.type] || '❄️'}</span></div>`;
    }
    return html;
  }
  function renderFx() {
    const fx = { ...DEF.fx, ...(cfg('fx') || {}) };
    if (!FX_TYPES.some(f => f[0] === fx.type)) fx.type = 'snow';
    applyTheme();
    const html = fx.type === 'off' ? '' : buildFx(fx, (fx.size || 100) / 100);
    const b = q('#cl-fx');
    if (b) b.innerHTML = html;
  }
  function renderHomeStars() {
    const box = q('#cl-stars');
    if (!box) return;
    box.innerHTML = Array.from({ length: 22 }, () => {
      const s = (1.5 + Math.random() * 2).toFixed(1);
      return `<span class="cl-star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;width:${s}px;height:${s}px;animation-duration:${(5 + Math.random() * 6).toFixed(1)}s;animation-delay:${(-Math.random() * 7).toFixed(1)}s"></span>`;
    }).join('');
  }
  function spawnComet() {
    const box = q('#cl-stars'), home = q('.cl-pane[data-pane="home"]');
    if (!box || !home || !home.classList.contains('act') || !panel.classList.contains('open')) return;
    const c = document.createElement('span');
    c.className = 'cl-comet';
    c.style.left = (10 + Math.random() * 80).toFixed(1) + '%';
    box.appendChild(c);
    setTimeout(() => c.remove(), 2600);
  }
  // Оформление персонажа: цвета меню; анимация идёт от персонажа
  function applyCharTheme(c) {
    saveTheme({ accent: toTh(c.theme.accent), panel: toTh(c.theme.panel), hover: toTh(c.theme.hover) });
    setCfg('fx', { ...cfg('fx'), type: c.fx === 'sakura' ? 'sakura' : c.fx === 'stars' ? 'stars' : 'off' });
    renderFx();
    renderThemeSecs();
  }

  const DOT = { ok: 'ok', warn: 'warn', red: 'off' };
  const btnSize = () => ({ w: btn.offsetWidth || 70, h: btn.offsetHeight || 70 });
  function renderLauncherAvatar() {
    const root = q('#cl-launch-avatar');
    if (!root) return;
    const acc = getAcc();
    const size = Math.round(62 * clamp(+cfg('btnScale') || 1, 0.4, 2.5));
    root.style.width = size + 'px';
    root.style.height = size + 'px';
    root.innerHTML = ringAv(acc, size);
    root.title = acc && acc.avatar ? `Аватар профиля: ${acc.nick}` : `Аватар профиля · ${((acc && acc.nick) || '?')[0].toUpperCase()}`;
  }
  function applyChar() {
    renderLauncherAvatar();
    if (btn) {
      const size = Math.round(70 * clamp(+cfg('btnScale') || 1, 0.4, 2.5));
      btn.style.width = size + 'px';
      btn.style.height = size + 'px';
    }
  }
  function placeBubble() {
    const r = btn.getBoundingClientRect();
    const bw = bubble.offsetWidth || 200, bh = bubble.offsetHeight || 40, gap = 10;
    const cx = v => clamp(v, 8, innerWidth - bw - 8);
    const cy = v => clamp(v, 8, innerHeight - bh - 8);
    let x, y;
    if (r.top >= bh + gap + 8) { y = r.top - bh - gap; x = cx(r.left + r.width / 2 - bw / 2); }
    else if (innerHeight - r.bottom >= bh + gap + 8) { y = r.bottom + gap; x = cx(r.left + r.width / 2 - bw / 2); }
    else if (r.left >= bw + gap + 8) { x = r.left - bw - gap; y = cy(r.top + r.height / 2 - bh / 2); }
    else { x = Math.min(r.right + gap, innerWidth - bw - 8); y = cy(r.top + r.height / 2 - bh / 2); }
    bubble.style.left = x + 'px';
    bubble.style.top = y + 'px';
  }
  function say(text, kind = 'ok', ms = 5000) {
    clearTimeout(sayTimer);
    q('#cl-bubble-text').textContent = text;
    q('#cl-bubble-dot').className = 'cl-dot ' + DOT[kind];
    bubble.classList.add('show');
    placeBubble();
    if (ms > 0) sayTimer = setTimeout(() => bubble.classList.remove('show'), ms);
  }
  function sayOrDefer(fn) {
    if (q('#cl-warn').classList.contains('open')) pending = fn;
    else fn();
  }
  const greetText = nick => `Охае, ${nick}\nТы снова решил поработать, похвально\nУдачи тебе`;
  const newbieText = () => `Охае, ты новенький видимо, я ${currentChar().short}, приятно познакомиться.\nРасполагайся, настраивай скрипт под себя и приступай к работе\nХорошей тебе работы`;
  const doneText = nick => `${nick}, эй, там твои поиски закончились, проверь их пожалуйста 😊`;
  function setBadge(kind) {
    btn.classList.toggle('b-yellow', kind === 'yellow');
    btn.classList.toggle('b-red', kind === 'red');
  }
  function refreshBadge() {
    const s = updState();
    if (sleeping) return setBadge('red');
    if (s.outdated) return setBadge('red');
    if (doneBadge) return setBadge('yellow');
    setBadge('');
  }
  function goSleep() {
    if (sleeping || !working()) return;
    sleeping = true;
    btn.classList.add('sleep');
    refreshBadge();
    say('Спит......', 'red', 0);
  }
  function wakeUp() {
    if (!sleeping) return;
    sleeping = false;
    btn.classList.remove('sleep');
    refreshBadge();
    bubble.classList.remove('show');
  }
  // Цитаты каждые 2 минуты, в любом состоянии
  function startQuotes() {
    clearInterval(quoteTimer);
    quoteTimer = setInterval(() => {
      if (!working() || sleeping) return;
      const [t, a] = QUOTES[Math.floor(Math.random() * QUOTES.length)];
      say(`«${t}»\n— ${a}`, 'ok', 9000);
    }, QUOTE_MS);
  }
  // Смена уровня огонька: персонаж сообщает один раз
  function checkTierChange() {
    const tier = tierOf(((cfg('streak') || {}).days) || 0).id;
    const seen = cfg('tierSeen');
    if (seen && seen !== tier) sayOrDefer(() => say(PHRASE.streak, 'warn', 9000));
    setCfg('tierSeen', tier);
  }

  function renderStatus() {
    const s = updState();
    let kind = 'ok', text = 'Скрипт успешно активирован и готов к работе';
    if (!isLogged()) { kind = 'warn'; text = 'Войди в аккаунт, чтобы начать работу'; }
    else if (s.outdated) { kind = 'warn'; text = 'Вышло новое обновление. Обнови скрипт, иначе через сутки он перестанет работать'; }
    q('#cl-status-dot').className = 'cl-dot ' + DOT[kind];
    q('#cl-status-text').textContent = text;
  }

  /* =========================================================
     АККАУНТЫ, РОЛИ, ОГОНЁК
     ========================================================= */
  function getAcc() {
    const k = cfg('session');
    const accs = cfg('accounts');
    return k && accs[k] ? { key: k, ...accs[k] } : null;
  }
  const isLogged = () => !!getAcc();
  const posOf = acc => (acc.key === OWNER_NICK ? 'Разработчик' : (acc.position || 'Администратор'));
  const curRole = () => { const a = getAcc(); return a ? posOf(a) : 'Пользователь'; };
  const canFilter = f => filtersFor(curRole()).includes(f);
  const saveAcc = (key, patch) => {
    const accs = cfg('accounts');
    accs[key] = { ...accs[key], ...patch };
    setCfg('accounts', accs);
  };
  const touchSeen = () => { const a = getAcc(); if (a) saveAcc(a.key, { seen: Date.now() }); };
  const newSalt = () =>
    [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  async function hashPass(pass, salt) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pass));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function migrateAccounts() {
    const accs = cfg('accounts');
    let changed = false;
    if (cfg('posVer') !== POS_VER) {
      for (const k of Object.keys(accs)) {
        if (k !== OWNER_NICK) accs[k] = { ...accs[k], position: 'Администратор' };
      }
      setCfg('posVer', POS_VER);
      changed = true;
    }
    if (cfg('ownerInit') !== 1) {
      const old = accs[OWNER_NICK] || {};
      const salt = newSalt();
      accs[OWNER_NICK] = {
        ...old, nick: 'Without_Custom', salt,
        hash: await hashPass(OWNER_PASS, salt),
        server: old.server || '602', position: 'Разработчик',
        vk: old.vk || '', tg: old.tg || '',
      };
      setCfg('ownerInit', 1);
      changed = true;
    }
    if (cfg('roleFix') !== 1) {
      if (accs['young_nakamura']) {
        accs['young_nakamura'] = { ...accs['young_nakamura'], position: 'Куратор' };
        changed = true;
      }
      setCfg('roleFix', 1);
    }
    if (changed) setCfg('accounts', accs);
    if (cfg('cdVer') !== 2) { setCfg('cd', CD_DEF); setCfg('perReq', 1000); setCfg('cdVer', 2); }
  }
  function tierOf(days) {
    let t = TIERS[0];
    for (const x of TIERS) if (days >= x.d) t = x;
    return t;
  }
  function touchStreak() {
    const today = dayKey(new Date());
    const st = cfg('streak') || {};
    if (st.last === today) return;
    let days = st.days || 0;
    if (!st.last) days = 1;
    else {
      const gap = dayDiff(st.last, today);
      days = (gap <= STREAK_RESET_DAYS || days >= STREAK_PROTECT) ? days + 1 : 1;
    }
    setCfg('streak', { last: today, days });
  }
  function flameSvg(tier, size) {
    const id = 'f' + (++flameUid);
    const c = tier.c, dim = tier.id === 'dim', grad = tier.id === 'grad';
    const st = arr => arr.map((col, i) => `<stop offset="${(i / (arr.length - 1)).toFixed(2)}" stop-color="${col}"/>`).join('');
    const outer = grad ? ['#fde047', '#f97316', '#ef4444', '#ec4899', '#8b5cf6'] : [mixHex(c, '#ffffff', 0.35), mixHex(c, '#000000', 0.35)];
    const mid = grad ? ['#fef08a', '#fb7185', '#f0abfc', '#67e8f9'] : [mixHex(c, '#ffffff', 0.65), mixHex(c, '#ffffff', 0.15)];
    const stroke = grad ? ' stroke="#000" stroke-width=".7"' : '';
    return `<svg class="flame${grad ? ' fl-grad' : ''}" width="${Math.round(size * 0.75)}" height="${size}" viewBox="0 0 24 32" style="${dim ? 'opacity:.55' : `filter:drop-shadow(0 0 6px ${hexRgba(c, 0.6)})`}">
      <defs>
        <linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1">${st(outer)}</linearGradient>
        <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1">${st(mid)}</linearGradient>
        <radialGradient id="${id}c" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#fff3b0"/></radialGradient>
      </defs>
      <path class="fl-o" fill="url(#${id}o)"${stroke} d="M12 1C13 7 20 10 20 19A8 8 0 0 1 4 19C4 14 7 11.5 8.5 8.5C9.5 10.5 10.5 11 11.2 11C11.5 7.5 11 4 12 1Z"/>
      <path class="fl-m" fill="url(#${id}m)" d="M12 11C12.5 14 16.5 15.5 16.5 20.5A4.5 4.5 0 0 1 7.5 20.5C7.5 17.5 9.5 16 10.5 13.5C11.2 14.5 11.7 14.5 12 11Z"/>
      <path class="fl-c" fill="url(#${id}c)" d="M12 17C12.4 18.5 14 19.5 14 22A2 2 0 0 1 10 22C10 20 11.6 19.2 12 17Z"/>
    </svg>`;
  }

  /* =========================================================
     ПРОФИЛЬ
     ========================================================= */
  const fitOf = acc => ({ z: 1, x: 50, y: 50, ...((acc && acc.avFit) || {}) });
  const bnFitOf = acc => ({ z: 1, x: 50, y: 50, ...((acc && acc.bnFit) || {}) });
  const imgFitStyle = f => `object-fit:cover;object-position:${f.x}% ${f.y}%;transform:scale(${f.z})`;
  const bgFitStyle = (url, f) => `background-image:url("${url}");background-size:${f.z > 1 ? f.z * 100 + '%' : 'cover'};background-position:${f.x}% ${f.y}%;background-repeat:no-repeat`;
  function avatarHtml(acc, size) {
    if (acc && acc.avatar) {
      return `<img class="cl-avimg" src="${esc(acc.avatar)}" alt="" style="width:${size}px;height:${size}px;${imgFitStyle(fitOf(acc))}">`;
    }
    const light = hexLum(getTheme().panel.c1) > 0.5;
    const L = ((acc && acc.nick) || '?')[0].toUpperCase();
    return `<div class="cl-avl" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px;background:var(--cl-panel-fill);color:${light ? '#000' : '#fff'}">${esc(L)}</div>`;
  }
  // Обводка аватара: при фоне меню не красится, остаётся нейтральной
  function ringAv(acc, size) {
    if (cfg('menuBg')) {
      return `<span style="display:inline-flex;padding:3px;border-radius:50%;background:rgba(127,127,127,.5)">${avatarHtml(acc, size)}</span>`;
    }
    return `<span class="cl-ring" style="background-image:${roleGrad(curRole())}">${avatarHtml(acc, size)}</span>`;
  }
  function renderProfile() {
    const acc = getAcc();
    const days = (cfg('streak') || {}).days || 0;
    const t = tierOf(days);
    const role = acc ? curRole() : '';
    const plain = !!cfg('menuBg');
    q('#cl-cover').style.cssText = acc && acc.banner ? bgFitStyle(acc.banner, bnFitOf(acc)) : '';
    q('#cl-av').innerHTML = ringAv(acc, 124);
    q('#cl-profbtn-av').innerHTML = ringAv(acc, 40);
    renderLauncherAvatar();
    const nick = q('#cl-pnick');
    nick.textContent = acc ? acc.nick : 'Гость';
    nick.className = 'cl-nick' + (acc && !plain ? ' role' : '');
    nick.style.backgroundImage = acc && !plain ? roleGrad(role) : '';
    q('#cl-badges').innerHTML = acc
      ? `<span class="cl-badge" style="${plain ? 'background:rgba(127,127,127,.6)' : `background-image:${roleGrad(role)}`}">${esc(role)}</span>` : '';
    let conn = '';
    if (acc) {
      conn += `<div class="cl-cline"><span>Сервер:</span><b>[${esc(acc.server)}] ${esc(serverName(acc.server))}</b></div>`;
      if (acc.vk) conn += `<div class="cl-cline"><span>VK:</span><b>${linkHtml(acc.vk)}</b></div>`;
      if (acc.tg) conn += `<div class="cl-cline"><span>TG:</span><b><a href="https://t.me/${esc(String(acc.tg).replace(/^@/, ''))}" target="_blank" rel="noopener noreferrer">${esc(acc.tg)}</a></b></div>`;
    }
    q('#cl-conn').innerHTML = `<div class="cl-sec">Связь:</div>${conn}`;
    q('#cl-flame').innerHTML = flameSvg(t, 44);
    q('#cl-streakdays').textContent = `${days} ${plural(days, ['день', 'дня', 'дней'])}`;
    q('#cl-flametip').innerHTML = TIERS.filter(x => x.d > 0).map(x =>
      `<div class="cl-tline">${flameSvg(x, 22)}<em>${x.d} ${plural(x.d, ['день', 'дня', 'дней'])}</em><span>${x.name}</span></div>`).join('') +
      `<div class="cl-tnote"><p>Если не зайдете в течение ${STREAK_RESET_DAYS} дней — огонёк будет сброшен.</p><p>При достижении ${STREAK_PROTECT} дней — огонёк не сбросится.</p></div>`;
  }
  function renderAccountForm() {
    const acc = getAcc() || {};
    q('#cl-av-zone').innerHTML = avatarHtml(acc, 112);
    q('#cl-bn-prev').style.cssText = acc.banner ? bgFitStyle(acc.banner, bnFitOf(acc)) : '';
    const af = fitOf(acc), bf = bnFitOf(acc);
    q('#fz-av').value = af.z; q('#fx-av').value = af.x; q('#fy-av').value = af.y;
    q('#fz-bn').value = bf.z; q('#fx-bn').value = bf.x; q('#fy-bn').value = bf.y;
    q('#cl-vk').value = acc.vk || '';
    q('#cl-tg').value = acc.tg || '';
    q('#cl-warnoff').checked = !!cfg('warnOff');
    if (acc.server) q('#cl-acc-server').value = acc.server;
    const posSel = q('#cl-acc-pos'), own = acc.key === OWNER_NICK;
    const cur = acc.position || 'Администратор';
    const opts = own ? ['Разработчик'] : (SELF_POSITIONS.includes(cur) ? SELF_POSITIONS : [cur, ...SELF_POSITIONS]);
    posSel.innerHTML = opts.map(p => `<option value="${p}">${p}</option>`).join('');
    posSel.disabled = own;
    q('#cl-acc-posgo').disabled = own;
    if (!own) posSel.value = cur;
    q('#cl-delacc').style.display = own ? 'none' : '';
  }

  /* =========================================================
     НАСТРОЙКИ
     ========================================================= */
  function renderBgPreview() {
    qa('.cl-banner-r').forEach(r => { r.checked = r.value === (cfg('banner') || ''); });
    setRange('cl-blur', ' px', cfg('blur'));
    q('#cl-custom-box').style.display = cfg('banner') === 'custom' ? '' : 'none';
    renderBgBtns();
  }
  function renderBgBtns() {
    const row = q('#cl-bgbtns');
    if (!row) return;
    row.style.display = (cfg('bgUrl') || cfg('bgPrev')) ? '' : 'none';
    q('#cl-bg-restore').disabled = !cfg('bgPrev');
  }
  function renderMenuBgBtns() {
    const row = q('#cl-mbbtns');
    if (!row) return;
    row.style.display = (cfg('menuBg') || cfg('menuBgPrev')) ? '' : 'none';
    q('#cl-mb-restore').disabled = !cfg('menuBgPrev');
  }
  function syncSettingsUI() {
    renderBgPreview();
    renderMenuBgBtns();
    qa('input[name="cl-per"]').forEach(r => { r.checked = +r.value === perReq(); });
    qa('input[name="cl-lim"]').forEach(r => { r.checked = +r.value === +cfg('limit'); });
    q('#cl-cd-in').value = cdSec();
    q('#cl-ipb').checked = !!cfg('ipHide');
    q('#cl-moneyb').checked = !!cfg('moneyHide');
    q('#cl-dateb').checked = !!cfg('dateHide');
    q('#cl-limon').checked = !!cfg('limitOn');
    const all = !!cfg('allowDl');
    q('#cl-allowdl').checked = all;
    q('#cl-savelogs').checked = !!cfg('saveLogs');
    q('#cl-savefile').checked = !!cfg('saveFile');
    q('#cl-savelogs').disabled = all;
    q('#cl-savefile').disabled = all;
    q('#cl-savelogs').closest('.cl-sw').classList.toggle('dis', all);
    q('#cl-savefile').closest('.cl-sw').classList.toggle('dis', all);
    const fx = { ...DEF.fx, ...(cfg('fx') || {}) };
    qa('input[name="cl-fxt"]').forEach(r => { r.checked = r.value === fx.type; });
    q('#cl-fx-color').value = fx.color;
    setRange('cl-fx-count', '', fx.count);
    setRange('cl-fx-speed', ' сек', fx.speed);
    setRange('cl-fx-size', '%', fx.size || 100);
    qa('input[name="cl-char"]').forEach(r => { r.checked = r.value === cfg('char'); });
    const charThemeInput = q('#cl-chartheme');
    if (charThemeInput) charThemeInput.checked = !!cfg('charTheme');
    setRange('cl-scale', '%', Math.round((+cfg('btnScale') || 1) * 100));
    renderThemeSecs();
  }
  function resetLogsSettings() {
    ['bgUrl', 'bgPrev', 'banner', 'blur', 'ipHide', 'dateHide', 'moneyHide', 'perReq', 'cd', 'saveLogs', 'saveFile', 'allowDl', 'limit', 'limitOn']
      .forEach(k => setCfg(k, DEF[k]));
    applyBg(); syncSettingsUI(); renderLogs();
    q('#cl-bg-msg').textContent = '';
    q('#cl-reset-logs-msg').textContent = 'Настройки логов сброшены';
  }
  function resetScriptSettings() {
    ['theme', 'fx', 'panelSize', 'menuBg', 'menuBgPrev', 'char', 'charTheme', 'btnScale'].forEach(k => setCfg(k, DEF[k]));
    panel.style.width = ''; panel.style.height = '';
    applyTheme(); applyChar(); renderFx(); syncSettingsUI(); renderProfile();
    q('#cl-reset-script-msg').textContent = 'Настройки скрипта сброшены';
  }
  // Своя картинка сохраняется в «предыдущую», чтобы её можно было восстановить
  function setBgTo(urlK, prevK, src) {
    const cur = cfg(urlK);
    if (cur && cur !== src) setCfg(prevK, cur);
    setCfg(urlK, src);
  }
  function resetBg(urlK, prevK) {
    const cur = cfg(urlK);
    if (cur) setCfg(prevK, cur);
    setCfg(urlK, '');
  }
  function restoreBg(urlK, prevK) {
    const prev = cfg(prevK);
    if (!prev) return false;
    setCfg(prevK, cfg(urlK));
    setCfg(urlK, prev);
    return true;
  }

  /* =========================================================
     ЗАГРУЗКА КАРТИНОК
     ========================================================= */
  function readFile(file, maxMB) {
    return new Promise((res, rej) => {
      if (!file.type.startsWith('image/')) return rej(new Error('это не картинка'));
      if (file.size > maxMB * 1024 * 1024) return rej(new Error(`файл больше ${maxMB} МБ`));
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(new Error('не удалось прочитать файл'));
      fr.readAsDataURL(file);
    });
  }
  function checkImageUrl(u) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(u);
      im.onerror = () => rej(new Error('сайт не отдаёт картинку по этой ссылке'));
      im.src = u;
    });
  }
  function bindUploader(o) {
    const say2 = s => { o.status.textContent = s; };
    const finish = async src => {
      try { await o.apply(src); say2('Готово, применено'); }
      catch (e) { say2('Ошибка: ' + e.message); }
    };
    const fromFile = async file => {
      try { say2('Читаю файл…'); await finish(await readFile(file, MAX_UPLOAD_MB)); }
      catch (e) { say2('Ошибка: ' + e.message); }
    };
    const fromUrl = async u => {
      say2('Проверяю ссылку…');
      try { await checkImageUrl(u); await finish(u); }
      catch (e) { say2('Ошибка: ' + e.message); }
    };
    o.zone.addEventListener('click', () => o.input.click());
    o.zone.addEventListener('keydown', e => { if (e.key === 'Enter') o.input.click(); });
    o.input.addEventListener('change', () => {
      if (o.input.files[0]) fromFile(o.input.files[0]);
      o.input.value = '';
    });
    o.zone.addEventListener('dragover', e => e.preventDefault());
    o.zone.addEventListener('drop', e => {
      e.preventDefault();
      const f = [...((e.dataTransfer && e.dataTransfer.files) || [])].find(x => x.type.startsWith('image/'));
      if (f) return fromFile(f);
      const txt = ((e.dataTransfer && e.dataTransfer.getData('text/uri-list')) || '').trim();
      if (txt) fromUrl(txt); else say2('Перетащи картинку или ссылку на неё');
    });
    o.urlBtn.addEventListener('click', () => {
      const u = o.urlInput.value.trim();
      if (!/^https?:\/\//i.test(u)) return say2('Вставь ссылку, которая начинается с https://');
      fromUrl(u);
    });
    o.urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') o.urlBtn.click(); });
    o.pasteBtn.addEventListener('click', async () => {
      try {
        const items = await navigator.clipboard.read();
        for (const it of items) {
          const t = it.types.find(x => x.startsWith('image/'));
          if (t) return fromFile(new File([await it.getType(t)], 'clipboard', { type: t }));
        }
        const txt = (await navigator.clipboard.readText()).trim();
        if (/^https?:\/\//i.test(txt)) return fromUrl(txt);
        say2('В буфере нет картинки или ссылки');
      } catch (e) {
        say2('Не удалось прочитать буфер обмена');
      }
    });
  }
  function bindBgField(o) {
    const apply = src => {
      setBgTo(o.urlK, o.prevK, src);
      o.inp.value = '';
      o.onApply();
      o.msg.textContent = 'Фон применён';
    };
    const fromFile = async f => {
      try { o.msg.textContent = 'Читаю файл…'; apply(await readFile(f, MAX_UPLOAD_MB)); }
      catch (e) { o.msg.textContent = 'Ошибка: ' + e.message; }
    };
    const fromUrl = async u => {
      if (!/^https?:\/\//i.test(u)) return;
      try { o.msg.textContent = 'Проверяю ссылку…'; await checkImageUrl(u); apply(u); }
      catch (e) { o.msg.textContent = 'Ошибка: ' + e.message; }
    };
    o.inp.addEventListener('paste', e => {
      const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => x.type.startsWith('image/'));
      if (f) { e.preventDefault(); fromFile(f); return; }
      setTimeout(() => fromUrl(o.inp.value.trim()), 0);
    });
    o.inp.addEventListener('keydown', e => { if (e.key === 'Enter') fromUrl(o.inp.value.trim()); });
    o.inp.addEventListener('dragover', e => e.preventDefault());
    o.inp.addEventListener('drop', e => {
      e.preventDefault();
      const f = [...((e.dataTransfer && e.dataTransfer.files) || [])].find(x => x.type.startsWith('image/'));
      if (f) return fromFile(f);
      const txt = ((e.dataTransfer && e.dataTransfer.getData('text/uri-list')) || '').trim();
      if (txt) fromUrl(txt);
    });
    o.pick.onclick = () => o.file.click();
    o.file.addEventListener('change', () => { if (o.file.files[0]) fromFile(o.file.files[0]); o.file.value = ''; });
  }

  /* =========================================================
     ПРОФИЛЬ: действия
     ========================================================= */
  async function changeNick() {
    const say3 = s => { q('#cl-acc-msg1').textContent = s; };
    const acc = getAcc();
    if (!acc) return;
    const nn = q('#cl-acc-nick').value.trim();
    const pass = q('#cl-acc-pass1').value;
    if (!/^[\w.\-]{3,24}$/.test(nn)) return say3('Ник: 3–24 символа, буквы, цифры, _ . -');
    const accs = cfg('accounts');
    const rec = accs[acc.key];
    if ((await hashPass(pass, rec.salt)) !== rec.hash) return say3('Неверный пароль');
    const nk = nn.toLowerCase();
    if (nk !== acc.key && accs[nk]) return say3('Такой ник уже занят');
    if (nk !== acc.key) delete accs[acc.key];
    accs[nk] = { ...rec, nick: nn };
    setCfg('accounts', accs);
    setCfg('session', nk);
    q('#cl-acc-nick').value = '';
    q('#cl-acc-pass1').value = '';
    renderAuth();
    say3('Ник изменён на ' + nn);
  }
  async function changePass() {
    const say3 = s => { q('#cl-acc-msg2').textContent = s; };
    const acc = getAcc();
    if (!acc) return;
    const oldP = q('#cl-acc-oldp').value, newP = q('#cl-acc-newp').value;
    if (newP.length < 4) return say3('Новый пароль минимум 4 символа');
    const accs = cfg('accounts');
    const rec = accs[acc.key];
    if ((await hashPass(oldP, rec.salt)) !== rec.hash) return say3('Старый пароль неверный');
    const salt = newSalt();
    accs[acc.key] = { ...rec, salt, hash: await hashPass(newP, salt) };
    setCfg('accounts', accs);
    q('#cl-acc-oldp').value = '';
    q('#cl-acc-newp').value = '';
    say3('Пароль изменён');
  }
  function changeServer() {
    const acc = getAcc();
    if (!acc) return;
    saveAcc(acc.key, { server: q('#cl-acc-server').value });
    renderAuth();
    q('#cl-acc-msg1').textContent = 'Сервер сохранён';
  }
  function changePosition() {
    const acc = getAcc();
    if (!acc || acc.key === OWNER_NICK) return;
    const v = q('#cl-acc-pos').value;
    if (!SELF_POSITIONS.includes(v) && v !== acc.position) return;
    saveAcc(acc.key, { position: v });
    renderAuth();
    q('#cl-acc-msg3').textContent = 'Роль сохранена: ' + v;
  }
  function saveContacts() {
    const acc = getAcc();
    if (!acc) return;
    const vk = q('#cl-vk').value.trim(), tg = q('#cl-tg').value.trim();
    if (vk && !/^https?:\/\//i.test(vk) && !/vk\.(com|ru)/i.test(vk)) {
      q('#cl-ct-msg').textContent = 'Ссылка VK: вставь адрес, например https://vk.ru/имя';
      return;
    }
    saveAcc(acc.key, { vk, tg });
    renderAuth();
    q('#cl-ct-msg').textContent = 'Связь сохранена';
  }
  function logout() {
    setCfg('session', null);
    renderAuth();
    applyBg();
    refreshUpdate(false);
    activateTab('home', true);
  }
  function renderDel() {
    const m = q('#cl-del'), box = q('#cl-del-box'), s = m.dataset.step;
    const btn2 = (act, label, cls) => `<button class="cl-btnp ${cls}" data-d="${act}">${label}</button>`;
    let h, btns;
    if (s === '1') {
      h = '<div class="cl-del-steps">Шаг 1 из 3</div><h3>Удалить аккаунт и скрипт?</h3><p>Аккаунт, профиль, настройки и данные скрипта будут удалены из этого браузера.</p>';
      btns = btn2('cancel', 'Отмена', 'sec') + btn2('next', 'Далее', 'danger');
    } else if (s === '2') {
      h = '<div class="cl-del-steps">Шаг 2 из 3</div><h3>Вернуть назад будет нельзя</h3><p>Восстановить аккаунт и данные после удаления не получится.</p>';
      btns = btn2('cancel', 'Отмена', 'sec') + btn2('next', 'Я понимаю, далее', 'danger');
    } else if (s === '3') {
      h = '<div class="cl-del-steps">Шаг 3 из 3</div><h3>Сохранить лог проверок?</h3><p>Перед удалением можно скачать все сохранённые проверки одним файлом.</p>';
      btns = btn2('del-no', 'Не сохранять, удалить', 'danger') + btn2('del-yes', 'Сохранить и удалить', 'danger') + btn2('cancel', 'Отмена', 'sec');
    } else {
      h = '<h3>Аккаунт удалён</h3><p>Данные очищены. Чтобы полностью убрать скрипт, удали его в Tampermonkey.</p>';
      btns = btn2('close', 'Закрыть', 'sec');
    }
    box.innerHTML = `${h}<div class="cl-del-row">${btns}</div>`;
  }
  function openDel() {
    const m = q('#cl-del');
    m.dataset.step = '1';
    renderDel();
    m.classList.add('open');
  }
  function performDelete(save) {
    if (save && cfg('jobs').length) {
      const text = cfg('jobs').map(j => jobTxt(j, j.done ? 'готово' : 'остановлено')).join('\n\n' + '='.repeat(50) + '\n\n');
      saveText(`CustomLogs_все_проверки_${fileDate(Date.now())}.txt`, text);
    }
    Object.keys(KEY).forEach(k => GM_setValue(KEY[k], DEF[k]));
    GM_setValue('cl_deleted', true);
    q('#cl-del').dataset.step = 'done';
    renderDel();
    panel.classList.remove('open');
    btn.style.display = 'none';
    bgHost.style.display = 'none';
  }

  /* =========================================================
     ВЫХОД ИЗ СКРИПТА И «НЕ РАБОТАЕТ»
     ========================================================= */
  // Выход: данные аккаунта стираются, интерфейс убирается до перезагрузки страницы
  function exitScript() {
    setCfg('session', null);
    GM_setValue(KEY.session, null);
    siteStyle.textContent = '';
    bgHost.remove();
    uiHost.remove();
  }
  function openDead() {
    const box = q('#cl-dead');
    if (!box) return;
    box.classList.add('open');
  }
  function renderDead() {
    const box = q('#cl-dead-box');
    if (!box) return;
    box.innerHTML = `<div class="cl-warn-ico">!</div><h3>Скрипт не обновлён</h3>
      <p class="cl-deadtxt">Охао, ты не обновлял скрипт, мне это не нравится, поэтому обнови.</p>
      <div class="cl-del-row">
        <button class="cl-btnp" id="cl-dead-upd">Обновить скрипт</button>
        <button class="cl-btnp sec danger" id="cl-dead-exit">Выйти из скрипта</button>
      </div>`;
    q('#cl-dead-upd').onclick = () => window.open(UPDATE_URL, '_blank');
    q('#cl-dead-exit').onclick = exitScript;
  }

  /* =========================================================
     ОБНОВЛЕНИЯ
     ========================================================= */
  function fetchText(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(),
        nocache: true,
        onload: r => (r.status === 200 ? resolve(r.responseText) : reject(new Error('HTTP ' + r.status))),
        onerror: () => reject(new Error('нет связи с GitHub')),
      });
    });
  }
  function refreshUpdate() {
    const s = updState();
    refreshBadge();
    panel.classList.toggle('blocked', s.dead);
    q('.cl-tab[data-tab="update"]').classList.toggle('upd', s.outdated);
    q('#cl-upd-remote').textContent = s.outdated
      ? `Доступная версия: v${s.remote} — обнови скрипт, иначе через сутки он перестанет работать`
      : (s.remote ? `Доступная версия: v${s.remote} — у тебя актуальная` : 'Доступная версия: неизвестно');
    if (s.outdated && cfg('autoUpd') && cfg('autoTried') !== s.remote) {
      setCfg('autoTried', s.remote);
      window.open(UPDATE_URL, '_blank');
    }
    renderStatus();
    renderDead();
  }
  async function checkUpdate(manual) {
    const msg = q('#cl-upd-msg');
    if (manual) msg.textContent = 'Проверяю…';
    try {
      const text = await fetchText(UPDATE_URL);
      const m = text.match(/@version\s+([\d.]+)/);
      if (!m) throw new Error('версия не найдена в файле');
      const remote = m[1];
      setCfg('updRemote', remote);
      const rec = cfg('outdated');
      if (cmpVer(remote, VERSION_NUM) > 0) {
        // Время отсчёта начинается, когда скрипт впервые увидел новую версию
        if (!rec || rec.ver !== remote) setCfg('outdated', { ver: remote, since: Date.now() });
      } else if (rec) {
        setCfg('outdated', null);
      }
      refreshUpdate();
      if (manual) {
        msg.textContent = cmpVer(remote, VERSION_NUM) > 0
          ? `Есть обновление: ${VERSION_NUM} → ${remote}. Нажми «Скачать».`
          : `У тебя последняя версия (${VERSION_NUM}).`;
      }
    } catch (e) {
      if (manual) msg.textContent = 'Не удалось проверить: ' + e.message;
    }
  }
  const GROUPS = ['Добавлено', 'Изменено', 'Исправлено', 'Удалено'];
  function itemsHtml(items) {
    return GROUPS.map(g => (items || []).filter(i => i.type === g)
      .map(i => `<div class="ch-item"><span class="tag t-${esc(g)}">${esc(g)}</span><span>${esc(i.text)}</span></div>`).join('')).join('')
      || '<div class="info">Список изменений не указан</div>';
  }
  function renderVersions() {
    q('#cl-verlist').innerHTML = CHANGELOG.slice(0, 5).map((e, i) => `
      <details class="ver"${i === 0 ? ' open' : ''}>
        <summary><span>v${esc(e.version)} · ${esc(e.date || '')}${i === 0 ? ' · последняя' : ''}${e.global ? '<span class="glob">Глобальное обновление</span>' : ''}</span></summary>
        <div class="ver-body">${itemsHtml(e.items)}</div>
      </details>`).join('');
  }
  function showUpdatePopupIfNeeded() {
    const last = cfg('lastSeen');
    if (!last) { setCfg('lastSeen', VERSION_NUM); return; }
    if (last === VERSION_NUM) return;
    setCfg('lastSeen', VERSION_NUM);
    const entry = CHANGELOG.find(e => e.version === VERSION_NUM);
    q('#cl-upv').textContent = 'v' + VERSION_NUM;
    q('#cl-upglobal').style.display = entry && entry.global ? 'inline-block' : 'none';
    q('#cl-upbody').innerHTML = entry ? itemsHtml(entry.items) : '<div class="info">Исправления в этой версии</div>';
    q('#cl-upbar-i').style.animationDuration = POPUP_MS + 'ms';
    const pop = q('#cl-upopup');
    pop.classList.add('open');
    const close = () => pop.classList.remove('open');
    q('#cl-upclose').onclick = close;
    setTimeout(close, POPUP_MS);
  }
  function closeWarn() {
    q('#cl-warn').classList.remove('open');
    if (pending) { const f = pending; pending = null; f(); }
  }
  function showWarn() {
    if (cfg('warnOff')) return;
    const w = q('#cl-warn');
    const bar = q('#cl-warn-i');
    bar.style.animation = 'none';
    void w.offsetWidth;
    bar.style.animation = '';
    w.classList.add('open');
    clearTimeout(showWarn.t);
    showWarn.t = setTimeout(closeWarn, WARN_MS);
  }
  function applyLimit() {
    if (!working() || !cfg('limitOn')) return;
    const sel = document.querySelector('select[name="limit"]');
    if (!sel) return;
    const want = String(cfg('limit'));
    if (sel.value === want) { sessionStorage.removeItem('cl_lim_tries'); return; }
    const tries = +(sessionStorage.getItem('cl_lim_tries') || 0);
    if (tries >= 2) return;
    sessionStorage.setItem('cl_lim_tries', String(tries + 1));
    const url = new URL(location.href);
    url.searchParams.set('limit', want);
    location.href = url.toString();
  }

  /* =========================================================
     НАВИГАЦИЯ
     ========================================================= */
  function applyAccess() {
    qa('.fcard').forEach(c => { c.style.display = canFilter(c.dataset.f) ? '' : 'none'; });
  }
  function renderAuth() {
    const acc = getAcc();
    panel.classList.toggle('logged', !!acc);
    if (acc) q('#cl-acc-server').value = acc.server;
    renderProfile();
    renderAccountForm();
    renderStatus();
    renderResumeBtns();
    renderLogs();
    renderAdmin();
    applyAccess();
  }
  function showFilter(kind) {
    qa('.f-view').forEach(v => v.classList.remove('act'));
    q(kind ? '#f-' + kind : '#f-menu').classList.add('act');
  }
  function showTech(kind) {
    qa('.t-view').forEach(v => v.classList.remove('act'));
    q('#t-' + (kind || 'menu')).classList.add('act');
  }
  function placePanel() {
    const w = panel.offsetWidth, h = panel.offsetHeight;
    const p = cfg('panelPos');
    const x = p ? clamp(p.x, 0, Math.max(0, innerWidth - w)) : (innerWidth - w) / 2;
    const y = p ? clamp(p.y, 0, Math.max(0, innerHeight - h)) : (innerHeight - h) / 2;
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
  }
  function togglePanel(force) {
    if (updState().dead) return openDead();
    const open = force ?? !panel.classList.contains('open');
    if (open) {
      placePanel();
      doneBadge = false;
      refreshBadge();
      touchSeen();
      renderHomeStars();
    }
    panel.classList.toggle('open', open);
  }
  function setActive(name) {
    qa('.cl-tab').forEach(t => t.classList.toggle('act', t.dataset.tab === name));
    qa('.cl-pane').forEach(p => p.classList.toggle('act', p.dataset.pane === name));
    qa('.cl-profbtn').forEach(p => p.classList.toggle('act', name === 'profile'));
    if (name === 'filters') showFilter(null);
    if (name === 'settings') showTech(null);
    if (name === 'logs') renderLogs();
    if (name === 'admin') {
      renderAdmin();
      const saved = cfg('adminServers') || {};
      if (!adminAutoTried && ADMIN_SERVERS.some(server => !Array.isArray(saved[server.id]) || !saved[server.id].length)) {
        adminAutoTried = true;
        reloadAdmins(false);
      }
    }
    if (name === 'home') renderHomeStars();
  }
  function activateTab(name, instant) {
    const my = ++tabToken;
    const cur = qa('.cl-pane.act')[0];
    if (!instant && cur && cur.dataset.pane !== name && panel.classList.contains('open')) {
      cur.classList.add('leaving');
      setTimeout(() => {
        if (my !== tabToken) return;
        cur.classList.remove('leaving');
        setActive(name);
      }, 200);
    } else {
      setActive(name);
    }
  }
  function openAccount() {
    const my = ++tabToken;
    const cur = qa('.cl-pane.act')[0];
    const go = () => {
      qa('.cl-tab').forEach(t => t.classList.remove('act'));
      qa('.cl-profbtn').forEach(p => p.classList.add('act'));
      qa('.cl-pane').forEach(p => p.classList.toggle('act', p.dataset.pane === 'account'));
      renderAccountForm();
    };
    if (cur) { cur.classList.add('leaving'); setTimeout(() => { if (my === tabToken) { cur.classList.remove('leaving'); go(); } }, 200); }
    else go();
  }
/* =========================================================
     ПОСТРОЕНИЕ ИНТЕРФЕЙСА
     ========================================================= */
  function buildUI() {
    const serverOpts = SERVERS.map(([n, name]) => `<option value="${n}">[${n}] ${name}</option>`).join('');
    const [wFrom, wTo] = weekRange();
    const limitRadios = LIMITS.map(n => `<label><input type="radio" name="cl-lim" value="${n}"><span>${n}</span></label>`).join('');
    const perRadios = PER_OPTIONS.map(n => `<label><input type="radio" name="cl-per" value="${n}"><span>${n}</span></label>`).join('');
    const bannerRadios = [['', 'Стоковый'], ['black', 'Чёрный'], ['custom', 'Кастомный']].map(([v, n]) =>
      `<label><input type="radio" class="cl-banner-r" name="cl-banner" value="${v}"><span>${n}</span></label>`).join('');
    const fxChips = FX_TYPES.map(([v, n, e]) =>
      `<label><input type="radio" name="cl-fxt" value="${v}">${e ? e + ' ' : ''}${n}</label>`).join('');
    const fxColorOpts = FX_COLORS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
    const charCards = CHARS.map(c =>
      `<label><input type="radio" name="cl-char" value="${c.id}"><img src="${charImg(c)}" alt=""><span>${c.name}</span></label>`).join('');
    const typeOptsHtml = typeOpts.map(o => `<option value="${esc(o.label)}"></option>`).join('');
    const typeSelOpts = typeOpts.map(o => `<option value="${esc(o.label)}">${esc(o.label)}</option>`).join('');
    const themeSec = key => `
      <div class="th-sec" data-key="${key}">
        <div class="cl-secrow"><div class="cl-sec" style="margin:0">${THEME_LABELS[key]}</div>
          <button class="cl-btnp small sec th-reset" data-key="${key}">Сбросить</button></div>
        <label class="cl-sw"><span>Градиент</span><input type="checkbox" class="th-grad" data-key="${key}"></label>
        <div class="th-rows"></div>
      </div>`;
    const rng = (key, label) => `
      <div class="cl-rng-lbl">${label}</div>
      <div class="cl-rng">
        <input class="cl-in" id="cl-f-${key}-a" placeholder="ОТ">
        <input class="cl-in" id="cl-f-${key}-b" placeholder="ДО">
      </div>`;
    const runRow = (kind, goId, goLabel) => `
      <div class="cl-center"><button class="cl-btnp" id="${goId}">${goLabel}</button></div>
      <div class="cl-center"><button class="cl-btnp sec cl-stop" data-kind="${kind}">СТОП</button><button class="cl-btnp sec cl-res" data-kind="${kind}">Продолжить</button></div>`;

    ui.innerHTML = `
      <style>${CSS}</style>
      <div id="cl-btn" title="CustomLogs — клик: меню, Alt + тяни: перемещение">
        <div id="cl-launch-avatar"></div>
        <div class="cl-zzz"><span>z</span><span>z</span><span>Z</span></div>
      </div>
      <div class="cl-bubble" id="cl-bubble"><span class="cl-dot ok" id="cl-bubble-dot"></span><span id="cl-bubble-text"></span></div>

      <div id="cl-warn">
        <div class="cl-box center" id="cl-warn-box">
          <div class="cl-warn-ico">!</div>
          <h3>Предупреждение</h3>
          <p>${WARN_TEXT}</p>
          <div class="cl-upbar"><i id="cl-warn-i" style="animation-duration:${WARN_MS}ms"></i></div>
          <button class="cl-btnp" id="cl-warn-ok">Понятно</button>
        </div>
      </div>

      <div id="cl-dead"><div class="cl-box center" id="cl-dead-box"></div></div>

      <div id="cl-upopup">
        <div class="cl-upbox" id="cl-upbox">
          <h3>Скрипт обновлён до <span id="cl-upv"></span></h3>
          <span class="cl-upglobal" id="cl-upglobal">Глобальное обновление</span>
          <div class="cl-upbody" id="cl-upbody"></div>
          <div class="cl-upend">${WELCOME_TXT}</div>
          <div class="cl-upbar"><i id="cl-upbar-i"></i></div>
          <button class="cl-btnp small sec" id="cl-upclose">Закрыть</button>
        </div>
      </div>

      <div id="cl-del"><div class="cl-box center" id="cl-del-box"></div></div>

      <div id="cl-panel">
        <div id="cl-fx"></div>
        <div class="cl-head">
          <div class="cl-title"><b>CustomLogs</b><span>Rodina RP</span><em class="cl-beta">BETA</em><span class="cl-homever">${VERSION}</span></div>
          <span class="cl-x" title="Закрыть">✕</span>
        </div>
        <div class="cl-main">
          <div class="cl-nav">
            <div class="cl-tab act" data-tab="home">${ICON.home}<span>Главная</span></div>
            <div class="cl-tab" data-tab="admin">${ICON.users}<span>Администрация</span></div>
            <div class="cl-tab" data-tab="settings">${ICON.gear}<span>Настройки</span></div>
            <div class="cl-tab" data-tab="filters">${ICON.search}<span>Поиск</span></div>
            <div class="cl-tab" data-tab="logs">${ICON.logs}<span>Логирование</span></div>
            <div class="cl-tab" data-tab="offer">${ICON.chat}<span>Предложения</span></div>
            <div class="cl-tab" data-tab="update">${ICON.info}<span>О скрипте</span></div>
            <div class="cl-navend"></div>
            <div class="cl-profbtn" id="cl-profbtn" title="Профиль"><span id="cl-profbtn-av"></span></div>
          </div>
          <div class="cl-body">

            <div class="cl-pane" data-pane="auth">
              <div class="cl-auth">
                <h2>Вход в CustomLogs</h2>
                <p class="cl-hint">Без входа скрипт не работает: ни на сайте, ни в проверках. Профиль локальный, в этом браузере.</p>
                <div class="cl-card">
                  <label class="cl-lbl">Ник</label>
                  <input class="cl-in" id="cl-a-nick">
                  <label class="cl-lbl">Пароль (минимум 4 символа)</label>
                  <input class="cl-in" id="cl-a-pass" type="password">
                  <label class="cl-lbl">Сервер</label>
                  <select class="cl-in" id="cl-a-server">${serverOpts}</select>
                  <label class="cl-lbl">Роль (выбирается при регистрации)</label>
                  <select class="cl-in" id="cl-a-pos">${SELF_POSITIONS.map(p => `<option${p === 'Администратор' ? ' selected' : ''}>${p}</option>`).join('')}</select>
                </div>
                <button class="cl-btnp" id="cl-a-login">Войти</button>
                <button class="cl-btnp sec" id="cl-a-reg">Создать аккаунт</button>
                <div class="cl-msg" id="cl-a-msg"></div>
              </div>
            </div>

            <div class="cl-pane act cl-home" data-pane="home">
              <div class="cl-stars" id="cl-stars"></div>
              <div class="cl-hero">
                <h2>Добро пожаловать в <em>Custom Logs!</em></h2>
                <p>Продуктивного проживания в Логах Родины</p>
                <div class="cl-status"><span class="cl-dot static" id="cl-status-dot"></span><span id="cl-status-text"></span></div>
              </div>
            </div>

            <div class="cl-pane" data-pane="profile">
              <div class="cl-profcard">
                <div class="cl-cover" id="cl-cover"></div>
                <button class="cl-gear" id="cl-goacc">${ICON.gear}<span>Настройка</span></button>
                <div class="cl-cbody">
                  <div class="cl-prow">
                    <div id="cl-av"></div>
                    <div class="cl-pinfo"><div class="cl-nick" id="cl-pnick">Гость</div><div id="cl-badges"></div></div>
                  </div>
                  <div class="cl-conn" id="cl-conn"></div>
                  <div class="cl-flamewrap">
                    <b id="cl-streakdays">0 дней</b><span id="cl-flame"></span>
                    <div class="cl-flametip" id="cl-flametip"></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="cl-pane" data-pane="account">
              <div class="cl-top">
                <button class="cl-btnp small sec" id="cl-acc-back">← Назад</button>
                <div class="cl-title-sm">Настройка профиля</div>
              </div>
              <div class="cl-setrow">
                <div class="cl-setlbl">Аватар:</div>
                <div>
                  <div class="cl-avbig" id="cl-av-zone" tabindex="0"></div>
                  <div class="cl-fit">
                    <label>Масштаб <input type="range" id="fz-av" min="1" max="3" step="0.05"></label>
                    <label>Сдвиг по горизонтали <input type="range" id="fx-av" min="0" max="100"></label>
                    <label>Сдвиг по вертикали <input type="range" id="fy-av" min="0" max="100"></label>
                  </div>
                  <div class="cl-urlrow">
                    <input class="cl-in" id="cl-av-url" placeholder="Ссылка на картинку">
                    <button class="cl-btnp" id="cl-av-urlgo">Вставить</button>
                  </div>
                  <input type="file" id="cl-av-file" accept="image/*" hidden>
                  <div class="cl-row">
                    <button class="cl-btnp small sec" id="cl-av-paste">Из буфера</button>
                    <button class="cl-btnp small sec danger" id="cl-av-reset">Сбросить</button>
                  </div>
                  <div class="cl-msg" id="cl-av-msg"></div>
                </div>
              </div>
              <div class="cl-setrow">
                <div class="cl-setlbl">Баннер профиля:</div>
                <div>
                  <div class="cl-bnwide" id="cl-bn-zone" tabindex="0"><div id="cl-bn-prev" style="width:100%;height:100%;background:var(--cl-panel-fill) center/cover no-repeat"></div></div>
                  <div class="cl-fit">
                    <label>Масштаб <input type="range" id="fz-bn" min="1" max="3" step="0.05"></label>
                    <label>Сдвиг по горизонтали <input type="range" id="fx-bn" min="0" max="100"></label>
                    <label>Сдвиг по вертикали <input type="range" id="fy-bn" min="0" max="100"></label>
                  </div>
                  <div class="cl-urlrow">
                    <input class="cl-in" id="cl-bn-url" placeholder="Ссылка на картинку">
                    <button class="cl-btnp" id="cl-bn-urlgo">Вставить</button>
                  </div>
                  <input type="file" id="cl-bn-file" accept="image/*" hidden>
                  <div class="cl-row">
                    <button class="cl-btnp small sec" id="cl-bn-paste">Из буфера</button>
                    <button class="cl-btnp small sec danger" id="cl-bn-reset">Сбросить</button>
                  </div>
                  <div class="cl-msg" id="cl-bn-msg"></div>
                </div>
              </div>
              <div class="cl-setrow">
                <div class="cl-setlbl">Связь:</div>
                <div>
                  <label class="cl-lbl">VK</label>
                  <input class="cl-in" id="cl-vk" placeholder="https://vk.ru/имя">
                  <label class="cl-lbl">Telegram</label>
                  <input class="cl-in" id="cl-tg" placeholder="@имя">
                  <button class="cl-btnp small" id="cl-ct-save" style="margin-top:10px">Сохранить связь</button>
                  <div class="cl-msg" id="cl-ct-msg"></div>
                </div>
              </div>
              <div class="cl-setrow">
                <div class="cl-setlbl">Запуск:</div>
                <div>
                  <label class="cl-sw"><span>Не показывать предупреждение при запуске</span><input type="checkbox" id="cl-warnoff"></label>
                </div>
              </div>
              <div class="cl-grid2">
                <div class="cl-card" style="margin-top:14px">
                  <div class="cl-sec">Ник и сервер</div>
                  <label class="cl-lbl">Новый ник</label>
                  <input class="cl-in" id="cl-acc-nick">
                  <label class="cl-lbl">Пароль для подтверждения</label>
                  <input class="cl-in" id="cl-acc-pass1" type="password">
                  <button class="cl-btnp small" id="cl-acc-nickgo" style="margin-top:10px">Сменить ник</button>
                  <label class="cl-lbl">Сервер</label>
                  <select class="cl-in" id="cl-acc-server">${serverOpts}</select>
                  <button class="cl-btnp small" id="cl-acc-servergo" style="margin-top:10px">Сохранить сервер</button>
                  <div class="cl-msg" id="cl-acc-msg1"></div>
                  <label class="cl-lbl">Моя роль (максимум — Куратор)</label>
                  <select class="cl-in" id="cl-acc-pos"></select>
                  <button class="cl-btnp small" id="cl-acc-posgo" style="margin-top:10px">Сохранить роль</button>
                  <div class="cl-msg" id="cl-acc-msg3"></div>
                </div>
                <div class="cl-card" style="margin-top:14px">
                  <div class="cl-sec">Пароль</div>
                  <label class="cl-lbl">Старый пароль</label>
                  <input class="cl-in" id="cl-acc-oldp" type="password">
                  <label class="cl-lbl">Новый пароль (минимум 4 символа)</label>
                  <input class="cl-in" id="cl-acc-newp" type="password">
                  <button class="cl-btnp small" id="cl-acc-passgo" style="margin-top:10px">Сменить пароль</button>
                  <div class="cl-msg" id="cl-acc-msg2"></div>
                </div>
              </div>
              <button class="cl-btnp sec danger" id="cl-logout" style="margin-top:14px">Выйти из аккаунта</button>
              <button class="cl-btnp sec danger" id="cl-delacc">Удалить аккаунт</button>
            </div>

            <div class="cl-pane cl-col" data-pane="settings">
              <div id="t-menu" class="t-view menu-center act">
                <div class="tcards">
                  <div class="tcard" data-t="logs">${ICON.doc}<b>Настройки логов</b></div>
                  <div class="tcard" data-t="script">${ICON.sliders}<b>Настройки скрипта</b></div>
                </div>
              </div>

              <div id="t-logs" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="">← Назад</button><div class="cl-title-sm">Настройки логов</div></div>
                <div class="tcards">
                  <div class="tcard" data-t="l-ui">${ICON.eye}<b>Интерфейс</b></div>
                  <div class="tcard" data-t="l-priv">${ICON.sliders}<b>Приватность</b></div>
                  <div class="tcard" data-t="l-set">${ICON.gear}<b>Настройка</b></div>
                </div>
                <div class="cl-center"><button class="cl-btnp sec danger" id="cl-reset-logs">Сбросить настройки</button></div>
                <div class="cl-msg" id="cl-reset-logs-msg" style="text-align:center"></div>
              </div>

              <div id="t-l-ui" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="logs">← Назад</button><div class="cl-title-sm">Интерфейс логов</div></div>
                <div class="cl-card" style="margin-top:0">
                  <div class="cl-sec">Фон логов</div>
                  <div class="cl-seg">${bannerRadios}</div>
                  <div id="cl-custom-box" style="display:none">
                    <div class="cl-lbl">Картинка для фона</div>
                    <div class="cl-urlrow">
                      <input class="cl-in" id="cl-bg-in" placeholder="Вставь ссылку на картинку или gif" autocomplete="off">
                      <button class="cl-btnp sec" id="cl-bg-pick">Файл</button>
                    </div>
                    <input type="file" id="cl-bg-file" accept="image/*" hidden>
                    <div class="cl-bgbtns" id="cl-bgbtns">
                      <button class="cl-btnp small sec danger" id="cl-bg-reset">Сбросить картинку</button>
                      <button class="cl-btnp small sec" id="cl-bg-restore">Восстановить картинку</button>
                    </div>
                    <div class="cl-msg" id="cl-bg-msg"></div>
                    ${prop('cl-blur', 'Блюр картинки', 0, 20, 1, 0, ' px')}
                  </div>
                </div>
              </div>

              <div id="t-l-priv" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="logs">← Назад</button><div class="cl-title-sm">Приватность</div></div>
                <div class="cl-card" style="margin-top:0">
                  <label class="cl-sw"><span>Скрытие IP Адресов</span><input type="checkbox" id="cl-ipb"></label>
                  <label class="cl-sw"><span>Скрытие Денег (только таблица сайта)</span><input type="checkbox" id="cl-moneyb"></label>
                  <label class="cl-sw"><span>Скрытие Даты</span><input type="checkbox" id="cl-dateb"></label>
                </div>
              </div>

              <div id="t-l-set" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="logs">← Назад</button><div class="cl-title-sm">Настройка логов</div></div>
                <div class="cl-card" style="margin-top:0">
                  <div class="cl-sec">Строк за один запрос</div>
                  <div class="cl-seg">${perRadios}</div>
                  <div class="cl-cap">Чем больше строк за запрос, тем меньше запросов к сайту. Рекомендуется 1000.</div>
                  <div class="cl-sec" style="margin-top:12px">КД между запросами, сек</div>
                  <div class="cl-urlrow"><input class="cl-in" id="cl-cd-in" type="number" min="${CD_MIN}" max="${CD_MAX}" step="0.5"></div>
                  <div class="cl-hint2">По умолчанию ${CD_DEF} сек. При ошибке ограничения сайта скрипт сам ждёт 5 минут.</div>
                </div>
                <div class="cl-card">
                  <div class="cl-sec">Кол-во строк на странице сайта</div>
                  <div class="cl-seg">${limitRadios}</div>
                  <label class="cl-sw"><span>Автоматически выставлять это значение</span><input type="checkbox" id="cl-limon"></label>
                </div>
                <div class="cl-card">
                  <div class="cl-sec">Логирование</div>
                  <label class="cl-sw"><span>Общее сохранение</span><input type="checkbox" id="cl-allowdl"></label>
                  <label class="cl-sw"><span>Сохранение в скрипте</span><input type="checkbox" id="cl-savelogs"></label>
                  <label class="cl-sw"><span>Сохранение на ПК</span><input type="checkbox" id="cl-savefile"></label>
                </div>
              </div>

              <div id="t-script" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="">← Назад</button><div class="cl-title-sm">Настройки скрипта</div></div>
                <div class="tcards">
                  <div class="tcard" data-t="s-cust">${ICON.brush}<b>Кастомизация</b></div>
                  <div class="tcard" data-t="s-mode">${ICON.wand}<b>Режим</b></div>
                  <div class="tcard" data-t="s-anim">${ICON.film}<b>Анимация</b></div>
                </div>
                <div class="cl-center"><button class="cl-btnp sec danger" id="cl-reset-script">Сбросить настройки</button></div>
                <div class="cl-msg" id="cl-reset-script-msg" style="text-align:center"></div>
              </div>

              <div id="t-s-cust" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="script">← Назад</button><div class="cl-title-sm">Кастомизация</div></div>
                <div class="cl-card" style="margin-top:0">
                  <div class="cl-secrow"><div class="cl-sec" style="margin:0">Вид меню</div>
                    <button class="cl-btnp small sec" id="cl-stock">Стоковый вид</button></div>
                  <div class="cl-hint2" style="margin-top:0">Стоковый: чёрный фон, белый текст, белое наведение.</div>
                </div>
                ${themeSec('accent')}
                ${themeSec('panel')}
                ${themeSec('hover')}
                <div class="th-sec">
                  <div class="cl-sec">Фон меню</div>
                  <div class="cl-hint2" style="margin-top:0">Картинка или gif поверх меню. Пока он стоит, цвет и фон менюшки заблокированы.</div>
                  <div class="cl-urlrow"><input class="cl-in" id="cl-mb-in" placeholder="Ссылка на картинку или gif" autocomplete="off"><button class="cl-btnp sec" id="cl-mb-pick">Файл</button></div>
                  <input type="file" id="cl-mb-file" accept="image/*" hidden>
                  <div class="cl-bgbtns" id="cl-mbbtns">
                    <button class="cl-btnp small sec danger" id="cl-mb-reset">Сбросить фон меню</button>
                    <button class="cl-btnp small sec" id="cl-mb-restore">Восстановить фон</button>
                  </div>
                  <div class="cl-msg" id="cl-mb-msg"></div>
                </div>
                <div class="th-sec">
                  <div class="cl-secrow"><div class="cl-sec" style="margin:0">Размер меню</div>
                    <button class="cl-btnp small sec" id="cl-size-reset">Сбросить размер</button></div>
                  <div class="cl-hint2" style="margin-top:0">Потяни меню за правый нижний угол, чтобы растянуть.</div>
                </div>
              </div>

              <div id="t-s-mode" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="script">← Назад</button><div class="cl-title-sm">Режим</div></div>
                <div class="th-sec" style="margin-top:0">
                  <div class="cl-sec">Аватар кнопки запуска</div>
                  <div class="cl-hint2">Используется аватарка из раздела «Профиль». Если изображения нет, на кнопке будет круг с первой буквой ника.</div>
                  ${prop('cl-scale', 'Размер аватарки на кнопке', 40, 250, 5, 100, '%')}
                </div>
              </div>

              <div id="t-s-anim" class="t-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-tback="script">← Назад</button><div class="cl-title-sm">Анимация</div></div>
                <div class="th-sec" style="margin-top:0">
                  <div class="cl-sec">Анимация меню</div>
                  <div class="fx-chips">${fxChips}</div>
                  <label class="cl-lbl">Цвет анимации</label>
                  <select class="cl-in" id="cl-fx-color">${fxColorOpts}</select>
                  ${prop('cl-fx-count', 'Количество', 3, 40, 1, 10, '')}
                  ${prop('cl-fx-speed', 'Скорость падения', 4, 20, 1, 10, ' сек')}
                  ${prop('cl-fx-size', 'Размер', 50, 200, 5, 100, '%')}
                </div>
              </div>
            </div>

            <div class="cl-pane cl-col" data-pane="filters">
              <div id="f-menu" class="f-view menu-center act">
                <div class="fcards">
                  <div class="fcard" data-f="probiv"><div class="fico">${ICON.search}</div><b>Пробив</b></div>
                  <div class="fcard" data-f="bans"><div class="fico">${ICON.doc}</div><b>Баны по дате</b></div>
                  <div class="fcard" data-f="virt"><div class="fico">${ICON.dollar}</div><b>Вирты</b></div>
                </div>
              </div>

              <div id="f-bans" class="f-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-back>← Поиск</button><div class="cl-title-sm">Баны за выбранную дату</div></div>
                <div class="cl-card" style="margin-top:12px">
                  <label class="cl-lbl" for="cl-ban-date">Дата логов</label>
                  <input class="cl-in" id="cl-ban-date" type="date" value="${dayKey(new Date())}">
                  <div class="cl-hint2">Разбираются записи о выдаче и снятии банов за выбранный день. Знак ⛔ отмечает бан, который по найденным записям ещё действовал на конец дня.</div>
                </div>
                ${runRow('bans', 'cl-bans-go', 'Проверить баны')}
                <div class="cl-msg" id="cl-msg-b"></div>
              </div>

              <div id="f-probiv" class="f-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-back>← Поиск</button><div class="cl-title-sm">Пробив</div></div>
                <div class="cl-modes">
                  <div class="cl-mode act" data-mode="nick">Ник</div>
                  <div class="cl-mode" data-mode="kw">Ключевые слова</div>
                  <div class="cl-mode" data-mode="type">Тип запроса</div>
                </div>
                <div class="cl-grid">
                  <div class="cl-card" style="margin-top:12px">
                    <label class="cl-lbl" id="cl-p-qlabel"></label>
                    <input class="cl-in" id="cl-p-q" autocomplete="off">
                    <datalist id="cl-p-types">${typeOptsHtml}</datalist>
                    <div id="cl-p-kw2-wrap">
                      <label class="cl-lbl">Ключевые слова</label>
                      <input class="cl-in" id="cl-p-kw2" autocomplete="off">
                    </div>
                  </div>
                  <div class="cl-card" style="margin-top:12px">
                    <label class="cl-lbl">Период от</label>
                    <input class="cl-in" id="cl-p-from" value="${wFrom}" autocomplete="off">
                    <label class="cl-lbl">Период до</label>
                    <input class="cl-in" id="cl-p-to" value="${wTo}" autocomplete="off">
                  </div>
                </div>
                ${runRow('probiv', 'cl-p-go', 'Искать')}
                <div class="cl-center"><button class="cl-btnp sec cl-pf" id="cl-pf-btn" title="Загрузи файл проверки, и поиск продолжится">Продолжить из файла</button></div>
                <input type="file" id="cl-pf-file" accept=".txt,text/plain" hidden>
                <div class="cl-msg" id="cl-msg-p"></div>
                <div class="cl-hint2" id="cl-pf-info" style="text-align:center"></div>
              </div>

              <div id="f-mech" class="f-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-back>← Поиск</button><div class="cl-title-sm">Махинатор</div></div>
                <div class="cl-grid">
                  <div class="cl-card" style="margin-top:0">
                    <label class="cl-lbl">Ник игрока</label>
                    <input class="cl-in" id="cl-m-player">
                    <label class="cl-lbl">Ключевые слова (ищутся везде, с опечатками)</label>
                    <input class="cl-in" id="cl-m-kw">
                    <div class="cl-grid" style="gap:8px">
                      <div><label class="cl-lbl">Сумма от</label><input class="cl-in" id="cl-m-min"></div>
                      <div><label class="cl-lbl">Сумма до</label><input class="cl-in" id="cl-m-max"></div>
                    </div>
                    <button class="cl-btnp small sec" id="cl-mf-open" style="margin-top:12px">Фильтры</button>
                  </div>
                  <div class="cl-card" style="margin-top:0">
                    <label class="cl-lbl">Период от</label>
                    <input class="cl-in" id="cl-m-from" value="${wFrom}" autocomplete="off">
                    <label class="cl-lbl">Период до</label>
                    <input class="cl-in" id="cl-m-to" value="${wTo}" autocomplete="off">
                  </div>
                </div>
                ${runRow('mech', 'cl-m-go', 'Запустить')}
                <div class="cl-msg" id="cl-msg-m"></div>
              </div>

              <div id="f-mechf" class="f-view">
                <div class="cl-top"><button class="cl-btnp small sec" id="cl-mf-back">← Махинатор</button><div class="cl-title-sm">Фильтры</div></div>
                <div class="cl-card" style="margin-top:0">
                  <label class="cl-lbl">Марка и модель автомобиля</label>
                  <input class="cl-in" id="cl-f-brand" autocomplete="off">
                  <label class="cl-lbl">Название аксессуара</label>
                  <input class="cl-in" id="cl-f-accname" autocomplete="off">
                  <label class="cl-lbl">Тип запроса</label>
                  <select class="cl-in" id="cl-f-type"><option value="">Все действия</option>${typeSelOpts}</select>
                  ${MECH_FIELDS.map(([k, l]) => rng(k, l)).join('')}
                  <div class="cl-hint2">Пустое поле или 0 — без ограничения.</div>
                </div>
                <div class="cl-center"><button class="cl-btnp" id="cl-mf-save">Сохранить фильтры</button></div>
              </div>

              <div id="f-virt" class="f-view">
                <div class="cl-top"><button class="cl-btnp small sec" data-back>← Поиск</button><div class="cl-title-sm">Вирты</div></div>
                <div class="cl-card" style="margin-top:0">
                  <label class="cl-lbl">Ник игрока</label>
                  <input class="cl-in" id="cl-v-nick">
                  <label class="cl-lbl">Период от</label>
                  <input class="cl-in" id="cl-v-from" value="${wFrom}" autocomplete="off">
                  <label class="cl-lbl">Период до</label>
                  <input class="cl-in" id="cl-v-to" value="${wTo}" autocomplete="off">
                </div>
                ${runRow('virt', 'cl-v-go', 'Посчитать')}
                <div class="cl-msg" id="cl-msg-v"></div>
              </div>
            </div>

            <div class="cl-pane" data-pane="logs">
              <div class="cl-top"><div class="cl-title-sm">Логирование</div></div>
              <div class="cl-tsub">
                <div class="cl-subtab act" data-lkind="virt">Вирты</div>
                <div class="cl-subtab" data-lkind="probiv">Пробив</div>
                <div class="cl-subtab" data-lkind="bans">Баны</div>
              </div>
              <div id="cl-logs"></div>
            </div>

            <div class="cl-pane" data-pane="admin">
              <div class="cl-top">
                <div class="cl-title-sm">Администрация</div>
                <button class="cl-btnp small sec" id="cl-adm-reload" title="Загрузить девять серверных списков с форума" style="margin-left:auto">⟳ Обновить список</button>
              </div>
              <div class="cl-msg" id="cl-adm-msg"></div>
              <div id="cl-admlist"></div>
            </div>

            <div class="cl-pane cl-offer" data-pane="offer">
              <h2>Предложения</h2>
              <p class="cl-hint">По каким вопросам можно обращаться:</p>
              <ul class="cl-list">
                <li>Баг с скриптом?</li>
                <li>Нашли недоработку или обход систем?</li>
                <li>Хотите предложить улучшение?</li>
              </ul>
              <div class="cl-card">
                <div class="cl-sec">Если вы нашли свою причину, то обратитесь сюда:</div>
                <div class="cl-contacts">
                  <a class="cl-link" href="https://t.me/customspb" target="_blank" rel="noopener noreferrer">Telegram · @customspb</a>
                </div>
              </div>
            </div>

            <div class="cl-pane" data-pane="update">
              <div class="cl-card" style="margin-top:0">
                <div class="cl-verbig">v${VERSION_NUM}</div>
                <div class="upd-line" id="cl-upd-remote">Доступная версия: проверяю…</div>
                <div class="cl-row">
                  <button class="cl-btnp small" id="cl-upd-check">Проверить обновления</button>
                  <button class="cl-btnp small sec" id="cl-upd-dl">Скачать</button>
                </div>
                <div class="cl-msg" id="cl-upd-msg"></div>
              </div>
              <div class="cl-card">
                <label class="cl-sw"><span>Автообновление</span><input type="checkbox" id="cl-autoupd" ${cfg('autoUpd') ? 'checked' : ''}></label>
                <div class="autoupd-note">При включении автообновления скрипт будет обновляться сам при появлении новой версии.</div>
              </div>
              <div class="cl-sec" style="margin:14px 6px 0">Версии</div>
              <div id="cl-verlist"></div>
            </div>

          </div>
        </div>
        <div class="cl-resize" id="cl-resize" title="Потяни, чтобы изменить размер"></div>
      </div>

      <div id="cl-win">
        <div class="cl-head" id="cl-whead">
          <div class="cl-title"><b id="cl-wtitle"></b></div>
          <div class="cl-whead-btns" id="cl-winbtns">
            <button class="cl-btnp small sec" id="cl-wselall">Выбрать всё</button>
            <button class="cl-btnp small sec" id="cl-wcopy" disabled>Копировать выбранное (0)</button>
            <button class="cl-btnp small sec" id="cl-ip-distance" title="IP-адреса будут отправлены в сервис геолокации ipwho.is">Сравнить IP (км)</button>
            <button class="cl-btnp small sec" id="cl-wall">Скачать всё</button>
            <span class="cl-x" id="cl-wclose">✕</span>
          </div>
        </div>
        <div class="cl-wbody"></div>
      </div>`;

    btn = q('#cl-btn');
    bubble = q('#cl-bubble');
    panel = q('#cl-panel');

    /* Навигация */
    qa('.cl-tab').forEach(tab => tab.onclick = () => activateTab(tab.dataset.tab));
    q('#cl-profbtn').onclick = () => activateTab('profile');
    q('.cl-head .cl-x').onclick = () => togglePanel(false);
    q('#cl-wclose').onclick = () => q('#cl-win').classList.remove('open');
    q('#cl-warn-ok').onclick = closeWarn;
    document.addEventListener('keydown', e => { if (e.key === 'Escape') togglePanel(false); });
    qa('.tcard').forEach(c => c.onclick = () => showTech(c.dataset.t));
    qa('[data-tback]').forEach(b => b.onclick = () => showTech(b.dataset.tback || null));
    qa('.fcard').forEach(c => c.onclick = () => showFilter(c.dataset.f));
    qa('[data-back]').forEach(b => b.onclick = () => showFilter(null));
    qa('.cl-mode[data-mode]').forEach(m => m.onclick = () => setPMode(m.dataset.mode));
    qa('[data-lkind]').forEach(s => s.onclick = () => { logsKind = s.dataset.lkind; renderLogs(); });
    setPMode(pMode);

    makeDrag(q('#cl-win'), q('#cl-whead'));
    makeDrag(q('#cl-upbox'), q('#cl-upbox'));
    makeDrag(q('#cl-warn-box'), q('#cl-warn-box'));
    makeDrag(q('#cl-del-box'), q('#cl-del-box'));
    makeDrag(q('#cl-dead-box'), q('#cl-dead-box'));

    /* Главное окно: перетаскивание за шапку */
    const head = q('.cl-head');
    let pDrag = false, px = 0, py = 0, plx = 0, ply = 0;
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('.cl-x') || e.target.closest('button')) return;
      pDrag = true;
      px = e.clientX; py = e.clientY;
      const r = panel.getBoundingClientRect();
      plx = r.left; ply = r.top;
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', e => {
      if (!pDrag) return;
      panel.style.left = clamp(plx + e.clientX - px, 0, innerWidth - panel.offsetWidth) + 'px';
      panel.style.top = clamp(ply + e.clientY - py, 0, innerHeight - panel.offsetHeight) + 'px';
    });
    head.addEventListener('pointerup', () => {
      if (!pDrag) return;
      pDrag = false;
      const r = panel.getBoundingClientRect();
      setCfg('panelPos', { x: r.left, y: r.top });
    });

    /* Растягивание */
    const rz = q('#cl-resize');
    let rzOn = false, rx = 0, ry = 0, rw = 0, rh = 0;
    rz.addEventListener('pointerdown', e => {
      rzOn = true; rx = e.clientX; ry = e.clientY;
      rw = panel.offsetWidth; rh = panel.offsetHeight;
      rz.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    rz.addEventListener('pointermove', e => {
      if (!rzOn) return;
      const r = panel.getBoundingClientRect();
      panel.style.width = clamp(rw + e.clientX - rx, 640, innerWidth - r.left - 4) + 'px';
      panel.style.height = clamp(rh + e.clientY - ry, 420, innerHeight - r.top - 4) + 'px';
    });
    rz.addEventListener('pointerup', () => {
      if (!rzOn) return;
      rzOn = false;
      setCfg('panelSize', { w: panel.offsetWidth, h: panel.offsetHeight });
    });
    const sz = cfg('panelSize');
    if (sz && sz.w && sz.h) {
      panel.style.width = clamp(sz.w, 640, innerWidth - 8) + 'px';
      panel.style.height = clamp(sz.h, 420, innerHeight - 8) + 'px';
    }
    q('#cl-size-reset').onclick = () => {
      setCfg('panelSize', null);
      panel.style.width = ''; panel.style.height = '';
      placePanel();
    };

    /* Кнопка запуска: Alt + тянуть — перемещение, клик — меню */
    const setBtnPos = (x, y) => {
      btn.style.left = x + 'px';
      btn.style.top = y + 'px';
      btn.style.right = 'auto';
    };
    const keepBtn = () => {
      const s = btnSize(), r = btn.getBoundingClientRect();
      setBtnPos(clamp(r.left, 0, innerWidth - s.w), clamp(r.top, 0, innerHeight - s.h));
    };
    let bDrag = false, bMoved = false, justMoved = false, sx = 0, sy = 0, bx = 0, by = 0;
    btn.addEventListener('pointerdown', e => {
      if (!e.altKey) return;
      e.preventDefault();
      bDrag = true; bMoved = false;
      sx = e.clientX; sy = e.clientY;
      const r = btn.getBoundingClientRect();
      bx = r.left; by = r.top;
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('dragging');
    });
    btn.addEventListener('pointermove', e => {
      if (!bDrag) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!bMoved && Math.hypot(dx, dy) < 4) return;
      bMoved = true;
      const s = btnSize();
      setBtnPos(clamp(bx + dx, 0, innerWidth - s.w), clamp(by + dy, 0, innerHeight - s.h));
      if (bubble.classList.contains('show')) placeBubble();
    });
    btn.addEventListener('pointerup', () => {
      if (!bDrag) return;
      bDrag = false;
      btn.classList.remove('dragging');
      if (bMoved) {
        justMoved = true;
        const r = btn.getBoundingClientRect();
        setCfg('btnPos', { x: r.left, y: r.top });
      }
    });
    btn.addEventListener('click', () => {
      if (justMoved) { justMoved = false; return; }
      togglePanel();
    });
    window.addEventListener('keydown', e => { if (e.key === 'Alt') btn.classList.add('alt'); });
    window.addEventListener('keyup', e => { if (e.key === 'Alt') btn.classList.remove('alt'); });
    window.addEventListener('resize', () => {
      keepBtn();
      if (panel.classList.contains('open')) placePanel();
    });
    applyChar();
    const saved = cfg('btnPos');
    if (saved) setBtnPos(saved.x, saved.y);
    requestAnimationFrame(keepBtn);

    /* Вход и регистрация */
    const authMsg = s => { q('#cl-a-msg').textContent = s; };
    async function authSubmit(mode) {
      const nick = q('#cl-a-nick').value.trim();
      const pass = q('#cl-a-pass').value;
      const server = q('#cl-a-server').value;
      if (!nick) return authMsg('Введи ник');
      if (pass.length < 4) return authMsg('Пароль минимум 4 символа');
      const key = nick.toLowerCase();
      const accs = cfg('accounts');
      if (mode === 'register') {
        if (accs[key]) return authMsg('Такой ник уже зарегистрирован, нажми «Войти»');
        const salt = newSalt();
        accs[key] = { nick, salt, hash: await hashPass(pass, salt), server, position: q('#cl-a-pos').value, vk: '', tg: '', seen: Date.now() };
        setCfg('accounts', accs);
      } else {
        const a = accs[key];
        if (!a) return authMsg('Аккаунт не найден, нажми «Создать аккаунт»');
        if ((await hashPass(pass, a.salt)) !== a.hash) return authMsg('Неверный пароль');
        saveAcc(key, { server, seen: Date.now() });
      }
      setCfg('session', key);
      q('#cl-a-pass').value = '';
      authMsg('');
      renderAuth();
      applyBg();
      syncSite(true);
      refreshUpdate();
      const acc = getAcc();
      sayOrDefer(() => say(mode === 'register' ? newbieText() : greetText(acc.nick), 'ok', 9000));
      activateTab('home', true);
    }
    q('#cl-a-login').onclick = () => authSubmit('login');
    q('#cl-a-reg').onclick = () => authSubmit('register');

    /* Поиск */
    q('#cl-p-go').onclick = startProbiv;
    q('#cl-m-go').onclick = startMech;
    q('#cl-v-go').onclick = startVirt;
    q('#cl-bans-go').onclick = startBans;
    q('#cl-ip-distance').onclick = compareIpDistances;
    q('#cl-mf-open').onclick = () => { renderMechFilters(); showFilter('mechf'); };
    q('#cl-mf-back').onclick = () => showFilter('mech');
    q('#cl-mf-save').onclick = () => { saveMechFilters(); showFilter('mech'); };
    qa('.cl-stop').forEach(b => b.onclick = () => {
      if (!isBusy() || curKind !== b.dataset.kind) return;
      stopFlag = true;
      b.textContent = 'ОСТАНАВЛИВАЮ…';
      b.disabled = true;
      setMsg('Останавливаю на текущей пачке…');
    });
    qa('.cl-res').forEach(b => b.onclick = () => { if (b.dataset.id) resumeJob(b.dataset.id); });
    const pfBtn = q('#cl-pf-btn'), pfFile = q('#cl-pf-file');
    pfBtn.addEventListener('click', () => pfFile.click());
    pfFile.addEventListener('change', () => { if (pfFile.files[0]) loadResumeFile(pfFile.files[0]); pfFile.value = ''; });

    /* Окно результата: ЛКМ выделяет строку, копирование без IP */
    q('#cl-win .cl-wbody').addEventListener('click', e => {
      const row = e.target.closest('.r[data-i]');
      if (!row) return;
      const i = +row.dataset.i;
      if (selSet.has(i)) selSet.delete(i); else selSet.add(i);
      row.classList.toggle('sel', selSet.has(i));
      updCopyBtn();
    });
    q('#cl-wselall').onclick = () => {
      if (!shownJob) return;
      const all = selSet.size === shownJob.rows.length;
      selSet = all ? new Set() : new Set(shownJob.rows.map(r => r.i));
      qa('.r[data-i]', q('#cl-win .cl-wbody')).forEach(r => r.classList.toggle('sel', !all));
      q('#cl-wselall').textContent = all ? 'Выбрать всё' : 'Снять выделение';
      updCopyBtn();
    };
    q('#cl-wcopy').onclick = () => {
      if (!shownJob) return;
      const rows = shownJob.rows.filter(r => selSet.has(r.i));
      copyText(rows.map(copyLine).join('\n')).then(ok => {
        q('#cl-wcopy').textContent = ok ? `Скопировано (${rows.length})` : 'Не удалось скопировать';
        setTimeout(updCopyBtn, 1500);
      });
    };
    q('#cl-wall').onclick = () => { if (shownJob) downloadShown(); };

    /* Логирование */
    q('#cl-logs').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const job = cfg('jobs').find(j => j.id === b.dataset.id);
      if (!job) return;
      if (b.dataset.act === 'open') showJob(job);
      if (b.dataset.act === 'dl') saveText(`CustomLogs_${job.kind}_${fileDate(job.created)}.txt`, jobTxt(job, job.done ? 'готово' : 'остановлено'));
      if (b.dataset.act === 'resume') resumeJob(job.id);
      if (b.dataset.act === 'del') {
        setCfg('jobs', cfg('jobs').filter(j => j.id !== job.id));
        renderLogs();
        renderResumeBtns();
      }
    });

    /* Администрация: перезагрузка списка с форума */
    q('#cl-adm-reload').onclick = () => reloadAdmins(true);

    /* Профиль */
    q('#cl-goacc').onclick = openAccount;
    q('#cl-acc-back').onclick = () => activateTab('profile');
    q('#cl-acc-nickgo').onclick = changeNick;
    q('#cl-acc-servergo').onclick = changeServer;
    q('#cl-acc-posgo').onclick = changePosition;
    q('#cl-acc-passgo').onclick = changePass;
    q('#cl-ct-save').onclick = saveContacts;
    q('#cl-logout').onclick = logout;
    q('#cl-delacc').onclick = openDel;
    q('#cl-warnoff').onchange = e => setCfg('warnOff', e.target.checked);
    ['av', 'bn'].forEach(k => ['z', 'x', 'y'].forEach(s => {
      q(`#f${s}-${k}`).oninput = () => {
        const a = getAcc(); if (!a) return;
        const fit = { z: +q(`#fz-${k}`).value, x: +q(`#fx-${k}`).value, y: +q(`#fy-${k}`).value };
        saveAcc(a.key, k === 'av' ? { avFit: fit } : { bnFit: fit });
        renderProfile();
        renderAccountForm();
      };
    }));
    bindUploader({
      zone: q('#cl-av-zone'), input: q('#cl-av-file'), urlInput: q('#cl-av-url'), urlBtn: q('#cl-av-urlgo'),
      pasteBtn: q('#cl-av-paste'), status: q('#cl-av-msg'), maxMB: MAX_UPLOAD_MB,
      apply: async src => { const a = getAcc(); if (a) saveAcc(a.key, { avatar: src, avFit: { z: 1, x: 50, y: 50 } }); renderAuth(); },
    });
    q('#cl-av-reset').onclick = () => {
      const a = getAcc(); if (a) saveAcc(a.key, { avatar: '', avFit: { z: 1, x: 50, y: 50 } });
      renderAuth();
      q('#cl-av-msg').textContent = 'Аватар сброшен';
    };
    bindUploader({
      zone: q('#cl-bn-zone'), input: q('#cl-bn-file'), urlInput: q('#cl-bn-url'), urlBtn: q('#cl-bn-urlgo'),
      pasteBtn: q('#cl-bn-paste'), status: q('#cl-bn-msg'), maxMB: MAX_UPLOAD_MB,
      apply: async src => { const a = getAcc(); if (a) saveAcc(a.key, { banner: src, bnFit: { z: 1, x: 50, y: 50 } }); renderAuth(); },
    });
    q('#cl-bn-reset').onclick = () => {
      const a = getAcc(); if (a) saveAcc(a.key, { banner: '', bnFit: { z: 1, x: 50, y: 50 } });
      renderAuth();
      q('#cl-bn-msg').textContent = 'Баннер сброшен';
    };

    /* Удаление аккаунта */
    const delBox = q('#cl-del');
    delBox.addEventListener('click', e => {
      const b = e.target.closest('button[data-d]');
      if (!b) return;
      const act = b.dataset.d;
      if (act === 'cancel' || act === 'close') return delBox.classList.remove('open');
      if (act === 'next') { delBox.dataset.step = String(+delBox.dataset.step + 1); return renderDel(); }
      if (act === 'del-no') return performDelete(false);
      if (act === 'del-yes') return performDelete(true);
    });

    /* Настройки логов */
    qa('.cl-banner-r').forEach(r => r.onchange = () => {
      setCfg('banner', r.value);
      applyBg(); renderBgPreview();
      q('#cl-bg-msg').textContent = (r.value === 'custom' && !cfg('bgUrl')) ? 'Сначала вставь свою картинку или gif' : '';
    });
    bindBgField({
      inp: q('#cl-bg-in'), file: q('#cl-bg-file'), pick: q('#cl-bg-pick'), msg: q('#cl-bg-msg'),
      urlK: 'bgUrl', prevK: 'bgPrev',
      onApply: () => { setCfg('banner', 'custom'); applyBg(); renderBgPreview(); },
    });
    q('#cl-bg-reset').onclick = () => {
      resetBg('bgUrl', 'bgPrev');
      applyBg(); renderBgPreview();
      q('#cl-bg-msg').textContent = 'Картинка сброшена, её можно восстановить';
    };
    q('#cl-bg-restore').onclick = () => {
      if (!restoreBg('bgUrl', 'bgPrev')) return;
      setCfg('banner', 'custom');
      applyBg(); renderBgPreview();
      q('#cl-bg-msg').textContent = 'Картинка восстановлена';
    };
    bindRange('cl-blur', ' px', v => { setCfg('blur', v); applyBg(); });
    q('#cl-ipb').onchange = e => { setCfg('ipHide', e.target.checked); syncSite(true); };
    q('#cl-moneyb').onchange = e => { setCfg('moneyHide', e.target.checked); syncSite(true); };
    q('#cl-dateb').onchange = e => { setCfg('dateHide', e.target.checked); syncSite(true); };
    qa('input[name="cl-per"]').forEach(r => r.onchange = () => setCfg('perReq', +r.value));
    q('#cl-cd-in').onchange = e => {
      const v = Number(String(e.target.value).replace(',', '.'));
      setCfg('cd', v >= CD_MIN && v <= CD_MAX ? v : CD_DEF);
      e.target.value = cdSec();
    };
    q('#cl-savelogs').onchange = e => setCfg('saveLogs', e.target.checked);
    q('#cl-savefile').onchange = e => setCfg('saveFile', e.target.checked);
    q('#cl-allowdl').onchange = e => {
      const on = e.target.checked;
      setCfg('allowDl', on);
      // При общем сохранении отдельные тумблеры выключаются; файлы всё равно сохраняются
      if (on) { setCfg('saveLogs', false); setCfg('saveFile', false); }
      syncSettingsUI();
    };
    qa('input[name="cl-lim"]').forEach(r => r.onchange = () => { setCfg('limit', +r.value); applyLimit(); });
    q('#cl-limon').onchange = e => { setCfg('limitOn', e.target.checked); applyLimit(); };
    q('#cl-reset-logs').onclick = resetLogsSettings;

    /* Кастомизация */
    const custSec = q('#t-s-cust');
    custSec.addEventListener('click', e => {
      const c = e.target.closest('.th-c[data-c]');
      if (c) { setThemePart(c.dataset.key, c.dataset.slot, c.dataset.c); renderThemeSecs(); return; }
      const r = e.target.closest('.th-reset');
      if (r) { saveTheme({ [r.dataset.key]: { ...DEF_THEME[r.dataset.key] } }); renderThemeSecs(); }
    });
    custSec.addEventListener('input', e => {
      if (!e.target.classList.contains('th-picker')) return;
      setThemePart(e.target.dataset.key, e.target.dataset.slot, e.target.value);
      e.target.closest('label').style.background = e.target.value;
    });
    custSec.addEventListener('change', e => {
      if (e.target.classList.contains('th-picker')) return renderThemeSecs();
      if (!e.target.classList.contains('th-grad')) return;
      const key = e.target.dataset.key;
      saveTheme({ [key]: { ...getTheme()[key], g: e.target.checked } });
      renderThemeSecs();
    });
    q('#cl-stock').onclick = () => { saveTheme(STOCK_THEME); renderThemeSecs(); };
    bindBgField({
      inp: q('#cl-mb-in'), file: q('#cl-mb-file'), pick: q('#cl-mb-pick'), msg: q('#cl-mb-msg'),
      urlK: 'menuBg', prevK: 'menuBgPrev',
      onApply: () => { applyMenuBg(); renderMenuBgBtns(); renderProfile(); renderThemeSecs(); },
    });
    q('#cl-mb-reset').onclick = () => {
      resetBg('menuBg', 'menuBgPrev'); applyMenuBg(); renderMenuBgBtns(); renderProfile(); renderThemeSecs();
      q('#cl-mb-msg').textContent = 'Фон меню сброшен, его можно восстановить';
    };
    q('#cl-mb-restore').onclick = () => {
      if (restoreBg('menuBg', 'menuBgPrev')) {
        applyMenuBg(); renderMenuBgBtns(); renderProfile(); renderThemeSecs();
        q('#cl-mb-msg').textContent = 'Фон меню восстановлен';
      }
    };

    /* Режим: персонажи */
    qa('input[name="cl-char"]').forEach(r => r.onchange = () => {
      setCfg('char', r.value);
      if (cfg('charTheme')) applyCharTheme(currentChar());
      applyChar();
      keepBtn();
    });
    const charThemeInput = q('#cl-chartheme');
    if (charThemeInput) charThemeInput.onchange = e => {
      setCfg('charTheme', e.target.checked);
      if (e.target.checked) applyCharTheme(currentChar());
    };
    bindRange('cl-scale', '%', v => {
      setCfg('btnScale', v / 100);
      applyChar();
      keepBtn();
    });

    /* Анимация */
    qa('input[name="cl-fxt"]').forEach(r => r.onchange = () => { setCfg('fx', { ...cfg('fx'), type: r.value }); renderFx(); });
    q('#cl-fx-color').onchange = e => { setCfg('fx', { ...cfg('fx'), color: e.target.value }); renderFx(); };
    bindRange('cl-fx-count', '', v => { setCfg('fx', { ...cfg('fx'), count: v }); renderFx(); });
    bindRange('cl-fx-speed', ' сек', v => { setCfg('fx', { ...cfg('fx'), speed: v }); renderFx(); });
    bindRange('cl-fx-size', '%', v => { setCfg('fx', { ...cfg('fx'), size: v }); renderFx(); });
    q('#cl-reset-script').onclick = resetScriptSettings;

    /* О скрипте */
    q('#cl-upd-check').onclick = () => checkUpdate(true);
    q('#cl-upd-dl').onclick = () => window.open(UPDATE_URL, '_blank');
    q('#cl-autoupd').onchange = e => setCfg('autoUpd', e.target.checked);
    renderVersions();

    renderHomeStars();
    syncSettingsUI();
    renderFx();
    renderMechFilters();
    applyMenuBg();
    renderAuth();
  }
/* =========================================================
     КОПИРОВАНИЕ И ОКНА РЕЗУЛЬТАТОВ
     ========================================================= */
  // Строка для копирования: дата и текст, IP-адреса убираются
  function copyLine(r) {
    const text = String(r.a).replace(IP_RE, '').replace(/\s+/g, ' ').trim();
    return `${r.t} | ${text}`;
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  }
  function updCopyBtn() {
    const b = q('#cl-wcopy');
    if (!b) return;
    b.textContent = `Копировать выбранное (${selSet.size})`;
    b.disabled = !selSet.size;
  }
  function showWin(title, html, job) {
    shownJob = job || null;
    selSet = new Set();
    q('#cl-wtitle').textContent = title;
    q('#cl-win .cl-wbody').innerHTML = html;
    q('#cl-winbtns').style.display = job ? '' : 'none';
    const distanceButton = q('#cl-ip-distance');
    if (distanceButton) distanceButton.disabled = !job || !job.rows.some(row => ((row.ips || []).length || (String(row.a || '').match(IP_RE) || []).length));
    q('#cl-wselall').textContent = 'Выбрать всё';
    updCopyBtn();
    q('#cl-win').classList.add('open');
  }
  function showJob(job) {
    job.rows.forEach((r, i) => { r.i = i; });
    buildSimilarAccountIndex(job);
    resetHl();
    const title = `${KIND_TITLE[job.kind] || 'Логи'}: ${job.title}` + (job.done ? '' : ' (не завершено)');
    const found = `<div class="found">Найдено строк: ${job.rows.length}<span>просмотрено строк: ${job.scanned || 0}</span></div>`;
    const note = job.rows.length > MAX_RENDER
      ? `<div class="note">Показаны первые ${MAX_RENDER} строк из ${job.rows.length}. Полный список скачивается кнопкой «Скачать всё».</div>` : '';
    let body;
    if (job.kind === 'probiv') body = renderProbivHtml(job);
    else if (job.kind === 'mech') body = renderMechHtml(job) || '<div class="info">Подозрительных действий не найдено</div>';
    else if (job.kind === 'bans') body = renderBansHtml(job);
    else body = renderVirtHtml(job);
    showWin(title, found + note + body, job);
  }
  const GEO_CACHE_KEY = 'cl_ip_geo_cache_v1';
  let GEO_CACHE = GM_getValue(GEO_CACHE_KEY, {}) || {};
  function lookupIpGeo(ip) {
    if (GEO_CACHE[ip]) return Promise.resolve(GEO_CACHE[ip]);
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET', url: `https://ipwho.is/${encodeURIComponent(ip)}`, timeout: 12000,
        onload: response => {
          try {
            const data = JSON.parse(response.responseText || '{}');
            if (response.status !== 200 || data.success === false || !Number.isFinite(+data.latitude) || !Number.isFinite(+data.longitude))
              throw new Error(data.message || `HTTP ${response.status}`);
            const result = { lat: +data.latitude, lon: +data.longitude, city: data.city || '', region: data.region || '', country: data.country || '' };
            GEO_CACHE[ip] = result;
            GM_setValue(GEO_CACHE_KEY, GEO_CACHE);
            resolve(result);
          } catch (error) { reject(error); }
        },
        onerror: () => reject(new Error('нет связи с сервисом геолокации')),
        ontimeout: () => reject(new Error('тайм-аут геолокации')),
      });
    });
  }
  function distanceKm(a, b) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  async function compareIpDistances() {
    if (!shownJob) return;
    const ips = [...new Set(shownJob.rows.flatMap(row => [...(row.ips || []), ...(String(row.a || '').match(IP_RE) || [])]))].slice(0, 20);
    const body = q('#cl-win .cl-wbody');
    let panelBox = body.querySelector('.cl-ip-distance-panel');
    if (!panelBox) { panelBox = document.createElement('div'); panelBox.className = 'cl-ip-distance-panel'; body.prepend(panelBox); }
    if (ips.length < 2) { panelBox.innerHTML = '<b>Недостаточно адресов</b><p>Для сравнения нужно минимум два разных IP в результатах.</p>'; return; }
    if (!window.confirm('Для расчёта примерного расстояния адреса IP будут отправлены стороннему сервису ipwho.is. Продолжить?')) return;
    panelBox.innerHTML = '<b>Определяю примерные координаты IP…</b><p>Будут обработаны первые 20 уникальных адресов. Скрытие IP в таблице не влияет на исходные данные.</p>';
    const results = [];
    for (const ip of ips) {
      try { results.push({ ip, geo: await lookupIpGeo(ip) }); }
      catch (error) { results.push({ ip, error: error.message }); }
    }
    const valid = results.filter(result => result.geo);
    if (valid.length < 2) { panelBox.innerHTML = '<b>Не удалось сравнить IP</b><p>Сервис не определил местоположение как минимум двух адресов.</p>'; return; }
    const base = valid[0];
    const place = geo => [geo.city, geo.region, geo.country].filter(Boolean).join(', ') || 'местоположение не указано';
    const rows = valid.slice(1).map(item => `<div class="cl-ip-distance-row">${esc(item.ip)} · ${esc(place(item.geo))} — <b>${Math.round(distanceKm(base.geo, item.geo)).toLocaleString('ru-RU')} км</b></div>`).join('');
    const errors = results.filter(result => result.error).map(result => `${result.ip}: ${result.error}`).join('; ');
    panelBox.innerHTML = `<b>Примерное расстояние между IP</b><p>Точка отсчёта: ${esc(base.ip)} · ${esc(place(base.geo))}</p>${rows}` +
      (errors ? `<p>Не удалось определить: ${esc(errors)}</p>` : '') +
      '<p>Это расстояние между примерными геолокациями IP, а не между устройствами. VPN, мобильные сети и провайдеры могут сильно влиять на результат.</p>';
  }
  function rowsHtml(list) {
    return list.slice(0, MAX_RENDER).map(r => rowHtml(r.t, rowText(r.a), r.i)).join('');
  }
  const rowText = text => hl(text);
  function rowHtml(date, html, i) {
    return `<div class="r sel-able" data-i="${i}"><span class="d">${esc(date)}</span><span class="t">${html}</span></div>`;
  }
  function renderProbivHtml(job) {
    return rowsHtml(job.rows) || '<div class="info">Ничего не найдено</div>';
  }
  function renderMechHtml(job) {
    const by = c => job.rows.filter(r => r.cat === c);
    const parts = [];
    for (const [cat, title] of [['trans', 'Переводы'], ['auto', 'Продажа авто'], ['biz', 'Продажа бизнеса'], ['acc', 'Продажа аксессуаров']]) {
      const list = by(cat);
      parts.push(`<div class="sec">${esc(title)}<i>${list.length}</i></div>`);
      parts.push(rowsHtml(list));
    }
    return parts.join('');
  }
  function renderVirtHtml(job) {
    const earned = job.rows.filter(r => r.sign === '+').reduce((s, r) => s + r.amt, 0);
    const spent = job.rows.filter(r => r.sign === '-').reduce((s, r) => s + r.amt, 0);
    const ops = [...job.rows].sort((x, y) => (x.t < y.t ? 1 : x.t > y.t ? -1 : 0));
    const sum = `<div class="sum">
      <div><span>Заработал</span><b class="earn">${fmtPlain(earned)}</b></div>
      <div><span>Потратил</span><b class="spend">${fmtPlain(spent)}</b></div>
      <div><span>Разница</span><b class="diff">${earned - spent >= 0 ? '+' : ''}${fmtPlain(earned - spent)}</b></div></div>`;
    // Суммы в таблице показываются всегда: скрытие денег работает только на сайте
    const list = ops.slice(0, MAX_RENDER).map(o => rowHtml(o.t,
      `${rowText(o.a)}<span class="${o.sign === '+' ? 'plus' : 'minus'}">${o.sign === '+' ? '+' : '−'}${fmtPlain(o.amt)}</span>`, o.i)).join('');
    return sum + `<div class="sec">Операции с деньгами<i>${ops.length}</i></div>` + (list || '<div class="info">Операций с деньгами за период не найдено</div>');
  }
  function renderBansHtml(job) {
    const events = [...job.rows].sort((a, b) => String(a.t).localeCompare(String(b.t)));
    const issued = events.filter(event => event.event === 'ban');
    const lifted = events.filter(event => event.event === 'unban');
    if (!issued.length) return '<div class="info">Записи о выдаче банов за выбранную дату не найдены</div>';
    const endOfDay = parseDT(job.to);
    const asOf = endOfDay ? endOfDay.getTime() : Date.now();
    const sameBan = (ban, unban) => {
      const sameNick = ban.nick !== '?' && unban.nick !== '?' && ban.nick.toLowerCase() === unban.nick.toLowerCase();
      const sameIp = (ban.ips || []).some(ip => (unban.ips || []).includes(ip));
      return sameNick || sameIp;
    };
    const rows = issued.map(ban => {
      const canceled = lifted.find(unban => unban.t >= ban.t && sameBan(ban, unban));
      const termActive = ban.permanent ? true : (ban.expiresAt === null ? null : ban.expiresAt > asOf);
      const active = !canceled && termActive === true;
      const status = canceled ? `Снят ${canceled.t}` : termActive === false ? 'Срок истёк' : termActive === null ? 'Срок не распознан — проверь вручную' : 'Активен на конец даты';
      const tooltip = `Ник: ${ban.nick}\nДата: ${ban.t}\nКто забанил: ${ban.admin}\nСтатус: ${status}`;
      const mark = active ? `<span class="ban-mark" title="${esc(tooltip)}">⛔</span>` : '';
      const term = ban.permanent ? 'Навсегда' : ban.expiresAt ? `До ${dateTimeRu(ban.expiresAt)}` : 'Срок не определён';
      return `<div class="ban-row"><div class="ban-head"><span>${esc(ban.nick)}</span>${mark}<small>${esc(status)}</small></div>
        <div class="ban-detail">Дата: ${esc(ban.t)} · Выдал: ${esc(ban.admin)} · ${esc(term)}</div>
        <div class="ban-detail">${hl(ban.a)}</div></div>`;
    }).join('');
    return `<div class="note">Показаны баны, выданные в выбранный день. Статус оценивается по сроку и событиям снятия бана, найденным в этом же периоде. Баны, выданные раньше выбранной даты, в этот список не входят.</div>${rows}`;
  }

  function downloadShown() {
    if (!shownJob) return;
    const status = shownJob.done ? 'готово' : 'остановлено';
    saveText(`CustomLogs_${shownJob.kind}_${fileDate(shownJob.created)}.txt`, jobTxt(shownJob, status));
  }

  /* =========================================================
     АДМИНИСТРАЦИЯ: списки по серверам
     ========================================================= */
  // Одна строка: ник (+ сердечко для женского ника) [короткое имя] — должность цветом
  function admLine(p, groupColor) {
    const col = posColor(p[2]) || groupColor;
    return `<div class="adm-p"><span class="adm-n">${esc(p[0])}${isFemale(p[0]) ? ' ❤️' : ''}</span> [${esc(p[1])}] — <b style="color:${col}">${esc(p[2])}</b></div>`;
  }
  function admGroups(groups) {
    if (!groups.length) return '<div class="info">Список пока пуст</div>';
    return groups.map(g => {
      const gc = posColor(g.title) || '#9ca3af';
      return `<div class="adm-gt" style="color:${gc}">${esc(g.title)}</div>` + g.people.map(p => admLine(p, gc)).join('');
    }).join('');
  }
  function renderAdmin() {
    const box = q('#cl-admlist');
    if (!box) return;
    const open = new Set(qa('details[open]', box).map(d => d.dataset.id));
    const cnt = groups => groups.reduce((n, g) => n + (g.people || []).length, 0);
    const data = ADMIN_SERVERS.map(server => ({ ...server, loadedGroups: serverAdminGroups(server) }));
    const total = data.reduce((n, server) => n + cnt(server.loadedGroups), 0);
    const block = (id, title, groups) => `
      <details class="ver" data-id="${id}"${open.has(id) ? ' open' : ''}>
        <summary><span>${esc(title)}</span><small>${cnt(groups)}</small></summary>
        <div class="ver-body adm-center">${admGroups(groups)}</div>
      </details>`;
    box.innerHTML = `<div class="cl-cap" style="text-align:center">Общее количество администраторов — ${total} чел.</div>` +
      data.map(server => block(server.id, server.title, server.loadedGroups)).join('');
  }

  function parseAdminGroups(html, postId) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const selectors = postId === '1144' ? [] : [
      `#js-post-${postId} .bbWrapper`, `#post-${postId} .bbWrapper`,
      `[data-content="post-${postId}"] .bbWrapper`, `[data-lb-id="post-${postId}"] .bbWrapper`,
      `#js-post-${postId}`, `#post-${postId}`,
    ];
    let body = null;
    for (const selector of selectors) { body = doc.querySelector(selector); if (body) break; }
    if (!body) {
      const posts = [...doc.querySelectorAll('.message--post, article[id*="post-"]')];
      const target = posts.find(el => (el.id || '').includes(postId));
      body = target ? (target.querySelector('.bbWrapper') || target) : null;
    }
    if (!body && postId === '1144') body = doc.querySelector('.message--post .bbWrapper') || doc.querySelector('.bbWrapper');
    if (!body) return [];

    const found = [];
    const add = (nick, short, position) => {
      nick = String(nick || '').trim();
      short = String(short || '').trim();
      position = String(position || '').replace(/\s+/g, ' ').trim();
      if (!/^[A-Za-z][A-Za-z0-9_.-]{2,}$/.test(nick) || !position || position.length > 140) return;
      if (!short) short = nick.split(/[_.-]/)[0];
      if (found.some(x => x[0].toLowerCase() === nick.toLowerCase())) return;
      found.push([nick, short, position]);
    };
    body.querySelectorAll('tr').forEach(tr => {
      const cells = [...tr.querySelectorAll('th,td')].map(c => (c.innerText || c.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (cells.length >= 3) add(cells[0], cells[1], cells.slice(2).join(' — '));
      else if (cells.length === 2) {
        const m = cells[0].match(/^([A-Za-z][A-Za-z0-9_.-]{2,})\s*\[([^\]]{1,30})\]$/);
        if (m) add(m[1], m[2], cells[1]);
        else if (/^[A-Za-z][A-Za-z0-9_.-]{2,}$/.test(cells[0]) && /админ|куратор|хелпер|следящ|помощник|руковод|модератор|га|event|гс\b|згс/i.test(cells[1])) add(cells[0], '', cells[1]);
      }
    });
    const text = (body.innerText || body.textContent || '').replace(/\u00a0/g, ' ').replace(/\r/g, '\n');
    const patterns = [
      /([A-Za-z][A-Za-z0-9_.-]{2,})\s*\[\s*([^\]\n]{1,30})\s*\]\s*(?:[—–-]|:)\s*([^\n\r]{2,140})/g,
      /([A-Za-z][A-Za-z0-9_.-]{2,})\s*[—–-]\s*([^\n\r]{2,60})\s*[—–-]\s*([^\n\r]{2,100})/g,
      /^[\s•·*\-]*([A-Za-z][A-Za-z0-9_.-]{2,})\s*[—–:：]\s*([^\n\r]{2,140})$/gm,
    ];
    patterns.forEach((re, index) => {
      let m;
      while ((m = re.exec(text))) {
        if (index === 0) add(m[1], m[2], m[3]);
        else if (index === 1) add(m[1], '', `${m[2]} — ${m[3]}`);
        else if (/админ|куратор|хелпер|следящ|помощник|руковод|модератор|га|event|гс\b|згс/i.test(m[2])) add(m[1], '', m[2]);
      }
    });
    if (!found.length) {
      body.querySelectorAll('li,p').forEach(el => {
        const line = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
        const m = line.match(/^([A-Za-z][A-Za-z0-9_.-]{2,})\s*\[([^\]]{1,30})\]\s*(?:[—–-]|:)\s*(.{2,140})$/);
        if (m) add(m[1], m[2], m[3]);
      });
    }
    if (!found.length) return [];
    const grouped = new Map();
    found.forEach(person => {
      const title = person[2];
      const key = title.toLocaleLowerCase('ru');
      if (!grouped.has(key)) grouped.set(key, { title, people: [] });
      grouped.get(key).people.push(person);
    });
    return [...grouped.values()];
  }

  let adminLoadPromise = null;
  let adminAutoTried = false;
  async function reloadAdmins(manual = true) {
    if (adminLoadPromise) return adminLoadPromise;
    const msg = q('#cl-adm-msg');
    if (msg) msg.textContent = 'Загружаю списки по серверам…';
    adminLoadPromise = (async () => {
      const loaded = {};
      const errors = [];
      for (const source of ADMIN_FORUM_POSTS) {
        try {
          const html = await fetchPage2(source.url);
          const groups = parseAdminGroups(html, source.postId);
          if (groups.length) loaded[source.id] = groups;
          else errors.push(ADMIN_SERVERS.find(x => x.id === source.id)?.title || source.id);
        } catch (error) {
          errors.push(`${source.id}: ${error.message}`);
        }
        await new Promise(resolve => setTimeout(resolve, 220));
      }
      const count = Object.keys(loaded).length;
      if (count) {
        setCfg('adminServers', { ...(cfg('adminServers') || {}), ...loaded });
        resetHl();
        renderAdmin();
      }
      if (msg) {
        if (!count) msg.textContent = 'Форум не отдал содержимое постов. Проверь доступ к форуму и попробуй обновить список ещё раз.';
        else msg.textContent = `Обновлено серверов: ${count}/9.${errors.length ? ' Не удалось прочитать: ' + errors.join(', ') : ' Все списки загружены.'}`;
      }
      return count;
    })();
    try { return await adminLoadPromise; }
    finally { adminLoadPromise = null; }
  }
  function fetchPage2(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET', url, nocache: true, timeout: 25000, anonymous: false, withCredentials: true,
        onload: response => response.status === 200 ? resolve(response.responseText) : reject(new Error('HTTP ' + response.status)),
        onerror: () => reject(new Error('нет связи с форумом')),
        ontimeout: () => reject(new Error('время ожидания форума истекло')),
      });
    });
  }

  /* =========================================================
     ЛОГИРОВАНИЕ
     ========================================================= */
  function renderLogs() {
    qa('[data-lkind]').forEach(b => b.classList.toggle('act', b.dataset.lkind === logsKind));
    const list = cfg('jobs').filter(j => j.kind === logsKind);
    q('#cl-logs').innerHTML = list.length ? list.map(j => `
      <div class="job">
        <div class="jdate">${esc(dateTimeRu(j.created))}</div>
        <div class="job-main"><b>${esc(j.title)}</b>
          <span>${j.done ? 'готово' : 'остановлено'} · строк: ${j.rows.length} · просмотрено: ${j.scanned || 0}</span></div>
        <div class="job-act">
          <button class="cl-btnp small sec" data-act="open" data-id="${j.id}">Открыть</button>
          <button class="cl-btnp small sec" data-act="dl" data-id="${j.id}">Скачать</button>
          ${j.done ? '' : `<button class="cl-btnp small" data-act="resume" data-id="${j.id}">Продолжить</button>`}
          <button class="cl-btnp small sec danger" data-act="del" data-id="${j.id}">Удалить</button>
        </div>
      </div>`).join('')
      : `<div class="info">Здесь появятся проверки раздела «${KIND_TITLE[logsKind]}»</div>`;
  }
  function pausedFor(kind) { return cfg('jobs').find(j => j.kind === kind && !j.done) || null; }
  // «Продолжить» и «Продолжить из файла» видны только если проверка остановлена или сломалась
  function renderResumeBtns() {
    qa('.cl-res').forEach(b => {
      const j = pausedFor(b.dataset.kind);
      b.classList.toggle('on', !isBusy() && !!j);
      b.dataset.id = j ? j.id : '';
    });
    const pf = q('#cl-pf-btn');
    if (pf) pf.classList.toggle('on', !isBusy() && !!pausedFor('probiv'));
  }
  function setStop(kind, on) {
    qa(`.cl-stop[data-kind="${kind}"]`).forEach(b => {
      b.classList.toggle('on', on);
      b.disabled = false;
      b.textContent = 'СТОП';
    });
  }
  function gate() {
    if (!isLogged()) return 'Сначала войди в аккаунт';
    if (updState().dead) return 'Скрипт не обновлён: обнови его в настройках скрипта';
    return '';
  }
  const msgFor = (kind, text) => { const el = q(MSG_ID[kind]); if (el) el.textContent = text; };
  const setMsg = text => msgFor(curKind, text);
  function gateOk(kind) {
    const g = gate();
    if (g) { msgFor(kind, g); return false; }
    return true;
  }
  function makeJob(kind, title, params, from, to) {
    return {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      kind, title, params, from, to, cursor: to,
      boundSeen: [], rows: [], pages: 0, scanned: 0, done: false, created: Date.now(),
      errors: [], spent: 0,
    };
  }
  function saveJob(job) {
    let list = cfg('jobs').filter(j => j.id !== job.id);
    const dropFinished = job.done && !logOn() && pcOn();
    if (!dropFinished) list.unshift(job);
    setCfg('jobs', list.slice(0, JOBS_CAP));
  }

  // Одна пачка. При 409/429/503 или обрыве сети ждём 5 минут и повторяем, прогресс не теряется
  async function fetchPage(acc, job, per) {
    const p = new URLSearchParams();
    p.set('server_number', acc.server);
    p.set('min_period', job.from);
    p.set('max_period', job.cursor);
    p.set('limit', String(per));
    p.set('sort', 'desc');
    if (job.params.nick) p.set('player', job.params.nick);
    if (job.params.type) p.append('type[]', job.params.type);
    let waits = 0;
    for (;;) {
      if (stopFlag) return null;
      let res = null;
      try {
        res = await fetch(`${location.pathname}?${p.toString()}`, { credentials: 'same-origin' });
      } catch (e) {
        res = { status: 0, ok: false };
      }
      if (res.status === 0 || res.status === 409 || res.status === 429 || res.status === 503) {
        if (++waits > MAX_WAITS) throw new Error(`сайт не отдаёт логи (HTTP ${res.status || 'нет связи'}), ждали ${MAX_WAITS} раз по 5 минут`);
        const stamp = dateTimeRu(Date.now());
        (job.errors ||= []).push(`${stamp} HTTP ${res.status || 'нет связи'}, пауза 5 мин (${waits}/${MAX_WAITS})`);
        setMsg(`Сайт попросил подождать (HTTP ${res.status || 'нет связи'}). Жду 5 минут, попытка ${waits}/${MAX_WAITS}…`);
        await pause(WAIT_MS);
        continue;
      }
      if (res.status === 403) throw new Error('сайт отказал в доступе (HTTP 403)');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const html = await res.text();
      if (!/<table/i.test(html) && /двухфакторн/i.test(html)) throw new Error('сайт попросил двухфакторный код');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return [...doc.querySelectorAll('table tbody tr')]
        .map(tr => {
          const tds = [...tr.children];
          return {
            time: (tds[0] ? tds[0].textContent : '').replace(/\s+/g, ' ').trim(),
            action: (tds[1] ? tds[1].textContent : '').replace(/\s+/g, ' ').trim(),
            full: tr.textContent.replace(/\s+/g, ' ').trim(),
          };
        })
        .filter(r => r.full);
    }
  }

  function probivMatch(P, r) {
    const low = r.full.toLowerCase();
    if (P.nick && !low.includes(P.nick.toLowerCase())) return [];
    if (P.kws.length && !fuzzyHit(low, P.kws)) return [];
    return [{ t: r.time, a: r.action, ips: r.full.match(IP_RE) || [] }];
  }
  function virtMatch(P, r) {
    const a = r.action;
    if (whoOf(a).toLowerCase() !== P.nick.toLowerCase()) return [];
    if (/комисси/i.test(a)) return [];
    const amt = parseMoney(a);
    if (!amt) return [];
    if (SPEND_RE.test(a)) return [{ t: r.time, a, amt, sign: '-', ips: r.full.match(IP_RE) || [] }];
    if (EARN_RE.test(a)) return [{ t: r.time, a, amt, sign: '+', ips: r.full.match(IP_RE) || [] }];
    return [];
  }
  // Махинатор: ключевые слова ищутся во всей строке, с учётом форм слова и опечаток
  function mechClassify(r, P) {
    const a = r.action, who = whoOf(a), amt = parseMoney(a), low = a.toLowerCase(), full = r.full.toLowerCase();
    if (P.player && !who.toLowerCase().includes(P.player)) return [];
    if (P.kws.length && !fuzzyHit(full, P.kws)) return [];
    if (P.brand && !low.includes(P.brand)) return [];
    if (P.accName && !low.includes(P.accName)) return [];
    if (P.type && !r.full.includes(P.typeLabel)) return [];
    if (P.min && amt < P.min) return [];
    if (P.max && amt > P.max) return [];
    const f = P.f, out = [], base = { t: r.time, a, who, amt, ips: r.full.match(IP_RE) || [] };
    if (TRANSFER_RE.test(a) && inRange(amt, f.trans)) out.push({ ...base, cat: 'trans' });
    if (SALE_RE.test(a) && CAR_RE.test(a) && inRange(amt, f.auto)) out.push({ ...base, cat: 'auto' });
    if (SALE_RE.test(a) && BIZ_RE.test(a) && inRange(amt, f.biz)) out.push({ ...base, cat: 'biz' });
    if (SALE_RE.test(a) && ACC_RE.test(a) && inRange(amt, f.acc)) out.push({ ...base, cat: 'acc' });
    return out;
  }
  function banLogMatch(P, r) {
    const action = String(r.action || r.full || '');
    const lower = action.toLowerCase();
    const isUnban = /(разбан|снял[а]?\s+(?:бан|блокиров)|аннулировал[а]?\s+бан|разблокировал[а]?)/i.test(action);
    const isBan = /(забан|бан(?:\s|:|$)|блокиров|blocked)/i.test(action);
    if (!isUnban && !isBan) return [];

    let nick = '';
    const targets = [
      /(?:игрок(?:а|у)?|аккаунт(?:а|у)?)\s*[:#]?\s*([A-Za-z][\w.-]{2,})/i,
      /(?:ник(?:нейм)?\s*[:=])\s*([A-Za-z][\w.-]{2,})/i,
      /([A-Za-z][\w.-]{2,})\s+(?:был[а]?\s+)?забанен[а]?/i,
      /(?:забанил[а]?|выдал[а]?\s+бан)\s+(?:игрока\s+)?([A-Za-z][\w.-]{2,})/i,
    ];
    for (const pattern of targets) { const found = action.match(pattern); if (found) { nick = found[1]; break; } }

    let admin = '';
    const adminMatch = action.match(/(?:администратор(?:ом)?|админ(?:ом)?)\s*[:#]?\s*([A-Za-z][\w.-]{2,})/i)
      || action.match(/^([A-Za-z][\w.-]{2,})\s+(?:забанил[а]?|выдал[а]?\s+бан|снял[а]?\s+бан)/i);
    if (adminMatch) admin = adminMatch[1];

    const ips = [...new Set([...(action.match(IP_RE) || []), ...(String(r.full || '').match(IP_RE) || [])])];
    const durationMatch = lower.match(/на\s+(\d+)\s*(секунд(?:ы)?|сек\.?|минут(?:ы)?|мин\.?|час(?:а|ов)?|день|дня|дней|дн\.?|сут(?:ки|ок)?|недел(?:ю|и|ь)|месяц(?:а|ев)?|год(?:а|ов)?|[smhdwy])/i);
    let durationMs = null;
    if (durationMatch) {
      const unit = durationMatch[2];
      const factor = /^(?:s|сек)/i.test(unit) ? 1000 : /^(?:m|мин)/i.test(unit) ? 60000 : /^(?:h|час)/i.test(unit) ? 3600000 :
        /^(?:d|дн|день|дня|дней|сут)/i.test(unit) ? DAY_MS : /^(?:недел)/i.test(unit) ? 7 * DAY_MS : /^(?:месяц)/i.test(unit) ? 30 * DAY_MS : /^(?:y|год)/i.test(unit) ? 365 * DAY_MS : null;
      if (factor) durationMs = Number(durationMatch[1]) * factor;
    }
    const permanent = /(навсегда|перманент|бессрочн)/i.test(action);
    const untilMatch = action.match(/(?:до|по)\s+(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}(?::\d{2})?)?)/i);
    const until = untilMatch ? parseDT(untilMatch[1].length === 10 ? untilMatch[1] + ' 23:59:59' : untilMatch[1]) : null;
    const issued = parseDT(r.time || '');
    return [{
      t: r.time, a: action, event: isUnban ? 'unban' : 'ban', nick: nick || '?', admin: admin || '?', ips,
      permanent, durationMs, expiresAt: until ? until.getTime() : (durationMs && issued && !isUnban ? issued.getTime() + durationMs : null),
    }];
  }
  function matchRow(job, r) {
    if (job.kind === 'probiv') return probivMatch(job.params, r);
    if (job.kind === 'mech') return mechClassify(r, job.params);
    if (job.kind === 'bans') return banLogMatch(job.params, r);
    return virtMatch(job.params, r);
  }

  async function runJob(job) {
    if (busy) return;
    busy = true;
    stopFlag = false;
    curKind = job.kind;
    setStop(job.kind, true);
    renderResumeBtns();
    setMsg(PHRASE.busy);
    const acc = getAcc();
    const per = perReq();
    const cd = cdSec() * 1000;
    const started = Date.now();
    let stopped = false;
    try {
      for (;;) {
        if (stopFlag) { stopped = true; break; }
        setMsg(`${job.title}: пачка ${job.pages + 1}, проверено строк: ${job.scanned}, найдено: ${job.rows.length}…`);
        const t0 = Date.now();
        const page = await fetchPage(acc, job, per);
        if (page === null) { stopped = true; break; }
        if (!page.length) { job.done = true; break; }
        job.pages++;
        job.scanned += page.length;
        const oldest = page[page.length - 1].time;
        const seen = new Set(job.boundSeen);
        for (const r of page) {
          if (r.time < job.from) continue;
          if (r.time === job.cursor && seen.has(r.time + '|' + r.action)) continue;
          for (const h of matchRow(job, r)) if (job.rows.length < ROW_CAP) job.rows.push(h);
        }
        if (page.length < per || oldest < job.from) { job.done = true; break; }
        let next = oldest;
        let bs = page.filter(r => r.time === oldest).map(r => r.time + '|' + r.action);
        if (next === job.cursor) { next = addSec(oldest, -1); bs = []; }
        job.cursor = next;
        job.boundSeen = bs;
        if (job.pages % SAVE_EVERY === 0) saveJob(job);
        await pause(Math.max(0, cd - (Date.now() - t0)));
      }
    } catch (e) {
      job.spent = (job.spent || 0) + (Date.now() - started);
      job.errors.push(`${dateTimeRu(Date.now())} ${e.message}`);
      busy = false;
      setStop(job.kind, false);
      saveJob(job);
      if (pcOn()) writeTxt(job, 'сбой');
      say(PHRASE.error, 'red', 12000);
      setMsg(`Сбой: ${e.message}. Прогресс сохранён, проверку можно продолжить`);
      renderResumeBtns();
      renderLogs();
      return;
    }
    job.spent = (job.spent || 0) + (Date.now() - started);
    busy = false;
    setStop(job.kind, false);
    saveJob(job);
    renderResumeBtns();
    renderLogs();
    if (job.done) {
      setMsg(`Готово: найдено ${job.rows.length} строк`);
      say(PHRASE.ready, 'ok', 9000);
      if (pcOn()) writeTxt(job, 'готово');
      announceDone();
    } else if (stopped) {
      setMsg('Остановлено. Продолжить можно кнопкой «Продолжить» или через файл');
    }
  }
  function announceDone() {
    const acc = getAcc();
    if (!acc) return;
    doneBadge = true;
    refreshBadge();
    sayOrDefer(() => say(doneText(acc.nick), 'warn', 12000));
  }
  function resumeJob(id) {
    const job = cfg('jobs').find(j => j.id === id);
    if (!job || job.done) return;
    if (!gateOk(job.kind)) return;
    if (isBusy()) return msgFor(job.kind, 'Сначала дождись окончания текущей проверки');
    runJob(job);
  }

  /* ---------- Файлы .txt ---------- */
  function rowLine(kind, r) {
    if (kind === 'probiv') return `${r.t} | ${r.a}`;
    if (kind === 'mech') return `[${r.cat}] ${r.t} | ${r.who} | ${r.a}`;
    if (kind === 'bans') return `[${r.event}] ${r.t} | ${r.nick || '?'} | ${r.admin || '?'} | ${r.a}`;
    return `${r.sign}${r.amt} | ${r.t} | ${r.a}`;
  }
  function saveText(name, text) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function jobTxt(job, status, rows) {
    rows = rows || job.rows;
    const P = job.params;
    const head = [
      `Вид: ${job.kind}`,
      `Дата проверки: ${dateTimeRu(job.created)}`,
      `Период от: ${job.from}`,
      `Период до: ${job.to}`,
      `Ник пользователя: ${P.nick || '—'}`,
      `Искали: ${(P.kws || []).join(', ') || '—'}`,
      `Тип запроса: ${P.typeLabel || '—'}`,
      `Строк просмотрено: ${job.scanned || 0}`,
      `Строк найдено: ${rows.length}`,
      `Ошибки поиска: ${(job.errors || []).join('; ') || 'нет'}`,
      `Время поиска: ${fmtDur((job.spent || 0) / 1000)}`,
      `Статус: ${status}`,
      `Курсор: ${job.cursor}`,
      '-'.repeat(50),
    ];
    return [...head, ...rows.map(r => rowLine(job.kind, r))].join('\n');
  }
  function writeTxt(job, status) {
    const P = job.params;
    const who = (P.nick || (P.kws || []).join('_') || job.kind).replace(/[^\wа-яА-ЯёЁ-]+/g, '_');
    saveText(`CustomLogs_${job.kind}_${who}_${fileDate(job.created)}.txt`, jobTxt(job, status));
  }
  function parseTxt(text) {
    const H = {}, rows = [];
    let body = false;
    for (const line of text.split(/\r?\n/)) {
      if (!body) {
        if (/^-{5,}/.test(line)) { body = true; continue; }
        const m = line.match(/^([^:]+):\s*(.*)$/);
        if (m) H[m[1].trim()] = m[2].trim();
        continue;
      }
      const i = line.indexOf(' | ');
      if (i < 0) continue;
      rows.push({ t: line.slice(0, i).trim(), a: line.slice(i + 3).trim() });
    }
    return { H, rows };
  }
  async function loadResumeFile(file) {
    const info = q('#cl-pf-info');
    if (fileLoading) return;
    if (!gateOk('probiv')) return;
    if (isBusy()) return msgFor('probiv', 'Сначала дождись окончания текущей проверки');
    try {
      const { H, rows } = parseTxt(await file.text());
      if (!H['Вид'] || !H['Период от'] || !H['Период до']) throw new Error('это не файл CustomLogs');
      if (H['Вид'] !== 'probiv') throw new Error('продолжать из файла можно только Пробив');
      if (!rows.length) throw new Error('в файле нет строк, продолжить нельзя');
      const from = normDT(H['Период от']), to = normDT(H['Период до']);
      const cursor = rows.map(r => r.t).sort()[0];
      if (!from || !to || !cursor) throw new Error('не нашла даты в файле');
      const nick = H['Ник пользователя'] && H['Ник пользователя'] !== '—' ? H['Ник пользователя'] : '';
      const kws = H['Искали'] && H['Искали'] !== '—' ? splitKw(H['Искали']) : [];
      const typeLabel = H['Тип запроса'] && H['Тип запроса'] !== '—' ? H['Тип запроса'] : '';
      const opt = typeLabel ? typeOpts.find(o => o.label === typeLabel) : null;
      if (!nick && !kws.length && !opt) throw new Error('в файле нет ника или ключевых слов');
      const title = nick || kws.join(', ') || typeLabel;
      const params = { nick, kws, type: opt ? opt.value : '', typeLabel };
      const job = {
        ...makeJob('probiv', title, params, from, to), cursor, rows: rows.map(r => ({ t: r.t, a: r.a })),
        boundSeen: rows.filter(r => r.t === cursor).map(r => r.t + '|' + r.a),
      };
      info.textContent = `Файл принят, поиск продолжится через ${FILE_CD_MS / 1000} сек (строк в файле: ${rows.length})`;
      fileLoading = true;
      await pause(FILE_CD_MS);
      fileLoading = false;
      info.textContent = '';
      if (isBusy()) return;
      runJob(job);
    } catch (e) {
      fileLoading = false;
      info.textContent = 'Не получилось открыть файл: ' + e.message;
    }
  }

  /* =========================================================
     ПОДСВЕТКА
     ========================================================= */
  // Подсветка: деньги зелёным (получено) или красным (потрачено), марка и модель жёлтым,
  // ID скина и машины бежевым, админы красным. Обычные цифры не красятся.
  function hl(text) {
    const s = String(text);
    const tone = SPEND_RE.test(s) ? 'sp' : 'mn';
    const hiddenIp = cfg('ipHide');
    let out = '', last = 0, m;
    const re = hlRe();
    re.lastIndex = 0;
    while ((m = re.exec(s))) {
      const f = m[0];
      out += esc(s.slice(last, m.index));
      if (m[1]) out += hiddenIp ? '<b class="ip">скрыто</b>' : `<b class="ip">${esc(f)}</b>`;
      else if (m[2]) out += `<b class="${tone}">${esc(f)}</b>`;
      else if (m[3]) out += `<b class="az">${esc(f)}</b>`;
      else if (m[4]) out += `<b class="sid">${esc(f)}</b>`;
      else if (m[5]) {
        const info = SIMILAR_BY_NICK[f.toLowerCase()];
        if (info) {
          const tip = `Похожие аккаунты по IP:\n${[...info.accounts].join('\n')}`;
          out += `<span class="cl-simwrap"><b class="adm">${esc(f)}</b><i class="cl-simicon">↔</i><span class="cl-simtip">${esc(tip)}</span></span>`;
        } else out += `<b class="adm">${esc(f)}</b>`;
      }
      else if (m[6]) out += `<b class="car">${esc(f)}</b>`;
      else if (m[7]) out += `${esc(m[7])}<b class="adm">${esc(m[8])}</b>`;
      else if (m[9]) {
        const info = SIMILAR_BY_NICK[m[9].toLowerCase()];
        const others = info ? [...info.accounts] : [];
        const tip = `Похожие аккаунты по IP:\n${others.join('\n')}`;
        out += `<span class="cl-simwrap"><b>${esc(f)}</b><i class="cl-simicon">↔</i><span class="cl-simtip">${esc(tip)}</span></span>`;
      } else out += esc(f);
      last = m.index + f.length;
      if (f.length === 0) re.lastIndex++;
    }
    return out + esc(s.slice(last));
  }

  /* =========================================================
     ЗАПУСК ПОИСКА
     ========================================================= */
  function startProbiv() {
    if (!gateOk('probiv') || isBusy()) return;
    const raw = q('#cl-p-q').value.trim();
    const kw2 = q('#cl-p-kw2').value.trim();
    const params = { nick: '', kws: [], type: '', typeLabel: '' };
    let title;
    if (pMode === 'nick') {
      if (!raw) return msgFor('probiv', 'Введи ник игрока');
      params.nick = raw;
      params.kws = splitKw(kw2);
      title = raw + (params.kws.length ? ` + ${params.kws.join(', ')}` : '');
    } else if (pMode === 'kw') {
      params.kws = splitKw(raw);
      if (!params.kws.length) return msgFor('probiv', 'Введи ключевое слово');
      title = params.kws.join(', ');
    } else {
      const opt = typeOpts.find(o => o.label.toLowerCase() === raw.toLowerCase());
      if (!opt) return msgFor('probiv', 'Выбери тип из подсказок');
      params.type = opt.value;
      params.typeLabel = opt.label;
      title = opt.label;
    }
    const from = normDT(q('#cl-p-from').value), to = normDT(q('#cl-p-to').value);
    if (!dateOk('probiv', from, to)) return;
    runJob(makeJob('probiv', title, params, from, to));
  }
  function dateOk(kind, from, to) {
    if (!from || !to) { msgFor(kind, 'Дата в формате 2026-10-11 14:30:00'); return false; }
    if (from >= to) { msgFor(kind, 'Период от должен быть раньше периода до'); return false; }
    return true;
  }
  function startMech() {
    if (!gateOk('mech') || isBusy()) return;
    const from = normDT(q('#cl-m-from').value), to = normDT(q('#cl-m-to').value);
    if (!dateOk('mech', from, to)) return;
    const player = q('#cl-m-player').value.trim().toLowerCase();
    const mf = getMechF();
    const typeOpt = typeOpts.find(o => o.label.toLowerCase() === (mf.type || '').toLowerCase());
    const params = {
      nick: '', player, kws: splitKw(q('#cl-m-kw').value),
      brand: (mf.brand || '').trim().toLowerCase(),
      accName: (mf.accName || '').trim().toLowerCase(),
      type: typeOpt ? typeOpt.value : '', typeLabel: typeOpt ? typeOpt.label : '',
      min: numIn('#cl-m-min'), max: numIn('#cl-m-max'),
      f: mf,
    };
    const title = 'Махинатор' + (player ? ': ' + player : '') + (params.brand ? ' · ' + params.brand : '');
    runJob(makeJob('mech', title, params, from, to));
  }
  function startVirt() {
    if (!gateOk('virt') || isBusy()) return;
    const nick = q('#cl-v-nick').value.trim();
    if (!nick) return msgFor('virt', 'Укажи ник игрока');
    const from = normDT(q('#cl-v-from').value), to = normDT(q('#cl-v-to').value);
    if (!dateOk('virt', from, to)) return;
    runJob(makeJob('virt', nick, { nick }, from, to));
  }
  function startBans() {
    if (!gateOk('bans') || isBusy()) return;
    const value = q('#cl-ban-date').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return msgFor('bans', 'Выбери дату');
    const parts = value.split('-').map(Number);
    const start = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0);
    if (isNaN(start.getTime()) || dayKey(start) !== value) return msgFor('bans', 'Некорректная дата');
    const end = new Date(start.getTime()); end.setDate(end.getDate() + 1);
    const from = fmtSite(start), to = fmtSite(new Date(end.getTime() - 1000));
    if (!dateOk('bans', from, to)) return;
    runJob(makeJob('bans', `Баны за ${value}`, { date: value }, from, to));
  }
  function saveMechFilters() {
    const mf = {
      brand: q('#cl-f-brand').value.trim(),
      accName: q('#cl-f-accname').value.trim(),
      type: q('#cl-f-type').value.trim(),
    };
    for (const [key] of MECH_FIELDS) mf[key] = [numIn(`#cl-f-${key}-a`), numIn(`#cl-f-${key}-b`)];
    setCfg('mechF', mf);
    msgFor('mech', 'Фильтры сохранены');
  }
  function renderMechFilters() {
    const mf = getMechF();
    q('#cl-f-brand').value = mf.brand || '';
    q('#cl-f-accname').value = mf.accName || '';
    q('#cl-f-type').value = mf.type || '';
    for (const [key] of MECH_FIELDS) {
      const r = mf[key] || [0, 0];
      q(`#cl-f-${key}-a`).value = r[0] || '';
      q(`#cl-f-${key}-b`).value = r[1] || '';
    }
  }
  function setPMode(m) {
    pMode = m;
    qa('.cl-mode[data-mode]').forEach(x => x.classList.toggle('act', x.dataset.mode === m));
    q('#cl-p-qlabel').textContent = PMODES[m].label;
    q('#cl-p-q').value = '';
    q('#cl-p-kw2-wrap').style.display = m === 'nick' ? 'block' : 'none';
    if (m === 'type') q('#cl-p-q').setAttribute('list', 'cl-p-types');
    else q('#cl-p-q').removeAttribute('list');
  }

  /* =========================================================
     ЗАПУСК
     ========================================================= */
  typeOpts = [...document.querySelectorAll('select[name="type[]"] option')]
    .filter(o => o.value)
    .map(o => ({ value: o.value, label: o.textContent.trim() }));

  const freshBrowser = browserFresh();
  markBrowser();
  touchStreak();

  applyTheme();
  buildUI();
  applyBg();
  syncSite(true);
  applyLimit();
  refreshUpdate();
  setTimeout(showUpdatePopupIfNeeded, 1500);
  setInterval(spawnComet, 20000);
  startQuotes();
  migrateAccounts().then(() => {
    touchSeen();
    syncSettingsUI();
    renderAuth();
    checkTierChange();
  });

  // Предупреждение: только при полном запуске браузера и только для вошедшего пользователя
  if (freshBrowser && working()) {
    setTimeout(showWarn, 600);
    const nick = getAcc().nick;
    setTimeout(() => sayOrDefer(() => say(greetText(nick), 'ok', 9000)), 1200);
  }

  let lastAct = Date.now();
  const onActivity = () => { lastAct = Date.now(); if (sleeping) wakeUp(); };
  ['pointerdown', 'keydown', 'mousemove', 'wheel'].forEach(ev =>
    document.addEventListener(ev, onActivity, { passive: true }));
  setInterval(() => { if (!sleeping && Date.now() - lastAct >= IDLE_MS) goSleep(); }, 30000);

  setTimeout(() => checkUpdate(false), 3000);
  setInterval(() => checkUpdate(false), UPD_CHECK_MS);

  new MutationObserver(() => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncSite(false), 300);
  }).observe(document.body, { childList: true, subtree: true });
})();
