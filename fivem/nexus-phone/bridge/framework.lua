Bridge = {}
Bridge.FrameworkName = 'standalone'

local QBCore = nil
local ESX = nil
local bankTransactionDedup = {}

local function resourceStarted(resourceName)
    return type(resourceName) == 'string' and resourceName ~= '' and GetResourceState(resourceName) == 'started'
end

local function bankDebug(message)
    if Config.Banking and Config.Banking.Debug then
        print(('^5[NEXUS PHONE BANK]^7 %s'):format(tostring(message)))
    end
end

local function loadQBCore()
    if QBCore or not resourceStarted('qb-core') then return QBCore end
    local ok, core = pcall(function() return exports['qb-core']:GetCoreObject() end)
    if ok then QBCore = core end
    return QBCore
end

local function loadESX()
    if ESX or not resourceStarted('es_extended') then return ESX end
    local ok, core = pcall(function() return exports['es_extended']:getSharedObject() end)
    if ok then ESX = core end
    return ESX
end

local function getQboxPlayer(src)
    if not resourceStarted('qbx_core') then return nil end
    local ok, player = pcall(function() return exports.qbx_core:GetPlayer(src) end)
    return ok and player or nil
end

local function getQBCorePlayer(src)
    local core = loadQBCore()
    if not core or not core.Functions then return nil end
    local ok, player = pcall(function() return core.Functions.GetPlayer(src) end)
    return ok and player or nil
end

local function getESXPlayer(src)
    local core = loadESX()
    if not core then return nil end
    local ok, player = pcall(function() return core.GetPlayerFromId(src) end)
    return ok and player or nil
end

local function detectFramework()
    if Config.Framework and Config.Framework ~= 'auto' then
        Bridge.FrameworkName = Config.Framework
    else
        if GetResourceState('qbx_core') == 'started' then
            Bridge.FrameworkName = 'qbox'
        elseif GetResourceState('qb-core') == 'started' then
            Bridge.FrameworkName = 'qbcore'
        elseif GetResourceState('es_extended') == 'started' then
            Bridge.FrameworkName = 'esx'
        else
            Bridge.FrameworkName = 'standalone'
        end
    end

    if Bridge.FrameworkName == 'qbcore' then
        loadQBCore()
    elseif Bridge.FrameworkName == 'esx' then
        loadESX()
    end
end

detectFramework()

--- Játékos egyedi azonosítójának lekérdezése (CitizenID, License vagy Hex)
function Bridge.GetIdentifier(src)
    if not src then return 'unknown' end

    if Bridge.FrameworkName == 'qbox' then
        local player = getQboxPlayer(src)
        if player and player.PlayerData and player.PlayerData.citizenid then
            return player.PlayerData.citizenid
        end
    elseif Bridge.FrameworkName == 'qbcore' then
        local player = getQBCorePlayer(src)
        if player and player.PlayerData and player.PlayerData.citizenid then
            return player.PlayerData.citizenid
        end
    elseif Bridge.FrameworkName == 'esx' then
        local xPlayer = getESXPlayer(src)
        if xPlayer and xPlayer.identifier then
            return xPlayer.identifier
        end
    end

    -- Standalone / Fallback identifier
    local license = GetPlayerIdentifierByType(src, 'license')
    if license then return license end

    local steam = GetPlayerIdentifierByType(src, 'steam')
    if steam then return steam end

    return 'player-' .. tostring(src)
end

--- Játékos telefonszámának lekérdezése a frameworkből
function Bridge.GetPhoneNumber(src)
    if Bridge.FrameworkName == 'qbox' then
        local player = getQboxPlayer(src)
        if player and player.PlayerData and player.PlayerData.charinfo and player.PlayerData.charinfo.phone then
            return player.PlayerData.charinfo.phone
        end
    elseif Bridge.FrameworkName == 'qbcore' then
        local player = getQBCorePlayer(src)
        if player and player.PlayerData and player.PlayerData.charinfo and player.PlayerData.charinfo.phone then
            return player.PlayerData.charinfo.phone
        end
    elseif Bridge.FrameworkName == 'esx' then
        local xPlayer = getESXPlayer(src)
        if xPlayer and xPlayer.get and xPlayer.get('phoneNumber') then
            return xPlayer.get('phoneNumber')
        end
    end
    return nil
