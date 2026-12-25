// Русские названия дебютов chess.com: [начало английского названия, название, материал тренажёра за белых, за чёрных]
const T = `Sicilian-Defense-Alapin|Сицилианская, вариант Алапина|alapin|
Sicilian-Defense-Najdorf|Сицилианская, вариант Найдорфа||najdorf
Sicilian-Defense-Open-Dragon|Сицилианская, вариант дракона||dragon
Sicilian-Defense-Dragon|Сицилианская, вариант дракона||dragon
Sicilian-Defense-Closed|Закрытая сицилианская||
Closed-Sicilian|Закрытая сицилианская||
Sicilian-Defense|Сицилианская защита|alapin|najdorf
Italian-Game|Итальянская партия|italian|
Giuoco-Piano|Итальянская партия|italian|
Evans-Gambit|Гамбит Эванса|italian|
Two-Knights-Defense|Защита двух коней|italian|
Ruy-Lopez|Испанская партия|ruy-lopez|
Scotch|Шотландская партия|scotch|
Four-Knights-Game|Дебют четырёх коней||
Three-Knights|Дебют трёх коней||
Ponziani|Дебют Понциани||
Petrovs-Defense|Русская партия||
Petroffs-Defense|Русская партия||
Russian-Game|Русская партия||
Philidor|Защита Филидора||
Vienna|Венская партия|vienna|
Bishops-Opening|Дебют слона|vienna|
Kings-Gambit|Королевский гамбит||
Danish-Gambit|Северный гамбит||
Center-Game|Центральный дебют||
Latvian-Gambit|Латышский гамбит||
Elephant-Gambit|Слоновый гамбит||
Damiano|Защита Дамиано||
Kings-Pawn-Opening-Wayward-Queen|Ранний выход ферзя||
Kings-Pawn-Opening-Napoleon|Ранний выход ферзя||
Kings-Pawn|Открытый дебют (1.e4 e5)||
Caro-Kann|Защита Каро-Канн||caro-kann
French|Французская защита||french
Scandinavian|Скандинавская защита||scandinavian
Pirc|Защита Пирца — Уфимцева||pirc
Modern-Defense|Современная защита||pirc
Czech-Defense|Чешская защита||pirc
Alekhine|Защита Алехина||
Nimzowitsch-Defense|Защита Нимцовича (1...Кc6)||
Owens-Defense|Защита Оуэна (1...b6)||
St-George|Защита святого Георгия||
Borg-Defense|Защита Борга (1...g5)||
London-System|Лондонская система|london|
Queens-Pawn-Opening-Accelerated-London|Лондонская система|london|
Queens-Pawn-Opening-London|Лондонская система|london|
Indian-Game-London|Лондонская система|london|
East-Indian-Defense-London|Лондонская система|london|
Colle|Система Колле||
Queens-Pawn-Opening-Colle|Система Колле||
Queens-Pawn-Opening-Zukertort|Дебют Цукерторта||
Stonewall|Стоунволл||
Trompowsky|Атака Тромповского||
Torre|Атака Торре||
Blackmar|Гамбит Блэкмара — Димера||
Richter-Veresov|Дебют Вересова||
Chigorin|Защита Чигорина|queens-gambit|
Catalan|Каталонское начало|catalan|
Queens-Gambit-Accepted|Принятый ферзевый гамбит|queens-gambit|
Queens-Gambit-Declined|Отказанный ферзевый гамбит|queens-gambit|qgd
Queens-Gambit|Ферзевый гамбит|queens-gambit|qgd
Semi-Slav|Полуславянская защита|queens-gambit|slav
Slav|Славянская защита|queens-gambit|slav
Tarrasch|Защита Тарраша|queens-gambit|
Albin|Контргамбит Альбина|queens-gambit|
Kings-Indian-Attack|Староиндийское начало||
Kings-Indian|Староиндийская защита||kings-indian
Grunfeld|Защита Грюнфельда||grunfeld
Nimzo-Indian|Защита Нимцовича||nimzo-indian
Queens-Indian|Новоиндийская защита||
Bogo-Indian|Защита Боголюбова||
Benko|Волжский гамбит||
Benoni|Защита Бенони||
Old-Benoni|Защита Бенони||
Modern-Benoni|Современный Бенони||
Budapest|Будапештский гамбит||
Dutch|Голландская защита||
Englund|Гамбит Энглунда||
Old-Indian|Староиндийская защита, старый вариант||kings-indian
Indian-Game|Индийская защита||
East-Indian|Индийская защита||
Queens-Pawn|Ферзевая пешка (1.d4)|london|
English-Opening|Английское начало|english|
Reti|Дебют Рети||
Zukertort|Дебют Рети||
Birds|Дебют Бёрда||
Bird|Дебют Бёрда||
Nimzowitsch-Larsen|Дебют Ларсена||
Polish|Дебют Сокольского||
Grob|Дебют Гроба||
Van-t-Kruijs|Начало 1.e3||
Van-Geet|Начало 1.Кc3||
Mieses|Начало 1.d3||
Saragossa|Начало 1.c3||
Clemenz|Начало 1.h3||
Anderssen|Начало 1.a3||
Barnes|Начало 1.f3||
Kings-Fianchetto|Королевское фианкетто||
Ware|Начало 1.a4||
Undefined|Без названия||`.split('\n').map(l => l.split('|'));
const memo = {};
export function openingName(slug) { // {name, white, black}
  if (!slug) return { name: 'Без названия' };
  return memo[slug] ||= (() => { const r = T.filter(t => slug.startsWith(t[0])).sort((a, b) => b[0].length - a[0].length)[0]; return r ? { name: r[1], white: r[2], black: r[3] } : { name: slug.replace(/-\d.*$/, '').split('-').slice(0, 3).join(' ') }; })();
}
