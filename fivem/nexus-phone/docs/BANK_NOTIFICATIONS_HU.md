# Nexus Phone – automatikus banki értesítések

A Nexus Phone központi banki értesítési rétege a játékos pénzmozgásait figyeli, majd értesítést küld a **Bank** alkalmazásba és frissíti annak adatait.

## Automatikusan kezelt esetek

- fizetés / paycheck / salary / payroll / wage
- bejövő és kimenő átutalás
- vásárlás / kártyás fizetés
- számla
- bírság
- adó
- visszatérítés
- borravaló
- ajándék
- jármű- és ingatlantranzakciók, ha a külső resource értelmes `reason` értéket ad
- adminisztrátori pénzmódosítás
- ismeretlen külső banki egyenlegváltozás fallback figyeléssel

Qbox/QBCore alatt a rendszer a `QBCore:Server:OnMoneyChange` eseményt figyeli, így azok a resource-ok, amelyek a framework normál pénzkezelését használják, külön Nexus integráció nélkül is értesítést adnak.

## Config

`config/config.lua`:

```lua
Config.Banking.Notifications = {
    Enabled = true,
    Bank = true,
    Cash = false,
    Crypto = false,
    MinimumAmount = 1,
    DedupeMs = 900,
    Persist = true,
    HistoryLimit = 50,
    RefreshBankApp = true,
    ShowBalance = true,
    TreatUnknownBankIncomeAsSalary = true,
    NotifySetOperations = true,
    FallbackPoll = {
        Enabled = true,
        Interval = 2500,
    },
}
```

`Cash = true` esetén készpénzváltozásról is érkezhet értesítés. Nagy játékosszámú szerveren, ha minden használt bankresource biztosan eseményt ad, a `FallbackPoll.Enabled` kikapcsolható.

A Qbox gyári `sendPaycheck` függvénye nem ad külön tranzakciós okot, ezért `unknown` reasonnel érkezik. A `TreatUnknownBankIncomeAsSalary = true` ezt a bejövő banki jóváírást fizetésként jeleníti meg; egyedi core esetén kikapcsolható.

## Külső resource integráció

Ha egy saját bank/fizetés resource nem Qbox/QBCore pénzfüggvényt használ, de pontos értesítést szeretnél, szerveroldalról hívd:

```lua
exports['nexus-phone']:NotifyMoneyChange(source, 'bank', 1850, 'add', 'paycheck')
```

Példák:

```lua
-- Fizetés
exports['nexus-phone']:NotifyMoneyChange(source, 'bank', 1850, 'add', 'paycheck')

-- Bírság
exports['nexus-phone']:NotifyMoneyChange(source, 'bank', 500, 'remove', 'police fine')

-- Visszatérítés
exports['nexus-phone']:NotifyMoneyChange(source, 'bank', 120, 'add', 'refund')
```

`operation`: `add`, `remove` vagy `set`.

**Ne hívd meg ezt az exportot is**, ha ugyanaz a tranzakció már normál Qbox/QBCore `AddMoney` / `RemoveMoney` útvonalon történik; azt a Nexus automatikusan észleli.

## Telefonprofil és SeparatePhones

- `Config.SeparatePhones = true`: az értesítés az aktív, illetve ha a telefon zárva van, a játékos utoljára használt/megtalált fizikai telefonprofiljára kerül.
- `Config.SeparatePhones = false`: a karakter közös telefonprofiljára kerül.
- Ha `Config.RequireItem = true` és a játékosnak nincs telefonja, a rendszer nem készít „láthatatlan” telefonprofilt csak az értesítés miatt.

A Bank alkalmazás értesítései a telefonprofilban megmaradnak, és a Bank app badge számlálója is frissül. Az alkalmazás Beállításokban letiltott banki értesítéseit a szerveroldali rendszer is tiszteletben tartja.

## Build

A React értesítés-kezelés módosításai miatt kiadás előtt futtasd a projekt gyökerében:

```bat
BUILD_FIVEM.bat
```

vagy:

```bash
npm install
npm run lint
npm run build:fivem
```
