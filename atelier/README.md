# REVARO Cars · Atelier

Самостоятельная версия интерактивного гаража. Основная страница каталога остаётся по адресу [revaro](https://celowww.github.io/revaro/).

- [Гараж](https://celowww.github.io/revaro/atelier/) и [ночной свет](https://celowww.github.io/revaro/atelier/?light=night)
- [Автотур](https://celowww.github.io/revaro/atelier/#tour) со звуком по нажатию
- [Запуск BMW](https://celowww.github.io/revaro/atelier/#m5/rear) и [запуск Porsche](https://celowww.github.io/revaro/atelier/#gt3/rear)
- [Салон 360°](https://celowww.github.io/revaro/atelier/#m5/panorama), [каталог](https://celowww.github.io/revaro/atelier/#catalog) и [сравнение](https://celowww.github.io/revaro/atelier/#compare)

## Локальный запуск

Из корня репозитория запустите `python3 -m http.server 8770 --bind 127.0.0.1` и перейдите на [локальную страницу](http://127.0.0.1:8770/atelier/). Для звука и панорам нужен HTTP. Сборка не требуется.

## Устройство

- `atelier.js` связывает ракурсы, жесты, ссылки и тур. Клавиши A/D переключают ракурсы, W открывает салон, S возвращает в гараж. E запускает двигатель или глушит его, N меняет освещение, L переключает фары, F скрывает интерфейс.
- `studio.js` показывает отдельные 4K-кадры и привязывает точки, свет и частицы пара к координатам автомобиля. Для режима 360° внутри салона используется отдельная панорама WebGL в `panorama.js`.
- `power.js` управляет запуском, петлёй холостого хода и остановкой через Web Audio. Воспроизведение начинается по действию пользователя. Происхождение записей и характер реконструкции указаны в [титрах](assets/sounds/CREDITS.txt).
- `collection.js` подключает существующую базу `../data/cars.js` по запросу. Ссылки на карточку, сравнение и ракурсы можно передавать другому человеку. Избранное остаётся в локальном хранилище браузера.

Сцены являются художественной визуализацией. Технические параметры автомобилей для гаража сверены по материалам [BMW M](https://www.bmw-m.com/en/all-models/overview-m-and-m-performance/bmw-m5-sedan/2024/bmw-m5-sedan.html) и [Porsche](https://newsroom.porsche.com/en_AU/2021/products/porsche-911-gt3-product-highlights-25719.html). Время разгона 911 GT3 относится к версии с PDK.
