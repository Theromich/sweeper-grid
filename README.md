# sweeper

Ищет утёкшие приватные ключи в открытом коде, проверяет балансы по RPC и автоматически
выводит найденное на кошельки-сборщики.

## Цепи
- Solana: `scan-sol` / `check-sol`
- EVM (Base, Arbitrum, Optimism, BSC, Avalanche, Fantom, Gnosis) + Tron: `scan-evm` / `check-evm`

## Локальный запуск
```
npm i
export COLLECTOR=<solana-адрес>
export COLLECTOR_EVM=0x<evm-адрес>
node run.js scan-sol && node run.js check-sol
node run.js scan-evm && node run.js check-evm
```
`DRY_RUN=1` — только показать, без отправки.

## GitHub Actions
Крон каждые 15 мин, состояние (data/) кэшируется между запусками.
Секреты репозитория: `COLLECTOR`, `COLLECTOR_EVM`, `COLLECTOR_TRON` (адреса-сборщики).
Опционально `RPC_URL` — свой Solana RPC.
