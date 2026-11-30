(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  const ELEMENTS = {
    fire:      { id: 'fire',      name: 'Огонь (seli)',        color: '#ff5722', opposite: 'ice' },
    ice:       { id: 'ice',       name: 'Лёд (lete)',          color: '#38bdf8', opposite: 'fire' },
    lightning: { id: 'lightning', name: 'Молния (wawa)',       color: '#facc15', opposite: 'void' },
    void:      { id: 'void',      name: 'Пустота (pimeja)',    color: '#a855f7', opposite: 'lightning' },
    poison:    { id: 'poison',    name: 'Яд (jaki)',           color: '#4ade80', opposite: 'light' },
    light:     { id: 'light',     name: 'Свет (suno)',         color: '#fef08a', opposite: 'poison' },
    water:     { id: 'water',     name: 'Вода (telo)',         color: '#0ea5e9', opposite: 'fire' },
    earth:     { id: 'earth',     name: 'Камень (kiwen)',      color: '#d97706', opposite: 'wind' },
    wind:      { id: 'wind',      name: 'Ветер (kon)',         color: '#99f6e4', opposite: 'earth' },
    blood:     { id: 'blood',     name: 'Смерть (moli)',       color: '#e11d48', opposite: 'light' },
    nature:    { id: 'nature',    name: 'Природа (kasi)',      color: '#22c55e', opposite: 'fire' },
    time:      { id: 'time',      name: 'Время (tenpo)',       color: '#818cf8', opposite: 'void' },
    cosmic:    { id: 'cosmic',    name: 'Космос (mun)',        color: '#ec4899', opposite: 'earth' },
    sound:     { id: 'sound',     name: 'Звук (kalama)',       color: '#f472b6', opposite: 'void' },
    mind:      { id: 'mind',      name: 'Разум (pilin)',       color: '#c084fc', opposite: 'earth' },
  };

  const FORMS = {
    projectile: { id: 'projectile', name: 'Снаряд (sike)' },
    beam:       { id: 'beam',       name: 'Луч (palisa)' },
    wave:       { id: 'wave',       name: 'Волна (kalama)' },
    zone:       { id: 'zone',       name: 'Зона (lupa)' },
    meteor:     { id: 'meteor',     name: 'Метеор (sewi)' },
    shield:     { id: 'shield',     name: 'Щит (len)' },
    blink:      { id: 'blink',      name: 'Телепорт (tawa)' },
    turret:     { id: 'turret',     name: 'Турель (ilo)' },
    wall:       { id: 'wall',       name: 'Стена (sinpin)' },
    mine:       { id: 'mine',       name: 'Мина (poki)' },
    slash:      { id: 'slash',      name: 'Взмах (kipisi)' },
    spiral:     { id: 'spiral',     name: 'Спираль (linja)' },
    chain_cast: { id: 'chain_cast', name: 'Цепь (kulupu)' },
    minion:     { id: 'minion',     name: 'Существо (akesi)' },
    blast:      { id: 'blast',      name: 'Воздействие (на цель)' },
  };

  // Full 123 pu + 14 ku Toki Pona Lexicon (137 words).
  // Every word works BOTH as Head (1st word) AND as Modifier (following words).
  const RAW_LEXICON = [
    // --- Elements & Nature ---
    ['seli', 'огонь / жар', 'element', { form: 'zone', el: 'fire', mods: ['burn'], note: 'Огненная зона' }, { el: 'fire', mods: ['burn'], note: '+Огонь' }],
    ['lete', 'холод / лёд', 'element', { form: 'wave', el: 'ice', mods: ['freeze'], note: 'Ледяная волна' }, { el: 'ice', mods: ['freeze'], note: '+Лёд / заморозка' }],
    ['wawa', 'сила / молния', 'element', { form: 'chain_cast', el: 'lightning', mods: ['power'], note: 'Мощный разряд' }, { el: 'lightning', mods: ['power'], note: '+Молния / урон' }],
    ['pimeja', 'тьма / пустота', 'element', { form: 'zone', el: 'void', mods: ['pull'], note: 'Зона пустоты' }, { el: 'void', mods: ['pull'], note: '+Пустота / стягивание' }],
    ['jaki', 'яд / грязь', 'element', { form: 'zone', el: 'poison', mods: ['poison_mod'], note: 'Ядовитое облако' }, { el: 'poison', mods: ['poison_mod'], note: '+Яд' }],
    ['suno', 'свет / солнце', 'element', { form: 'beam', el: 'light', mods: ['vampiric'], note: 'Солнечный луч' }, { el: 'light', mods: ['vampiric'], note: '+Свет / исцеление' }],
    ['telo', 'вода / жидкость', 'element', { form: 'wave', el: 'water', mods: ['push'], note: 'Водяная волна' }, { el: 'water', mods: ['push'], note: '+Вода / толчок' }],
    ['kiwen', 'камень / металл', 'element', { form: 'meteor', el: 'earth', mods: ['stun'], note: 'Каменный метеор' }, { el: 'earth', mods: ['stun'], note: '+Камень / оглушение' }],
    ['kon', 'ветер / воздух / дух', 'element', { form: 'wave', el: 'wind', mods: ['push'], note: 'Порыв ветра' }, { el: 'wind', mods: ['push'], note: '+Ветер / отталкивание' }],
    ['moli', 'смерть / гибель', 'element', { form: 'beam', el: 'blood', mods: ['execute'], note: 'Луч казни' }, { el: 'blood', mods: ['execute'], note: '+Смерть / казнь' }],
    ['kasi', 'растение / лес', 'element', { form: 'zone', el: 'nature', mods: ['slow'], note: 'Зона корней' }, { el: 'nature', mods: ['slow'], note: '+Природа / корни' }],
    ['tenpo', 'время / миг', 'element', { form: 'zone', el: 'time', mods: ['slow', 'long'], note: 'Поле времени' }, { el: 'time', mods: ['slow', 'long'], note: '+Время / замедление' }],
    ['mun', 'луна / звезда / космос', 'element', { form: 'meteor', el: 'cosmic', mods: ['explosive'], note: 'Звёздный метеор' }, { el: 'cosmic', mods: ['explosive'], note: '+Космос / взрыв' }],
    ['kalama', 'звук / крик / гром', 'element', { form: 'wave', el: 'sound', mods: ['stun'], note: 'Звуковая волна' }, { el: 'sound', mods: ['stun'], note: '+Звук / оглушение' }],
    ['pilin', 'чувство / разум', 'element', { form: 'wave', el: 'mind', mods: ['fear'], note: 'Ментальная волна' }, { el: 'mind', mods: ['fear'], note: '+Разум / страх' }],

    // --- Forms & Objects ---
    ['sike', 'шар / круг / цикл', 'form', { form: 'projectile', note: 'Шар / снаряд' }, { mods: ['orbit'], note: 'Вращение / орбита' }],
    ['palisa', 'палка / луч / копьё', 'form', { form: 'beam', mods: ['pierce'], note: 'Пробивающий луч' }, { mods: ['pierce', 'fast'], note: '+Пробитие / скорость' }],
    ['lupa', 'дыра / портал / воронка', 'form', { form: 'zone', el: 'void', mods: ['pull'], note: 'Воронка / чёрная дыра' }, { mods: ['pull', 'pierce'], note: '+Стягивание' }],
    ['sinpin', 'стена / лицо / перед', 'form', { form: 'wall', el: 'earth', note: 'Стена-преграда' }, { mods: ['push'], note: '+Барьер / толчок' }],
    ['leko', 'блок / куб (ku)', 'form', { form: 'wall', el: 'earth', mods: ['stun'], note: 'Каменный блок-стена' }, { el: 'earth', mods: ['giant'], note: '+Массивность' }],
    ['len', 'ткань / броня / покров', 'form', { form: 'shield', el: 'light', note: 'Защитный щит' }, { mods: ['invuln'], note: '+Защита / броня' }],
    ['ilo', 'инструмент / механизм', 'form', { form: 'turret', el: 'lightning', note: 'Магическая турель' }, { mods: ['homing'], note: '+Автонаведение' }],
    ['poki', 'коробка / сосуд / мина', 'form', { form: 'mine', mods: ['explosive'], note: 'Взрывная мина' }, { mods: ['explosive'], note: '+Взрыв заряда' }],
    ['kipisi', 'резать / клинок (ku)', 'form', { form: 'slash', mods: ['pierce'], note: 'Режущий взмах' }, { mods: ['pierce', 'split'], note: '+Разрез / осколки' }],
    ['linja', 'линия / нить / спираль', 'form', { form: 'spiral', mods: ['orbit'], note: 'Спираль лезвий' }, { mods: ['chain'], note: '+Цепная связь' }],
    ['kulupu', 'группа / сеть / толпа', 'form', { form: 'chain_cast', count: 3, note: 'Цепной разряд по толпе' }, { count: 3, mods: ['chain'], note: '+Цепь / группа' }],
    ['nena', 'гора / холм / всплеск', 'form', { form: 'meteor', el: 'earth', mods: ['giant'], note: 'Обвал скалы' }, { mods: ['giant', 'push'], note: '+Размер / толчок' }],
    ['supa', 'поверхность / пол', 'form', { form: 'zone', mods: ['slow'], note: 'Магическое поле на полу' }, { mods: ['slow'], note: '+Поле на земле' }],
    ['tomo', 'дом / убежище / купол', 'form', { form: 'shield', mods: ['giant'], note: 'Купол-убежище' }, { mods: ['long', 'invuln'], note: '+Стойкость / длит.' }],
    ['ma', 'земля / арена / мир', 'form', { form: 'wave', el: 'earth', mods: ['global'], note: 'Землетрясение арены' }, { mods: ['global'], note: '+На всю арену' }],
    ['sewi', 'небо / верх / священный', 'form', { form: 'meteor', el: 'light', note: 'Удар с неба' }, { el: 'light', mods: ['power'], note: '+С неба / мощь' }],
    ['anpa', 'низ / падение / поражение', 'form', { form: 'mine', mods: ['pull'], note: 'Ловушка под ногами' }, { mods: ['slow', 'curse'], note: '+Ослабление врага' }],
    ['ko', 'порошок / глина / слизь', 'form', { form: 'zone', el: 'poison', mods: ['slow'], note: 'Вязкая зона' }, { mods: ['slow', 'split'], note: '+Вязкость / распад' }],
    ['selo', 'кожа / кора / оболочка', 'form', { form: 'shield', el: 'nature', note: 'Панцирь' }, { mods: ['ricochet'], note: '+Отражение' }],
    ['lipu', 'лист / книга / свиток', 'form', { form: 'projectile', count: 3, note: 'Веер свитков' }, { mods: ['echo'], note: '+Эхо заклинания' }],

    // --- Creatures (Minions) ---
    ['akesi', 'дракон / рептилия', 'creature', { form: 'minion', el: 'fire', mods: ['power'], note: 'Призыв дракона' }, { el: 'fire', mods: ['burn'], note: '+Драконий огонь' }],
    ['waso', 'птица / феникс', 'creature', { form: 'minion', el: 'wind', mods: ['fast'], note: 'Призыв крылатого духа' }, { el: 'wind', mods: ['fast'], note: '+Полёт / скорость' }],
    ['pipi', 'жук / насекомое', 'creature', { form: 'minion', el: 'poison', count: 3, note: 'Рой ядовитых жуков' }, { el: 'poison', count: 2, note: '+Рой / яд' }],
    ['soweli', 'зверь / волк', 'creature', { form: 'minion', el: 'nature', mods: ['fast'], note: 'Призыв зверя-охотника' }, { mods: ['homing', 'fast'], note: '+Звериная охота' }],
    ['kala', 'рыба / морской змей', 'creature', { form: 'minion', el: 'water', mods: ['homing'], note: 'Призыв водного духа' }, { el: 'water', mods: ['homing'], note: '+Вода / преследование' }],
    ['kijetesantakalu', 'енот (ku)', 'creature', { form: 'minion', el: 'wind', count: 2, mods: ['fast', 'vampiric'], note: 'Призыв боевых енотов!' }, { mods: ['ricochet', 'vampiric'], note: '+Хитрость енота' }],
    ['jan', 'человек / маг / воин', 'creature', { form: 'turret', el: 'light', note: 'Призыв стража-мага' }, { mods: ['echo'], note: '+Повтор мага' }],
    ['mama', 'предок / создатель', 'creature', { form: 'minion', el: 'light', mods: ['giant', 'vampiric'], note: 'Великий дух-хранитель' }, { mods: ['giant', 'vampiric'], note: '+Опека / лечение' }],
    ['meli', 'женщина / жрица', 'creature', { form: 'turret', el: 'light', mods: ['vampiric'], note: 'Тотем исцеления' }, { mods: ['vampiric', 'mana_drain'], note: '+Лечение и мана' }],
    ['mije', 'мужчина / богатырь', 'creature', { form: 'slash', el: 'earth', mods: ['power'], note: 'Мощный удар' }, { mods: ['power', 'push'], note: '+Богатырская мощь' }],
    ['soko', 'гриб / споры (ku)', 'creature', { form: 'mine', el: 'poison', count: 3, note: 'Ядовитые грибы-мины' }, { el: 'poison', mods: ['split'], note: '+Споры / распад' }],

    // --- Actions & Combat Verbs ---
    ['tawa', 'движение / идти / рывок', 'action', { form: 'blink', mods: ['fast'], note: 'Телепорт в курсор' }, { mods: ['fast'], note: '+Скорость полёта' }],
    ['awen', 'ждать / защищать / держать', 'action', { form: 'shield', mods: ['long'], note: 'Долгий щит' }, { mods: ['long', 'freeze'], note: '+Удержание / длит.' }],
    ['pakala', 'ломать / взрыв / урон', 'action', { form: 'wave', el: 'fire', mods: ['explosive'], note: 'Взрывная волна' }, { mods: ['explosive', 'power'], note: '+Взрыв и мощь' }],
    ['utala', 'битва / атака / удар', 'action', { form: 'slash', mods: ['power'], note: 'Боевой удар' }, { mods: ['power', 'pierce'], note: '+Боевая сила' }],
    ['alasa', 'охотиться / искать', 'action', { form: 'projectile', mods: ['homing'], note: 'Самонаводящийся выстрел' }, { mods: ['homing'], note: '+Самонаведение' }],
    ['lanpan', 'хватать / красть (ku)', 'action', { form: 'wave', el: 'blood', mods: ['vampiric', 'pull'], note: 'Волна вампиризма' }, { mods: ['vampiric', 'mana_drain'], note: '+Вампиризм и мана' }],
    ['jasima', 'зеркало / отражать (ku)', 'action', { form: 'shield', mods: ['ricochet'], note: 'Зеркальный щит' }, { mods: ['ricochet', 'boomerang'], note: '+Рикошет / отражение' }],
    ['weka', 'прочь / изгонять / убрать', 'action', { form: 'wave', mods: ['push', 'banish'], note: 'Волна изгнания' }, { mods: ['banish', 'push'], note: '+Отбросить прочь' }],
    ['kama', 'приходить / призывать', 'action', { form: 'minion', mods: ['pull'], note: 'Призыв союзника' }, { mods: ['boomerang', 'pull'], note: '+Возврат / притяжение' }],
    ['pana', 'давать / выпускать / бросать', 'action', { form: 'projectile', count: 2, note: 'Залп снарядов' }, { count: 2, note: '+Доп. снаряды' }],
    ['pali', 'делать / творить', 'action', { form: 'turret', note: 'Сотворение турели' }, { mods: ['long'], note: '+Длительность' }],
    ['open', 'открывать / начинать', 'action', { form: 'zone', el: 'void', mods: ['pull'], note: 'Открытие разлома' }, { mods: ['fast'], note: '+Быстрый старт' }],
    ['pini', 'конец / закрывать / стоп', 'action', { form: 'wave', mods: ['execute', 'stun'], note: 'Финальный удар' }, { mods: ['execute', 'stun'], note: '+Казнь / стоп' }],
    ['moku', 'есть / поглощать', 'action', { form: 'zone', el: 'blood', mods: ['vampiric'], note: 'Поглощающая зона' }, { mods: ['vampiric'], note: '+Поглощение HP' }],
    ['lape', 'сон / покой', 'action', { form: 'zone', el: 'mind', mods: ['stun', 'slow'], note: 'Сонное поле' }, { mods: ['stun', 'slow'], note: '+Сон / оглушение' }],
    ['lukin', 'видеть / взгляд', 'action', { form: 'beam', el: 'light', note: 'Луч взгляда' }, { mods: ['homing'], note: '+Точное наведение' }],
    ['kute', 'слушать / эхо', 'action', { form: 'wave', el: 'sound', mods: ['echo'], note: 'Волна с эхом' }, { mods: ['echo'], note: '+Эхо x2' }],
    ['toki', 'говорить / заклинать', 'action', { form: 'wave', el: 'sound', note: 'Слово силы' }, { mods: ['echo'], note: '+Повтор слова' }],
    ['jo', 'держать / иметь', 'action', { form: 'spiral', mods: ['orbit'], note: 'Удержание на орбите' }, { mods: ['orbit', 'long'], note: '+Орбита вокруг мага' }],
    ['ken', 'мочь / возможно', 'action', { form: 'projectile', mods: ['split'], note: 'Вероятностный залп' }, { mods: ['split'], note: '+Осколки' }],
    ['wile', 'хотеть / жаждать', 'action', { form: 'projectile', mods: ['homing'], note: 'Ищущий заряд' }, { mods: ['homing', 'vampiric'], note: '+Тяга к цели' }],
    ['sona', 'знать / мудрость', 'action', { form: 'beam', el: 'time', mods: ['pierce'], note: 'Луч знания' }, { mods: ['pierce', 'mana_drain'], note: '+Пробитие и мана' }],
    ['esun', 'обмен / торговля', 'action', { form: 'projectile', mods: ['mana_drain', 'vampiric'], note: 'Обмен энергии' }, { mods: ['mana_drain'], note: '+Приток маны' }],
    ['sitelen', 'рисовать / руна / образ', 'action', { form: 'mine', mods: ['explosive'], note: 'Взрывная руна-мина' }, { mods: ['echo'], note: '+Дубликат руны' }],
    ['musi', 'играть / веселье', 'action', { form: 'spiral', count: 3, mods: ['ricochet'], note: 'Весёлый рикошет-вихрь' }, { mods: ['ricochet', 'split'], note: '+Рикошет и брызги' }],
    ['unpa', 'соединение / страсть', 'action', { form: 'zone', el: 'fire', mods: ['pull'], note: 'Притяжение стихий' }, { mods: ['pull', 'burn'], note: '+Слияние / жар' }],
    ['olin', 'любовь / забота / притяжение', 'action', { form: 'shield', el: 'light', mods: ['vampiric', 'pull'], note: 'Аура исцеления и тяги' }, { mods: ['vampiric', 'pull'], note: '+Забота / хил / тяга' }],
    ['oko', 'глаз / взгляд / обзор', 'other', { form: 'beam', el: 'light', mods: ['homing'], note: 'Луч взгляда' }, { mods: ['homing'], note: '+Зрение / наведение' }],
    ['kin', 'также / действительно / ещё', 'mod', { form: 'projectile', mods: ['echo'], note: 'Двойной выстрел' }, { mods: ['echo', 'power'], note: '+Также / эхо' }],

    // --- Modifiers, Colors & Qualities ---
    ['suli', 'большой / важный', 'mod', { form: 'meteor', mods: ['giant'], note: 'Огромный удар' }, { mods: ['giant'], note: '+Огромный размер и урон' }],
    ['lili', 'маленький / быстрый', 'mod', { form: 'projectile', count: 3, mods: ['mini', 'fast'], note: 'Быстрые мини-снаряды' }, { mods: ['mini', 'fast'], note: '+Мини, быстро, больше зарядов' }],
    ['epiku', 'эпичный (ku)', 'mod', { form: 'meteor', el: 'cosmic', mods: ['colossal', 'power'], note: 'Эпический метеор' }, { mods: ['colossal', 'power'], note: '+Колоссальная мощь' }],
    ['namako', 'специя / усиление (ku)', 'mod', { form: 'projectile', el: 'fire', mods: ['power', 'split'], note: 'Острый залп' }, { mods: ['power', 'burn'], note: '+Острое усиление' }],
    ['monsuta', 'чудовище / ужас (ku)', 'mod', { form: 'minion', el: 'mind', mods: ['fear', 'giant'], note: 'Призыв кошмара' }, { mods: ['fear', 'curse'], note: '+Страх и проклятие' }],
    ['misikeke', 'лекарство / зелье (ku)', 'mod', { form: 'shield', el: 'light', mods: ['vampiric'], note: 'Исцеляющий щит' }, { mods: ['vampiric', 'invuln'], note: '+Исцеление и защита' }],
    ['sin', 'новый / снова / ещё', 'mod', { form: 'projectile', mods: ['echo'], note: 'Двойной каст' }, { mods: ['echo'], note: '+Эхо (повтор)' }],
    ['ante', 'другой / менять / хаос', 'mod', { form: 'chain_cast', mods: ['split'], note: 'Меняющий цепной разряд' }, { mods: ['split', 'ricochet'], note: '+Разделение / хаос' }],
    ['sama', 'похожий / как / клон', 'mod', { form: 'turret', mods: ['echo'], note: 'Двойник-турель' }, { mods: ['echo'], note: '+Копия каста' }],
    ['ike', 'плохой / злой / проклятие', 'mod', { form: 'zone', el: 'blood', mods: ['curse'], note: 'Проклятая зона' }, { mods: ['curse', 'poison_mod'], note: '+Проклятие (+35% урона)' }],
    ['pona', 'хороший / добрый / мир', 'mod', { form: 'shield', el: 'light', mods: ['vampiric'], note: 'Благой щит' }, { mods: ['vampiric', 'mana_drain'], note: '+Лечение и мана' }],
    ['nasa', 'безумный / странный', 'mod', { form: 'spiral', el: 'mind', count: 4, mods: ['ricochet', 'fear'], note: 'Безумный хаос-вихрь' }, { el: 'mind', mods: ['fear', 'ricochet'], note: '+Безумие и отскок' }],
    ['suwi', 'сладкий / нежный', 'mod', { form: 'wave', el: 'light', mods: ['vampiric'], note: 'Исцеляющая аура' }, { mods: ['vampiric', 'slow'], note: '+Лечение / смягчение' }],
    ['loje', 'красный / алый', 'mod', { form: 'projectile', el: 'fire', mods: ['burn'], note: 'Алый заряд' }, { el: 'fire', mods: ['burn'], note: '+Алое пламя' }],
    ['laso', 'синий / зелёный', 'mod', { form: 'wave', el: 'ice', mods: ['freeze'], note: 'Лазурная волна' }, { el: 'ice', mods: ['slow'], note: '+Холод / вода' }],
    ['jelo', 'жёлтый / золотой', 'mod', { form: 'chain_cast', el: 'lightning', note: 'Золотая молния' }, { el: 'lightning', mods: ['stun'], note: '+Молния / искры' }],
    ['walo', 'белый / чистый', 'mod', { form: 'beam', el: 'light', mods: ['pierce'], note: 'Чистый луч света' }, { el: 'light', mods: ['invuln'], note: '+Свет / очищение' }],
    ['kule', 'цвет / радуга / стихия', 'mod', { form: 'wave', el: 'cosmic', mods: ['split'], note: 'Радужная вспышка' }, { el: 'cosmic', mods: ['split'], note: '+Радужные осколки' }],
    ['meso', 'средний / баланс (ku)', 'mod', { form: 'projectile', count: 2, note: 'Сбалансированный залп' }, { mods: ['long'], note: '+Баланс' }],
    ['tonsi', 'изменчивый / транс (ku)', 'mod', { form: 'spiral', el: 'mind', mods: ['boomerang'], note: 'Изменчивый бумеранг' }, { mods: ['boomerang', 'split'], note: '+Возврат и смена' }],
    ['ku', 'книга слов / мудрость (ku)', 'mod', { form: 'chain_cast', el: 'time', mods: ['echo'], note: 'Заклинание из книги' }, { mods: ['echo', 'power'], note: '+Эхо и сила слов' }],
    ['pu', 'канон / основа', 'mod', { form: 'beam', el: 'light', mods: ['power'], note: 'Чистый каноничный луч' }, { mods: ['power'], note: '+Чистая мощь' }],
    ['n', 'хм / пауза (ku)', 'mod', { form: 'zone', el: 'time', mods: ['slow'], note: 'Пауза времени' }, { mods: ['slow'], note: '+Пауза / замедление' }],

    // --- Spatial / Body / Everyday nouns ---
    ['insa', 'внутри / центр / ядро', 'other', { form: 'zone', mods: ['pull'], note: 'Стяжка в центр' }, { mods: ['pull'], note: '+К центру' }],
    ['monsi', 'сзади / спина', 'other', { form: 'blink', mods: ['boomerang'], note: 'Скачок с бумерангом' }, { mods: ['boomerang'], note: '+Возврат назад' }],
    ['poka', 'рядом / бок / вокруг', 'other', { form: 'wave', mods: ['orbit'], note: 'Кольцо рядом с магом' }, { mods: ['orbit'], note: '+Вокруг мага' }],
    ['uta', 'рот / укус / крик', 'other', { form: 'wave', el: 'sound', mods: ['vampiric'], note: 'Укус / крик' }, { mods: ['vampiric', 'stun'], note: '+Укус / вампиризм' }],
    ['noka', 'нога / шаг / пинок', 'other', { form: 'blink', mods: ['push'], note: 'Рывок с пинком' }, { mods: ['push'], note: '+Мощный пинок' }],
    ['lawa', 'голова / разум / лидер', 'other', { form: 'beam', el: 'mind', mods: ['homing'], note: 'Ментальный луч' }, { mods: ['homing', 'power'], note: '+Умное наведение' }],
    ['sijelo', 'тело / форма', 'other', { form: 'shield', mods: ['giant'], note: 'Укрепление тела' }, { mods: ['giant', 'vampiric'], note: '+Крепкое тело' }],
    ['mani', 'богатство / золото', 'other', { form: 'meteor', el: 'light', count: 3, note: 'Золотой дождь' }, { el: 'light', mods: ['mana_drain'], note: '+Золото / мана' }],
    ['pan', 'хлеб / еда / зерно', 'other', { form: 'projectile', el: 'nature', count: 3, mods: ['vampiric'], note: 'Целебные зёрна' }, { mods: ['vampiric'], note: '+Сытость / лечение' }],
    ['kili', 'фрукт / плод', 'other', { form: 'mine', el: 'nature', mods: ['split'], note: 'Взрывные плоды' }, { el: 'nature', mods: ['vampiric'], note: '+Природное лечение' }],
    ['nasin', 'путь / дорога / метод', 'other', { form: 'beam', mods: ['pierce'], note: 'Прямой путь-луч' }, { mods: ['pierce', 'fast'], note: '+Прямо и насквозь' }],
    ['nimi', 'слово / имя', 'other', { form: 'chain_cast', el: 'sound', note: 'Слово силы' }, { mods: ['power'], note: '+Сила имени' }],
    ['nanpa', 'число / номер', 'other', { form: 'projectile', count: 3, note: 'Числовой залп' }, { count: 2, note: '+Доп. количество' }],
    ['ijo', 'вещь / объект / материя', 'other', { form: 'projectile', el: 'earth', note: 'Материальный снаряд' }, { mods: ['giant'], note: '+Плотность' }],

    // --- Numbers ---
    ['wan', 'один / единый', 'number', { form: 'beam', mods: ['power'], note: 'Единый мощный луч' }, { numVal: 1, mods: ['power'], note: '1 (фокус)' }],
    ['tu', 'два / пара / делить', 'number', { form: 'projectile', count: 2, note: 'Двойной выстрел' }, { numVal: 2, mods: ['split'], note: '+2 заряда' }],
    ['luka', 'рука / пять', 'number', { form: 'slash', count: 5, note: 'Пять ударов' }, { numVal: 5, note: '+5 (или удар рукой)' }],
    ['mute', 'много / двадцать / громкий', 'number', { form: 'projectile', count: 6, note: 'Град снарядов' }, { numAdd: 5, note: '+Много (+5)' }],
    ['ale', 'всё / вселенная / 100', 'number', { form: 'wave', count: 8, mods: ['global'], note: 'Удар по всей арене' }, { numAdd: 8, mods: ['global'], note: '+По всей арене' }],
    ['ali', 'всё / вселенная', 'number', { form: 'wave', count: 8, mods: ['global'], note: 'Удар по всей арене' }, { numAdd: 8, mods: ['global'], note: '+По всей арене' }],

    // --- Pronouns, Particles & Interjections (also usable meaningfully!) ---
    ['ala', 'нет / не / пустота', 'particle', { form: 'zone', el: 'void', mods: ['slow'], note: 'Отрицание / стазис' }, { negator: true, note: 'Отрицает пред. слово' }],
    ['mi', 'я / мне / свой', 'particle', { form: 'shield', mods: ['vampiric'], note: 'Защита и лечение себя' }, { selfTarget: true, mods: ['vampiric'], note: 'На себя (щит/хил)' }],
    ['ona', 'он / она / они / враг', 'particle', { form: 'chain_cast', mods: ['homing'], note: 'Удар по врагам' }, { mods: ['homing'], note: 'В цель / по врагам' }],
    ['sina', 'ты / вы', 'particle', { form: 'projectile', mods: ['homing'], note: 'Выстрел в тебя' }, { mods: ['curse'], note: 'Противнику' }],
    ['ni', 'это / этот / сюда', 'particle', { form: 'mine', note: 'Здесь в точку курсора' }, { mods: ['explosive'], note: '+Усиление точки' }],
    ['lon', 'в / на / существовать', 'particle', { form: 'zone', note: 'Постоянная зона здесь' }, { mods: ['long'], note: '+Удержание здесь' }],
    ['kepeken', 'с помощью / через', 'particle', { form: 'turret', note: 'Использование турели' }, { note: 'Частица: с помощью' }],
    ['tan', 'из-за / от / причина', 'particle', { form: 'wave', mods: ['push'], note: 'Импульс от себя' }, { mods: ['push'], note: '+От источника' }],
    ['en', 'и (связка)', 'particle', { form: 'chain_cast', note: 'Связка стихий' }, { note: 'Связывает стихии' }],
    ['pi', 'из / принадлежность (усил.)', 'particle', { form: 'projectile', note: 'Фокус группы слов' }, { amplify: true, note: 'Группировка (+20% урона)' }],
    ['e', 'маркер объекта действия', 'particle', { form: 'projectile', note: 'Направляет на цель' }, { objectMarker: true, note: 'Частица: объект' }],
    ['li', 'связка подлежащего и глагола', 'particle', { form: 'projectile', note: 'Действие' }, { note: 'Грамм. связка' }],
    ['o', 'повелительное наклонение / эй', 'particle', { form: 'wave', note: 'Приказ магии' }, { note: 'Приказ' }],
    ['la', 'если / когда (условие)', 'particle', { form: 'mine', note: 'Условная ловушка' }, { note: 'Условие' }],
    ['anu', 'или', 'particle', { form: 'projectile', mods: ['split'], note: 'Разделение' }, { mods: ['split'], note: '+Вариативность' }],
    ['taso', 'но / только', 'particle', { form: 'beam', mods: ['power'], note: 'Концентрированный луч' }, { mods: ['power'], note: '+Концентрация' }],
    ['a', 'ах! / усиление эмоции', 'particle', { form: 'wave', mods: ['power'], note: 'Эмоциональный всплеск' }, { mods: ['power'], note: '+Эмоция / мощь' }],
    ['mu', 'мяу / рёв зверя', 'particle', { form: 'wave', el: 'sound', mods: ['fear'], note: 'Звериный рык' }, { el: 'sound', mods: ['fear'], note: '+Рёв / страх' }],
    ['seme', 'что? / вопрос / загадка', 'particle', { form: 'chain_cast', el: 'mind', mods: ['split'], note: 'Хаотичный разряд' }, { el: 'mind', mods: ['split'], note: '+Загадка / хаос' }],
  ];

  const TOKI_LEXICON = {};
  const TOKI_WORDS = [];
  for (let i = 0; i < RAW_LEXICON.length; i++) {
    const [word, ru, cat, head, mod] = RAW_LEXICON[i];
    TOKI_LEXICON[word] = { word, ru, cat, head, mod };
    TOKI_WORDS.push(word);
  }

  // Negation map when followed by `ala`
  const ALA_INVERSIONS = {
    suli:  { mods: ['mini'], note: 'suli ala = мини' },
    lili:  { mods: ['giant'], note: 'lili ala = огромный' },
    tawa:  { mods: ['freeze', 'slow'], note: 'tawa ala = заморозка / стоп' },
    awen:  { mods: ['push', 'banish'], note: 'awen ala = изгнание' },
    seli:  { el: 'ice', mods: ['freeze'], note: 'seli ala = лёд' },
    lete:  { el: 'fire', mods: ['burn'], note: 'lete ala = огонь' },
    pimeja:{ el: 'light', mods: ['vampiric'], note: 'pimeja ala = свет' },
    suno:  { el: 'void', mods: ['pull'], note: 'suno ala = тьма' },
    moli:  { el: 'light', mods: ['vampiric', 'invuln'], note: 'moli ala = бессмертие / хил' },
    pakala:{ mods: ['vampiric'], note: 'pakala ala = защита / лечение' },
    wawa:  { mods: ['curse', 'slow'], note: 'wawa ala = ослабление врага' },
    tenpo: { el: 'time', mods: ['slow', 'freeze'], note: 'tenpo ala = остановка времени' },
    pilin: { mods: ['stun'], note: 'pilin ala = оглушение' },
    lukin: { mods: ['fear'], note: 'lukin ala = слепой ужас' },
    kalama:{ el: 'void', mods: ['stun'], note: 'kalama ala = безмолвие / стан' },
    wan:   { count: 4, note: 'wan ala = не один (залп x4)' },
    mute:  { count: 1, mods: ['power'], note: 'mute ala = одиночный мощный' },
    ike:   { el: 'light', mods: ['vampiric'], note: 'ike ala = благословение' },
    pona:  { el: 'blood', mods: ['curse'], note: 'pona ala = порча' },
    mi:    { mods: ['banish', 'push'], note: 'mi ala = прочь от меня' },
    kiwen: { mods: ['pierce', 'curse'], note: 'kiwen ala = разрушение брони' },
    jaki:  { el: 'light', mods: ['vampiric'], note: 'jaki ala = очищение' },
    telo:  { el: 'fire', mods: ['burn'], note: 'telo ala = сухой жар' },
    lape:  { el: 'lightning', mods: ['fast'], note: 'lape ala = бодрость / ускорение' },
    kama:  { mods: ['push', 'banish'], note: 'kama ala = отбросить прочь' },
    kon:   { el: 'void', mods: ['pull'], note: 'kon ala = вакуум' },
    ale:   { form: 'blast', count: 1, mods: ['execute', 'power'], note: 'ale ala = точечная казнь' },
    ali:   { form: 'blast', count: 1, mods: ['execute', 'power'], note: 'ali ala = точечная казнь' },
  };

  // Compact Sitelen Pona SVG paths (24x24 viewBox)
  const SVG_PATHS = {
    sike: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>',
    seli: '<path d="M12 3c2 4 6 6 6 11a6 6 0 1 1-12 0c0-3 2-6 4-8 0 3 2 4 2 4s-1-4 0-7z"/>',
    lete: '<path d="M12 3v18M4 7l16 10M20 7L4 17"/>',
    telo: '<path d="M4 10c2-2 4 2 6 0s4 2 6 0 4 2 4 0M4 16c2-2 4 2 6 0s4 2 6 0 4 2 4 0"/>',
    kiwen: '<polygon points="12,3 20,9 17,20 7,20 4,9"/>',
    kon: '<path d="M4 9h12a3 3 0 1 0-3-3M4 15h14a3 3 0 1 1-3 3"/>',
    wawa: '<polygon points="13,2 5,14 11,14 10,22 19,10 13,10"/>',
    suli: '<path d="M4 20L12 4l8 16M7 14h10"/>',
    lili: '<circle cx="12" cy="14" r="3"/><path d="M12 5v4"/>',
    mute: '<circle cx="7" cy="9" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="12" cy="16" r="2"/>',
    ale: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18"/>',
    ali: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18"/>',
    lupa: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>',
    sinpin: '<path d="M5 4v16M9 4v16M9 12h10"/>',
    leko: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M5 12h14M12 5v14"/>',
    palisa: '<path d="M4 20L20 4M15 4h5v5"/>',
    ilo: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2"/>',
    len: '<path d="M12 3l8 4v6c0 5-4 8-8 9-4-1-8-4-8-9V7l8-4z"/>',
    moli: '<circle cx="12" cy="10" r="6"/><path d="M9 19h6M10 10h0M14 10h0"/>',
    awen: '<path d="M6 19V9a6 6 0 0 1 12 0v10M4 19h16"/>',
    tawa: '<path d="M4 12h14M13 6l6 6-6 6"/>',
    pimeja: '<circle cx="12" cy="12" r="8"/><path d="M6 18L18 6M6 12L12 6M12 18l6-6"/>',
    suno: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    jaki: '<path d="M6 16c0-4 3-9 6-9s6 5 6 9a6 6 0 0 1-12 0z"/><circle cx="10" cy="14" r="1"/><circle cx="14" cy="16" r="1"/>',
    kasi: '<path d="M12 21V9M12 14c-4 0-6-3-6-6 4 0 6 2 6 6zm0-2c4 0 6-3 6-6-4 0-6 2-6 6z"/>',
    akesi: '<path d="M4 16l5-6 4 3 6-7M7 19h10"/>',
    waso: '<path d="M3 10c4-4 8 0 9 3 1-3 5-7 9-3M12 13v7"/>',
    pipi: '<ellipse cx="12" cy="13" rx="4" ry="5"/><path d="M5 10l3 2M19 10l-3 2M4 14h4M16 14h4M5 18l3-2M19 18l-3-2"/>',
    soweli: '<path d="M5 17l2-8 3 3h4l3-3 2 8z"/>',
    kala: '<path d="M4 12c3-5 10-5 14 0-4 5-11 5-14 0zm14 0l3-3v6l-3-3z"/>',
    utala: '<path d="M5 19L19 5M19 19L5 5"/>',
    pakala: '<polygon points="12,3 14,9 21,9 16,14 18,21 12,17 6,21 8,14 3,9 10,9"/>',
    alasa: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    kalama: '<path d="M5 9v6h4l5 4V5l-5 4H5zM17 8c2 2 2 6 0 8"/>',
    pilin: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    tenpo: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 3"/>',
    mun: '<path d="M15 4a8 8 0 1 0 5 14 6.5 6.5 0 0 1-5-14z"/>',
    sewi: '<path d="M4 15l8-8 8 8M8 5h8"/>',
    ma: '<path d="M3 16l5-6 4 4 4-6 5 8H3z"/>',
    mi: '<circle cx="12" cy="7" r="3"/><path d="M6 20v-4a6 6 0 0 1 12 0v4"/>',
    ala: '<path d="M5 5l14 14M19 5L5 19"/>',
    wan: '<path d="M12 4v16"/>',
    tu: '<path d="M9 4v16M15 4v16"/>',
    luka: '<path d="M5 14v-4M9 14V6M12 14V5M15 14V6M19 14v-3M5 14a7 7 0 0 0 14 0"/>',
    sin: '<path d="M12 4v16M4 12h16M7 7l10 10M17 7L7 17"/>',
    kipisi: '<path d="M4 20L18 4l2 2-12 14z"/>',
    jasima: '<path d="M12 3v18M4 8l5 4-5 4M20 8l-5 4 5 4"/>',
    lanpan: '<path d="M6 12c0-4 3-7 6-7s6 3 6 7M8 12v6M12 10v8M16 12v6"/>',
    monsuta: '<path d="M5 18L8 6l4 4 4-4 3 12z"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/>',
    misikeke: '<path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="9"/>',
    poki: '<rect x="5" y="6" width="14" height="12" rx="2"/><circle cx="12" cy="12" r="2"/>',
    linja: '<path d="M4 16c4-8 8 8 12-4 2-4 4-4 4-4"/>',
    kulupu: '<circle cx="8" cy="12" r="3"/><circle cx="16" cy="12" r="3"/><circle cx="12" cy="7" r="3"/>',
    tomo: '<path d="M4 11l8-7 8 7v9H4z"/>',
    pana: '<path d="M4 18h10M10 6l8 6-8 6"/>',
    kama: '<path d="M20 12H6M11 6l-6 6 6 6"/>',
    weka: '<path d="M4 12h12M12 7l5 5-5 5M20 4v16"/>',
    en: '<path d="M12 5v14M5 12h14"/>',
    pi: '<path d="M6 6h12v12"/>',
    o: '<circle cx="12" cy="10" r="5"/><path d="M12 18v2"/>',
    e: '<path d="M5 8h10M5 16h10M15 8l4 4-4 4"/>',
    li: '<path d="M4 12h16M15 7l5 5-5 5"/>',
  };

  function getGlyphSvg(word) {
    const inner = SVG_PATHS[word] || '<polygon points="12,4 20,12 12,20 4,12"/>';
    return `<svg class="sp-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  function editDistanceAtMost1(a, b) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0;
    let j = 0;
    let diffs = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else {
        diffs++;
        if (diffs > 1) return false;
        if (la > lb) i++;
        else if (lb > la) j++;
        else { i++; j++; }
      }
    }
    if (i < la || j < lb) diffs++;
    return diffs <= 1;
  }

  function resolveTokiWord(token) {
    if (TOKI_LEXICON[token]) return { entry: TOKI_LEXICON[token], corrected: false };
    if (token.length >= 4) {
      for (let i = 0; i < TOKI_WORDS.length; i++) {
        const w = TOKI_WORDS[i];
        if (w.length >= 4 && editDistanceAtMost1(token, w)) {
          return { entry: TOKI_LEXICON[w], corrected: true };
        }
      }
    }
    return null;
  }

  function suggestWords(prefix) {
    const clean = String(prefix || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!clean) return [];
    const exactOrPrefix = [];
    for (let i = 0; i < TOKI_WORDS.length; i++) {
      const w = TOKI_WORDS[i];
      if (w.startsWith(clean)) {
        exactOrPrefix.push(TOKI_LEXICON[w]);
        if (exactOrPrefix.length >= 6) break;
      }
    }
    return exactOrPrefix;
  }

  const TRANSITIVE_ON_ENEMY = {
    tawa:   { form: 'blast', el: 'wind', mods: ['push'], note: 'Толкнуть врага (телекинез)' },
    weka:   { form: 'blast', mods: ['push', 'banish'], note: 'Отбросить / изгнать врага' },
    awen:   { form: 'blast', el: 'time', mods: ['freeze', 'slow'], note: 'Остановить врага' },
    kama:   { form: 'blast', el: 'wind', mods: ['pullToPlayer'], note: 'Притянуть врага к себе' },
    seli:   { form: 'blast', el: 'fire', mods: ['burn', 'explosive'], note: 'Поджечь и взорвать врага' },
    lete:   { form: 'blast', el: 'ice', mods: ['freeze'], note: 'Заморозить врага' },
    wawa:   { form: 'chain_cast', el: 'lightning', mods: ['stun'], note: 'Ударить врага молнией' },
    pimeja: { form: 'zone', el: 'void', mods: ['pull'], note: 'Поглотить врага тьмой' },
    lupa:   { form: 'zone', el: 'void', mods: ['pull'], note: 'Затянуть врага в воронку' },
    jaki:   { form: 'zone', el: 'poison', mods: ['poison_mod'], note: 'Отравить врага' },
    soko:   { form: 'zone', el: 'poison', mods: ['poison_mod'], note: 'Отравить спорами' },
    moli:   { form: 'blast', el: 'blood', mods: ['execute'], note: 'Казнить врага' },
    pini:   { form: 'blast', el: 'blood', mods: ['execute', 'stun'], note: 'Добить врага' },
    pakala: { form: 'blast', el: 'earth', mods: ['explosive', 'stun'], note: 'Сокрушить врага' },
    utala:  { form: 'blast', el: 'earth', mods: ['power', 'stun'], note: 'Атаковать врага' },
    kipisi: { form: 'slash', mods: ['pierce'], note: 'Рассечь врага' },
    lanpan: { form: 'blast', el: 'blood', mods: ['vampiric', 'mana_drain'], note: 'Вытянуть жизнь из врага' },
    moku:   { form: 'blast', el: 'blood', mods: ['vampiric'], note: 'Поглотить силу врага' },
    lape:   { form: 'blast', el: 'mind', mods: ['stun', 'slow'], note: 'Усыпить врага' },
    monsuta:{ form: 'blast', el: 'mind', mods: ['fear'], note: 'Напугать врага' },
    pilin:  { form: 'blast', el: 'mind', mods: ['fear'], note: 'Воздействовать на разум врага' },
    ike:    { form: 'blast', el: 'blood', mods: ['curse', 'slow'], note: 'Проклясть врага' },
    lili:   { form: 'blast', mods: ['curse', 'slow'], note: 'Ослабить врага' },
    anpa:   { form: 'blast', el: 'earth', mods: ['stun', 'curse'], note: 'Повергнуть врага' },
    telo:   { form: 'blast', el: 'water', mods: ['push'], note: 'Смыть врага' },
    kiwen:  { form: 'blast', el: 'earth', mods: ['stun'], note: 'Окаменить / оглушить врага' },
    kon:    { form: 'blast', el: 'wind', mods: ['push'], note: 'Сдуть врага ветром' },
    kalama: { form: 'blast', el: 'sound', mods: ['stun'], note: 'Оглушить врага звуком' },
  };

  const CREATION_VERBS = new Set(['pana', 'pali', 'wile', 'jo', 'sitelen', 'open', 'toki']);

  const USER_FUNCTIONS = {};

  function defineFunction(name, rawBody) {
    const cleanName = String(name || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const cleanBody = String(rawBody || '').trim();
    if (!cleanName || !cleanBody) return false;
    USER_FUNCTIONS[cleanName] = cleanBody;
    return true;
  }

  function clearUserFunctions() {
    Object.keys(USER_FUNCTIONS).forEach((k) => { delete USER_FUNCTIONS[k]; });
  }

  function setUserFunctions(fnMap) {
    clearUserFunctions();
    if (!fnMap || typeof fnMap !== 'object') return;
    Object.entries(fnMap).forEach(([k, v]) => {
      defineFunction(k, v);
    });
  }

  const ENTITY_NOUN_TO_KIND = {
    sike: 'projectile',
    lipu: 'projectile',
    lupa: 'zone',
    supa: 'zone',
    ko: 'zone',
    ilo: 'turret',
    jan: 'turret',
    sinpin: 'wall',
    leko: 'wall',
    poki: 'mine',
    soko: 'mine',
    sitelen: 'mine',
    akesi: 'minion',
    waso: 'minion',
    pipi: 'minion',
    soweli: 'minion',
    kala: 'minion',
    kijetesantakalu: 'minion',
    mama: 'minion',
    kiwen: 'meteor',
    mun: 'meteor',
  };

  const COMPOUND_LIST = [
    { key: 'telo kiwen',    name: 'Лёд / Град',             form: 'wave',       els: ['ice'],                mods: ['freeze', 'stun', 'split'] },
    { key: 'telo seli',     name: 'Лава / Кипяток',         form: 'wave',       els: ['fire', 'water'],      mods: ['burn', 'explosive', 'leaveZone'] },
    { key: 'telo sewi',     name: 'Ливень',                 form: 'meteor',     els: ['water'],              mods: ['push', 'slow'], count: 4 },
    { key: 'telo suli',     name: 'Цунами',                 form: 'wave',       els: ['water'],              mods: ['giant', 'push', 'global'] },
    { key: 'telo jaki',     name: 'Кислота',                form: 'zone',       els: ['poison', 'blood'],    mods: ['poison_mod', 'curse'] },
    { key: 'telo moli',     name: 'Смертельный яд',         form: 'zone',       els: ['poison', 'blood'],    mods: ['poison_mod', 'execute'] },
    { key: 'telo nasa',     name: 'Зелье хаоса',            form: 'wave',       els: ['mind'],               mods: ['fear', 'ricochet', 'split'] },
    { key: 'telo pona',     name: 'Целебный эликсир',       form: 'shield',     els: ['light', 'water'],     mods: ['vampiric', 'mana_drain', 'invuln'] },
    { key: 'telo misikeke', name: 'Живая вода',             form: 'shield',     els: ['light', 'water'],     mods: ['vampiric', 'mana_drain', 'invuln'] },
    { key: 'kiwen seli',    name: 'Лавовый метеор',         form: 'meteor',     els: ['earth', 'fire'],      mods: ['explosive', 'burn', 'leaveZone'] },
    { key: 'kiwen sewi',    name: 'Метеорит',               form: 'meteor',     els: ['earth', 'fire'],      mods: ['explosive', 'stun'] },
    { key: 'nena seli',     name: 'Вулкан',                 form: 'meteor',     els: ['fire', 'earth'],      mods: ['giant', 'explosive', 'burn', 'leaveZone', 'split'] },
    { key: 'ma tawa',       name: 'Землетрясение',          form: 'wave',       els: ['earth'],              mods: ['global', 'stun', 'push', 'explosive'] },
    { key: 'ma pakala',     name: 'Разлом земли',           form: 'wave',       els: ['earth'],              mods: ['global', 'stun', 'push', 'explosive'] },
    { key: 'kon tawa',      name: 'Ураган',                 form: 'zone',       els: ['wind'],               mods: ['pull', 'push', 'fast', 'giant', 'split'] },
    { key: 'kon seli',      name: 'Огненный смерч',         form: 'zone',       els: ['fire', 'wind'],       mods: ['burn', 'pull', 'explosive'] },
    { key: 'kon lete',      name: 'Буран / Метель',         form: 'wave',       els: ['ice', 'wind'],        mods: ['freeze', 'push', 'slow'] },
    { key: 'suno pimeja',   name: 'Чёрное солнце (Затмение)', form: 'zone',     els: ['void', 'light'],      mods: ['pull', 'colossal', 'vampiric'] },
    { key: 'lupa pimeja',   name: 'Чёрная дыра',            form: 'zone',       els: ['void'],               mods: ['pull', 'power', 'giant', 'explosive'] },
    { key: 'lupa tawa',     name: 'Портал-рывок',           form: 'blink',      els: ['void'],               mods: ['pull', 'leaveZone'] },
    { key: 'tomo tawa',     name: 'Колесница-таран',        form: 'blink',      els: ['earth'],              mods: ['invuln', 'push', 'stun'] },
    { key: 'kalama wawa',   name: 'Гром и молния',          form: 'wave',       els: ['lightning', 'sound'], mods: ['stun', 'chain', 'push'] },
    { key: 'kalama sewi',   name: 'Громовой раскат',        form: 'wave',       els: ['lightning', 'sound'], mods: ['stun', 'chain', 'push'] },
    { key: 'waso seli',     name: 'Феникс',                 form: 'minion',     els: ['fire', 'wind'],       mods: ['fast', 'burn', 'explosive', 'vampiric'] },
    { key: 'akesi lete',    name: 'Ледяной дракон',         form: 'minion',     els: ['ice'],                mods: ['freeze', 'giant', 'power'] },
    { key: 'akesi wawa',    name: 'Грозовой дракон',        form: 'minion',     els: ['lightning'],          mods: ['chain', 'fast', 'power'] },
    { key: 'jan utala',     name: 'Воин-страж',             form: 'minion',     els: ['earth'],              mods: ['power', 'giant', 'fast'] },
    { key: 'jan pona',      name: 'Дух-целитель',           form: 'turret',     els: ['light'],              mods: ['vampiric', 'mana_drain', 'long'] },
    { key: 'jan sona',      name: 'Маг-мудрец',             form: 'turret',     els: ['time'],               mods: ['chain', 'homing', 'echo'] },
    { key: 'ilo utala',     name: 'Боевая пушка',           form: 'turret',     els: ['lightning'],          mods: ['power', 'fast', 'pierce'] },
    { key: 'ilo suno',      name: 'Лазерный маяк',          form: 'turret',     els: ['light'],              mods: ['pierce', 'vampiric', 'fast'] },
    { key: 'ilo lukin',     name: 'Око-радар',              form: 'turret',     els: ['mind'],               mods: ['homing', 'fast', 'chain'] },
    { key: 'palisa utala',  name: 'Боевое копьё',           form: 'beam',       els: ['blood'],              mods: ['pierce', 'execute', 'power'] },
    { key: 'palisa moli',   name: 'Копьё казни',            form: 'beam',       els: ['blood'],              mods: ['pierce', 'execute', 'power'] },
    { key: 'palisa suno',   name: 'Луч рассвета',           form: 'beam',       els: ['light'],              mods: ['pierce', 'vampiric', 'power'] },
    { key: 'len kiwen',     name: 'Каменная броня',         form: 'shield',     els: ['earth'],              mods: ['giant', 'invuln', 'long'] },
    { key: 'selo kiwen',    name: 'Каменный панцирь',       form: 'shield',     els: ['earth'],              mods: ['giant', 'invuln', 'long'] },
    { key: 'poki pakala',   name: 'Взрывная бомба',         form: 'mine',       els: ['fire'],               mods: ['explosive', 'giant', 'power'] },
    { key: 'poki seli',     name: 'Огненная бомба',         form: 'mine',       els: ['fire'],               mods: ['explosive', 'giant', 'power'] },
    { key: 'poki pimeja',   name: 'Грави-мина',             form: 'mine',       els: ['void'],               mods: ['pull', 'explosive'] },
    { key: 'linja wawa',    name: 'Цепь молний',            form: 'chain_cast', els: ['lightning'],          mods: ['chain', 'stun', 'fast'] },
    { key: 'kasi jaki',     name: 'Ядовитые тернии',        form: 'zone',       els: ['nature', 'poison'],   mods: ['slow', 'poison_mod', 'split'] },
    { key: 'sike wawa',     name: 'Шаровая молния',         form: 'projectile', els: ['lightning'],          mods: ['chain', 'homing', 'stun'] },
    { key: 'sike pimeja',   name: 'Грави-шар',              form: 'projectile', els: ['void'],               mods: ['pull', 'pierce', 'explosive'] },
    { key: 'sike suno',     name: 'Солнечная сфера',        form: 'projectile', els: ['light', 'fire'],      mods: ['giant', 'vampiric', 'explosive'] },
    { key: 'sike kiwen',    name: 'Каменный валун',         form: 'projectile', els: ['earth'],              mods: ['giant', 'stun', 'push', 'pierce'] },
    { key: 'pilin ike',     name: 'Волна ужаса',            form: 'wave',       els: ['mind'],               mods: ['fear', 'curse', 'slow'] },
    { key: 'pilin pona',    name: 'Аура вдохновения',       form: 'shield',     els: ['light', 'mind'],      mods: ['vampiric', 'mana_drain', 'fast'] },
    { key: 'tenpo pini',    name: 'Откат времени',          form: 'wave',       els: ['time', 'blood'],      mods: ['execute', 'slow', 'vampiric'] },
    { key: 'tenpo kama',    name: 'Предвидение',            form: 'blink',      els: ['time'],               mods: ['fast', 'echo', 'invuln', 'leaveZone'] },
  ];

  const COMPOUND_PHRASES = {};
  for (let i = 0; i < COMPOUND_LIST.length; i++) {
    COMPOUND_PHRASES[COMPOUND_LIST[i].key] = COMPOUND_LIST[i];
  }

  function matchCompound(t1, t2) {
    if (!t1 || !t2 || t1.negated || t2.negated || t1.isIdentifier || t2.isIdentifier) return null;
    return COMPOUND_PHRASES[`${t1.entry.word} ${t2.entry.word}`] || null;
  }

  const HARMFUL_SELF_VERBS = new Set([
    'moli', 'seli', 'lete', 'pakala', 'utala', 'kipisi', 'wawa', 'pimeja', 'lupa',
    'jaki', 'soko', 'ike', 'anpa', 'lape', 'pini', 'kiwen', 'monsuta', 'weka',
    'pilin', 'kalama', 'lanpan', 'moku', 'poki', 'nena', 'mun', 'sewi', 'telo', 'kon',
  ]);
  const HARMFUL_SELF_NEGATIONS = new Set([
    'tawa', 'awen', 'pona', 'wawa', 'suno', 'pilin', 'lukin', 'kama', 'kon', 'kalama', 'tenpo', 'kiwen',
  ]);

  function isHarmfulOnSelf(predHead) {
    if (!predHead) return false;
    const w = predHead.entry.word;
    return predHead.negated ? HARMFUL_SELF_NEGATIONS.has(w) : HARMFUL_SELF_VERBS.has(w);
  }

  function splitStatements(rawText) {
    const text = String(rawText || '').trim();
    const parts = [];
    let cur = '';
    let depth = 0;
    let parenError = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(') {
        depth++;
        cur += ch;
      } else if (ch === ')') {
        depth--;
        if (depth < 0) {
          parenError = true;
          depth = 0;
        }
        cur += ch;
      } else if ((ch === ';' || ch === '.') && depth === 0) {
        if (cur.trim()) parts.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (depth !== 0) parenError = true;
    if (cur.trim()) parts.push(cur.trim());
    return { parts, parenError };
  }

  function stripOuterParens(str) {
    let s = String(str || '').trim();
    while (s.startsWith('(') && s.endsWith(')')) {
      let depth = 0;
      let wrapsAll = true;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '(') depth++;
        else if (s[i] === ')') depth--;
        if (depth === 0 && i < s.length - 1) {
          wrapsAll = false;
          break;
        }
      }
      if (!wrapsAll) break;
      s = s.slice(1, -1).trim();
    }
    return s;
  }

  function splitTopLevelLa(stmtText) {
    const text = stripOuterParens(stmtText);
    const chunks = [];
    let cur = '';
    let depth = 0;
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '(') {
        depth++;
        cur += ch;
        i++;
      } else if (ch === ')') {
        depth = Math.max(0, depth - 1);
        cur += ch;
        i++;
      } else if (depth === 0 && /\s/.test(ch)) {
        cur += ch;
        i++;
      } else if (depth === 0 && /[a-zA-Z0-9_-]/.test(ch)) {
        let j = i;
        while (j < text.length && /[a-zA-Z0-9_-]/.test(text[j])) j++;
        const word = text.slice(i, j);
        const beforeOk = i === 0 || !/[a-zA-Z0-9_-]/.test(text[i - 1]);
        const afterOk = j === text.length || !/[a-zA-Z0-9_-]/.test(text[j]);
        if (beforeOk && afterOk && word.toLowerCase() === 'la') {
          if (cur.trim()) chunks.push(cur.trim());
          cur = '';
        } else {
          cur += word;
        }
        i = j;
      } else {
        cur += ch;
        i++;
      }
    }
    if (cur.trim()) chunks.push(cur.trim());
    return chunks;
  }

  function expandStatementMacros(stmtText, depth, state, fnTable) {
    const clean = String(stmtText || '').trim();
    if (!clean) return '';
    const fns = fnTable || USER_FUNCTIONS;
    if (Object.keys(fns).length === 0) return clean;

    const tokens = clean.match(/[a-zA-Z0-9_-]+|[();.]/g) || [];
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const low = tok.toLowerCase();
      const prev = i > 0 ? tokens[i - 1].toLowerCase() : '';
      if (low === 'nasin' && i + 1 < tokens.length && fns[tokens[i + 1].toLowerCase()]) {
        continue;
      }
      if (prev !== 'nimi' && fns[low]) {
        if (depth >= 4) {
          state.recursionError = true;
          out.push(tok);
        } else {
          const expanded = expandStatementMacros(fns[low], depth + 1, state, fns);
          if (/[;.]/.test(expanded)) {
            out.push(`(${expanded})`);
          } else {
            out.push(expanded);
          }
        }
      } else {
        out.push(tok);
      }
    }
    return out.join(' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+([;.])/g, '$1');
  }

  function resolveClauseTokens(clauseText) {
    const cleaned = String(clauseText || '')
      .toLowerCase()
      .replace(/[()]/g, ' ')
      .replace(/[^a-z0-9_\s-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return { rawTokens: [], resolved: [], unknownWords: [], danglingNimi: false };
    const rawTokens = cleaned.split(' ');
    const resolved = [];
    const unknownWords = [];
    let danglingNimi = false;

    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i];
      if (!tok) continue;
      if (i > 0 && rawTokens[i - 1] === 'nimi') {
        resolved.push({
          raw: tok,
          isIdentifier: true,
          name: tok,
          entry: { word: tok, ru: `имя «${tok}»`, cat: 'identifier', head: {}, mod: {} },
          corrected: false,
        });
        continue;
      }
      if (tok === 'nimi' && i === rawTokens.length - 1) {
        danglingNimi = true;
      }
      const found = resolveTokiWord(tok);
      if (found) {
        resolved.push({ raw: tok, isIdentifier: false, entry: found.entry, corrected: found.corrected });
      } else {
        unknownWords.push(tok);
      }
    }
    return { rawTokens, resolved, unknownWords, danglingNimi };
  }

  function validateTokiGrammar(resolved, unknownWords, extraErrors = []) {
    const reasons = [];
    let hasMajor = false;
    let hasMinor = false;

    for (let i = 0; i < extraErrors.length; i++) {
      hasMajor = true;
      reasons.push(extraErrors[i]);
    }

    if (unknownWords.length > 0) {
      hasMajor = true;
      reasons.push(`Неизвестные слова: ${unknownWords.join(', ')}`);
    }

    const typos = resolved.filter((t) => t.corrected);
    if (typos.length > 0) {
      hasMinor = true;
      reasons.push(`Опечатка: ${typos.map((t) => `${t.raw}→${t.entry.word}`).join(', ')}`);
    }

    const rawWords = resolved.map((t) => (t.isIdentifier ? '__id__' : t.entry.word));
    if (rawWords.length > 0) {
      if (rawWords[0] === 'la' || rawWords[rawWords.length - 1] === 'la') {
        hasMajor = true;
        reasons.push('Сломанный контекст «la»');
      } else {
        for (let i = 1; i < rawWords.length; i++) {
          if (rawWords[i] === 'la' && rawWords[i - 1] === 'la') {
            hasMajor = true;
            reasons.push('Сломанный контекст «la»');
            break;
          }
        }
      }
    }

    // Split into `la` segments for clause-level grammar checks
    const segments = [];
    let curSeg = [];
    for (let i = 0; i < rawWords.length; i++) {
      if (rawWords[i] === 'la') {
        if (curSeg.length > 0) segments.push(curSeg);
        curSeg = [];
      } else {
        curSeg.push(rawWords[i]);
      }
    }
    if (curSeg.length > 0) segments.push(curSeg);

    const PURE_PARTICLES = new Set(['e', 'li', 'pi', 'o', 'la', 'en']);
    const LEADING_INVALID = new Set(['e', 'li', 'pi', 'en']);
    const TRAILING_INVALID = new Set(['e', 'li', 'pi', 'en', 'o', 'kepeken']);
    const DUP_PARTICLES = new Set(['e', 'li', 'pi', 'en', 'o', 'ala']);
    const PI_BOUNDARIES = new Set(['e', 'li', 'o', 'la', 'pi', 'kepeken', 'lon', 'tan']);

    for (let s = 0; s < segments.length; s++) {
      const seg = segments[s];
      if (seg.every((w) => PURE_PARTICLES.has(w))) {
        hasMajor = true;
        reasons.push('Одни частицы без смысла');
        continue;
      }
      if (LEADING_INVALID.has(seg[0])) {
        hasMajor = true;
        reasons.push(`Нельзя начинать с «${seg[0]}»`);
      }
      if (TRAILING_INVALID.has(seg[seg.length - 1])) {
        hasMajor = true;
        reasons.push(`Обрыв на частице «${seg[seg.length - 1]}»`);
      }
      if (seg.length >= 2 && (seg[0] === 'mi' || seg[0] === 'sina') && seg[1] === 'li') {
        hasMajor = true;
        reasons.push(`После «${seg[0]}» не ставится «li»`);
      }
      for (let i = 1; i < seg.length; i++) {
        if (DUP_PARTICLES.has(seg[i]) && seg[i] === seg[i - 1]) {
          hasMajor = true;
          reasons.push(`Повтор частицы «${seg[i]} ${seg[i]}»`);
        }
        if (i >= 2 && seg[i] === seg[i - 1] && seg[i] === seg[i - 2]) {
          hasMajor = true;
          reasons.push(`Перегрузка: «${seg[i]}» x3`);
        }
      }
      for (let i = 0; i < seg.length; i++) {
        if (seg[i] !== 'pi') continue;
        let countAfter = 0;
        for (let k = i + 1; k < seg.length; k++) {
          if (PI_BOUNDARIES.has(seg[k])) break;
          countAfter++;
        }
        if (countAfter < 2) {
          hasMajor = true;
          reasons.push('После «pi» нужно 2+ слова');
          break;
        }
      }
    }

    const deduped = Array.from(new Set(reasons));
    return {
      severity: hasMajor ? 'major' : hasMinor ? 'minor' : 'none',
      reasons: deduped,
    };
  }

  function parseObjectSelector(tokens) {
    if (!tokens || tokens.length === 0) return null;
    const words = tokens.map((t) => t.entry.word);

    if (words.length === 1 && words[0] === 'ni' && !tokens[0].negated) {
      return { mode: 'last', kind: null, tokiWord: null, tag: null, label: 'ni' };
    }
    if (words.length === 2 && words[0] === 'ijo' && words[1] === 'ni' && !tokens[1].negated) {
      return { mode: 'last', kind: null, tokiWord: null, tag: null, label: 'ijo ni' };
    }

    const nimiIdx = tokens.findIndex((t) => !t.isIdentifier && t.entry.word === 'nimi');
    if (nimiIdx >= 0 && nimiIdx + 1 < tokens.length && tokens[nimiIdx + 1].isIdentifier) {
      const idTok = tokens[nimiIdx + 1];
      const optKind = nimiIdx > 0 && ENTITY_NOUN_TO_KIND[tokens[0].entry.word] ? ENTITY_NOUN_TO_KIND[tokens[0].entry.word] : null;
      return {
        mode: 'tag',
        kind: optKind,
        tokiWord: optKind ? tokens[0].entry.word : null,
        tag: idTok.name,
        label: `nimi ${idTok.name}`,
      };
    }

    const firstWord = words[0];
    const kind = ENTITY_NOUN_TO_KIND[firstWord];
    if (kind && tokens.length >= 2) {
      const second = words[1];
      if (second === 'ni' && !tokens[1].negated) {
        return { mode: 'kind_nearest', kind, tokiWord: firstWord, tag: null, label: `${firstWord} ni` };
      }
      if ((second === 'ale' || second === 'ali') && !tokens[1].negated && firstWord !== 'jan') {
        return { mode: 'kind_all', kind, tokiWord: firstWord, tag: null, label: `${firstWord} ${second}` };
      }
    }

    return null;
  }

  function extractInlineTag(tokens) {
    const clean = [];
    let tag = null;
    for (let i = 0; i < tokens.length; i++) {
      if (!tokens[i].isIdentifier && tokens[i].entry.word === 'nimi' && i + 1 < tokens.length && tokens[i + 1].isIdentifier) {
        tag = tokens[i + 1].name;
        i++;
      } else {
        clean.push(tokens[i]);
      }
    }
    return { clean, tag };
  }

  function groupNegations(resolved) {
    const grouped = [];
    for (let i = 0; i < resolved.length; i++) {
      const item = resolved[i];
      if (item.entry.word === 'ala' && grouped.length > 0 && !grouped[grouped.length - 1].negated) {
        grouped[grouped.length - 1].negated = true;
        grouped[grouped.length - 1].hasAlaAfter = true;
      } else {
        grouped.push({ ...item, negated: false, hasAlaAfter: false });
      }
    }
    return grouped;
  }

  function classifyObjectTarget(objTokens, predMainWord) {
    if (!objTokens || objTokens.length === 0) return 'object';
    const words = objTokens.map((t) => t.entry.word);
    const lastWord = words[words.length - 1];

    // Self target: `mi`, `sijelo mi`, `len mi`, `lawa mi`, `pilin mi`
    if (words.length === 1 && words[0] === 'mi') return 'self';
    if (lastWord === 'mi' && ['sijelo', 'len', 'lawa', 'pilin', 'poka', 'tomo'].includes(words[0])) return 'self';

    // Explicit enemy target
    if (words.includes('ona') || words.includes('monsuta')) return 'enemy';
    if (words[0] === 'jan' && words.some((w) => ['jaki', 'ike', 'utala', 'moli', 'pimeja', 'monsuta', 'ale', 'ali'].includes(w))) {
      return 'enemy';
    }
    if (
      words[0] === 'ike' ||
      ((words[0] === 'ale' || words[0] === 'ali') &&
        (words.length === 1 || words.some((w) => ['ike', 'jaki', 'ni', 'mute', 'ona', 'monsuta', 'jan'].includes(w))))
    ) {
      return 'enemy';
    }
    if (
      !CREATION_VERBS.has(predMainWord) &&
      (words[0] === 'jan' ||
        ((words[0] === 'ijo' || words[0] === 'kulupu') && (words.includes('ale') || words.includes('ali'))) ||
        (['akesi', 'pipi', 'soweli', 'waso', 'kala'].includes(words[0]) && words.some((w) => ['ike', 'jaki', 'ale', 'ali'].includes(w))))
    ) {
      return 'enemy';
    }

    return 'object';
  }

  const PREPOSITIONS = new Set(['kepeken', 'lon', 'tan', 'tawa', 'sama']);

  function splitByToken(tokens, word) {
    const parts = [];
    let cur = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].entry.word === word && !tokens[i].negated) {
        if (cur.length > 0) parts.push(cur);
        cur = [];
      } else {
        cur.push(tokens[i]);
      }
    }
    if (cur.length > 0) parts.push(cur);
    return parts;
  }

  function matchContextCondition(ctxTokens) {
    const words = ctxTokens.map((t) => t.entry.word + (t.hasAlaAfter ? '_ala' : ''));
    const joined = words.join(' ');
    if (joined === 'tenpo lili') {
      return { brewScale: 0.72, mods: ['fast'], note: 'быстро (tenpo lili la)' };
    }
    if (joined === 'tenpo suli' || joined === 'tenpo mute') {
      return { brewScale: 1.0, mods: ['long', 'power'], note: 'долго и мощно' };
    }
    if (joined === 'tenpo ale' || joined === 'tenpo ali') {
      return { brewScale: 1.0, mods: ['long', 'global'], note: 'везде и долго (tenpo ale la)' };
    }
    if (words.length === 1 && words[0] === 'moli') {
      return { brewScale: 1.0, mods: ['explosive', 'split'], note: 'при смерти (осколки+взрыв)' };
    }
    if (words.length === 1 && words[0] === 'pakala') {
      return { brewScale: 1.0, mods: ['explosive', 'chain'], note: 'при ударе (цепь+взрыв)' };
    }
    if (joined === 'mi pakala' || (words.length === 1 && words[0] === 'ike')) {
      return { brewScale: 1.0, mods: ['vampiric', 'ricochet'], note: 'контратака (хил+рикошет)' };
    }
    return null;
  }

  function expandMultiPredicateClause(clauseTokens) {
    // Check multiple `li` predicates, plus Toki Pona `mi/sina V1 ... li V2 ...` (where first `li` is omitted)
    const liIndices = [];
    for (let i = 0; i < clauseTokens.length; i++) {
      if (clauseTokens[i].entry.word === 'li' && !clauseTokens[i].negated) liIndices.push(i);
    }
    if (liIndices.length === 1 && liIndices[0] >= 2 && ['mi', 'sina'].includes(clauseTokens[0].entry.word)) {
      const subj = [clauseTokens[0]];
      const pred1 = clauseTokens.slice(1, liIndices[0]);
      const pred2 = clauseTokens.slice(liIndices[0] + 1);
      if (pred1.length > 0 && pred2.length > 0) {
        return [
          subj.concat(pred1),
          subj.concat([{ entry: TOKI_LEXICON.li, raw: 'li', negated: false, hasAlaAfter: false }], pred2),
        ];
      }
    }
    if (liIndices.length >= 2) {
      const subj = clauseTokens.slice(0, liIndices[0]);
      const out = [];
      for (let k = 0; k < liIndices.length; k++) {
        const start = liIndices[k] + 1;
        const end = k + 1 < liIndices.length ? liIndices[k + 1] : clauseTokens.length;
        const pred = clauseTokens.slice(start, end);
        if (pred.length > 0) out.push(subj.concat([{ entry: TOKI_LEXICON.li, raw: 'li', negated: false, hasAlaAfter: false }], pred));
      }
      if (out.length > 0) return out;
    }

    // Check multiple `o` commands: `o pana e sike seli o awen e mi`
    const oIndices = [];
    for (let i = 0; i < clauseTokens.length; i++) {
      if (clauseTokens[i].entry.word === 'o' && !clauseTokens[i].negated) oIndices.push(i);
    }
    if (oIndices.length >= 2) {
      const out = [];
      for (let k = 0; k < oIndices.length; k++) {
        const start = oIndices[k];
        const end = k + 1 < oIndices.length ? oIndices[k + 1] : clauseTokens.length;
        const sub = clauseTokens.slice(start, end);
        if (sub.length > 1) out.push(sub);
      }
      if (out.length > 0) return out;
    }

    // Check multiple `e` objects on the same predicate: `o seli e jan jaki e ma`
    const eIndices = [];
    for (let i = 0; i < clauseTokens.length; i++) {
      if (clauseTokens[i].entry.word === 'e' && !clauseTokens[i].negated) eIndices.push(i);
    }
    if (eIndices.length >= 2) {
      const predPart = clauseTokens.slice(0, eIndices[0]);
      const out = [];
      for (let k = 0; k < eIndices.length; k++) {
        const start = eIndices[k];
        const end = k + 1 < eIndices.length ? eIndices[k + 1] : clauseTokens.length;
        const objPart = clauseTokens.slice(start, end);
        if (objPart.length > 1) out.push(predPart.concat(objPart));
      }
      if (out.length > 0) return out;
    }

    return [clauseTokens];
  }

  const LOOP_NUMBERS = { wan: 1, tu: 2, luka: 5, mute: 6 };

  function matchLoopHeader(grouped) {
    if (!grouped || grouped.length < 2) return null;
    if (grouped[0].entry.word !== 'tenpo' || grouped[0].negated) return null;
    let sum = 0;
    for (let i = 1; i < grouped.length; i++) {
      const w = grouped[i].entry.word;
      if (!LOOP_NUMBERS[w] || grouped[i].negated) return null;
      sum += LOOP_NUMBERS[w];
    }
    if (sum < 2) return null;
    return { count: Math.min(8, sum) };
  }

  function matchRuntimeCondition(grouped) {
    if (!grouped || grouped.length === 0) return null;
    const words = grouped.map((t) => t.entry.word);
    const lastTok = grouped[grouped.length - 1];
    const hasTailAla = Boolean(lastTok && lastTok.hasAlaAfter);
    const joined = grouped.map((t) => t.entry.word + (t.hasAlaAfter ? '_ala' : '')).join(' ');

    const stripTrailAla = (ws) => (ws.length > 1 && ws[ws.length - 1] === 'ala' ? ws.slice(0, -1) : ws);
    if (joined === 'mi pakala' || joined === 'mi lili' || joined === 'sijelo mi li lili') {
      return { type: 'low_hp', negated: false, note: 'если мало HP' };
    }
    if (joined === 'mi pakala_ala' || joined === 'mi lili_ala' || joined === 'sijelo mi li lili_ala') {
      return { type: 'low_hp', negated: true, note: 'если HP в норме' };
    }
    if (joined === 'wawa mi li lili' || joined === 'wawa lili') {
      return { type: 'low_mana', negated: false, note: 'если мало маны' };
    }
    if (joined === 'wawa mi li lili_ala' || joined === 'wawa lili_ala') {
      return { type: 'low_mana', negated: true, note: 'если много маны' };
    }
    if (joined === 'monsuta mute' || joined === 'jan jaki mute' || joined === 'ona mute') {
      return { type: 'many_enemies', negated: false, note: 'если врагов ≥5' };
    }
    if (joined === 'monsuta mute_ala' || joined === 'jan jaki mute_ala' || joined === 'ona mute_ala') {
      return { type: 'many_enemies', negated: true, note: 'если врагов <5' };
    }
    if (joined === 'monsuta suli' || joined === 'jan suli') {
      return { type: 'has_boss', negated: false, note: 'если есть босс' };
    }
    if (joined === 'monsuta suli_ala' || joined === 'jan suli_ala') {
      return { type: 'has_boss', negated: true, note: 'если нет босса' };
    }
    if (joined === 'monsuta poka' || joined === 'ona poka' || joined === 'poka mi') {
      return { type: 'enemy_near', negated: false, note: 'если враг рядом' };
    }
    if (joined === 'monsuta poka_ala' || joined === 'ona poka_ala' || joined === 'poka mi_ala') {
      return { type: 'enemy_near', negated: true, note: 'если рядом чисто' };
    }

    // `<selector> lon` or `<noun> lon` (with optional `ala`)
    const lonIdx = words.indexOf('lon');
    if (lonIdx >= 1 && lonIdx === grouped.length - 1) {
      const targetSlice = grouped.slice(0, lonIdx);
      const neg = Boolean(grouped[lonIdx].negated || hasTailAla);
      let sel = parseObjectSelector(targetSlice);
      if (!sel && targetSlice.length === 1 && ENTITY_NOUN_TO_KIND[targetSlice[0].entry.word]) {
        const w = targetSlice[0].entry.word;
        sel = { mode: 'kind_all', kind: ENTITY_NOUN_TO_KIND[w], tokiWord: w, label: w };
      }
      if (sel) {
        return {
          type: 'obj_exists',
          selector: sel,
          negated: neg,
          note: neg ? `если нет ${sel.label}` : `если есть ${sel.label}`,
        };
      }
    }
    void stripTrailAla;
    return null;
  }

  const HOOK_EVENT_MAP = {
    pakala: { event: 'hit', note: 'при попадании' },
    pini: { event: 'expire', note: 'при исчезновении' },
    moli: { event: 'expire', note: 'при исчезновении' },
    tenpo: { event: 'tick', note: 'по таймеру' },
    poka: { event: 'near', note: 'рядом с врагом' },
  };

  function matchHookHeader(grouped) {
    if (!grouped || grouped.length < 3) return null;
    const liIdx = grouped.findIndex((t) => !t.isIdentifier && t.entry.word === 'li' && !t.negated);
    if (liIdx <= 0 || liIdx >= grouped.length - 1) return null;
    const subj = grouped.slice(0, liIdx);
    const pred = grouped.slice(liIdx + 1);
    const sel = parseObjectSelector(subj);
    if (!sel) return null;
    const evWord = pred[0].entry.word;
    const evSpec = HOOK_EVENT_MAP[evWord];
    if (!evSpec) return null;
    return { selector: sel, event: evSpec.event, note: `${sel.label}: ${evSpec.note}` };
  }

  function buildMutateStep(selector, predTokens, prepTokens) {
    const ops = [];
    const elements = [];
    const modifiers = {};
    const tags = [];
    let transmuteForm = null;
    let transmuteWord = null;

    const addOp = (op) => { if (!ops.includes(op)) ops.push(op); };
    const addEl = (elId) => { if (elId && ELEMENTS[elId] && !elements.includes(elId)) elements.push(elId); };
    const addMods = (list) => {
      if (!list) return;
      for (let i = 0; i < list.length; i++) modifiers[list[i]] = true;
    };

    for (let i = 0; i < predTokens.length; i++) {
      const tok = predTokens[i];
      if (tok.isIdentifier) continue;
      const w = tok.entry.word;
      if (['o', 'li', 'pi', 'e', 'en'].includes(w)) continue;
      if (w === 'suli') addOp('enlarge');
      else if (w === 'epiku') addOp('colossal');
      else if (w === 'lili') addOp('shrink');
      else if (w === 'tawa') addOp(tok.negated ? 'freeze' : 'redirect');
      else if (w === 'awen') addOp(tok.negated ? 'dismiss' : 'buff');
      else if (w === 'alasa') addOp('homing');
      else if (w === 'kama') addOp('return');
      else if (w === 'sike' || w === 'jo') addOp('orbit');
      else if (w === 'tu' || w === 'sin' || w === 'sama' || w === 'mute') addOp('clone');
      else if (w === 'pakala' || w === 'moli' || w === 'pini') addOp('detonate');
      else if (w === 'weka') addOp('dismiss');
      else if (w === 'ante') addOp('transmute');
      else if (w === 'wawa') {
        addOp('buff');
        addOp('imbue');
        addEl('lightning');
        addMods(['power']);
      } else if (w === 'namako' || w === 'pona') {
        addOp('buff');
      } else if (tok.entry.cat === 'element' || (tok.entry.mod && tok.entry.mod.el)) {
        const elId = (tok.entry.head && tok.entry.head.el) || (tok.entry.mod && tok.entry.mod.el);
        if (elId) {
          addEl(elId);
          addOp('imbue');
        }
        if (tok.entry.mod && tok.entry.mod.mods) addMods(tok.entry.mod.mods);
      } else if (tok.entry.mod && tok.entry.mod.mods) {
        addMods(tok.entry.mod.mods);
        addOp('buff');
      }
    }

    if (prepTokens && prepTokens.length > 0) {
      let curPrep = null;
      for (let i = 0; i < prepTokens.length; i++) {
        const tok = prepTokens[i];
        const w = tok.entry.word;
        if (PREPOSITIONS.has(w) && !tok.negated) {
          curPrep = w;
          continue;
        }
        if (curPrep === 'tawa') {
          if (w === 'ona') addOp('homing');
          else if (w === 'mi') addOp('return');
          else if (w === 'weka') addOp('redirect');
          else if ((ops.includes('transmute') || !ops.length) && ENTITY_NOUN_TO_KIND[w]) {
            addOp('transmute');
            transmuteWord = w;
            transmuteForm = ENTITY_NOUN_TO_KIND[w];
          } else {
            const elId = (tok.entry.head && tok.entry.head.el) || (tok.entry.mod && tok.entry.mod.el);
            if (elId) {
              addEl(elId);
              addOp('imbue');
            }
          }
        }
      }
    }

    if (ops.length === 0) addOp('buff');

    const opLabels = {
      enlarge: 'увеличить',
      colossal: 'гигант',
      shrink: 'уменьшить',
      imbue: 'стихия',
      redirect: 'направить',
      homing: 'навести',
      return: 'к себе',
      freeze: 'заморозить',
      orbit: 'на орбиту',
      clone: 'клонировать',
      detonate: 'взорвать',
      dismiss: 'убрать',
      buff: 'усилить',
      transmute: transmuteWord ? `в ${transmuteWord}` : 'превратить',
    };
    const opText = ops.map((o) => opLabels[o] || o).join(', ');
    const mainColor = ops.includes('detonate')
      ? '#f43f5e'
      : ops.includes('transmute')
        ? '#c084fc'
        : elements.length && ELEMENTS[elements[0]]
          ? ELEMENTS[elements[0]].color
          : '#22d3ee';

    tags.push({
      word: selector.label,
      ru: `цель: ${selector.label}`,
      role: 'mod',
      color: '#22d3ee',
      svg: getGlyphSvg(selector.tokiWord || 'ni'),
    });
    tags.push({
      word: predTokens.map((t) => t.entry.word + (t.hasAlaAfter ? ' ala' : '')).join(' '),
      ru: opText,
      role: 'head',
      color: mainColor,
      svg: getGlyphSvg((predTokens[0] && predTokens[0].entry.word) || 'ante'),
    });

    return {
      kind: 'mutate',
      selector,
      ops,
      elements,
      primaryElement: elements[0] || 'arcane',
      form: transmuteForm || 'blast',
      transmuteForm,
      transmuteWord,
      modifiers,
      rawCount: 1,
      tags,
      piIntensify: false,
      selfHarm: false,
      selfHarmReason: '',
      colorOverride: mainColor,
    };
  }

  function parseSingleClause(grouped) {
    const elements = [];
    const modifiers = {};
    let form = 'projectile';
    let headWord = null;
    let compoundKey = null;
    let compoundName = null;
    let stepTag = null;
    let numSum = 0;
    let inNumChain = false;
    let extraCount = 0;
    let piIntensify = false;
    let selfTarget = false;
    let selfHarm = false;
    let selfHarmReason = '';
    const tags = [];

    const addEl = (elId) => {
      if (elId && ELEMENTS[elId] && !elements.includes(elId)) elements.push(elId);
    };
    const addMods = (list) => {
      if (!list) return;
      for (let m = 0; m < list.length; m++) modifiers[list[m]] = true;
    };

    const applyModifierToken = (tok) => {
      const entry = tok.entry;
      const w = entry.word;
      if (['o', 'li', 'e', 'la', 'en'].includes(w)) {
        tags.push({ word: w, ru: entry.ru, role: 'grammar', color: '#94a3b8', svg: getGlyphSvg(w) });
        return;
      }
      if (tok.negated && ALA_INVERSIONS[w]) {
        const inv = ALA_INVERSIONS[w];
        if (inv.el) addEl(inv.el);
        if (inv.mods) addMods(inv.mods);
        if (inv.count !== undefined) {
          if (inv.count === 1) {
            numSum = 1;
            extraCount = 0;
          } else {
            extraCount = Math.max(extraCount, inv.count - 1);
          }
        }
        tags.push({
          word: `${w} ala`,
          ru: inv.note,
          role: 'mod',
          color: inv.el && ELEMENTS[inv.el] ? ELEMENTS[inv.el].color : '#f472b6',
          svg: getGlyphSvg(w),
        });
        inNumChain = false;
        return;
      }
      const mod = entry.mod || {};
      if (mod.numVal) {
        numSum = inNumChain ? numSum + mod.numVal : mod.numVal;
        inNumChain = true;
      } else {
        inNumChain = false;
      }
      if (mod.numAdd) extraCount += mod.numAdd;
      if (mod.el) addEl(mod.el);
      if (mod.mods) addMods(mod.mods);
      if (mod.count && mod.count > 1) extraCount = Math.max(extraCount, mod.count - 1);
      if (mod.selfTarget) selfTarget = true;

      const col = mod.el && ELEMENTS[mod.el] ? ELEMENTS[mod.el].color : '#fde047';
      tags.push({
        word: w + (tok.hasAlaAfter ? ' ala' : ''),
        ru: `${entry.ru}${mod.note ? ' (' + mod.note + ')' : ''}`,
        role: 'mod',
        color: col,
        svg: getGlyphSvg(w),
      });
    };

    const applyHeadToken = (tok) => {
      const entry = tok.entry;
      const w = entry.word;
      if (tok.negated && ALA_INVERSIONS[w]) {
        const inv = ALA_INVERSIONS[w];
        form = inv.form || (inv.mods && inv.mods.includes('freeze') ? 'wave' : inv.mods && inv.mods.includes('invuln') ? 'shield' : entry.head.form || 'wave');
        if (inv.el) addEl(inv.el);
        if (inv.mods) addMods(inv.mods);
        if (inv.count) extraCount = Math.max(extraCount, inv.count - 1);
        tags.push({
          word: `${w} ala`,
          ru: inv.note,
          role: 'head',
          color: inv.el && ELEMENTS[inv.el] ? ELEMENTS[inv.el].color : '#f472b6',
          svg: getGlyphSvg(w),
        });
        return;
      }
      const h = entry.head;
      form = h.form || 'projectile';
      if (!headWord) headWord = w;
      if (h.el) addEl(h.el);
      if (h.mods) addMods(h.mods);
      if (h.count && h.count > 1) extraCount = Math.max(extraCount, h.count - 1);
      const col = h.el && ELEMENTS[h.el] ? ELEMENTS[h.el].color : '#38bdf8';
      tags.push({
        word: w + (tok.hasAlaAfter ? ' ala' : ''),
        ru: `${entry.ru} → ${h.note}`,
        role: 'head',
        color: col,
        svg: getGlyphSvg(w),
      });
    };

    // True `pi` modifier grouping: splits tokens into direct mods (before `pi`) and `pi` sub-phrases!
    const applyModifierSequence = (modTokens) => {
      const segments = [];
      let cur = [];
      for (let i = 0; i < modTokens.length; i++) {
        if (modTokens[i].entry.word === 'pi' && !modTokens[i].negated) {
          segments.push(cur);
          cur = [];
        } else {
          cur.push(modTokens[i]);
        }
      }
      segments.push(cur);

      // Segment 0 = direct modifiers on Head (supports 2-word compounds!)
      const seg0 = segments[0];
      for (let i = 0; i < seg0.length; i++) {
        const comp = i + 1 < seg0.length ? matchCompound(seg0[i], seg0[i + 1]) : null;
        if (comp) {
          if (!compoundKey) { compoundKey = comp.key; compoundName = comp.name; }
          if (comp.els) comp.els.forEach((el) => addEl(el));
          if (comp.mods) addMods(comp.mods);
          const cCol = comp.els[0] && ELEMENTS[comp.els[0]] ? ELEMENTS[comp.els[0]].color : '#fde047';
          tags.push({
            word: `${seg0[i].entry.word} ${seg0[i + 1].entry.word}`,
            ru: `+${comp.name}`,
            role: 'compound',
            color: cCol,
            svg: getGlyphSvg(seg0[i].entry.word),
          });
          i++;
        } else {
          applyModifierToken(seg0[i]);
        }
      }

      // Segments >= 1 = `pi [subHead, ...subMods]` groups
      for (let g = 1; g < segments.length; g++) {
        const grp = segments[g];
        tags.push({ word: 'pi', ru: 'группа свойств', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('pi') });
        if (grp.length === 0) continue;

        const subHead = grp[0];
        const subMods = grp.slice(1);
        const sw = subHead.entry.word;
        let grpColor = '#c084fc';
        const grpNotes = [];
        let modStartIdx = 0;

        const piComp = subMods.length >= 1 ? matchCompound(subHead, subMods[0]) : null;
        if (piComp) {
          if (!compoundKey) { compoundKey = piComp.key; compoundName = piComp.name; }
          if (piComp.els) {
            piComp.els.forEach((el) => addEl(el));
            if (ELEMENTS[piComp.els[0]]) grpColor = ELEMENTS[piComp.els[0]].color;
          }
          if (piComp.mods) addMods(piComp.mods);
          piIntensify = true;
          addMods(['power']);
          grpNotes.push(piComp.name);
          modStartIdx = 1;
        } else if (subHead.negated && ALA_INVERSIONS[sw]) {
          const inv = ALA_INVERSIONS[sw];
          if (inv.el) { addEl(inv.el); grpColor = ELEMENTS[inv.el].color; }
          if (inv.mods) addMods(inv.mods);
          grpNotes.push(inv.note);
        } else {
          const sm = subHead.entry.mod || {};
          if (sm.el) { addEl(sm.el); grpColor = ELEMENTS[sm.el].color; }
          if (sm.mods) addMods(sm.mods);
          if (sm.numVal || sm.numAdd) {
            // e.g. `pi mute`
            piIntensify = true;
            addMods(['power']);
          }
          grpNotes.push(subHead.entry.ru);
        }

        for (let k = modStartIdx; k < subMods.length; k++) {
          const smTok = subMods[k];
          const smw = smTok.entry.word;
          if (smw === 'en') continue;
          if (smTok.negated && ALA_INVERSIONS[smw]) {
            const inv = ALA_INVERSIONS[smw];
            if (inv.el) addEl(inv.el);
            if (inv.mods) addMods(inv.mods);
            grpNotes.push(inv.note);
          } else if (['mute', 'suli', 'wawa', 'epiku', 'namako', 'ale', 'ali'].includes(smw)) {
            // Intensifies the pi-group itself instead of multiplying outer Head count!
            piIntensify = true;
            addMods(['power']);
            if (smw === 'ale' || smw === 'ali') addMods(['colossal']);
            if (sw === 'seli' || sw === 'mun') addMods(['explosive']);
            if (sw === 'lete') addMods(['freeze']);
            if (sw === 'tawa') addMods(['fast', 'push']);
            if (sw === 'alasa') addMods(['homing', 'fast']);
            if (sw === 'lupa' || sw === 'pimeja') addMods(['pull']);
            grpNotes.push('усилено');
          } else {
            const subModDef = smTok.entry.mod || {};
            if (subModDef.el) addEl(subModDef.el);
            if (subModDef.mods) addMods(subModDef.mods);
            grpNotes.push(smTok.entry.ru);
          }
        }

        const grpText = grp.map((t) => t.entry.word + (t.hasAlaAfter ? ' ala' : '')).join(' ');
        tags.push({
          word: grpText,
          ru: `группа: ${grpNotes.join(' + ')}`,
          role: piComp ? 'compound' : 'pi_group',
          color: grpColor,
          svg: getGlyphSvg(sw),
        });
      }
    };

    const applyPrepositions = (prepTokens, targetKind) => {
      if (!prepTokens || prepTokens.length === 0) return;
      const chunks = [];
      let cur = [];
      for (let i = 0; i < prepTokens.length; i++) {
        if (PREPOSITIONS.has(prepTokens[i].entry.word) && !prepTokens[i].negated && cur.length > 0) {
          chunks.push(cur);
          cur = [prepTokens[i]];
        } else {
          cur.push(prepTokens[i]);
        }
      }
      if (cur.length > 0) chunks.push(cur);

      for (let c = 0; c < chunks.length; c++) {
        const ch = chunks[c];
        const prepWord = ch[0].entry.word;
        const argTokens = ch.slice(1);
        const argWords = argTokens.map((t) => t.entry.word);
        const argStr = argWords.join(' ');

        if (prepWord === 'tawa') {
          if (argWords.includes('mi')) {
            if (targetKind === 'enemy') {
              delete modifiers.push;
              modifiers.pullToPlayer = true;
              tags.push({ word: 'tawa mi', ru: 'притянуть ко мне', role: 'mod', color: '#38bdf8', svg: getGlyphSvg('kama') });
            } else {
              modifiers.boomerang = true;
              tags.push({ word: 'tawa mi', ru: 'бумеранг ко мне', role: 'mod', color: '#38bdf8', svg: getGlyphSvg('kama') });
            }
          } else if (argWords.includes('weka')) {
            addMods(['push', 'banish']);
            tags.push({ word: 'tawa weka', ru: 'отбросить прочь', role: 'mod', color: '#38bdf8', svg: getGlyphSvg('weka') });
          } else if (argWords.includes('ale') || argWords.includes('ali')) {
            addMods(['global']);
            tags.push({ word: `tawa ${argStr}`, ru: 'на всех', role: 'mod', color: '#fde047', svg: getGlyphSvg('ale') });
          } else {
            applyModifierSequence(argTokens);
          }
        } else if (prepWord === 'kepeken') {
          tags.push({ word: 'kepeken', ru: 'с помощью', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('ilo') });
          if (argTokens.length > 0) {
            const toolComp = argTokens.length >= 2 ? matchCompound(argTokens[0], argTokens[1]) : null;
            if (toolComp) {
              if (!compoundKey) { compoundKey = toolComp.key; compoundName = toolComp.name; }
              if (form === 'blast' || form === 'projectile') form = toolComp.form;
              if (toolComp.els) toolComp.els.forEach((el) => addEl(el));
              if (toolComp.mods) addMods(toolComp.mods);
              tags.push({
                word: `${argTokens[0].entry.word} ${argTokens[1].entry.word}`,
                ru: toolComp.name,
                role: 'compound',
                color: toolComp.els[0] && ELEMENTS[toolComp.els[0]] ? ELEMENTS[toolComp.els[0]].color : '#fde047',
                svg: getGlyphSvg(argTokens[0].entry.word),
              });
              if (argTokens.length > 2) applyModifierSequence(argTokens.slice(2));
            } else {
              const tool = argTokens[0].entry.word;
              if (form === 'blast' || form === 'projectile') {
                if (tool === 'palisa') form = 'beam';
                else if (tool === 'kipisi') form = 'slash';
                else if (tool === 'lupa') form = 'zone';
                else if (tool === 'sinpin' || tool === 'leko') form = 'wall';
                else if (tool === 'poki') form = 'mine';
              }
              const toolHead = argTokens[0].entry.head;
              if (toolHead && toolHead.el) addEl(toolHead.el);
              if (toolHead && toolHead.mods) addMods(toolHead.mods);
              applyModifierSequence(argTokens);
            }
          }
        } else if (prepWord === 'lon') {
          tags.push({ word: 'lon', ru: 'в/на', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('lon') });
          if (argWords.includes('sewi')) form = 'meteor';
          else if (argWords.includes('ma') || argWords.includes('supa')) form = modifiers.explosive ? 'mine' : 'zone';
          else if (argWords.includes('mi') || argWords.includes('poka')) { form = 'wave'; addMods(['orbit']); }
          else if (argWords.includes('ale') || argWords.includes('ali')) addMods(['global']);
          applyModifierSequence(argTokens);
        } else if (prepWord === 'tan') {
          tags.push({ word: 'tan', ru: 'от/из', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('tan') });
          if (argWords.includes('sewi')) form = 'meteor';
          else if (argWords.includes('mi')) { form = 'wave'; addMods(['push']); }
          else if (argWords.includes('ma')) addEl('earth');
          applyModifierSequence(argTokens);
        } else if (prepWord === 'sama') {
          tags.push({ word: 'sama', ru: 'словно', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('sama') });
          if (argWords.includes('pipi')) { addMods(['mini']); extraCount += 3; }
          if (argWords.includes('sike')) addMods(['orbit']);
          if (argWords.includes('linja')) addMods(['chain', 'pierce']);
          if (argWords.includes('jasima')) addMods(['ricochet', 'echo']);
          if (argWords.includes('lupa')) addMods(['pull']);
          applyModifierSequence(argTokens);
        }
      }
    };

    const applyTargetPredicate = (targetKind, predTokens, targetTokens, sepWord, prepTokens, isSubjectFirst) => {
      const predHead = predTokens.find((t) => !['o', 'li', 'pi'].includes(t.entry.word)) || predTokens[0];
      const predWord = predHead ? predHead.entry.word : 'pana';
      const predRest = predTokens.filter((t) => t !== predHead);
      const targetLabel = targetTokens.map((t) => t.entry.word + (t.hasAlaAfter ? ' ala' : '')).join(' ');

      const pushTargetTag = () => {
        if (targetKind === 'enemy') {
          targetTokens.forEach((t) => {
            const ow = t.entry.word;
            if (t.negated && ALA_INVERSIONS[ow]) {
              const inv = ALA_INVERSIONS[ow];
              if (inv.el) addEl(inv.el);
              if (inv.mods) addMods(inv.mods);
            } else {
              if ((ow === 'ale' || ow === 'ali') && !t.negated) modifiers.global = true;
              if (ow === 'mute' || ow === 'suli') modifiers.giant = true;
              if (t.entry.mod && t.entry.mod.numVal) extraCount = Math.max(extraCount, t.entry.mod.numVal - 1);
            }
          });
          tags.push({
            word: targetLabel,
            ru: 'Цель: враги',
            role: 'mod',
            color: '#fb7185',
            svg: getGlyphSvg(targetTokens[0].entry.word),
          });
        } else {
          tags.push({
            word: targetLabel,
            ru: selfHarm ? 'Цель: ПО СЕБЕ!' : 'Цель: на себя',
            role: 'mod',
            color: selfHarm ? '#f43f5e' : '#4ade80',
            svg: getGlyphSvg('mi'),
          });
        }
      };

      const pushSepTag = () => {
        if (sepWord === 'e') {
          tags.push({ word: 'e', ru: 'направлено на', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('e') });
        } else if (sepWord === 'li' || sepWord === 'o') {
          tags.push({ word: sepWord, ru: sepWord === 'li' ? 'связка' : 'приказ', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg(sepWord) });
        }
      };

      const applyAggressivePredicate = (keepForm) => {
        const tSpec = TRANSITIVE_ON_ENEMY[predWord];
        if (predHead.negated && ALA_INVERSIONS[predWord]) {
          const inv = ALA_INVERSIONS[predWord];
          form = 'blast';
          if (inv.el) addEl(inv.el);
          if (inv.mods) addMods(inv.mods);
          tags.push({
            word: `${predWord} ala`,
            ru: inv.note,
            role: 'head',
            color: selfHarm ? '#f43f5e' : (inv.el && ELEMENTS[inv.el] ? ELEMENTS[inv.el].color : '#38bdf8'),
            svg: getGlyphSvg(predWord),
          });
        } else if (tSpec) {
          form = tSpec.form;
          if (tSpec.el) addEl(tSpec.el);
          if (tSpec.mods) addMods(tSpec.mods);
          tags.push({
            word: predWord,
            ru: tSpec.note,
            role: 'head',
            color: selfHarm ? '#f43f5e' : (tSpec.el && ELEMENTS[tSpec.el] ? ELEMENTS[tSpec.el].color : '#38bdf8'),
            svg: getGlyphSvg(predWord),
          });
        } else {
          applyHeadToken(predHead);
          if (!keepForm || form === 'projectile' || form === 'blink') {
            form = 'blast';
          }
        }
        if (predRest.length > 0) applyModifierSequence(predRest);
      };

      if (targetKind === 'self' && predHead && isHarmfulOnSelf(predHead)) {
        selfHarm = true;
        selfHarmReason = `${predWord}${predHead.hasAlaAfter ? ' ala' : ''} → по себе`;
      }

      if (isSubjectFirst) {
        pushTargetTag();
        pushSepTag();
      }

      if (targetKind === 'enemy' && predHead) {
        applyAggressivePredicate(isSubjectFirst);
      } else if (targetKind === 'self' && predHead) {
        if (selfHarm) {
          applyAggressivePredicate(isSubjectFirst);
        } else if (predWord === 'tawa' && !predHead.negated) {
          form = 'blink';
          addMods(['fast']);
          tags.push({ word: 'tawa', ru: 'переместить себя', role: 'head', color: '#38bdf8', svg: getGlyphSvg('tawa') });
          if (predRest.length > 0) applyModifierSequence(predRest);
        } else {
          applyHeadToken(predHead);
          form = 'shield';
          if (['pona', 'misikeke', 'awen', 'len', 'moli'].includes(predWord)) {
            addEl('light');
            addMods(['vampiric']);
          }
          if (predRest.length > 0) applyModifierSequence(predRest);
        }
      }

      if (!isSubjectFirst) {
        pushSepTag();
        pushTargetTag();
      }
      applyPrepositions(prepTokens, targetKind);
    };

    const eIdx = grouped.findIndex((t) => t.entry.word === 'e');
    const hasObjectAfterE = eIdx >= 0 && eIdx < grouped.length - 1;

    if (hasObjectAfterE) {
      let predStart = 0;
      const liIdx = grouped.findIndex((t, idx) => idx < eIdx && t.entry.word === 'li');
      if (liIdx >= 0) {
        for (let s = 0; s < liIdx; s++) {
          tags.push({ word: grouped[s].entry.word, ru: 'подлежащее', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg(grouped[s].entry.word) });
        }
        tags.push({ word: 'li', ru: 'связка', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('li') });
        predStart = liIdx + 1;
      } else if (eIdx >= 2 && ['mi', 'sina', 'ona'].includes(grouped[0].entry.word) && !grouped[0].negated) {
        tags.push({ word: grouped[0].entry.word, ru: 'подлежащее', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg(grouped[0].entry.word) });
        predStart = 1;
      }
      while (predStart < eIdx && grouped[predStart].entry.word === 'o') {
        tags.push({ word: 'o', ru: 'приказ', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('o') });
        predStart++;
      }

      const predTokens = grouped.slice(predStart, eIdx);
      const afterE = grouped.slice(eIdx + 1);
      let prepStart = afterE.length;
      for (let i = 1; i < afterE.length; i++) {
        if (PREPOSITIONS.has(afterE[i].entry.word) && !afterE[i].negated) {
          prepStart = i;
          break;
        }
      }
      const objTokens = afterE.slice(0, prepStart);
      const prepTokens = afterE.slice(prepStart);

      const predHead = predTokens.find((t) => !['o', 'li', 'pi'].includes(t.entry.word)) || predTokens[0];
      const predWord = predHead ? predHead.entry.word : 'pana';
      const objSelector = !CREATION_VERBS.has(predWord) ? parseObjectSelector(objTokens) : null;

      if (objSelector && predHead) {
        return buildMutateStep(objSelector, predTokens, prepTokens);
      }

      const targetKind = classifyObjectTarget(objTokens, predWord);

      if ((targetKind === 'enemy' || targetKind === 'self') && predHead) {
        applyTargetPredicate(targetKind, predTokens, objTokens, 'e', prepTokens, false);
      } else {
        const extracted = extractInlineTag(objTokens);
        const cleanObjTokens = extracted.clean;
        if (extracted.tag) stepTag = extracted.tag;

        const verbMods = [];
        predTokens.forEach((t) => {
          const pw = t.entry.word;
          if (CREATION_VERBS.has(pw)) {
            tags.push({ word: pw, ru: t.entry.ru, role: 'grammar', color: '#94a3b8', svg: getGlyphSvg(pw) });
          } else {
            if (pw === 'tawa') addMods(['fast', 'push']);
            verbMods.push(t);
          }
        });
        if (verbMods.length > 0) applyModifierSequence(verbMods);
        tags.push({ word: 'e', ru: 'объект', role: 'grammar', color: '#94a3b8', svg: getGlyphSvg('e') });
        if (cleanObjTokens.length > 0) {
          const objComp = cleanObjTokens.length >= 2 ? matchCompound(cleanObjTokens[0], cleanObjTokens[1]) : null;
          if (objComp) {
            form = objComp.form;
            if (!headWord) headWord = cleanObjTokens[0].entry.word;
            compoundKey = objComp.key;
            compoundName = objComp.name;
            if (objComp.els) objComp.els.forEach((el) => addEl(el));
            if (objComp.mods) addMods(objComp.mods);
            if (objComp.count && objComp.count > 1) extraCount = Math.max(extraCount, objComp.count - 1);
            tags.push({
              word: `${cleanObjTokens[0].entry.word} ${cleanObjTokens[1].entry.word}`,
              ru: objComp.name,
              role: 'compound',
              color: objComp.els[0] && ELEMENTS[objComp.els[0]] ? ELEMENTS[objComp.els[0]].color : '#fde047',
              svg: getGlyphSvg(cleanObjTokens[0].entry.word),
            });
            if (cleanObjTokens.length > 2) applyModifierSequence(cleanObjTokens.slice(2));
          } else {
            applyHeadToken(cleanObjTokens[0]);
            if (cleanObjTokens.length > 1) applyModifierSequence(cleanObjTokens.slice(1));
          }
        }
        if (stepTag) {
          tags.push({ word: `nimi ${stepTag}`, ru: 'имя объекта', role: 'mod', color: '#22d3ee', svg: getGlyphSvg('nimi') });
        }
        applyPrepositions(prepTokens, 'object');
      }
    } else {
      // Check intransitive `Subject li/o Predicate` (e.g., `ale li moli`, `jan ale o tawa ala`)
      let handledClause = false;
      let splitIdx = -1;
      for (let i = 1; i < grouped.length - 1; i++) {
        if (grouped[i].entry.word === 'li' && !grouped[i].negated) {
          splitIdx = i;
          break;
        }
      }
      if (splitIdx === -1) {
        for (let i = 1; i < grouped.length - 1; i++) {
          if (grouped[i].entry.word === 'o' && !grouped[i].negated) {
            splitIdx = i;
            break;
          }
        }
      }

      if (splitIdx > 0) {
        const subjTokens = grouped.slice(0, splitIdx);
        const sepWord = grouped[splitIdx].entry.word;
        const afterSplit = grouped.slice(splitIdx + 1);
        let prepStart = afterSplit.length;
        for (let i = 1; i < afterSplit.length; i++) {
          if (PREPOSITIONS.has(afterSplit[i].entry.word) && !afterSplit[i].negated) {
            prepStart = i;
            break;
          }
        }
        const predTokens = afterSplit.slice(0, prepStart);
        const prepTokens = afterSplit.slice(prepStart);
        const subjSelector = parseObjectSelector(subjTokens);
        if (subjSelector && predTokens.length > 0) {
          return buildMutateStep(subjSelector, predTokens, prepTokens);
        }
        const predHead = predTokens.find((t) => !['o', 'li', 'pi'].includes(t.entry.word)) || predTokens[0];
        const predWord = predHead ? predHead.entry.word : 'pana';
        const subjKind = classifyObjectTarget(subjTokens, predWord);

        if ((subjKind === 'enemy' || subjKind === 'self') && predHead) {
          applyTargetPredicate(subjKind, predTokens, subjTokens, sepWord, prepTokens, true);
          handledClause = true;
        }
      }

      if (!handledClause && grouped.length >= 2 && grouped[0].entry.word === 'mi' && !grouped[0].negated) {
        const subjTokens = [grouped[0]];
        const afterMi = grouped.slice(1);
        let prepStart = afterMi.length;
        for (let i = 1; i < afterMi.length; i++) {
          if (PREPOSITIONS.has(afterMi[i].entry.word) && !afterMi[i].negated) {
            prepStart = i;
            break;
          }
        }
        const predTokens = afterMi.slice(0, prepStart);
        const prepTokens = afterMi.slice(prepStart);
        const predHead = predTokens.find((t) => !['o', 'li', 'pi'].includes(t.entry.word)) || predTokens[0];
        if (
          predHead &&
          (isHarmfulOnSelf(predHead) ||
            predHead.entry.word === 'tawa' ||
            ['awen', 'pona', 'len', 'misikeke', 'moli', 'pakala', 'ike', 'jaki'].includes(predHead.entry.word))
        ) {
          applyTargetPredicate('self', predTokens, subjTokens, null, prepTokens, true);
          handledClause = true;
        }
      }

      if (!handledClause) {
        // Intransitive clause (`sike pi seli mute`, `tawa`, `akesi seli nimi a`, etc.)
        const extracted = extractInlineTag(grouped);
        const cleanGrouped = extracted.clean;
        if (extracted.tag) stepTag = extracted.tag;

        let headIdx = -1;
        for (let i = 0; i < cleanGrouped.length; i++) {
          const w = cleanGrouped[i].entry.word;
          if (!['o', 'li', 'e', 'la', 'en', 'pi'].includes(w)) {
            headIdx = i;
            break;
          }
        }
        if (headIdx === -1) headIdx = 0;

        if (cleanGrouped.length > 0) {
          for (let i = 0; i < headIdx; i++) {
            tags.push({ word: cleanGrouped[i].entry.word, ru: cleanGrouped[i].entry.ru, role: 'grammar', color: '#94a3b8', svg: getGlyphSvg(cleanGrouped[i].entry.word) });
          }
          const headComp = headIdx + 1 < cleanGrouped.length ? matchCompound(cleanGrouped[headIdx], cleanGrouped[headIdx + 1]) : null;
          let modSliceStart = headIdx + 1;
          if (headComp) {
            form = headComp.form;
            if (!headWord) headWord = cleanGrouped[headIdx].entry.word;
            compoundKey = headComp.key;
            compoundName = headComp.name;
            if (headComp.els) headComp.els.forEach((el) => addEl(el));
            if (headComp.mods) addMods(headComp.mods);
            if (headComp.count && headComp.count > 1) extraCount = Math.max(extraCount, headComp.count - 1);
            tags.push({
              word: `${cleanGrouped[headIdx].entry.word} ${cleanGrouped[headIdx + 1].entry.word}`,
              ru: headComp.name,
              role: 'compound',
              color: headComp.els[0] && ELEMENTS[headComp.els[0]] ? ELEMENTS[headComp.els[0]].color : '#fde047',
              svg: getGlyphSvg(cleanGrouped[headIdx].entry.word),
            });
            modSliceStart = headIdx + 2;
          } else {
            applyHeadToken(cleanGrouped[headIdx]);
          }

          const tail = cleanGrouped.slice(modSliceStart);
          let prepStart = tail.length;
          for (let i = 0; i < tail.length; i++) {
            if (PREPOSITIONS.has(tail[i].entry.word) && !tail[i].negated) {
              prepStart = i;
              break;
            }
          }
          applyModifierSequence(tail.slice(0, prepStart));
          applyPrepositions(tail.slice(prepStart), 'object');
        }
        if (stepTag) {
          tags.push({ word: `nimi ${stepTag}`, ru: 'имя объекта', role: 'mod', color: '#22d3ee', svg: getGlyphSvg('nimi') });
        }
      }
    }

    if (selfTarget && form === 'projectile' && (modifiers.vampiric || modifiers.invuln)) {
      form = 'shield';
    }
    if (piIntensify) {
      modifiers.power = true;
    }

    const rawCount = Math.max(1, numSum || 1, 1 + extraCount);
    if (elements.length === 0) elements.push('arcane');

    return {
      kind: 'spell',
      elements,
      primaryElement: elements[0],
      form,
      headWord,
      compoundKey,
      compoundName,
      tag: stepTag,
      modifiers,
      rawCount,
      tags,
      piIntensify,
      selfHarm,
      selfHarmReason,
    };
  }

  function parseTokiPona(rawText, userFunctionsOverride = null) {
    const rawTrimmed = String(rawText || '').trim();
    if (!rawTrimmed) {
      return {
        valid: false,
        steps: [],
        tags: [],
        unknownWords: [],
        backfire: { severity: 'none', reasons: [] },
      };
    }

    const activeFns = Object.assign({}, userFunctionsOverride || USER_FUNCTIONS);
    const allUnknown = [];
    const extraErrors = [];
    const grammarReasons = [];
    let hasMajor = false;
    let hasMinor = false;
    const macroState = { recursionError: false };

    const recordGrammar = (res) => {
      if (!res || res.severity === 'none') return;
      if (res.severity === 'major') hasMajor = true;
      else if (res.severity === 'minor') hasMinor = true;
      for (let i = 0; i < res.reasons.length; i++) {
        if (!grammarReasons.includes(res.reasons[i])) grammarReasons.push(res.reasons[i]);
      }
    };

    const resolveAndTrack = (clauseText) => {
      const r = resolveClauseTokens(clauseText);
      for (let i = 0; i < r.unknownWords.length; i++) {
        allUnknown.push(r.unknownWords[i]);
      }
      const clauseExtras = r.danglingNimi ? ['После «nimi» нужно имя'] : [];
      recordGrammar(validateTokiGrammar(r.resolved, r.unknownWords, clauseExtras));
      if (r.resolved.length === 0) return [];
      return groupNegations(r.resolved);
    };

    const parseBlock = (blockText, depth) => {
      const strippedBlock = stripOuterParens(blockText);
      const splitRes = splitStatements(strippedBlock);
      if (splitRes.parenError) {
        hasMajor = true;
        if (!extraErrors.includes('Незакрытая скобка «( )»')) extraErrors.push('Незакрытая скобка «( )»');
      }

      if (depth === 0 && splitRes.parts.length > 1) {
        const wholeDef = strippedBlock.match(/^nasin\s+([a-z0-9_-]+)\s+li\s+(.+)$/i);
        if (wholeDef) {
          const fnName = wholeDef[1].toLowerCase();
          const escaped = fnName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const callRe = new RegExp(`(?:^|[^a-z0-9_-])${escaped}(?:$|[^a-z0-9_-])`, 'i');
          const calledLater = splitRes.parts.slice(1).some((part) => callRe.test(part));
          if (!calledLater) {
            splitRes.parts = [strippedBlock];
          }
        }
      }

      const localSteps = [];
      for (let s = 0; s < splitRes.parts.length; s++) {
        const rawStmt = splitRes.parts[s];
        const defMatch = rawStmt.match(/^nasin\s+([a-z0-9_-]+)\s+li(?:\s+(.*))?$/i);
        if (defMatch) {
          const fnName = defMatch[1].toLowerCase();
          const fnBody = (defMatch[2] || '').trim();
          if (!fnBody) {
            hasMajor = true;
            grammarReasons.push('Пустое тело функции «nasin»');
            continue;
          }
          activeFns[fnName] = fnBody;
          localSteps.push({
            kind: 'define_fn',
            fnName,
            fnBody,
            elements: [],
            primaryElement: 'arcane',
            form: 'projectile',
            modifiers: {},
            rawCount: 1,
            tags: [
              { word: `nasin ${fnName}`, ru: `функция → ${fnBody}`, role: 'grammar', color: '#a78bfa', svg: getGlyphSvg('nasin') },
            ],
            piIntensify: false,
            selfHarm: false,
            selfHarmReason: '',
          });
          continue;
        }

        const expanded = expandStatementMacros(rawStmt, depth, macroState, activeFns);
        const strippedExp = stripOuterParens(expanded);
        if (/^(?:la\b)|(?:\bla\s*$)|(?:\bla\s+la\b)/i.test(strippedExp)) {
          hasMajor = true;
          if (!grammarReasons.includes('Сломанный контекст «la»')) grammarReasons.push('Сломанный контекст «la»');
        }
        const expandedSplit = splitStatements(strippedExp);
        if (expandedSplit.parts.length > 1) {
          const sub = parseBlock(strippedExp, depth);
          for (let k = 0; k < sub.length; k++) localSteps.push(sub[k]);
          continue;
        }

        const laStrings = splitTopLevelLa(expanded);
        if (laStrings.length >= 2) {
          if (laStrings[0].toLowerCase().trim() === 'ante') {
            const elseStr = laStrings.slice(1).join(' la ');
            const elseSteps = parseBlock(elseStr, depth);
            const prev = localSteps[localSteps.length - 1];
            if (prev && prev.kind === 'if') {
              prev.elseSteps = elseSteps;
              prev.tags.push({ word: 'ante la', ru: 'иначе', role: 'grammar', color: '#f472b6', svg: getGlyphSvg('ante') });
              elseSteps.forEach((st) => st.tags.forEach((t) => prev.tags.push(t)));
            } else {
              for (let k = 0; k < elseSteps.length; k++) localSteps.push(elseSteps[k]);
            }
            continue;
          }

          const headGrouped = resolveAndTrack(laStrings[0]);
          const restStr = laStrings.slice(1).join(' la ');
          const hookHdr = matchHookHeader(headGrouped);
          if (hookHdr) {
            const actionSteps = parseBlock(restStr, depth);
            const hTags = [
              { word: `${laStrings[0]} la`, ru: `хук (${hookHdr.note})`, role: 'grammar', color: '#fbbf24', svg: getGlyphSvg('alasa') },
            ];
            actionSteps.forEach((st) => st.tags.forEach((t) => hTags.push(t)));
            localSteps.push({
              kind: 'hook',
              selector: hookHdr.selector,
              event: hookHdr.event,
              actionSteps,
              elements: [],
              primaryElement: 'arcane',
              form: 'projectile',
              modifiers: {},
              rawCount: 1,
              tags: hTags,
              piIntensify: false,
              selfHarm: false,
              selfHarmReason: '',
            });
            continue;
          }

          const loopHdr = matchLoopHeader(headGrouped);
          if (loopHdr) {
            const bodySteps = parseBlock(restStr, depth);
            const lTags = [
              { word: `${laStrings[0]} la`, ru: `цикл ×${loopHdr.count}`, role: 'grammar', color: '#38bdf8', svg: getGlyphSvg('tenpo') },
            ];
            bodySteps.forEach((st) => st.tags.forEach((t) => lTags.push(t)));
            localSteps.push({
              kind: 'loop',
              count: loopHdr.count,
              bodySteps,
              elements: bodySteps[0] ? bodySteps[0].elements : [],
              primaryElement: bodySteps[0] ? bodySteps[0].primaryElement : 'arcane',
              form: bodySteps[0] ? bodySteps[0].form : 'projectile',
              modifiers: bodySteps[0] ? { ...bodySteps[0].modifiers } : {},
              rawCount: bodySteps[0] ? bodySteps[0].rawCount : 1,
              tags: lTags,
              piIntensify: false,
              selfHarm: bodySteps.some((st) => st.selfHarm),
              selfHarmReason: (bodySteps.find((st) => st.selfHarm) || {}).selfHarmReason || '',
            });
            continue;
          }

          const condHdr = matchRuntimeCondition(headGrouped);
          if (condHdr) {
            const thenSteps = parseBlock(restStr, depth);
            const cTags = [
              { word: `${laStrings[0]} la`, ru: condHdr.note, role: 'grammar', color: '#4ade80', svg: getGlyphSvg('ken') },
            ];
            thenSteps.forEach((st) => st.tags.forEach((t) => cTags.push(t)));
            localSteps.push({
              kind: 'if',
              condition: condHdr,
              thenSteps,
              elseSteps: [],
              elements: thenSteps[0] ? thenSteps[0].elements : [],
              primaryElement: thenSteps[0] ? thenSteps[0].primaryElement : 'arcane',
              form: thenSteps[0] ? thenSteps[0].form : 'projectile',
              modifiers: thenSteps[0] ? { ...thenSteps[0].modifiers } : {},
              rawCount: thenSteps[0] ? thenSteps[0].rawCount : 1,
              tags: cTags,
              piIntensify: false,
              selfHarm: thenSteps.some((st) => st.selfHarm),
              selfHarmReason: (thenSteps.find((st) => st.selfHarm) || {}).selfHarmReason || '',
            });
            continue;
          }

          const ctxHdr = matchContextCondition(headGrouped);
          if (ctxHdr) {
            const ctxSteps = parseBlock(restStr, depth);
            ctxSteps.forEach((st) => {
              if (!st.modifiers) st.modifiers = {};
              ctxHdr.mods.forEach((m) => { st.modifiers[m] = true; });
              if (ctxHdr.brewScale) st.brewScale = ctxHdr.brewScale;
            });
            if (ctxSteps.length > 0) {
              ctxSteps[0].tags.unshift({
                word: `${laStrings[0]} la`,
                ru: ctxHdr.note,
                role: 'grammar',
                color: '#38bdf8',
                svg: getGlyphSvg('tenpo'),
              });
            }
            for (let k = 0; k < ctxSteps.length; k++) localSteps.push(ctxSteps[k]);
            continue;
          }

          // Sequential `la` clauses (e.g. `lupa pimeja la kiwen sewi`)
          for (let l = 0; l < laStrings.length; l++) {
            const grp = l === 0 ? headGrouped : resolveAndTrack(laStrings[l]);
            if (grp.length === 0) continue;
            const subClauses = expandMultiPredicateClause(grp);
            for (let sc = 0; sc < subClauses.length; sc++) {
              localSteps.push(parseSingleClause(subClauses[sc]));
            }
          }
        } else {
          const grp = resolveAndTrack(laStrings[0] || expanded);
          if (grp.length === 0) continue;
          const subClauses = expandMultiPredicateClause(grp);
          for (let sc = 0; sc < subClauses.length; sc++) {
            localSteps.push(parseSingleClause(subClauses[sc]));
          }
        }
      }
      return localSteps;
    };

    const parsedSteps = parseBlock(rawTrimmed, 0);
    if (macroState.recursionError) {
      hasMajor = true;
      extraErrors.unshift('Переполнение стека (рекурсия)!');
    }

    const allReasons = Array.from(new Set(extraErrors.concat(grammarReasons)));
    if (parsedSteps.length === 0) {
      return {
        valid: false,
        steps: [],
        tags: [],
        unknownWords: allUnknown,
        backfire: {
          severity: macroState.recursionError ? 'major' : 'gibberish',
          reasons: allReasons.length ? allReasons : [`Неизвестные слова: ${allUnknown.length ? allUnknown.join(', ') : rawTrimmed}`],
        },
      };
    }

    const backfire = {
      severity: hasMajor ? 'major' : hasMinor ? 'minor' : 'none',
      reasons: allReasons,
    };

    const combinedTags = [];
    for (let i = 0; i < parsedSteps.length; i++) {
      if (i > 0) {
        combinedTags.push({ word: '➜', ru: `шаг ${i + 1}`, role: 'step', color: '#fde047', svg: '' });
      }
      parsedSteps[i].tags.forEach((t) => combinedTags.push(t));
    }

    const first = parsedSteps[0];
    return {
      valid: true,
      norm: rawTrimmed.toLowerCase().replace(/\s+/g, ' '),
      steps: parsedSteps,
      elements: first.elements || [],
      primaryElement: first.primaryElement || 'arcane',
      form: first.form || 'projectile',
      modifiers: first.modifiers || {},
      rawCount: first.rawCount || 1,
      tags: combinedTags,
      unknownWords: allUnknown,
      piIntensify: Boolean(first.piIntensify),
      backfire,
      selfHarm: parsedSteps.some((st) => st.selfHarm),
      selfHarmReason: (parsedSteps.find((st) => st.selfHarm) || {}).selfHarmReason || '',
    };
  }

  function compileStep(parsedStep) {
    if (parsedStep.kind === 'define_fn') {
      return {
        kind: 'define_fn',
        fnName: parsedStep.fnName,
        fnBody: parsedStep.fnBody,
        form: 'projectile',
        elements: [],
        primaryElement: 'arcane',
        color: '#a78bfa',
        modifiers: {},
        damage: 0,
        radius: 0,
        speed: 0,
        count: 1,
        pierce: 0,
        ricochet: 0,
        chainJumps: 0,
        charges: 1,
        manaCost: 0,
        brewTime: 0.35,
        cooldown: 0.1,
        selfHarm: false,
        selfHarmReason: '',
      };
    }

    if (parsedStep.kind === 'mutate') {
      return {
        kind: 'mutate',
        selector: parsedStep.selector,
        ops: parsedStep.ops || [],
        elements: parsedStep.elements || [],
        primaryElement: parsedStep.primaryElement || 'arcane',
        color: parsedStep.colorOverride || '#22d3ee',
        modifiers: parsedStep.modifiers || {},
        transmuteForm: parsedStep.transmuteForm || null,
        transmuteWord: parsedStep.transmuteWord || null,
        form: parsedStep.transmuteForm || 'blast',
        damage: 0,
        radius: 0,
        speed: 0,
        count: 1,
        pierce: 0,
        ricochet: 0,
        chainJumps: 0,
        charges: 3,
        manaCost: 4,
        brewTime: 0.35,
        cooldown: 0.25,
        selfHarm: false,
        selfHarmReason: '',
      };
    }

    if (parsedStep.kind === 'hook') {
      const compiledActions = (parsedStep.actionSteps || []).map((st) => compileStep(st));
      return {
        kind: 'hook',
        selector: parsedStep.selector,
        event: parsedStep.event,
        actionSteps: compiledActions,
        form: 'projectile',
        elements: [],
        primaryElement: 'arcane',
        color: '#fbbf24',
        modifiers: {},
        damage: compiledActions[0] ? compiledActions[0].damage : 0,
        radius: 0,
        speed: 0,
        count: 1,
        pierce: 0,
        ricochet: 0,
        chainJumps: 0,
        charges: 3,
        manaCost: 6,
        brewTime: 0.4,
        cooldown: 0.3,
        selfHarm: false,
        selfHarmReason: '',
      };
    }

    if (parsedStep.kind === 'loop') {
      const bodySteps = (parsedStep.bodySteps || []).map((st) => compileStep(st));
      const head = bodySteps[0] || { damage: 20, manaCost: 10, brewTime: 0.6, charges: 2, cooldown: 0.4, color: '#38bdf8', elements: [], primaryElement: 'arcane', form: 'projectile', modifiers: {} };
      return {
        kind: 'loop',
        count: parsedStep.count || 2,
        bodySteps,
        form: head.form,
        elements: head.elements,
        primaryElement: head.primaryElement,
        color: head.color,
        modifiers: head.modifiers,
        damage: head.damage,
        radius: head.radius || 0,
        speed: head.speed || 0,
        pierce: 0,
        ricochet: 0,
        chainJumps: 0,
        charges: Math.max(1, head.charges),
        manaCost: Math.round(head.manaCost * (1 + ((parsedStep.count || 2) - 1) * 0.35)),
        brewTime: +(head.brewTime * (1 + ((parsedStep.count || 2) - 1) * 0.18)).toFixed(2),
        cooldown: head.cooldown,
        selfHarm: bodySteps.some((st) => st.selfHarm),
        selfHarmReason: (bodySteps.find((st) => st.selfHarm) || {}).selfHarmReason || '',
      };
    }

    if (parsedStep.kind === 'if') {
      const thenSteps = (parsedStep.thenSteps || []).map((st) => compileStep(st));
      const elseSteps = (parsedStep.elseSteps || []).map((st) => compileStep(st));
      const head = thenSteps[0] || elseSteps[0] || { damage: 20, manaCost: 10, brewTime: 0.5, charges: 2, cooldown: 0.35, color: '#4ade80', elements: [], primaryElement: 'arcane', form: 'projectile', modifiers: {} };
      return {
        kind: 'if',
        condition: parsedStep.condition,
        thenSteps,
        elseSteps,
        form: head.form,
        elements: head.elements,
        primaryElement: head.primaryElement,
        color: head.color,
        modifiers: head.modifiers,
        damage: head.damage,
        radius: head.radius || 0,
        speed: head.speed || 0,
        count: 1,
        pierce: 0,
        ricochet: 0,
        chainJumps: 0,
        charges: Math.max(1, head.charges),
        manaCost: head.manaCost,
        brewTime: head.brewTime,
        cooldown: head.cooldown,
        selfHarm: thenSteps.some((st) => st.selfHarm),
        selfHarmReason: (thenSteps.find((st) => st.selfHarm) || {}).selfHarmReason || '',
      };
    }

    const mods = parsedStep.modifiers;
    const primary = parsedStep.primaryElement;
    const elDef = ELEMENTS[primary];
    const color = elDef ? elDef.color : '#93c5fd';

    const formDefaults = {
      projectile: { dmg: 32, radius: 9,   speed: 630, charges: 4, mana: 10, brew: 0.65, cd: 0.28 },
      beam:       { dmg: 56, radius: 26,  speed: 0,   charges: 3, mana: 16, brew: 0.95, cd: 0.42 },
      wave:       { dmg: 46, radius: 180, speed: 0,   charges: 3, mana: 15, brew: 0.85, cd: 0.48 },
      zone:       { dmg: 22, radius: 138, speed: 0,   charges: 2, mana: 20, brew: 1.15, cd: 0.58 },
      meteor:     { dmg: 94, radius: 145, speed: 0,   charges: 2, mana: 22, brew: 1.3,  cd: 0.62 },
      shield:     { dmg: 28, radius: 135, speed: 0,   charges: 2, mana: 16, brew: 0.9,  cd: 0.6 },
      blink:      { dmg: 50, radius: 145, speed: 0,   charges: 3, mana: 14, brew: 0.75, cd: 0.42 },
      turret:     { dmg: 24, radius: 16,  speed: 560, charges: 2, mana: 20, brew: 1.25, cd: 0.65 },
      wall:       { dmg: 26, radius: 150, speed: 0,   charges: 2, mana: 18, brew: 1.0,  cd: 0.55 },
      mine:       { dmg: 86, radius: 115, speed: 0,   charges: 3, mana: 15, brew: 0.85, cd: 0.45 },
      slash:      { dmg: 68, radius: 155, speed: 0,   charges: 4, mana: 12, brew: 0.7,  cd: 0.34 },
      spiral:     { dmg: 30, radius: 11,  speed: 440, charges: 3, mana: 15, brew: 0.9,  cd: 0.48 },
      chain_cast: { dmg: 52, radius: 250, speed: 0,   charges: 3, mana: 16, brew: 0.85, cd: 0.42 },
      minion:     { dmg: 24, radius: 15,  speed: 220, charges: 2, mana: 22, brew: 1.3,  cd: 0.7 },
      blast:      { dmg: 38, radius: 150, speed: 0,   charges: 4, mana: 12, brew: 0.65, cd: 0.35 },
    };

    const base = formDefaults[parsedStep.form] || formDefaults.projectile;
    let damage = base.dmg;
    let radius = base.radius;
    let speed = base.speed;
    let charges = base.charges;
    let manaCost = base.mana;
    let brewTime = base.brew;
    const cooldown = base.cd;

    const maxVisualCap = parsedStep.form === 'meteor' ? 8 : (parsedStep.form === 'minion' || parsedStep.form === 'turret') ? 4 : 12;
    const count = Math.min(maxVisualCap, parsedStep.rawCount);
    const overflowCount = Math.max(0, parsedStep.rawCount - maxVisualCap);

    if (mods.colossal) {
      damage *= 1.8; radius *= 1.7; brewTime += 0.55; manaCost += 8;
    } else if (mods.giant) {
      damage *= 1.45; radius *= 1.42; brewTime += 0.35; manaCost += 5;
    } else if (mods.mini) {
      damage *= 0.78; radius *= 0.75; speed *= 1.25; charges += 2; brewTime -= 0.18;
    }

    if (mods.fast) { speed = speed ? speed * 1.4 : 0; brewTime -= 0.2; }
    if (mods.power) { damage *= parsedStep.piIntensify ? 1.48 : 1.32; brewTime += 0.3; manaCost += 5; }
    if (count > 1) {
      damage = (damage * (1 + (count - 1) * 0.22)) / (1 + (count - 1) * 0.26);
      brewTime += Math.min(0.8, (count - 1) * 0.1);
      manaCost += Math.min(10, count - 1);
    }
    if (overflowCount > 0) {
      damage *= 1 + Math.min(1.2, Math.log10(1 + overflowCount) * 0.35);
    }

    if (mods.global) { radius *= 1.45; brewTime += 0.35; manaCost += 6; }
    if (mods.homing) { brewTime += 0.2; manaCost += 3; }
    if (mods.explosive) { damage *= 1.15; brewTime += 0.22; manaCost += 4; }
    if (mods.pierce) brewTime += 0.15;
    if (mods.ricochet) brewTime += 0.18;
    if (mods.boomerang) brewTime += 0.18;
    if (mods.chain) { brewTime += 0.22; manaCost += 4; }
    if (mods.pull || mods.push) brewTime += 0.15;
    if (mods.vampiric) { brewTime += 0.24; manaCost += 4; }
    if (mods.execute) { damage *= 1.15; brewTime += 0.25; manaCost += 4; }
    if (mods.split) brewTime += 0.18;
    if (mods.echo) { brewTime += 0.3; manaCost += 5; }
    if (mods.invuln) { brewTime += 0.35; manaCost += 6; }

    const realElements = parsedStep.elements.filter((e) => e !== 'arcane');
    if (realElements.length >= 2) {
      damage *= 1.16;
      brewTime += 0.15;
    }

    if (parsedStep.compoundKey) {
      damage *= 1.18;
    }

    if (parsedStep.brewScale) {
      brewTime *= parsedStep.brewScale;
    }

    const fusionReaction = findElementFusion(realElements);

    return {
      kind: 'spell',
      form: parsedStep.form,
      headWord: parsedStep.headWord || null,
      compoundKey: parsedStep.compoundKey || null,
      compoundName: parsedStep.compoundName || null,
      tag: parsedStep.tag || null,
      elements: realElements,
      primaryElement: primary,
      fusionReaction,
      color,
      modifiers: mods,
      damage: Math.max(8, Math.round(damage)),
      radius: Math.round(radius),
      speed: Math.round(speed),
      count,
      pierce: mods.pierce ? 3 : 0,
      ricochet: mods.ricochet ? 3 : 0,
      chainJumps: mods.chain ? 4 + Math.min(4, count) : 0,
      charges,
      manaCost,
      brewTime,
      cooldown,
      selfHarm: Boolean(parsedStep.selfHarm),
      selfHarmReason: parsedStep.selfHarmReason || '',
    };
  }

  function compileSpell(rawText, userFunctionsOverride = null) {
    const cleanRaw = String(rawText || '').trim();
    const parsed = parseTokiPona(cleanRaw, userFunctionsOverride);
    if (!parsed.valid) {
      return {
        valid: false,
        rawText: cleanRaw,
        tags: [],
        unknownWords: parsed.unknownWords,
        backfire: parsed.backfire || { severity: 'none', reasons: [] },
        selfHarm: false,
        selfHarmReason: '',
      };
    }

    const compiledSteps = parsed.steps.map((st) => compileStep(st));
    const headStep = compiledSteps[0];
    const isDefineOnly = compiledSteps.length === 1 && headStep.kind === 'define_fn';

    let totalBrew = headStep.brewTime;
    let totalMana = headStep.manaCost;
    let minCharges = headStep.charges;
    for (let i = 1; i < compiledSteps.length; i++) {
      totalBrew += compiledSteps[i].brewTime * 0.45;
      totalMana += Math.round(compiledSteps[i].manaCost * 0.55);
      minCharges = Math.min(minCharges, compiledSteps[i].charges);
    }

    const brewTime = Math.max(0.35, Math.min(3.2, +totalBrew.toFixed(2)));
    const charges = Math.max(1, minCharges);
    const manaCost = isDefineOnly ? 0 : Math.max(4, Math.min(48, Math.round(totalMana)));
    const rawWithComp = headStep.compoundName && cleanRaw.toLowerCase() === headStep.compoundKey
      ? `${cleanRaw} · ${headStep.compoundName}`
      : cleanRaw;
    const maxLen = headStep.compoundName && cleanRaw.toLowerCase() === headStep.compoundKey ? 36 : 34;
    const displayName = rawWithComp.length > maxLen ? rawWithComp.slice(0, maxLen - 2) + '…' : rawWithComp;
    const harmStep = compiledSteps.find((st) => st.selfHarm);
    const fusionStep = compiledSteps.find((st) => st.fusionReaction);

    return {
      valid: true,
      rawText: cleanRaw,
      normalizedKey: parsed.norm,
      displayName,
      ...headStep,
      compoundKey: headStep.compoundKey || null,
      compoundName: headStep.compoundName || null,
      isDefineOnly,
      fusionReaction: headStep.fusionReaction || (fusionStep ? fusionStep.fusionReaction : null),
      steps: compiledSteps,
      stepCount: compiledSteps.length,
      tags: parsed.tags,
      unknownWords: parsed.unknownWords,
      backfire: parsed.backfire || { severity: 'none', reasons: [] },
      selfHarm: Boolean(harmStep),
      selfHarmReason: harmStep ? harmStep.selfHarmReason : '',
      charges,
      maxCharges: charges,
      manaCost,
      brewTime,
      cooldown: headStep.cooldown + (compiledSteps.length - 1) * 0.12,
    };
  }

  const REACTIONS = {
    thermo:         { id: 'thermo',         name: 'ТЕРМОШОК!',         accent: '#f97316', desc: 'seli + lete: паровой взрыв по площади' },
    superconduct:   { id: 'superconduct',   name: 'СВЕРХПРОВОДНИК!',   accent: '#38bdf8', desc: 'lete + wawa: x2.2 урон и ледяные осколки' },
    overload:       { id: 'overload',       name: 'ПЕРЕГРУЗКА!',       accent: '#fb923c', desc: 'seli + wawa: взрывное отбрасывание' },
    acid_blast:     { id: 'acid_blast',     name: 'КИСЛОТНАЯ ВСПЫШКА!', accent: '#4ade80', desc: 'jaki + seli/wawa: снимает броню и взрывается' },
    void_detonation:{ id: 'void_detonation',name: 'ДЕТОНАЦИЯ ПУСТОТЫ!', accent: '#c084fc', desc: 'pimeja + стихия: стягивает врагов и +40% урона' },
    electroshock:   { id: 'electroshock',   name: 'ЭЛЕКТРОШОК!',       accent: '#38bdf8', desc: 'telo + wawa: разряд по всем мокрым врагам' },
    deep_freeze:    { id: 'deep_freeze',    name: 'ГЛУБОКИЙ ЛЁД!',     accent: '#bae6fd', desc: 'telo + lete: ледяная глыба на 3с' },
    fire_tornado:   { id: 'fire_tornado',   name: 'ОГНЕННЫЙ СМЕРЧ!',   accent: '#fb7185', desc: 'seli + kon: расширяющийся огненный вихрь' },
    magma_quake:    { id: 'magma_quake',    name: 'МАГМОВЫЙ РАЗЛОМ!',  accent: '#f59e0b', desc: 'seli + kiwen: взрыв лавы и оглушение' },
    steam_blast:    { id: 'steam_blast',    name: 'ПАРОВОЙ ВЗРЫВ!',    accent: '#fb923c', desc: 'seli + telo: обжигающий пар и ударная волна' },
    eclipse:        { id: 'eclipse',        name: 'ЗАТМЕНИЕ!',         accent: '#e879f9', desc: 'pimeja + suno: стягивает врагов, вспышка и лечение' },
    blizzard:       { id: 'blizzard',       name: 'БУРАН!',            accent: '#7dd3fc', desc: 'lete + kon: ледяные осколки и массовая заморозка' },
    thunderclap:    { id: 'thunderclap',    name: 'ГРОМОВОЙ УДАР!',    accent: '#fde047', desc: 'wawa + kalama: оглушающая волна и цепь молний' },
    spore_burst:    { id: 'spore_burst',    name: 'СПОРОВЫЙ ВЗРЫВ!',   accent: '#86efac', desc: 'kasi + jaki: корни и залп ядовитых спор' },
    necrosis:       { id: 'necrosis',       name: 'НЕКРОЗ!',           accent: '#f43f5e', desc: 'jaki + moli: снятие брони, казнь и вампиризм' },
    solar_flare:    { id: 'solar_flare',    name: 'СОЛНЕЧНАЯ ВСПЫШКА!',accent: '#fde047', desc: 'suno + seli: ослепляющий взрыв огня и лечение' },
    chrono_rift:    { id: 'chrono_rift',    name: 'РАЗЛОМ ВРЕМЕНИ!',   accent: '#a78bfa', desc: 'tenpo + moli/pimeja: стазис и временной разрыв' },
    holy_tide:      { id: 'holy_tide',      name: 'СИЯЮЩИЙ ПОТОК!',   accent: '#67e8f9', desc: 'suno + telo/pilin: волна света, лечение и мана' },
  };

  function findElementFusion(realElements) {
    if (!realElements || realElements.length < 2) return null;
    const has = (el) => realElements.includes(el);
    if (has('ice') && has('lightning')) return REACTIONS.superconduct;
    if (has('fire') && has('ice')) return REACTIONS.thermo;
    if (has('fire') && has('water')) return REACTIONS.steam_blast;
    if (has('void') && has('light')) return REACTIONS.eclipse;
    if (has('ice') && has('wind')) return REACTIONS.blizzard;
    if (has('lightning') && has('sound')) return REACTIONS.thunderclap;
    if (has('nature') && has('poison')) return REACTIONS.spore_burst;
    if (has('poison') && has('blood')) return REACTIONS.necrosis;
    if (has('light') && has('fire')) return REACTIONS.solar_flare;
    if (has('time') && (has('blood') || has('void') || has('mind'))) return REACTIONS.chrono_rift;
    if (has('light') && (has('water') || has('mind'))) return REACTIONS.holy_tide;
    if (has('fire') && has('lightning')) return REACTIONS.overload;
    if (has('poison') && (has('fire') || has('lightning'))) return REACTIONS.acid_blast;
    if (has('water') && has('lightning')) return REACTIONS.electroshock;
    if (has('water') && has('ice')) return REACTIONS.deep_freeze;
    if (has('fire') && has('wind')) return REACTIONS.fire_tornado;
    if (has('fire') && has('earth')) return REACTIONS.magma_quake;
    if (has('void') && realElements.some((e) => e !== 'void' && e !== 'light')) return REACTIONS.void_detonation;
    return null;
  }

  function checkReaction(enemyStatuses, incomingElement) {
    if (!enemyStatuses || !incomingElement || incomingElement === 'arcane' || incomingElement === 'light') {
      return null;
    }

    const hasBurn = enemyStatuses.burn > 0;
    const hasCold = enemyStatuses.chill > 0 || enemyStatuses.freeze > 0;
    const hasShock = enemyStatuses.shock > 0;
    const hasVoid = enemyStatuses.voidMark > 0;
    const hasPoison = enemyStatuses.poison > 0;
    const hasWet = enemyStatuses.wet > 0;
    const hasWind = enemyStatuses.wind > 0;
    const hasEarth = enemyStatuses.earth > 0;

    if ((incomingElement === 'ice' && hasBurn) || (incomingElement === 'fire' && hasCold)) {
      return { reaction: REACTIONS.thermo, consume: incomingElement === 'ice' ? ['burn'] : ['chill', 'freeze'] };
    }
    if ((incomingElement === 'lightning' && hasCold) || (incomingElement === 'ice' && hasShock)) {
      return { reaction: REACTIONS.superconduct, consume: incomingElement === 'lightning' ? ['chill', 'freeze'] : ['shock'] };
    }
    if ((incomingElement === 'fire' && hasWet) || (incomingElement === 'water' && hasBurn)) {
      return { reaction: REACTIONS.steam_blast, consume: incomingElement === 'fire' ? ['wet'] : ['burn'] };
    }
    if ((incomingElement === 'ice' && hasWind) || (incomingElement === 'wind' && hasCold)) {
      return { reaction: REACTIONS.blizzard, consume: incomingElement === 'ice' ? ['wind'] : ['chill', 'freeze'] };
    }
    if ((incomingElement === 'fire' && hasShock) || (incomingElement === 'lightning' && hasBurn)) {
      return { reaction: REACTIONS.overload, consume: incomingElement === 'fire' ? ['shock'] : ['burn'] };
    }
    if ((incomingElement === 'poison' && (hasBurn || hasShock)) || ((incomingElement === 'fire' || incomingElement === 'lightning') && hasPoison)) {
      return { reaction: REACTIONS.acid_blast, consume: incomingElement === 'poison' ? (hasBurn ? ['burn'] : ['shock']) : ['poison'] };
    }
    if ((incomingElement === 'lightning' && hasWet) || (incomingElement === 'water' && hasShock)) {
      return { reaction: REACTIONS.electroshock, consume: incomingElement === 'lightning' ? ['wet'] : ['shock'] };
    }
    if ((incomingElement === 'ice' && hasWet) || (incomingElement === 'water' && hasCold)) {
      return { reaction: REACTIONS.deep_freeze, consume: incomingElement === 'ice' ? ['wet'] : ['chill'] };
    }
    if ((incomingElement === 'fire' && hasWind) || (incomingElement === 'wind' && hasBurn)) {
      return { reaction: REACTIONS.fire_tornado, consume: incomingElement === 'fire' ? ['wind'] : ['burn'] };
    }
    if ((incomingElement === 'fire' && hasEarth) || (incomingElement === 'earth' && hasBurn)) {
      return { reaction: REACTIONS.magma_quake, consume: incomingElement === 'fire' ? ['earth'] : ['burn'] };
    }
    if (incomingElement !== 'void' && hasVoid) {
      return { reaction: REACTIONS.void_detonation, consume: ['voidMark'] };
    }
    if (incomingElement === 'void' && (hasBurn || hasCold || hasShock || hasPoison || hasWet)) {
      const toConsume = hasBurn ? ['burn'] : hasCold ? ['chill', 'freeze'] : hasShock ? ['shock'] : hasPoison ? ['poison'] : ['wet'];
      return { reaction: REACTIONS.void_detonation, consume: toConsume };
    }
    return null;
  }

  const EXAMPLE_SPELLS = [
    { toki: 'lupa pimeja la kiwen sewi', ru: 'чёрная дыра ➜ потом метеорит (2 шага)' },
    { toki: 'lete e jan jaki la wawa e ona', ru: 'заморозка ➜ молния (Сверхпроводник!)' },
    { toki: 'mi tawa e jan jaki li awen e mi', ru: 'толкнуть врагов + поставить щит себе' },
    { toki: 'akesi pi seli mute', ru: 'один дракон усиленного огня (группа pi)' },
    { toki: 'sike pi tawa ala', ru: 'замораживающий шар (группа pi + ala)' },
    { toki: 'tawa ala e ale', ru: 'заморозить всех врагов на арене' },
    { toki: 'utala e jan jaki kepeken palisa suno', ru: 'удар лучом света по врагу' },
    { toki: 'o seli e jan jaki e ma', ru: 'поджечь врагов + огненное поле' },
    { toki: 'tawa e jan jaki tawa mi', ru: 'притянуть врагов к себе' },
    { toki: 'sike seli en lete en wawa', ru: 'тройная стихия (Огонь + Лёд + Молния)' },
    { toki: 'len jasima pi moli ala', ru: 'зеркальный щит бессмертия' },
    { toki: 'tenpo lili la kiwen sewi', ru: 'быстрый метеор (контекст la)' },
    { toki: 'akesi seli nimi a; suli e nimi a; wawa e nimi a', ru: 'призвать дракона «a», увеличить и зарядить молнией' },
    { toki: 'sike seli; tawa ala e ni; tu e ni; tawa e ni', ru: 'шар ➜ заморозить ➜ раздвоить ➜ запустить в курсор' },
    { toki: 'sike seli; ni li pakala la lupa pimeja', ru: 'хук: при попадании шара открыть чёрную дыру' },
    { toki: 'tenpo tu wan la kiwen sewi', ru: 'цикл ×3: серия из 3 метеоритов' },
    { toki: 'poki lon la pakala e poki ale; ante la poki seli mute', ru: 'условие: взорвать мины если есть, иначе поставить новые' },
    { toki: 'nasin combo li lupa pimeja la kiwen sewi', ru: 'сохранить макрос «combo» (вызывать словом combo)' },
  ];

  Runecaster.Spells = {
    ELEMENTS,
    FORMS,
    TOKI_LEXICON,
    TOKI_WORDS,
    REACTIONS,
    COMPOUND_PHRASES,
    COMPOUND_LIST,
    EXAMPLE_SPELLS,
    USER_FUNCTIONS,
    defineFunction,
    clearUserFunctions,
    setUserFunctions,
    getGlyphSvg,
    suggestWords,
    parseTokiPona,
    compileSpell,
    checkReaction,
  };
})(window);