end

--- Játékos munkájának lekérdezése
function Bridge.GetJob(src)
    if Bridge.FrameworkName == 'qbox' then
        local player = getQboxPlayer(src)
        if player and player.PlayerData and player.PlayerData.job then
            return player.PlayerData.job.name, player.PlayerData.job.grade and player.PlayerData.job.grade.level or 0
        end
    elseif Bridge.FrameworkName == 'qbcore' then
        local player = getQBCorePlayer(src)
        if player and player.PlayerData and player.PlayerData.job then
            return player.PlayerData.job.name, player.PlayerData.job.grade and player.PlayerData.job.grade.level or 0
        end
    elseif Bridge.FrameworkName == 'esx' then
        local xPlayer = getESXPlayer(src)
        if xPlayer and xPlayer.job then
            return xPlayer.job.name, xPlayer.job.grade or 0
        end
    end
    return 'unemployed', 0
end

-- Framework + banking-resource bridge used by all server-side phone purchases.
local function bankingConfig()
    return type(Config.Banking) == 'table' and Config.Banking or {}
end

local function playerIdentity(src)
    local player = getQboxPlayer(src) or getQBCorePlayer(src)
    if player and player.PlayerData then
        local data = player.PlayerData
        local charinfo = data.charinfo or {}
        local fullName = (('%s %s'):format(charinfo.firstname or '', charinfo.lastname or '')):gsub('^%s+', ''):gsub('%s+$', '')
        return data.citizenid, fullName ~= '' and fullName or GetPlayerName(src), player
    end
    local xPlayer = getESXPlayer(src)
    if xPlayer then
        local identifier = xPlayer.identifier or (xPlayer.getIdentifier and xPlayer.getIdentifier())
        local name = xPlayer.getName and xPlayer.getName() or GetPlayerName(src)
        return identifier, name, xPlayer
    end
    return Bridge.GetIdentifier(src), GetPlayerName(src), nil
end

function Bridge.GetPlayerIdentity(src)
    local citizenId, playerName = playerIdentity(src)
    return citizenId, playerName
end

local function matchGender(value)
    if value == nil then return nil end
    if value == 0 or value == '0' or tostring(value):lower() == 'male' or tostring(value):lower() == 'm' then
        return 'male'
    end
    if value == 1 or value == '1' or tostring(value):lower() == 'female' or tostring(value):lower() == 'f' then
        return 'female'
    end
    local normalized = tostring(value):lower()
    if normalized == 'other' or normalized == 'nonbinary' or normalized == 'non-binary' then
        return 'other'
    end
    return nil
end

local function ageFromBirthDate(value)
    if type(value) ~= 'string' or value == '' then return nil end
    local year, month, day = value:match('^(%d%d%d%d)[%-%./](%d%d?)[%-%./](%d%d?)$')
    if not year then
        month, day, year = value:match('^(%d%d?)[%-%./](%d%d?)[%-%./](%d%d%d%d)$')
    end
    year, month, day = tonumber(year), tonumber(month), tonumber(day)
    if not year or year < 1900 then return nil end
    month, day = month or 1, day or 1
    local now = os.date('*t')
    local age = now.year - year
    if now.month < month or (now.month == month and now.day < day) then age = age - 1 end
    if age < 0 or age > 120 then return nil end
    return age
end

