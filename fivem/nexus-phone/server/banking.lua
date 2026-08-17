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

    TriggerClientEvent('nexus-phone:bankTransaction', targetSource, {
        id = 'incoming-' .. tostring(os.time()),
        label = 'Átutalás érkezett: ' .. tostring(sourceName), amount = amount,
    })
    TriggerClientEvent('nexus-phone:notification', targetSource, {
        appId = 'bank', title = 'Pénz érkezett',
        body = ('$%s érkezett tőle: %s'):format(amount, tostring(sourceName)), time = os.date('%H:%M')
    })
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
