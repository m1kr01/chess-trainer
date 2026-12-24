# Форпост

Мобильный шахматный тренажёр: дебюты и эндшпили с идеями, планами, вариантами и ловушками.
Открыть: https://m1kr01.github.io/chess-trainer/

- Изучение линий на доске с пояснениями и тренировка по памяти.
- Повторение по расписанию.
- Доигрывание позиций против Stockfish.
- Работа без интернета после первого открытия. Прогресс хранится в браузере устройства.

## Устройство

`app/` содержит сайт без сборки: разметка, стили, модули JavaScript и материалы в `app/data`.
`tools/` содержит проверку материалов движком и таблицами эндшпиля, а также сборку списков.

```
node tools/validate.mjs app/data/openings/italian.json   # проверить файл
node tools/build-index.mjs && node tools/build-sw.mjs    # обновить список материалов и офлайн-версию
git subtree push --prefix app origin gh-pages            # выложить сайт
```

## Лицензии

Проект распространяется по GPLv3 (файл `LICENSE`). Использованы Stockfish.js 19 (GPLv3), Chessground (GPLv3+), chess.js (BSD-2-Clause).
Фигуры: Colin M.L. Burnett и Armando Hernandez Marroquin (GPLv2+), набор Staunty автора sadsnake1 (CC BY-NC-SA 4.0, только некоммерческое использование).