--- Match app alapadatok a tényleges karakterből. Ezek csak az első profilkitöltést
--- segítik; a játékos később a Match appban külön megjelenített nevet/biót állíthat.
function Bridge.GetMatchProfileDefaults(src)
    local identifier, fallbackName = playerIdentity(src)
    local result = {
        identifier = identifier,
        displayName = fallbackName or GetPlayerName(src) or 'Nexus felhasználó',
        age = nil,
        gender = nil,
        birthDate = nil,
        jobName = 'unemployed',
        jobLabel = 'Munkanélküli',
    }

    if Bridge.FrameworkName == 'qbox' then
        local player = getQboxPlayer(src)
        local data = player and player.PlayerData or {}
        local charinfo = data.charinfo or {}
        local first = tostring(charinfo.firstname or '')
        local last = tostring(charinfo.lastname or '')
        local full = (first .. ' ' .. last):gsub('^%s+', ''):gsub('%s+$', '')
        if full ~= '' then result.displayName = full end
        result.birthDate = charinfo.birthdate or charinfo.dateofbirth
        result.age = ageFromBirthDate(result.birthDate)
        result.gender = matchGender(charinfo.gender or charinfo.sex)
        local job = data.job or {}
        result.jobName = job.name or result.jobName
        result.jobLabel = job.label or job.name or result.jobLabel
    elseif Bridge.FrameworkName == 'qbcore' then
        local player = getQBCorePlayer(src)
        local data = player and player.PlayerData or {}
        local charinfo = data.charinfo or {}
        local first = tostring(charinfo.firstname or '')
        local last = tostring(charinfo.lastname or '')
        local full = (first .. ' ' .. last):gsub('^%s+', ''):gsub('%s+$', '')
        if full ~= '' then result.displayName = full end
        result.birthDate = charinfo.birthdate or charinfo.dateofbirth
        result.age = ageFromBirthDate(result.birthDate)
        result.gender = matchGender(charinfo.gender or charinfo.sex)
        local job = data.job or {}
        result.jobName = job.name or result.jobName
        result.jobLabel = job.label or job.name or result.jobLabel
    elseif Bridge.FrameworkName == 'esx' then
        local xPlayer = getESXPlayer(src)
        if xPlayer then
            if xPlayer.getName then result.displayName = xPlayer.getName() or result.displayName end
            local job = xPlayer.job or {}
            result.jobName = job.name or result.jobName
            result.jobLabel = job.label or job.name or result.jobLabel
            if xPlayer.get then
                result.birthDate = xPlayer.get('dateofbirth') or xPlayer.get('birthdate')
                result.age = ageFromBirthDate(result.birthDate)
                result.gender = matchGender(xPlayer.get('sex') or xPlayer.get('gender'))
            end
        end
    end

    return result
end

function Bridge.GetPlayerBankProfile(src)
    local citizenId, playerName, player = playerIdentity(src)
    local data = player and player.PlayerData or {}
    local job = data.job or (player and player.job) or {}
    local grade = job.grade
    if type(grade) == 'table' then grade = grade.level or grade.grade or 0 end
    return {
        citizenId = citizenId,
        name = playerName or GetPlayerName(src) or 'Ismeretlen',
        jobName = job.name or 'unemployed',
        jobLabel = job.label or job.name or 'Munkanélküli',
        jobGrade = tonumber(grade) or 0,
        -- Qbox/QBCore PlayerJob tartalmazhat payment mezőt. Ezt csak az
        -- "unknown" reason-nel érkező munkabér óvatos felismerésére használjuk.
        jobPayment = tonumber(job.payment) or 0,
        isBoss = job.isboss == true or job.isBoss == true,
    }
end

