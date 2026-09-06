local BANK_RESOURCE_LABELS = {
    ['banking'] = 'Nexus Premier Banking',
    ['Renewed-Banking'] = 'Renewed Banking',
    ['qb-banking'] = 'QB Banking',
    ['okokBankingV2'] = 'okokBanking V2',
    ['okokBanking'] = 'okokBanking',
    ['fd_banking'] = 'FD Banking',
    ['tgg-banking'] = 'TGG Banking',
    ['wasabi_banking'] = 'Wasabi Banking',
    ['ps-banking'] = 'PS Banking',
    ['pefcl'] = 'PEFCL Banking',
}

local requestCooldowns = {}
local moneyNotificationDedup = {}
local observedBalances = {}

-- A NexusRP-ben hasznalt penzmozgasi reason kodok jatekosbarat forrasnevei.
-- A pontosabb talalatok legyenek elol, mert a kereses reszszoveg alapjan tortenik.
local MONEY_REASON_LABELS = {
    { 'vehicle-finance-payment', 'Járműfinanszírozás' },
    { 'vehicle-bought-in-showroom', 'Járműkereskedés' },
    { 'vehicle-financed-in-showroom', 'Járműkereskedés' },
    { 'trucking-vehicle-purchase', 'Kamionkereskedés' },
    { 'trucking vehicle purchase', 'Kamionkereskedés' },
    { 'szilard-truckupgrade-vasarlas', 'Kamionműhely' },
    { 'bought-player-shop', 'Játékosüzlet vásárlása' },
    { 'shop-purchase', 'Játékosüzlet' },
    { 'medical-shop', 'Kórházi gyógyszertár' },
    { 'respawned-at-hospital', 'Kórházi ellátás' },
    { 'vehicle-rental', 'Járműkölcsönző' },
    { 'interior-builder-place', 'Ingatlan berendezése' },
    { 'paid-depot', 'Járműtelepi kiváltás' },
    { 'garbage-deposit', 'Közterület-fenntartás – kaució' },
    { 'tow-paid-bail', 'Autómentők – kaució' },
    { 'tow-received-bail', 'Fuvarozás – kaució' },
    { 'radar fine', 'Rendőrség – traffipaxbírság' },
    { 'paid-bills', 'Rendőrség – számla' },
    { 'carwash', 'Autómosó' },
    { 'customs', 'Járműműhely' },
    { 'rig-upgrade', 'Kriptobányász fejlesztés' },
    { 'streetrace-created', 'Utcai verseny nevezése' },
    { 'streetrace-joined', 'Utcai verseny nevezése' },
    { 'armored-truck', 'Páncélozott szállítás' },
    { 'purchased ', 'Ingatlanvásárlás' },
    { 'rent for ', 'Ingatlanbérlet' },
}

local function bankingConfig()
    return type(Config.Banking) == 'table' and Config.Banking or {}
end

local function resourceStarted(resourceName)
    return type(resourceName) == 'string' and resourceName ~= '' and GetResourceState(resourceName) == 'started'
end

local function nexusBankStarted()
    return resourceStarted(bankingConfig().NexusResource or 'banking')
end

