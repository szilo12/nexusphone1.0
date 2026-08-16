Bridge = {}
Bridge.FrameworkName = 'standalone'

local QBCore = nil
local ESX = nil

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

    if Bridge.FrameworkName == 'qbcore' or Bridge.FrameworkName == 'qbox' then
        pcall(function()
            QBCore = exports['qb-core']:GetCoreObject()
        end)
    elseif Bridge.FrameworkName == 'esx' then
        pcall(function()
            ESX = exports['es_extended']:getSharedObject()
        end)
    end
end

detectFramework()

--- Játékos egyedi azonosítójának lekérdezése (CitizenID, License vagy Hex)
function Bridge.GetIdentifier(src)
    if not src then return 'unknown' end

    if (Bridge.FrameworkName == 'qbox' or Bridge.FrameworkName == 'qbcore') and QBCore then
        local player = QBCore.Functions.GetPlayer(src)
        if player and player.PlayerData and player.PlayerData.citizenid then
            return player.PlayerData.citizenid
        end
    elseif Bridge.FrameworkName == 'esx' and ESX then
        local xPlayer = ESX.GetPlayerFromId(src)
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
    if (Bridge.FrameworkName == 'qbox' or Bridge.FrameworkName == 'qbcore') and QBCore then
        local player = QBCore.Functions.GetPlayer(src)
        if player and player.PlayerData and player.PlayerData.charinfo and player.PlayerData.charinfo.phone then
            return player.PlayerData.charinfo.phone
        end
    elseif Bridge.FrameworkName == 'esx' and ESX then
        local xPlayer = ESX.GetPlayerFromId(src)
        if xPlayer and xPlayer.get and xPlayer.get('phoneNumber') then
            return xPlayer.get('phoneNumber')
        end
    end
    return nil
end

--- Játékos munkájának lekérdezése
function Bridge.GetJob(src)
    if (Bridge.FrameworkName == 'qbox' or Bridge.FrameworkName == 'qbcore') and QBCore then
        local player = QBCore.Functions.GetPlayer(src)
        if player and player.PlayerData and player.PlayerData.job then
            return player.PlayerData.job.name, player.PlayerData.job.grade and player.PlayerData.job.grade.level or 0
        end
    elseif Bridge.FrameworkName == 'esx' and ESX then
        local xPlayer = ESX.GetPlayerFromId(src)
        if xPlayer and xPlayer.job then
            return xPlayer.job.name, xPlayer.job.grade or 0
        end
    end
    return 'unemployed', 0
end

-- Framework bank account helpers used by server-side phone purchases.
function Bridge.GetBankBalance(src)
    if Bridge.FrameworkName == 'qbox' then
        local ok, balance = pcall(function()
            return exports.qbx_core:GetMoney(src, 'bank')
        end)
        if ok and balance ~= nil then return tonumber(balance) or 0 end
    end

    if (Bridge.FrameworkName == 'qbox' or Bridge.FrameworkName == 'qbcore') and QBCore then
        local player = QBCore.Functions.GetPlayer(src)
        if player and player.Functions and player.Functions.GetMoney then
            return tonumber(player.Functions.GetMoney('bank')) or 0
        end
    elseif Bridge.FrameworkName == 'esx' and ESX then
        local xPlayer = ESX.GetPlayerFromId(src)
        local account = xPlayer and xPlayer.getAccount and xPlayer.getAccount('bank')
        if account then return tonumber(account.money) or 0 end
    end

    return nil
end

function Bridge.RemoveBankMoney(src, amount, reason)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end

    if Bridge.FrameworkName == 'qbox' then
        local ok, removed = pcall(function()
            return exports.qbx_core:RemoveMoney(src, 'bank', amount, reason or 'nexus-phone')
        end)
        if ok then return removed == true end
    end

    if (Bridge.FrameworkName == 'qbox' or Bridge.FrameworkName == 'qbcore') and QBCore then
        local player = QBCore.Functions.GetPlayer(src)
        if player and player.Functions and player.Functions.RemoveMoney then
            return player.Functions.RemoveMoney('bank', amount, reason or 'nexus-phone') == true
        end
    elseif Bridge.FrameworkName == 'esx' and ESX then
        local xPlayer = ESX.GetPlayerFromId(src)
        local account = xPlayer and xPlayer.getAccount and xPlayer.getAccount('bank')
        if not account or (tonumber(account.money) or 0) < amount then return false end
        xPlayer.removeAccountMoney('bank', amount, reason or 'nexus-phone')
        return true
    end

    return false
end

function Bridge.AddBankMoney(src, amount, reason)
    amount = math.floor(tonumber(amount) or 0)
    if amount <= 0 then return false end

    if Bridge.FrameworkName == 'qbox' then
        local ok, added = pcall(function()
            return exports.qbx_core:AddMoney(src, 'bank', amount, reason or 'nexus-phone')
        end)
        if ok then return added == true end
    end

    if (Bridge.FrameworkName == 'qbox' or Bridge.FrameworkName == 'qbcore') and QBCore then
        local player = QBCore.Functions.GetPlayer(src)
        if player and player.Functions and player.Functions.AddMoney then
            return player.Functions.AddMoney('bank', amount, reason or 'nexus-phone') == true
        end
    elseif Bridge.FrameworkName == 'esx' and ESX then
        local xPlayer = ESX.GetPlayerFromId(src)
        if xPlayer and xPlayer.addAccountMoney then
            xPlayer.addAccountMoney('bank', amount, reason or 'nexus-phone')
            return true
        end
    end

    return false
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