function Bridge.ResolveOnlineBankTarget(target)
    target = tostring(target or ''):gsub('^%s+', ''):gsub('%s+$', '')
    if target == '' then return nil end

    local numericSource = tonumber(target)
    if numericSource and GetPlayerName(numericSource) then
        local citizenId, playerName = playerIdentity(numericSource)
        return numericSource, citizenId, playerName
    end

    if Bridge.FrameworkName == 'qbox' and resourceStarted('qbx_core') then
        local ok, player = pcall(function() return exports.qbx_core:GetPlayerByCitizenId(target) end)
        local sourceId = ok and player and (player.PlayerData and player.PlayerData.source or player.source)
        if sourceId then
            local citizenId, playerName = playerIdentity(sourceId)
            return sourceId, citizenId, playerName
        end
    elseif Bridge.FrameworkName == 'qbcore' then
        local core = loadQBCore()
        local player = core and core.Functions and core.Functions.GetPlayerByCitizenId and core.Functions.GetPlayerByCitizenId(target)
        local sourceId = player and player.PlayerData and player.PlayerData.source
        if sourceId then
            local citizenId, playerName = playerIdentity(sourceId)
            return sourceId, citizenId, playerName
        end
    elseif Bridge.FrameworkName == 'esx' then
        for _, sourceId in ipairs(GetPlayers()) do
            sourceId = tonumber(sourceId)
            local xPlayer = getESXPlayer(sourceId)
            local identifier = xPlayer and (xPlayer.identifier or (xPlayer.getIdentifier and xPlayer.getIdentifier()))
            if identifier == target then
                local citizenId, playerName = playerIdentity(sourceId)
                return sourceId, citizenId, playerName
            end
        end
    end

    return nil
end

local function callCustomBank(method, src, amount, reason)
    local custom = bankingConfig().Custom
    if type(custom) ~= 'table' or custom.Enabled ~= true or not resourceStarted(custom.Resource) then return false, nil end
    local exportName = custom[method]
    if type(exportName) ~= 'string' or exportName == '' then return true, nil end
    local ok, result = pcall(function()
        if method == 'GetBalance' then return exports[custom.Resource][exportName](src) end
        return exports[custom.Resource][exportName](src, amount, reason)
    end)
    if not ok then bankDebug(('Custom bank %s failed: %s'):format(method, tostring(result))) end
    return true, ok and result or nil
end

local function pefclBalance(src)
    if not resourceStarted('pefcl') then return nil end
    local ok, response = pcall(function() return exports.pefcl:getDefaultAccountBalance(src) end)
    if not ok then return nil end
    if type(response) == 'table' then response = response.data or response.balance or response.amount end
    return tonumber(response)
end

function Bridge.GetBankProviderName()
    local config = bankingConfig()
    local nexusResource = config.NexusResource or 'banking'
    if resourceStarted(nexusResource) then return 'Nexus Premier Banking' end
    local labels = {
        ['Renewed-Banking'] = 'Renewed Banking', ['qb-banking'] = 'QB Banking',
        ['okokBankingV2'] = 'okokBanking V2', ['okokBanking'] = 'okokBanking',
        ['fd_banking'] = 'FD Banking', ['tgg-banking'] = 'TGG Banking',
        ['wasabi_banking'] = 'Wasabi Banking', ['ps-banking'] = 'PS Banking',
        ['pefcl'] = 'PEFCL Banking'
    }
    for _, resourceName in ipairs(config.PopularResources or {}) do
        if resourceStarted(resourceName) then return labels[resourceName] or resourceName end
    end
    if resourceStarted('qbx_core') then return 'Qbox Bank' end
    if resourceStarted('qb-core') then return 'QBCore Bank' end
    if resourceStarted('es_extended') then return 'ESX Bank' end
    return 'Bankszámla'
end

