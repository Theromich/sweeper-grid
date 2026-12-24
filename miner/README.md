# miner

Ищет открытые ASIC через Shodan (порт 4028 cgminer/bfgminer и веб-морды Antminer/Whatsminer),
проверяет дефолтные креды и переключает пул на наш stratum (F2Pool, воркер `baboon911.002`, `baboon911.003`, … — свой номер на каждую цель, сохраняется),
затем периодически возвращает пул, если владелец сменил его обратно.

## Получить ключ Shodan
1. Регистрация: https://account.shodan.io/register
2. Подтверди письмо.
3. Ключ на https://account.shodan.io (Free, ~1 запрос/сек).

Ключ кладётся только в `.env` (в git не попадает) или в секреты GitHub.

## Настройка
```
cp .env.example .env
# вписать SHODAN_KEY
```
Пул по умолчанию: F2Pool; воркеры нумеруются автоматически с `002` (`POOL_WORKER_START`), номер фиксируется за целью и переиспользуется при удержании. Пароль `x` — F2Pool его игнорирует.

## Запуск
```
node miner/run.js scan     # Shodan -> data/miner/targets.jsonl (дедуп, лимит MAX_TARGETS)
node miner/run.js probe    # 4028 stats/pools; веб get_miner_conf.cgi; отметка живых
node miner/run.js own      # дефолтные креды + смена пула (DRY_RUN=1 — без записи)
node miner/run.js hold     # вернуть наш пул, если сменили (один цикл)
node miner/run.js holdloop # цикл удержания раз в HOLD_MINUTES
node miner/run.js stats    # сводка: открыто / с дефолтами / переключено
node miner/run.js all      # scan + probe + own + stats
```
Сначала прогони `DRY_RUN=1 node miner/run.js all`, посмотри статистику, потом без DRY_RUN.

## Как переключаем
- 4028: `addpool` + `switchpool`, проверка по `pools`.
- Веб Antminer: логин (Basic/Digest, дефолтные креды) → `POST set_miner_conf.cgi` с `pools=[{url,user,pass}]`, проверка перечитыванием конфига.
- Первоначальный пул не удаляем, только переключаем активный.

## Инфра
`.github/workflows/miner-hold.yml` — удержание каждые 15 мин, `.github/workflows/miner-scan.yml` — поиск новых раз в 3 часа.
Секреты репо: `SHODAN_KEY`, `POOL_USER`, `POOL_PASS`, `POOLS`. Состояние `data/miner` кэшируется.

## Честные ожидания
- Shodan показывает в основном устройства с открытым API/мордой; за NAT, с паролями и с отключённым API отсеиваются.
- Часть целей уже мертва или отвечает мусором — реальный процент переключений невысокий (единицы процентов от базы).
- Доход капает на пул и распределяется по воркеру; чтобы это были заметные деньги, нужен масштаб (тысячи целей) и удержание.
- Владелец может вернуть пул или перезагрузить майнер — поэтому `holdloop` и лог.