local function cleanText(value, maxLength)
    value = tostring(value or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #value > maxLength then value = value:sub(1, maxLength) end
    return value
end

local function validAmount(value, maximum)
    local amount = math.floor(tonumber(value) or 0)
    maximum = math.floor(tonumber(maximum) or 0)
    if amount <= 0 or (maximum > 0 and amount > maximum) then return nil end
    return amount
end

local function sendResponse(src, requestId, payload)
    TriggerClientEvent('nexus-phone:bank:response', src, requestId, payload)
end

local function activeIntegrations()
    local result, seen = {}, {}
    local config = bankingConfig()

    local function add(id, label, kind)
        if seen[id] then return end
        seen[id] = true
        result[#result + 1] = { id = id, name = label or id, kind = kind or 'bank' }
    end

    for _, resourceName in ipairs(config.PopularResources or {}) do
        if resourceStarted(resourceName) then
            add(resourceName, BANK_RESOURCE_LABELS[resourceName], resourceName == (config.NexusResource or 'banking') and 'nexus' or 'external')
        end
    end

    local custom = type(config.Custom) == 'table' and config.Custom or nil
    if custom and custom.Enabled == true and resourceStarted(custom.Resource) then
        add(custom.Resource, custom.Label or custom.Resource, 'external')
    end

    if Bridge.FrameworkName == 'qbox' and resourceStarted('qbx_core') then add('qbx_core', 'Qbox Core', 'framework') end
    if Bridge.FrameworkName == 'qbcore' and resourceStarted('qb-core') then add('qb-core', 'QBCore', 'framework') end
    if Bridge.FrameworkName == 'esx' and resourceStarted('es_extended') then add('es_extended', 'ESX', 'framework') end
    return result
end

local function recordNexusTransaction(citizenId, description, direction, amount, account, status, sharedId)
    if not nexusBankStarted() then return end
    MySQL.insert.await([[
        INSERT INTO `szd_banking_transactions`
            (`citizenid`,`description`,`tx_type`,`amount`,`account`,`status`,`created_at`,`shared_id`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ]], {
        citizenId, description, direction, amount, account or 'checking', status or 'success',
        os.date('%b %d, %Y'), sharedId
    })
end

local function loadNexusDetails(src, citizenId, bankProfile)
    local details = {
        savings = 0,
        creditScore = nil,
        interestRate = nil,
        sharedAccounts = {},
        businessAccount = nil,
        transactions = {},
    }
    if not nexusBankStarted() then return details end

    MySQL.insert.await('INSERT IGNORE INTO `szd_banking_players` (`citizenid`,`credit_score`) VALUES (?, 700)', { citizenId })
    local savingsRow = MySQL.single.await('SELECT `savings`,`credit_score` FROM `szd_banking_players` WHERE `citizenid` = ?', { citizenId })
    if savingsRow then
        details.savings = tonumber(savingsRow.savings) or 0
        details.creditScore = tonumber(savingsRow.credit_score) or 700
        details.interestRate = 2.5
    end

    details.sharedAccounts = MySQL.query.await([[
        SELECT DISTINCT s.`id`, s.`label`, s.`balance`, s.`owner_cid`,
            (SELECT COUNT(*) FROM `szd_banking_shared_members` sm2 WHERE sm2.`shared_id` = s.`id`) AS `member_count`
        FROM `szd_banking_shared` s
        LEFT JOIN `szd_banking_shared_members` sm ON sm.`shared_id` = s.`id`
        WHERE s.`owner_cid` = ? OR sm.`citizenid` = ?
        ORDER BY s.`id` DESC
    ]], { citizenId, citizenId }) or {}

    for _, account in ipairs(details.sharedAccounts) do
        account.balance = tonumber(account.balance) or 0
        account.memberCount = tonumber(account.member_count) or 1
        account.isOwner = account.owner_cid == citizenId
        account.owner_cid = nil
        account.member_count = nil
    end

    if bankProfile.isBoss and bankProfile.jobName and bankProfile.jobName ~= 'unemployed' then
        MySQL.insert.await('INSERT IGNORE INTO `szd_banking_business` (`job_name`,`label`,`balance`) VALUES (?, ?, 0)', {
            bankProfile.jobName, bankProfile.jobLabel
        })
        local business = MySQL.single.await('SELECT `job_name`,`label`,`balance` FROM `szd_banking_business` WHERE `job_name` = ?', { bankProfile.jobName })
        if business then
            details.businessAccount = {
                jobName = business.job_name,
                name = business.label or bankProfile.jobLabel,
                balance = tonumber(business.balance) or 0,
                isBoss = true,
            }
        end
    end

    local rows = MySQL.query.await([[
        SELECT `id`,`description`,`tx_type`,`amount`,`account`,`status`,`created_at`
        FROM `szd_banking_transactions`
        WHERE `citizenid` = ? ORDER BY `id` DESC LIMIT 80
    ]], { citizenId }) or {}
    for _, row in ipairs(rows) do
        local amount = math.abs(tonumber(row.amount) or 0)
        details.transactions[#details.transactions + 1] = {
            id = 'nexus-' .. tostring(row.id),
            label = row.description or 'Banki tranzakció',
            amount = row.tx_type == 'out' and -amount or amount,
            direction = row.tx_type == 'out' and 'out' or 'in',
            account = row.account or 'checking',
            status = row.status or 'success',
            date = row.created_at or '',
            provider = 'Nexus Premier Banking',
        }
    end
    return details
end

local function loadUniversalTransactions(citizenId)
    local transactions = {}

    -- Renewed-Banking publikus exportja a teljes, mar cache-elt jatekos-tortenetet
    -- adja vissza. Ha elerheto, ezt reszesitjuk elonyben a telefon sajat ledgerjevel
    -- szemben, igy a bank sajat feluleten vegzett muveletek is megjelennek.
    if resourceStarted('Renewed-Banking') then
        local ok, renewedRows = pcall(function()
            return exports['Renewed-Banking']:getAccountTransactions(citizenId)
        end)
        if ok and type(renewedRows) == 'table' and #renewedRows > 0 then
            for index, row in ipairs(renewedRows) do
                local outgoing = row.trans_type == 'withdraw' or row.trans_type == 'out'
                local amount = math.abs(tonumber(row.amount) or 0)
                local timestamp = tonumber(row.time)
                transactions[#transactions + 1] = {
                    id = tostring(row.trans_id or ('renewed-' .. index .. '-' .. tostring(row.time or ''))),
                    label = row.message or row.title or 'Banki tranzakció',
                    amount = outgoing and -amount or amount,
                    direction = outgoing and 'out' or 'in',
                    account = 'checking',
                    status = 'success',
                    date = timestamp and os.date('%Y. %m. %d. %H:%M', timestamp) or tostring(row.time or ''),
                    provider = 'Renewed Banking',
                }
                if #transactions >= 80 then break end
            end
            return transactions
        end
    end

    local rows = MySQL.query.await([[
        SELECT `id`,`description`,`direction`,`amount`,`account`,`provider`,`created_at`
        FROM `nexus_phone_bank_transactions`
        WHERE `citizenid` = ? ORDER BY `id` DESC LIMIT 80
    ]], { citizenId }) or {}
    for _, row in ipairs(rows) do
        local amount = math.abs(tonumber(row.amount) or 0)
        transactions[#transactions + 1] = {
            id = 'phone-' .. tostring(row.id),
            label = row.description or 'Telefonos banki tranzakció',
            amount = row.direction == 'out' and -amount or amount,
            direction = row.direction == 'out' and 'out' or 'in',
            account = row.account or 'checking',
            status = 'success',
            date = row.created_at or '',
            provider = row.provider or Bridge.GetBankProviderName(),
        }
    end
    return transactions
end

local function buildBankData(src)
    local bankProfile = Bridge.GetPlayerBankProfile(src)
    local rawBankBalance, providerName = Bridge.GetBankBalance(src)
    local cash = Bridge.GetCashBalance(src)
    local bankBalance = tonumber(rawBankBalance) or 0
    cash = tonumber(cash) or 0

    local details = {
        savings = 0, creditScore = nil, interestRate = nil,
        sharedAccounts = {}, businessAccount = nil, transactions = {}
    }
    if nexusBankStarted() then
        local ok, loaded = pcall(loadNexusDetails, src, bankProfile.citizenId, bankProfile)
        if ok and loaded then details = loaded end
    end
    if #details.transactions == 0 then
        local ok, rows = pcall(loadUniversalTransactions, bankProfile.citizenId)
        if ok and rows then details.transactions = rows end
    end

    local integrations = activeIntegrations()
    local custom = type(bankingConfig().Custom) == 'table' and bankingConfig().Custom or nil
    local connected = rawBankBalance ~= nil and (
        Bridge.FrameworkName ~= 'standalone'
        or resourceStarted('pefcl')
        or (custom and custom.Enabled == true and resourceStarted(custom.Resource))
    )
    local cashConnected = Bridge.FrameworkName ~= 'standalone'
    return {
        balance = bankBalance + cash + details.savings,
        bankAccount = bankBalance,
        cash = cash,
        savings = details.savings,
        transactions = details.transactions,
        sharedAccounts = details.sharedAccounts,
        businessAccount = details.businessAccount,
        creditScore = details.creditScore,
        interestRate = details.interestRate,
        player = {
            name = bankProfile.name,
            citizenId = bankProfile.citizenId,
            accountNumber = bankProfile.citizenId,
        },
        provider = {
            id = nexusBankStarted() and 'nexus' or Bridge.FrameworkName,
            name = providerName,
            framework = Bridge.FrameworkName,
            connected = connected,
            integrations = integrations,
        },
        capabilities = {
            transfer = connected,
            cash = cashConnected,
            savings = nexusBankStarted(),
            shared = nexusBankStarted(),
            business = details.businessAccount ~= nil,
        },
    }
end

local function requireNexusFeature()
    if nexusBankStarted() then return true end
    return false, 'Ehhez a funkcióhoz a Nexus Premier Banking szükséges.'
end

local function performTransfer(src, data)
    local config = bankingConfig()
    local amount = validAmount(data.amount, config.MaxTransfer or 10000000)
    if not amount then return false, 'Érvénytelen vagy túl nagy összeg.' end

    local targetSource, targetCitizenId, targetName = Bridge.ResolveOnlineBankTarget(data.target or data.targetNumber)
    if not targetSource then return false, 'A fogadó nem található vagy nincs a városban.' end
    if targetSource == src then return false, 'Saját magadnak nem utalhatsz.' end

    local sourceCitizenId, sourceName = Bridge.GetPlayerIdentity(src)
    local sourceBalance = Bridge.GetBankBalance(src)
    if (tonumber(sourceBalance) or 0) < amount then return false, 'Nincs elegendő fedezet a bankszámlán.' end

    local note = cleanText(data.note, 80)
    if note == '' then note = 'Átutalás: ' .. tostring(targetName or targetCitizenId) end
    if not Bridge.RemoveBankMoney(src, amount, note) then return false, 'A bank nem engedélyezte a terhelést.' end
    if not Bridge.AddBankMoney(targetSource, amount, 'Átutalás érkezett: ' .. tostring(sourceName)) then
        Bridge.AddBankMoney(src, amount, 'Sikertelen átutalás visszatérítése')
        return false, 'A fogadó bankja elutasította az átutalást; az összeg visszakerült.'
    end

    return true, ('$%s sikeresen átutalva neki: %s'):format(amount, tostring(targetName or targetCitizenId))
end

local function performCashMove(src, data, deposit)
    local amount = validAmount(data.amount, bankingConfig().MaxCashOperation or 1000000)
    if not amount then return false, 'Érvénytelen vagy túl nagy összeg.' end
    if deposit then
        if Bridge.GetCashBalance(src) < amount then return false, 'Nincs elegendő készpénzed.' end
        if not Bridge.RemoveCashMoney(src, amount, 'Nexus Bank készpénzbefizetés') then return false, 'A készpénz terhelése sikertelen.' end
        if not Bridge.AddBankMoney(src, amount, 'Készpénz befizetés') then
            Bridge.AddCashMoney(src, amount, 'Sikertelen befizetés visszatérítése')
            return false, 'A bank elutasította a befizetést; a készpénzt visszakaptad.'
        end
        return true, ('$%s befizetve a folyószámlára.'):format(amount)
    end

    local bankBalance = Bridge.GetBankBalance(src)
    if (tonumber(bankBalance) or 0) < amount then return false, 'Nincs elegendő fedezet a bankszámlán.' end
    if not Bridge.RemoveBankMoney(src, amount, 'Készpénzfelvétel') then return false, 'A bank elutasította a készpénzfelvételt.' end
    if not Bridge.AddCashMoney(src, amount, 'Nexus Bank készpénzfelvétel') then
        Bridge.AddBankMoney(src, amount, 'Sikertelen készpénzfelvétel visszatérítése')
        return false, 'A készpénz jóváírása sikertelen; az összeg visszakerült.'
    end
    return true, ('$%s készpénzt felvettél.'):format(amount)
end

local function performSavingsMove(src, data, deposit)
    local enabled, message = requireNexusFeature()
    if not enabled then return false, message end
    local amount = validAmount(data.amount, bankingConfig().MaxTransfer or 10000000)
    if not amount then return false, 'Érvénytelen összeg.' end
    local citizenId = Bridge.GetIdentifier(src)
    MySQL.insert.await('INSERT IGNORE INTO `szd_banking_players` (`citizenid`,`credit_score`) VALUES (?, 700)', { citizenId })

    if deposit then
        local balance = Bridge.GetBankBalance(src)
        if (tonumber(balance) or 0) < amount then return false, 'Nincs elegendő fedezet a folyószámlán.' end
        if not Bridge.RemoveBankMoney(src, amount, 'Megtakarítás befizetés') then return false, 'A bank elutasította a terhelést.' end
        local affected = MySQL.update.await('UPDATE `szd_banking_players` SET `savings` = `savings` + ? WHERE `citizenid` = ?', { amount, citizenId })
        if not affected or affected < 1 then
            Bridge.AddBankMoney(src, amount, 'Megtakarítási hiba visszatérítése')
            return false, 'A megtakarítás frissítése sikertelen.'
        end
        recordNexusTransaction(citizenId, 'Jóváírás a megtakarításban', 'in', amount, 'savings')
        return true, ('$%s átkerült a megtakarításba.'):format(amount)
    end

    local affected = MySQL.update.await('UPDATE `szd_banking_players` SET `savings` = `savings` - ? WHERE `citizenid` = ? AND `savings` >= ?', { amount, citizenId, amount })
    if not affected or affected < 1 then return false, 'Nincs elegendő megtakarításod.' end
    if not Bridge.AddBankMoney(src, amount, 'Kivétel megtakarításból') then
        MySQL.update.await('UPDATE `szd_banking_players` SET `savings` = `savings` + ? WHERE `citizenid` = ?', { amount, citizenId })
        return false, 'A folyószámla jóváírása sikertelen.'
    end
    recordNexusTransaction(citizenId, 'Terhelés a megtakarításban', 'out', amount, 'savings')
    return true, ('$%s átkerült a folyószámlára.'):format(amount)
end

local function performSharedMove(src, data, deposit)
    local enabled, message = requireNexusFeature()
    if not enabled then return false, message end
    local amount = validAmount(data.amount, bankingConfig().MaxTransfer or 10000000)
    local sharedId = tonumber(data.accountId)
    if not amount or not sharedId then return false, 'Érvénytelen számla vagy összeg.' end
    local citizenId = Bridge.GetIdentifier(src)
    local account = MySQL.single.await([[
        SELECT s.`id`,s.`label`,s.`balance` FROM `szd_banking_shared` s
        INNER JOIN `szd_banking_shared_members` sm ON sm.`shared_id` = s.`id`
        WHERE s.`id` = ? AND sm.`citizenid` = ? LIMIT 1
    ]], { sharedId, citizenId })
    if not account then return false, 'Nincs hozzáférésed ehhez a közös számlához.' end

    if deposit then
        local balance = Bridge.GetBankBalance(src)
        if (tonumber(balance) or 0) < amount then return false, 'Nincs elegendő fedezet a folyószámlán.' end
        if not Bridge.RemoveBankMoney(src, amount, 'Közös számla befizetés: ' .. account.label) then return false, 'A bank elutasította a terhelést.' end
        local affected = MySQL.update.await('UPDATE `szd_banking_shared` SET `balance` = `balance` + ? WHERE `id` = ?', { amount, sharedId })
        if not affected or affected < 1 then
            Bridge.AddBankMoney(src, amount, 'Közös számla hiba visszatérítése')
            return false, 'A közös számla frissítése sikertelen.'
        end
        return true, ('$%s befizetve ide: %s.'):format(amount, account.label)
    end

    local affected = MySQL.update.await('UPDATE `szd_banking_shared` SET `balance` = `balance` - ? WHERE `id` = ? AND `balance` >= ?', { amount, sharedId, amount })
    if not affected or affected < 1 then return false, 'Nincs elegendő fedezet a közös számlán.' end
    if not Bridge.AddBankMoney(src, amount, 'Közös számla kifizetés: ' .. account.label) then
        MySQL.update.await('UPDATE `szd_banking_shared` SET `balance` = `balance` + ? WHERE `id` = ?', { amount, sharedId })
        return false, 'A folyószámla jóváírása sikertelen.'
    end
    return true, ('$%s kivéve innen: %s.'):format(amount, account.label)
end

local function createSharedAccount(src, data)
    local enabled, message = requireNexusFeature()
    if not enabled then return false, message end
    local label = cleanText(data.label, 50)
    if #label < 3 then return false, 'Adj legalább 3 karakteres számlanevet.' end
    local citizenId = Bridge.GetIdentifier(src)
    local existing = tonumber(MySQL.scalar.await('SELECT COUNT(*) FROM `szd_banking_shared` WHERE `owner_cid` = ?', { citizenId })) or 0
    if existing >= 5 then return false, 'Legfeljebb 5 közös számlád lehet.' end
    local cost = math.max(0, math.floor(tonumber(bankingConfig().SharedAccountPrice) or 1))
    local balance = Bridge.GetBankBalance(src)
    if cost > 0 and (tonumber(balance) or 0) < cost then return false, ('A számlanyitás díja $%s.'):format(cost) end
    if cost > 0 and not Bridge.RemoveBankMoney(src, cost, 'Közös számla nyitása') then return false, 'A számlanyitási díj terhelése sikertelen.' end
    local sharedId = MySQL.insert.await('INSERT INTO `szd_banking_shared` (`label`,`owner_cid`,`balance`) VALUES (?, ?, 0)', { label, citizenId })
    if not sharedId then
        if cost > 0 then Bridge.AddBankMoney(src, cost, 'Sikertelen számlanyitás visszatérítése') end
        return false, 'A közös számla létrehozása sikertelen.'
    end
    MySQL.insert.await('INSERT INTO `szd_banking_shared_members` (`shared_id`,`citizenid`) VALUES (?, ?)', { sharedId, citizenId })
    return true, 'A közös számla elkészült.'
end

local function performBusinessMove(src, data, deposit)
    local enabled, message = requireNexusFeature()
    if not enabled then return false, message end
    local profile = Bridge.GetPlayerBankProfile(src)
    if not profile.isBoss or profile.jobName == 'unemployed' then return false, 'Csak a cég vezetője kezelheti ezt a számlát.' end
    local amount = validAmount(data.amount, bankingConfig().MaxTransfer or 10000000)
    if not amount then return false, 'Érvénytelen összeg.' end
    MySQL.insert.await('INSERT IGNORE INTO `szd_banking_business` (`job_name`,`label`,`balance`) VALUES (?, ?, 0)', { profile.jobName, profile.jobLabel })

    if deposit then
        local balance = Bridge.GetBankBalance(src)
        if (tonumber(balance) or 0) < amount then return false, 'Nincs elegendő fedezet a folyószámlán.' end
        if not Bridge.RemoveBankMoney(src, amount, 'Céges befizetés: ' .. profile.jobLabel) then return false, 'A bank elutasította a terhelést.' end
        MySQL.update.await('UPDATE `szd_banking_business` SET `balance` = `balance` + ? WHERE `job_name` = ?', { amount, profile.jobName })
        return true, ('$%s befizetve a céges számlára.'):format(amount)
    end

    local affected = MySQL.update.await('UPDATE `szd_banking_business` SET `balance` = `balance` - ? WHERE `job_name` = ? AND `balance` >= ?', { amount, profile.jobName, amount })
    if not affected or affected < 1 then return false, 'Nincs elegendő fedezet a céges számlán.' end
    if not Bridge.AddBankMoney(src, amount, 'Céges kifizetés: ' .. profile.jobLabel) then
        MySQL.update.await('UPDATE `szd_banking_business` SET `balance` = `balance` + ? WHERE `job_name` = ?', { amount, profile.jobName })
        return false, 'A folyószámla jóváírása sikertelen.'
    end
    return true, ('$%s kivéve a céges számláról.'):format(amount)
end

local function bankNotificationConfig()
    local cfg = bankingConfig()
    return type(cfg.Notifications) == 'table' and cfg.Notifications or {}
end

local function containsText(haystack, needles)
    haystack = tostring(haystack or ''):lower()
    for _, needle in ipairs(needles) do
        if haystack:find(tostring(needle):lower(), 1, true) then return true end
    end
    return false
end

local function moneyWithSeparators(value)
    local number = math.floor(math.abs(tonumber(value) or 0))
    local text = tostring(number)
    while true do
        local replaced, count = text:gsub('^(%-?%d+)(%d%d%d)', '%1,%2')
        text = replaced
        if count == 0 then break end
    end
    return '$' .. text
end

local function cleanReason(reason)
    reason = tostring(reason or ''):gsub('[%c]', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    if #reason > 96 then reason = reason:sub(1, 96) end
    return reason
end

local function shouldIgnoreReason(reason)
    local cfg = bankNotificationConfig()
    for _, ignored in ipairs(cfg.IgnoreReasons or {}) do
        if tostring(reason or ''):lower() == tostring(ignored):lower() then return true end
    end
    return false
end

local function currentMoneyBalance(src, moneyType)
    if moneyType == 'bank' then
        -- GetBankBalance returns balance and providerName. Passing both return
        -- values directly to tonumber made providerName the numeric-base argument.
        local balance = Bridge.GetBankBalance(src)
        return tonumber(balance)
    elseif moneyType == 'cash' then
        return tonumber(Bridge.GetCashBalance(src))
    end

    if moneyType == 'crypto' then
        if Bridge.FrameworkName == 'qbox' and GetResourceState('qbx_core') == 'started' then
            local ok, player = pcall(function() return exports.qbx_core:GetPlayer(src) end)
            return ok and player and player.PlayerData and player.PlayerData.money and tonumber(player.PlayerData.money.crypto) or nil
        elseif Bridge.FrameworkName == 'qbcore' and GetResourceState('qb-core') == 'started' then
            local ok, core = pcall(function() return exports['qb-core']:GetCoreObject() end)
            local player = ok and core and core.Functions and core.Functions.GetPlayer(src)
            return player and player.PlayerData and player.PlayerData.money and tonumber(player.PlayerData.money.crypto) or nil
        end
    end
    return nil
end

local function configuredReasonMatch(reasonLower, configured, fallback)
    local list = type(configured) == 'table' and configured or fallback
    return containsText(reasonLower, list or {})
end

local function isUnknownMoneyReason(reasonLower)
    return reasonLower == '' or reasonLower == 'unknown' or reasonLower == 'not provided'
        or reasonLower == 'not_provided' or reasonLower == 'n/a'
end

local function friendlyMoneySource(reasonLower)
    for _, entry in ipairs(MONEY_REASON_LABELS) do
        if reasonLower:find(entry[1], 1, true) then return entry[2] end
    end
    return nil
end

local function classifyMoneyChange(src, moneyType, operation, reason, direction, amount)
    local lower = tostring(reason or ''):lower()
    local notificationConfig = bankNotificationConfig()
    local profile = Bridge.GetPlayerBankProfile(src)
    local incoming = direction == 'in'
    local category, title, description

    local isUnknown = isUnknownMoneyReason(lower)
    local salaryReasons = notificationConfig.SalaryReasons
    local adminReasons = notificationConfig.AdminReasons

    -- Ismeretlen banki jóváírást NEM szabad alapból fizetésnek nevezni.
    -- A Qbox /givemoney parancsa ok nélkül hívja az AddMoney-t, ezért az is
    -- "unknown" reason-nel érkezhet. Csak explicit salary reason, vagy opcionálisan
    -- a job payment összegével pontosan egyező unknown jóváírás számít munkabérnek.
    local unknownSalary = false
    if incoming and moneyType == 'bank' and isUnknown then
        if notificationConfig.TreatUnknownBankIncomeAsSalary == true then
            unknownSalary = true
        elseif notificationConfig.DetectUnknownSalaryByJobPayment ~= false then
            local jobPayment = tonumber(profile and profile.jobPayment) or 0
            local multiplier = math.max(1, tonumber(notificationConfig.PaycheckMultiplier) or 1)
            local incomingAmount = math.abs(math.floor(tonumber(amount) or 0))
            unknownSalary = jobPayment > 0 and (
                incomingAmount == math.floor(jobPayment)
                or incomingAmount == math.floor(jobPayment * multiplier)
            )
        end
    end

    -- Az admin szabály legyen a salary előtt, hogy pl. "admin-givemoney" soha ne
    -- változzon munkabérré még akkor sem, ha az összeg véletlenül egyezik.
    if configuredReasonMatch(lower, adminReasons, {
        'admin', 'admin-givemoney', 'admin_givemoney',
        'givemoney', 'give money', 'addmoney', 'setmoney'
    }) then
        category = 'admin'
        title = incoming and 'Egyenleg jóváírva' or 'Egyenleg módosítva'
        description = 'Adminisztrátori módosítás'
    elseif incoming and (unknownSalary or configuredReasonMatch(lower, salaryReasons, {
        'paycheck', 'salary', 'payroll', 'wage',
        'job-paycheck', 'job_paycheck', 'job salary',
        'munkabér', 'munkaber'
    })) then
        category = 'salary'
        title = 'Megérkezett a fizetés'
        description = 'Munkáltató: ' .. (profile and profile.jobLabel and profile.jobLabel ~= '' and profile.jobLabel or 'Ismeretlen munkahely')
    elseif containsText(lower, { 'refund', 'reimburse', 'visszatér', 'visszater' }) then
        category = 'refund'; title = 'Visszatérítés érkezett'; description = 'Visszatérítés'
    elseif containsText(lower, { 'fine', 'ticket', 'penalty', 'bírság', 'birsag' }) then
        category = 'fine'; title = incoming and 'Bírság jóváírás' or 'Bírság levonva'; description = 'Bírság'
    elseif containsText(lower, { 'invoice', 'bill', 'számla', 'szamla' }) then
        category = 'invoice'; title = incoming and 'Számla jóváírás' or 'Számla kifizetve'; description = 'Számla'
    elseif containsText(lower, { 'transfer', 'átutal', 'atutal', 'banktransfer' }) then
        category = incoming and 'transfer_in' or 'transfer_out'
        title = incoming and 'Átutalás érkezett' or 'Átutalás elküldve'
        description = incoming and 'Bejövő átutalás' or 'Kimenő átutalás'
    elseif containsText(lower, { 'cash deposit', 'készpénz befiz', 'keszpenz befiz' }) then
        category = 'cash_deposit'; title = 'Készpénz befizetve'; description = 'Készpénz befizetés'
    elseif containsText(lower, { 'cash withdraw', 'cash withdrawal', 'készpénzfelvét', 'keszpenzfelvet' }) then
        category = 'cash_withdraw'; title = 'Készpénzfelvétel'; description = 'Készpénzfelvétel'
    elseif containsText(lower, { 'savings', 'megtakarítás', 'megtakaritas' }) then
        category = 'savings'; title = incoming and 'Megtakarításból érkezett' or 'Megtakarításba átvezetve'; description = 'Megtakarítás'
    elseif containsText(lower, { 'business', 'company', 'céges', 'ceges' }) then
        category = 'business'; title = incoming and 'Céges jóváírás' or 'Céges tranzakció'; description = 'Céges számla'
    elseif containsText(lower, { 'vehicle', 'dealership', 'vehicleshop', 'car purchase', 'jármű', 'jarmu', 'autó', 'auto' }) then
        category = 'vehicle'; title = incoming and 'Jármű tranzakció jóváírás' or 'Járművásárlás'; description = 'Jármű tranzakció'
    elseif containsText(lower, { 'house', 'property', 'realestate', 'ingatlan', 'ház', 'haz' }) then
        category = 'property'; title = incoming and 'Ingatlan jóváírás' or 'Ingatlan tranzakció'; description = 'Ingatlan'
    elseif containsText(lower, { 'tax', 'adó', 'ado' }) then
        category = 'tax'; title = incoming and 'Adó-visszatérítés' or 'Adóterhelés'; description = 'Adó'
    elseif containsText(lower, { 'tip', 'borravaló', 'borravalo' }) then
        category = 'tip'; title = incoming and 'Borravaló érkezett' or 'Borravaló elküldve'; description = 'Borravaló'
    elseif containsText(lower, { 'gift', 'ajándék', 'ajandek' }) then
        category = 'gift'; title = incoming and 'Ajándék érkezett' or 'Ajándék elküldve'; description = 'Ajándék'
    elseif friendlyMoneySource(lower) and not incoming then
        category = 'purchase'; title = 'Sikeres fizetés'; description = 'Terhelés helye: ' .. friendlyMoneySource(lower)
    elseif containsText(lower, { 'purchase', 'payment', 'shop', 'store', 'buy', 'bought', 'card', 'vásárlás', 'vasarlas', 'fizetés', 'fizetes' }) then
        local merchant = friendlyMoneySource(lower)
        category = 'purchase'
        title = incoming and 'Vásárlási jóváírás' or 'Sikeres vásárlás'
        description = merchant and ('Vásárlás helye: ' .. merchant) or 'Kártyás vásárlás'
    else
        category = incoming and 'income' or 'expense'
        if moneyType == 'cash' then
            title = incoming and 'Készpénz érkezett' or 'Készpénz csökkent'
            description = 'Készpénz'
        elseif moneyType == 'crypto' then
            title = incoming and 'Kripto jóváírás' or 'Kripto terhelés'
            description = 'Kripto'
        else
            title = incoming and 'Jóváírás érkezett' or 'Banki terhelés'
            description = incoming and 'Bankszámla jóváírás' or 'Bankszámla terhelés'
        end
    end

    local cleaned = cleanReason(reason)
    local friendlySource = friendlyMoneySource(lower)
    local genericReasons = {
        paycheck = true, salary = true, payroll = true, wage = true,
        refund = true, transfer = true, banktransfer = true,
        purchase = true, payment = true, bill = true, invoice = true,
        fine = true, tax = true, tip = true, gift = true,
        admin = true, givemoney = true, addmoney = true, setmoney = true,
        ['admin-givemoney'] = true, ['admin_givemoney'] = true,
        ['external-balance-change'] = true, unknown = true,
        ['not provided'] = true, ['not_provided'] = true,
    }
    if friendlySource and category ~= 'salary' then
        description = (direction == 'out' and 'Terhelés helye: ' or 'Forrás: ') .. friendlySource
    elseif cleaned ~= '' and not genericReasons[cleaned:lower()] then
        description = cleaned
    end
    return category, title, description
end

local function initializeObservedBalances(src)
    src = tonumber(src)
    if not src or not GetPlayerName(src) then return end
    observedBalances[src] = observedBalances[src] or {}
    observedBalances[src].bank = currentMoneyBalance(src, 'bank')
    observedBalances[src].cash = currentMoneyBalance(src, 'cash')
    observedBalances[src].crypto = currentMoneyBalance(src, 'crypto')
end

local function processObservedMoneyChange(src, moneyType, amount, operation, reason, origin, knownBalance)
    src = tonumber(src)
    moneyType = tostring(moneyType or ''):lower()
    operation = tostring(operation or ''):lower()
    reason = cleanReason(reason)
    if not src or not GetPlayerName(src) then return false end

    local cfg = bankNotificationConfig()
    if cfg.Enabled == false then return false end
    if moneyType == 'bank' and cfg.Bank == false then return false end
    if moneyType == 'cash' and cfg.Cash ~= true then return false end
    if moneyType == 'crypto' and cfg.Crypto ~= true then return false end
    if moneyType ~= 'bank' and moneyType ~= 'cash' and moneyType ~= 'crypto' then return false end
    if shouldIgnoreReason(reason) then return false end

    observedBalances[src] = observedBalances[src] or {}
    local previousBalance = observedBalances[src][moneyType]
    local currentBalance = tonumber(knownBalance)
    if currentBalance == nil then currentBalance = currentMoneyBalance(src, moneyType) end

    local signedDelta
    amount = math.abs(math.floor(tonumber(amount) or 0))
    if operation == 'add' then
        signedDelta = amount
    elseif operation == 'remove' then
        signedDelta = -amount
    elseif operation == 'set' then
        if cfg.NotifySetOperations == false or previousBalance == nil or currentBalance == nil then
            observedBalances[src][moneyType] = currentBalance or previousBalance
            return false
        end
        signedDelta = currentBalance - previousBalance
        amount = math.abs(math.floor(signedDelta))
    else
        return false
    end

    if currentBalance ~= nil then
        observedBalances[src][moneyType] = currentBalance
    elseif previousBalance ~= nil then
        observedBalances[src][moneyType] = previousBalance + signedDelta
        currentBalance = observedBalances[src][moneyType]
    end

    local minimum = math.max(0, tonumber(cfg.MinimumAmount) or 1)
    if amount < minimum or signedDelta == 0 then return false end

    local direction = signedDelta > 0 and 'in' or 'out'
    local dedupeKey = table.concat({ tostring(src), moneyType, direction, tostring(amount), reason }, '|')
    local now = GetGameTimer()
    local dedupeMs = math.max(100, tonumber(cfg.DedupeMs) or 900)
    if moneyNotificationDedup[dedupeKey] and now - moneyNotificationDedup[dedupeKey] < dedupeMs then
        return false
    end
    moneyNotificationDedup[dedupeKey] = now

    local category, title, description = classifyMoneyChange(src, moneyType, operation, reason, direction, amount)
    local signedText = (direction == 'in' and '+' or '−') .. moneyWithSeparators(amount)
    local body = signedText .. ' • ' .. description
    if cfg.ShowBalance ~= false and currentBalance ~= nil then
        body = body .. ' • Egyenleg: ' .. moneyWithSeparators(currentBalance)
    end

    -- Külső és frameworkből érkező mozgást is felveszünk a telefon tranzakciós történetébe.
    Bridge.RecordBankTransaction(src, amount, direction, description)

    if NexusPhonePushNotification then
        NexusPhonePushNotification(src, {
            appId = 'bank',
            title = title,
            body = body,
            tile = direction == 'in' and 'bg-gradient-to-br from-emerald-500 to-teal-600' or 'bg-gradient-to-br from-rose-500 to-orange-600',
            persist = cfg.Persist ~= false,
            historyLimit = tonumber(cfg.HistoryLimit) or 50,
            payload = {
                type = 'money_change',
                category = category,
                moneyType = moneyType,
                direction = direction,
                amount = amount,
                balance = currentBalance,
                reason = reason,
                origin = origin,
            },
        })
    else
        TriggerClientEvent('nexus-phone:notification', src, {
            appId = 'bank', title = title, body = body,
            time = os.date('%H:%M'),
            tile = direction == 'in' and 'bg-emerald-600' or 'bg-rose-600',
        })
    end

    if cfg.RefreshBankApp ~= false then
        TriggerClientEvent('nexus-phone:bank:moneyChanged', src, {
            moneyType = moneyType,
            direction = direction,
            amount = amount,
            balance = currentBalance,
            reason = reason,
            category = category,
            title = title,
            description = description,
            provider = Bridge.GetBankProviderName(),
            occurredAt = os.time(),
        })

        -- Send an authoritative snapshot too. This keeps the UI correct even
        -- when an external bank does not expose its own client transaction event.
        local dataOk, bankData = pcall(buildBankData, src)
        if dataOk and bankData then
            TriggerClientEvent('nexus-phone:bank:dataUpdated', src, bankData)
        end
    end

    return true
end

-- Qbox/QBCore hivatalos, szerveroldali (nem hálózati) pénzváltozás eseménye.
AddEventHandler('QBCore:Server:OnMoneyChange', function(playerSource, moneyType, amount, operation, reason)
    processObservedMoneyChange(playerSource, moneyType, amount, operation, reason, 'framework')
end)

-- A Nexus saját bridge-e ezt hívja custom/PEFCL/ESX és saját bankműveleteknél is.
AddEventHandler('nexus-phone:bank:observedMoneyChange', function(playerSource, moneyType, amount, operation, reason, origin)
    processObservedMoneyChange(playerSource, moneyType, amount, operation, reason, origin or 'bridge')
end)

RegisterNetEvent('QBCore:Server:OnPlayerLoaded', function()
    local src = source
    SetTimeout(1200, function() initializeObservedBalances(src) end)
end)

AddEventHandler('playerJoining', function()
    local src = source
    SetTimeout(2500, function() initializeObservedBalances(src) end)
end)

-- Külső bank resource-okhoz publikus szerver export: ha saját tranzakciós eventjük van,
-- ezzel pontos okkal tudják átadni a változást polling helyett.
exports('NotifyMoneyChange', function(playerSource, moneyType, amount, operation, reason)
    return processObservedMoneyChange(playerSource, moneyType, amount, operation, reason, 'external-export')
end)

-- Fallback azokhoz a bankokhoz, amelyek közvetlenül módosítják a saját egyenlegüket és
-- nem publikálnak Qbox/QBCore money eventet. Első mintavétel csak cache-t épít, nem jelez.
CreateThread(function()
    while true do
        local poll = bankNotificationConfig().FallbackPoll or {}
        local interval = math.max(1000, tonumber(poll.Interval) or 5000)
        Wait(interval)
        if bankNotificationConfig().Enabled ~= false and poll.Enabled ~= false then
            for _, playerId in ipairs(GetPlayers()) do
                local src = tonumber(playerId)
                if src and GetPlayerName(src) then
                    observedBalances[src] = observedBalances[src] or {}
                    local currentBank = currentMoneyBalance(src, 'bank')
                    local previousBank = observedBalances[src].bank
                    if currentBank ~= nil then
                        if previousBank == nil then
                            observedBalances[src].bank = currentBank
                        elseif currentBank ~= previousBank then
                            local delta = currentBank - previousBank
                            processObservedMoneyChange(
                                src, 'bank', math.abs(delta), delta > 0 and 'add' or 'remove',
                                'external-balance-change', 'balance-poll', currentBank
                            )
                        end
                    end
                end
            end
        end
    end
end)

local function executeAction(src, action, data)
    if action == 'getData' or action == 'refresh' then return true, 'Frissítve.' end
    if action == 'transfer' then return performTransfer(src, data) end
    if action == 'cashDeposit' then return performCashMove(src, data, true) end
    if action == 'cashWithdraw' then return performCashMove(src, data, false) end
    if action == 'savingsDeposit' then return performSavingsMove(src, data, true) end
    if action == 'savingsWithdraw' then return performSavingsMove(src, data, false) end
    if action == 'sharedDeposit' then return performSharedMove(src, data, true) end
    if action == 'sharedWithdraw' then return performSharedMove(src, data, false) end
    if action == 'createShared' then return createSharedAccount(src, data) end
    if action == 'businessDeposit' then return performBusinessMove(src, data, true) end
    if action == 'businessWithdraw' then return performBusinessMove(src, data, false) end
    return false, 'Ismeretlen banki művelet.'
end

RegisterNetEvent('nexus-phone:bank:request', function(requestId, action, data)
    local src = source
    requestId = tostring(requestId or '')
    action = tostring(action or '')
    data = type(data) == 'table' and data or {}
    if requestId == '' or action == '' or not GetPlayerName(src) then return end

    local now = GetGameTimer()
    local cooldown = math.max(0, tonumber(bankingConfig().RequestCooldown) or 350)
    if action ~= 'getData' and action ~= 'refresh' and requestCooldowns[src] and now - requestCooldowns[src] < cooldown then
        return sendResponse(src, requestId, { success = false, message = 'Várj egy pillanatot a következő művelet előtt.' })
    end
    requestCooldowns[src] = now

    local ok, success, message = pcall(executeAction, src, action, data)
    if not ok then
        print(('^1[NEXUS PHONE BANK]^7 %s failed for source %s: %s'):format(action, src, tostring(success)))
        return sendResponse(src, requestId, { success = false, message = 'A banki szolgáltatás átmenetileg nem elérhető.' })
    end

    local dataOk, bankData = pcall(buildBankData, src)
    sendResponse(src, requestId, {
        success = success == true,
        message = message,
        data = dataOk and bankData or nil,
    })
end)

AddEventHandler('playerDropped', function()
    requestCooldowns[source] = nil
    observedBalances[source] = nil
end)

MySQL.ready(function()
    MySQL.query([[
        CREATE TABLE IF NOT EXISTS `nexus_phone_bank_transactions` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            `citizenid` VARCHAR(80) NOT NULL,
            `description` VARCHAR(160) NOT NULL,
            `direction` VARCHAR(8) NOT NULL DEFAULT 'out',
            `amount` BIGINT NOT NULL DEFAULT 0,
            `account` VARCHAR(32) NOT NULL DEFAULT 'checking',
            `provider` VARCHAR(80) DEFAULT NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            INDEX `idx_nexus_phone_bank_citizen` (`citizenid`, `id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]])
end)


AddEventHandler('onResourceStart', function(resourceName)
    if resourceName ~= GetCurrentResourceName() then return end
    SetTimeout(1800, function()
        for _, playerId in ipairs(GetPlayers()) do
            initializeObservedBalances(tonumber(playerId))
        end
    end)
end)