function Bridge.GetBankBalance(src)
    local config = bankingConfig()
    local provider = tostring(config.Provider or 'auto'):lower()
    local customHandled, customBalance = callCustomBank('GetBalance', src)
    if (provider == 'custom' or (provider == 'auto' and customHandled)) and customBalance ~= nil then
        return tonumber(customBalance), Bridge.GetBankProviderName()
    end

    if provider == 'pefcl' or provider == 'auto' then
        local balance = pefclBalance(src)
        if balance ~= nil then return balance, Bridge.GetBankProviderName() end
    end

    if provider == 'qbox' or provider == 'auto' then
        if resourceStarted('qbx_core') then
            local ok, balance = pcall(function() return exports.qbx_core:GetMoney(src, 'bank') end)
            if ok and balance ~= false and balance ~= nil then return tonumber(balance) or 0, Bridge.GetBankProviderName() end
            local player = getQboxPlayer(src)
            local playerBalance = player and player.PlayerData and player.PlayerData.money and player.PlayerData.money.bank
            if playerBalance ~= nil then return tonumber(playerBalance) or 0, Bridge.GetBankProviderName() end
        end
    end

    if provider == 'qbcore' or provider == 'auto' then
        local player = getQBCorePlayer(src)
        if player then
            if player.Functions and player.Functions.GetMoney then
                local ok, balance = pcall(function() return player.Functions.GetMoney('bank') end)
                if ok and balance ~= false and balance ~= nil then return tonumber(balance) or 0, Bridge.GetBankProviderName() end
            end
            local playerBalance = player.PlayerData and player.PlayerData.money and player.PlayerData.money.bank
            if playerBalance ~= nil then return tonumber(playerBalance) or 0, Bridge.GetBankProviderName() end
        end
    end

    if provider == 'esx' or provider == 'auto' then
        local xPlayer = getESXPlayer(src)
        local account = xPlayer and xPlayer.getAccount and xPlayer.getAccount('bank')
        if account then return tonumber(account.money) or 0, Bridge.GetBankProviderName() end
    end

    bankDebug(('No bank balance provider for source %s (provider=%s)'):format(tostring(src), provider))
    return nil, Bridge.GetBankProviderName()
end

function Bridge.RecordBankTransaction(src, amount, direction, reason)
    local config = bankingConfig()
    if config.RecordTransactions == false or not IsDuplicityVersion() then return end
    local citizenId, playerName = playerIdentity(src)
    if not citizenId then return end
    amount = math.max(0, math.floor(tonumber(amount) or 0))
    reason = tostring(reason or 'Nexus Phone')
    local isOutgoing = direction == 'out'

    -- A Nexus saját bankművelete és a Qbox/QBCore OnMoneyChange eseménye ugyanazt
    -- a tranzakciót egymás után is láthatja. Rövid runtime dedupe megakadályozza,
    -- hogy ugyanaz a bizonylat kétszer kerüljön a telefon ledgerébe.
    local dedupeKey = table.concat({ tostring(citizenId), isOutgoing and 'out' or 'in', tostring(amount), reason }, '|')
    local now = GetGameTimer()
    local previous = bankTransactionDedup[dedupeKey]
    if previous and now - previous < 750 then return end
    bankTransactionDedup[dedupeKey] = now

    -- A telefon sajat, provider-fuggetlen bizonylata. Ez akkor is ad tortenetet,
    -- ha a kulso bank resource nem publikal lekerdezheto tranzakcio exportot.
    if MySQL and MySQL.insert then
        pcall(function()
            MySQL.insert.await([[
                INSERT INTO `nexus_phone_bank_transactions`
                    (`citizenid`,`description`,`direction`,`amount`,`account`,`provider`)
                VALUES (?, ?, ?, ?, 'checking', ?)
            ]], { citizenId, reason, isOutgoing and 'out' or 'in', amount, Bridge.GetBankProviderName() })
        end)
    end

    -- Saját Nexus Premier bank története.
    if resourceStarted(config.NexusResource or 'banking') and MySQL and MySQL.insert then
        pcall(function()
            MySQL.insert.await([[
                INSERT INTO `szd_banking_transactions`
                    (`citizenid`,`description`,`tx_type`,`amount`,`account`,`status`,`created_at`)
                VALUES (?, ?, ?, ?, 'checking', 'success', ?)
            ]], { citizenId, reason, isOutgoing and 'out' or 'in', amount, os.date('%b %d, %Y') })
        end)
    end

    -- Ismert banki UI-k opcionális tranzakciós naplói. A pénzt csak egyszer,
    -- a kiválasztott framework provider módosítja; ezek kizárólag bizonylatok.
    if resourceStarted('Renewed-Banking') then
        pcall(function()
            exports['Renewed-Banking']:handleTransaction(
                citizenId, 'Nexus Phone', amount, reason,
                isOutgoing and playerName or 'Nexus Phone',
                isOutgoing and 'Nexus Phone' or playerName,
                isOutgoing and 'withdraw' or 'deposit'
            )
        end)
    end
    if resourceStarted('qb-banking') then
        pcall(function()
            exports['qb-banking']:CreateBankStatement(
                src, 'checking', amount, reason,
                isOutgoing and 'withdraw' or 'deposit', 'player'
            )
        end)
    end
    if resourceStarted('okokBankingV2') then
        pcall(function()
            exports['okokBankingV2']:AddTransaction(citizenId, {
                sender_identifier = isOutgoing and citizenId or 'nexus-phone',
                sender_name = isOutgoing and playerName or 'Nexus Phone',
                receiver_identifier = isOutgoing and 'nexus-phone' or citizenId,
                receiver_name = isOutgoing and 'Nexus Phone' or playerName,
                value = amount, type = isOutgoing and 'withdraw' or 'deposit', reason = reason
            }, src)
        end)
    end
end

local function reportObservedMoneyChange(src, moneyType, amount, operation, reason)
    if IsDuplicityVersion() then
        TriggerEvent('nexus-phone:bank:observedMoneyChange', src, moneyType, amount, operation, reason, 'bridge')
    end
end

local function bankMutation(src, amount, reason, operation)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end
    reason = reason or 'nexus-phone'
    local config = bankingConfig()
    local provider = tostring(config.Provider or 'auto'):lower()

    local customHandled, customResult = callCustomBank(operation == 'remove' and 'RemoveMoney' or 'AddMoney', src, amount, reason)
    if provider == 'custom' or (provider == 'auto' and customHandled and customResult ~= nil) then
        local success = customResult == true or type(customResult) == 'number' and customResult > 0
        if success then
            Bridge.RecordBankTransaction(src, amount, operation == 'remove' and 'out' or 'in', reason)
            reportObservedMoneyChange(src, 'bank', amount, operation, reason)
        end
        return success
    end

    if (provider == 'pefcl' or provider == 'auto') and resourceStarted('pefcl') then
        local ok, response = pcall(function()
            local data = { amount = amount, message = reason }
            if operation == 'remove' then return exports.pefcl:removeBankBalance(src, data) end
            return exports.pefcl:addBankBalance(src, data)
        end)
        if ok and response ~= false and response ~= nil then
            Bridge.RecordBankTransaction(src, amount, operation == 'remove' and 'out' or 'in', reason)
            reportObservedMoneyChange(src, 'bank', amount, operation, reason)
            return true
        end
    end

    if (provider == 'qbox' or provider == 'auto') and resourceStarted('qbx_core') then
        local ok, success = pcall(function()
            if operation == 'remove' then return exports.qbx_core:RemoveMoney(src, 'bank', amount, reason) end
            return exports.qbx_core:AddMoney(src, 'bank', amount, reason)
        end)
        if ok and success == true then
            Bridge.RecordBankTransaction(src, amount, operation == 'remove' and 'out' or 'in', reason)
            reportObservedMoneyChange(src, 'bank', amount, operation, reason)
            return true
        end
    end

    if provider == 'qbcore' or provider == 'auto' then
        local player = getQBCorePlayer(src)
        local fn = player and player.Functions and player.Functions[operation == 'remove' and 'RemoveMoney' or 'AddMoney']
        if fn then
            local ok, success = pcall(function() return fn('bank', amount, reason) end)
            if ok and success == true then
                Bridge.RecordBankTransaction(src, amount, operation == 'remove' and 'out' or 'in', reason)
                reportObservedMoneyChange(src, 'bank', amount, operation, reason)
                return true
            end
        end
    end

    if provider == 'esx' or provider == 'auto' then
        local xPlayer = getESXPlayer(src)
        if xPlayer then
            if operation == 'remove' then
                local account = xPlayer.getAccount and xPlayer.getAccount('bank')
                if not account or (tonumber(account.money) or 0) < amount then return false end
                xPlayer.removeAccountMoney('bank', amount, reason)
            else
                xPlayer.addAccountMoney('bank', amount, reason)
            end
            Bridge.RecordBankTransaction(src, amount, operation == 'remove' and 'out' or 'in', reason)
            reportObservedMoneyChange(src, 'bank', amount, operation, reason)
            return true
        end
    end

    bankDebug(('%s bank mutation failed for source %s'):format(operation, tostring(src)))
    return false
end

function Bridge.RemoveBankMoney(src, amount, reason)
    return bankMutation(src, amount, reason, 'remove')
end

function Bridge.AddBankMoney(src, amount, reason)
    return bankMutation(src, amount, reason, 'add')
end

function Bridge.GetCashBalance(src)
    local player = getQboxPlayer(src) or getQBCorePlayer(src)
    if player then
        if player.Functions and player.Functions.GetMoney then
            local ok, balance = pcall(function() return player.Functions.GetMoney('cash') end)
            if ok and balance ~= false and balance ~= nil then return tonumber(balance) or 0 end
        end
        local balance = player.PlayerData and player.PlayerData.money and player.PlayerData.money.cash
        if balance ~= nil then return tonumber(balance) or 0 end
    end

    local xPlayer = getESXPlayer(src)
    if xPlayer then
        if xPlayer.getMoney then return tonumber(xPlayer.getMoney()) or 0 end
        local account = xPlayer.getAccount and xPlayer.getAccount('money')
        if account then return tonumber(account.money) or 0 end
    end
    return 0
end

local function cashMutation(src, amount, reason, operation)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end
    reason = reason or 'nexus-phone-cash'

    if Bridge.FrameworkName == 'qbox' and resourceStarted('qbx_core') then
        local ok, success = pcall(function()
            if operation == 'remove' then return exports.qbx_core:RemoveMoney(src, 'cash', amount, reason) end
            return exports.qbx_core:AddMoney(src, 'cash', amount, reason)
        end)
        local changed = ok and success == true
        if changed then reportObservedMoneyChange(src, 'cash', amount, operation, reason) end
        return changed
    end

    local player = getQBCorePlayer(src)
    local fn = player and player.Functions and player.Functions[operation == 'remove' and 'RemoveMoney' or 'AddMoney']
    if fn then
        local ok, success = pcall(function() return fn('cash', amount, reason) end)
        local changed = ok and success == true
        if changed then reportObservedMoneyChange(src, 'cash', amount, operation, reason) end
        return changed
    end

    local xPlayer = getESXPlayer(src)
    if xPlayer then
        if operation == 'remove' then
            if Bridge.GetCashBalance(src) < amount then return false end
            if xPlayer.removeMoney then xPlayer.removeMoney(amount, reason) else xPlayer.removeAccountMoney('money', amount, reason) end
        else
            if xPlayer.addMoney then xPlayer.addMoney(amount, reason) else xPlayer.addAccountMoney('money', amount, reason) end
        end
        reportObservedMoneyChange(src, 'cash', amount, operation, reason)
        return true
    end
    return false
end

function Bridge.RemoveCashMoney(src, amount, reason)
    return cashMutation(src, amount, reason, 'remove')
end

function Bridge.AddCashMoney(src, amount, reason)
    return cashMutation(src, amount, reason, 'add')
end

--- Játékos életerejének / halott állapotának ellenőrzése
function Bridge.IsPlayerDead(src)
    if IsDuplicityVersion() then
        -- Szerveroldali ellenőrzés
        local ped = GetPlayerPed(src)
        if not ped or ped == 0 then return true end
        return GetEntityHealth(ped) <= 0
    else
        -- Kliensoldali ellenőrzés
        local ped = PlayerPedId()
        return IsEntityDead(ped) or GetEntityHealth(ped) <= 0
    end
end
