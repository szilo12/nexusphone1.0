activeDevices = activeDevices or {}
local activeCalls = {}
local nextCallChannel = 1000
local nextCallId = 0
local callStartCooldowns = {}
local processedMessageRequests = {}
local finishCall

CreateThread(function()
    Wait(500)
    local fw = (Bridge and Bridge.FrameworkName and Bridge.FrameworkName:upper()) or 'STANDALONE'
    local oxmysqlStarted = GetResourceState('oxmysql') == 'started'
    local screenshotStarted = GetResourceState('screenshot-basic') == 'started'
    local uploadProvider = (Config.Upload and Config.Upload.Provider) or 'fivemanage'
    local apiKeyConfigured = false

    if not oxmysqlStarted then
        print('^1[NEXUS PHONE] ERROR: oxmysql is required.^7')
    end

    if not screenshotStarted then
        print('^1[NEXUS PHONE] ERROR: screenshot-basic is required for camera photos.^7')
    end

    if uploadProvider == 'fivemanage' then
        apiKeyConfigured = UploadProviders and UploadProviders['fivemanage'] and UploadProviders['fivemanage'].IsConfigured()
    elseif uploadProvider == 'imgur' then
        apiKeyConfigured = UploadProviders and UploadProviders['imgur'] and UploadProviders['imgur'].IsConfigured()
    elseif uploadProvider == 'discord' then
        apiKeyConfigured = UploadProviders and UploadProviders['discord'] and UploadProviders['discord'].IsConfigured()
    elseif uploadProvider == 's3' then
        apiKeyConfigured = UploadProviders and UploadProviders['s3'] and UploadProviders['s3'].IsConfigured()
    elseif uploadProvider == 'custom' then
        apiKeyConfigured = UploadProviders and UploadProviders['custom'] and UploadProviders['custom'].IsConfigured()
    else
        apiKeyConfigured = true
    end

    local db = oxmysqlStarted and 'oxmysql ✓' or '^1HIÁNYZIK (oxmysql nem fut!)^7'
    local sc = screenshotStarted and 'started ✓' or '^3nem fut (szükséges a fotózáshoz!)^7'
    local apiStatus = apiKeyConfigured and 'beállítva ✓' or '^1HIÁNYZIK (lásd config/media.lua & server.cfg)^7'

    print('^2[NEXUS PHONE] --------------------------------------------------^7')
    print(('^2[NEXUS PHONE]^7 Framework: ' .. fw .. ' ✓'))
    print(('^2[NEXUS PHONE]^7 Database: ' .. db))
    print(('^2[NEXUS PHONE]^7 Media Provider: ' .. uploadProvider:upper() .. ' ✓'))
    print(('^2[NEXUS PHONE]^7 Provider Config: ' .. apiStatus))
    print(('^2[NEXUS PHONE]^7 screenshot-basic: ' .. sc))
    print('^2[NEXUS PHONE] Nexus Phone (Multi-Server Edition) is ready.^7')
    print('^2[NEXUS PHONE] --------------------------------------------------^7')

    if not apiKeyConfigured then
        if uploadProvider == 'fivemanage' then
            print('^1[NEXUS PHONE] ERROR: Fivemanage Media API key is missing.^7')
            print('^3Add this to server.cfg:^7')
            print('^3set FIVEMANAGE_MEDIA_API_KEY "YOUR_MEDIA_API_KEY"^7')
        elseif uploadProvider == 'imgur' then
            print('^1[NEXUS PHONE] FIGYELEM: Imgur Client ID hiányzik!^7')
            print('^3Add hozzá a server.cfg fájlodhoz: set NEXUS_IMGUR_CLIENT_ID "A_TE_CLIENT_ID-D"^7')
        elseif uploadProvider == 'discord' then
            print('^1[NEXUS PHONE] FIGYELEM: Discord Webhook URL hiányzik!^7')
            print('^3Add hozzá a server.cfg fájlodhoz: set NEXUS_DISCORD_WEBHOOK "https://discord.com/api/webhooks/..."^7')
        elseif uploadProvider == 'custom' then
            print('^1[NEXUS PHONE] FIGYELEM: Egyedi Custom Endpoint nincs beállítva a config/media.lua-ban!^7')
        end
    end
end)

local function key(prefix, deviceId)
    return ('nexus-phone:%s:%s'):format(prefix, deviceId or 'unknown')
end

local function readJson(k, fallback)
    local raw = GetResourceKvpString(k)
    if not raw then return fallback end
    local ok, decoded = pcall(json.decode, raw)
    if not ok or type(decoded) ~= 'table' then return fallback end
    return decoded
end

local function writeJson(k, value)
    SetResourceKvp(k, json.encode(value))
end

local function randomId()
    return ('nx-%d-%06d-%06d'):format(os.time(), math.random(0, 999999), math.random(0, 999999))
end

local function allocateNumber()
    for _ = 1, 100 do
        local number = Config.NumberPrefix .. tostring(math.random(1000, 9999))
        if not GetResourceKvpString(key('number-owner', number)) and not GetResourceKvpString(key('number-reserved', number)) then
            return number
        end
    end
    return Config.NumberPrefix .. tostring(os.time() % 1000000)
end

local function normalizePhoneNumber(value)
    if type(value) ~= 'string' and type(value) ~= 'number' then return nil end
    local digits = tostring(value):gsub('%D', '')
    if #digits == 0 then return nil end
    local prefixLength = (digits:sub(1, 2) == '20' or digits:sub(1, 2) == '30' or digits:sub(1, 2) == '70') and 2 or 3
    if #digits <= prefixLength then return digits end
    return digits:sub(1, prefixLength) .. '-' .. digits:sub(prefixLength + 1)
end

local function frameForItem(itemName)
    if Config.UseModelItems then return Config.PhoneItems[itemName] end
    return nil
end

local function isPhoneItem(itemName)
    if Config.UseModelItems then return Config.PhoneItems[itemName] ~= nil end
    return itemName == Config.ItemName
end

local function ensureDevice(metadata, itemName)
    metadata = type(metadata) == 'table' and metadata or {}
    local changed = false
    if not metadata.phoneDeviceId then metadata.phoneDeviceId = randomId(); changed = true end
    if not metadata.phoneNumber then metadata.phoneNumber = allocateNumber(); changed = true end
    local itemFrame = frameForItem(itemName)
    if itemFrame and metadata.phoneFrame ~= itemFrame then metadata.phoneFrame = itemFrame; changed = true end
    metadata.label = metadata.label or ('NexusPhone (' .. metadata.phoneNumber .. ')')

    -- A fizikai item sajat szamat mindig lefoglaljuk, hogy uj item ne kaphassa meg.
    -- Shared modban viszont ez a rejtett item-szam nem lehet hivhato/SMS-celcim;
    -- ott csak a karakter kozos profil-szama kap number-owner bejegyzest.
    SetResourceKvp(key('number-reserved', metadata.phoneNumber), metadata.phoneDeviceId)
    if Config.SeparatePhones ~= false then
        SetResourceKvp(key('number-owner', metadata.phoneNumber), metadata.phoneDeviceId)
    end
    return metadata, changed
end

local function arePhonesSeparate()
    return Config.SeparatePhones ~= false
end

local function getOwnerIdentifier(src)
    if Bridge and Bridge.GetIdentifier then
        local identifier = Bridge.GetIdentifier(src)
        if identifier and identifier ~= 'unknown' then return tostring(identifier) end
    end

    return GetPlayerIdentifierByType(src, 'license') or ('player-' .. tostring(src))
end

--- A fizikai device ID es az adatbazis/KVP phone_id ket kulon fogalom.
--- SeparatePhones=true  -> phoneId == fizikai phoneDeviceId
--- SeparatePhones=false -> minden telefonitem ugyanazt a karakter-profilt hasznalja.
local function getPhoneProfileId(src, deviceId)
    if arePhonesSeparate() then return deviceId end
    return 'player:' .. getOwnerIdentifier(src)
end

local function lastDeviceKvpKey(src)
    return key('last-device', getOwnerIdentifier(src))
end

local function getLastDeviceId(src)
    return GetResourceKvpString(lastDeviceKvpKey(src))
end

local function rememberLastDevice(src, deviceId)
    if deviceId then SetResourceKvp(lastDeviceKvpKey(src), tostring(deviceId)) end
end

--- Shared modban a telefonszam is a karakter kozos telefonprofiljahoz tartozik.
--- Elso atallasnal megprobaljuk megtartani az aktualis fizikai telefon szamat, ha
--- azt nem hasznalja mar masik shared profil.
local function getOrCreateSharedPhoneNumber(src, phoneId, device)
    local identifier = getOwnerIdentifier(src)
    local sharedNumberKey = key('shared-number', identifier)
    local storedNumber = GetResourceKvpString(sharedNumberKey)

    if storedNumber and storedNumber ~= '' then
        SetResourceKvp(key('number-owner', storedNumber), phoneId)
        return storedNumber
    end

    local candidate = device and device.phoneNumber or nil
    if candidate then
        local currentOwner = GetResourceKvpString(key('number-owner', candidate))
        if currentOwner and currentOwner ~= phoneId and currentOwner ~= (device and device.phoneDeviceId) then
            candidate = nil
        end
    end

    local number = candidate or allocateNumber()
    SetResourceKvp(sharedNumberKey, number)
    SetResourceKvp(key('number-owner', number), phoneId)
    return number
end

local function makePhoneContext(src, device)
    local phoneId = getPhoneProfileId(src, device.phoneDeviceId)
    local phoneNumber = device.phoneNumber

    if not arePhonesSeparate() then
        phoneNumber = getOrCreateSharedPhoneNumber(src, phoneId, device)
    else
        SetResourceKvp(key('number-owner', phoneNumber), phoneId)
    end

    return {
        phoneId = phoneId,
        phoneDeviceId = device.phoneDeviceId,
        phoneNumber = phoneNumber,
        itemPhoneNumber = device.phoneNumber,
        phoneFrame = device.phoneFrame or Config.DefaultFrame,
    }
end

local function defaultProfile(context)
    local shared = not arePhonesSeparate()
    return {
        phoneId = context.phoneId or context.phoneDeviceId,
        deviceId = context.phoneDeviceId,
        phoneNumber = context.phoneNumber,
        locale = Config.Locale,
        defaultFrame = context.phoneFrame or Config.DefaultFrame,
        allowFrameChange = shared and (Config.AllowFrameChange ~= false) or ((not Config.UseModelItems) and Config.AllowFrameChange),
        settings = {}, contacts = {}, conversations = {}, callHistory = {},
        notifications = {}, photos = {}, bankData = {}, badges = {},
        nexusAccounts = { accounts = {}, activeAccountId = nil },
    }
end

local function loadProfile(context)
    local profileId = context.phoneId or context.phoneDeviceId
    local profile = readJson(key('profile', profileId), defaultProfile(context))

    profile.phoneId = profileId
    profile.deviceId = context.phoneDeviceId or profile.deviceId or profileId
    profile.phoneNumber = context.phoneNumber or profile.phoneNumber
    profile.locale = profile.locale or Config.Locale
    profile.settings = profile.settings or {}
    profile.contacts = profile.contacts or {}
    profile.conversations = profile.conversations or {}
    profile.callHistory = profile.callHistory or {}
    profile.notifications = profile.notifications or {}
    profile.photos = profile.photos or {}
    profile.bankData = profile.bankData or {}
    profile.badges = profile.badges or {}
    profile.nexusAccounts = type(profile.nexusAccounts) == 'table'
        and profile.nexusAccounts or { accounts = {}, activeAccountId = nil }
    profile.nexusAccounts.accounts = type(profile.nexusAccounts.accounts) == 'table'
        and profile.nexusAccounts.accounts or {}

    if arePhonesSeparate() then
        -- Kulon telefon mod: az item modellje a sajat keszulek frame-je.
        profile.defaultFrame = context.phoneFrame or profile.defaultFrame or Config.DefaultFrame
        profile.allowFrameChange = (not Config.UseModelItems) and Config.AllowFrameChange
        if Config.UseModelItems then profile.settings.frameId = profile.defaultFrame end
    else
        -- Kozos telefon mod: a frame is a kozos profil beallitasa, ezert a Settingsbol valtoztathato.
        profile.defaultFrame = profile.settings.frameId or profile.defaultFrame or context.phoneFrame or Config.DefaultFrame
        profile.settings.frameId = profile.settings.frameId or profile.defaultFrame
        profile.allowFrameChange = Config.AllowFrameChange ~= false
    end

    return profile
end

local function saveProfile(phoneId, profile)
    if phoneId and type(profile) == 'table' then
        profile.phoneId = phoneId
        writeJson(key('profile', phoneId), profile)
    end
end

local function cloneMetadata(metadata)
    local copy = {}
    if type(metadata) == 'table' then
        for metadataKey, metadataValue in pairs(metadata) do
            copy[metadataKey] = metadataValue
        end
    end
    return copy
end

--- Visszaadja az inventoryban lévő összes Nexus telefont.
--- A slot NEM része a telefon identitásának; csak azt mondja meg, hol van éppen az item.
local function getInventoryPhoneItems(src)
    if GetResourceState('ox_inventory') ~= 'started' or Config.Inventory == 'standalone' then
        return {}
    end

    local ok, items = pcall(function()
        return exports.ox_inventory:GetInventoryItems(src)
    end)

    if not ok or type(items) ~= 'table' then
        return {}
    end

    local phones = {}
    for _, item in pairs(items) do
        if item and item.slot and isPhoneItem(item.name) then
            phones[#phones + 1] = item
        end
    end
    return phones
end

--- Csak VALÓDI metadata-duplikációt javít.
--- Ha ugyanaz az item másik slotba kerül, az inventoryban csak egy példány lesz az adott
--- phoneDeviceId-val, ezért az ID változatlan marad. Ha viszont két külön slotban tényleg
--- ugyanaz az ID szerepel, a legalacsonyabb slot marad az eredeti, a többi új identitást kap.
local function findInventoryPhoneByDeviceId(src, deviceId)
    if not deviceId then return nil end
    for _, item in ipairs(getInventoryPhoneItems(src)) do
        local metadata = type(item.metadata) == 'table' and item.metadata or {}
        if metadata.phoneDeviceId == deviceId then
            return item
        end
    end
    return nil
end

--- F1 / resource restart utan eloszor azt a fizikai keszuleket probaljuk visszavalasztani,
--- amelyiket a jatekos legutobb hasznalta, felteteve hogy az item meg nala van.
local function getPreferredInventoryPhone(src)
    local lastDeviceId = getLastDeviceId(src)
    local preferred = lastDeviceId and findInventoryPhoneByDeviceId(src, lastDeviceId) or nil
    if preferred then return preferred end

    local phones = getInventoryPhoneItems(src)
    table.sort(phones, function(a, b)
        return (tonumber(a.slot) or 999999) < (tonumber(b.slot) or 999999)
    end)
    return phones[1]
end

local function cleanupSharedPhysicalNumberRoutes(src, sharedNumber)
    if arePhonesSeparate() then return end
    for _, item in ipairs(getInventoryPhoneItems(src)) do
        local metadata = type(item.metadata) == 'table' and item.metadata or {}
        local number = metadata.phoneNumber
        local deviceId = metadata.phoneDeviceId
        if number and number ~= sharedNumber and deviceId then
            local ownerKey = key('number-owner', number)
            if GetResourceKvpString(ownerKey) == deviceId then
                DeleteResourceKvp(ownerKey)
            end
        end
    end
end

local function copyKvpIfMissing(prefix, fromId, toId)
    if not fromId or not toId or fromId == toId then return end
    local targetKey = key(prefix, toId)
    if GetResourceKvpString(targetKey) then return end
    local sourceRaw = GetResourceKvpString(key(prefix, fromId))
    if sourceRaw then SetResourceKvp(targetKey, sourceRaw) end
end

--- SeparatePhones true -> false elso inditasakor a tenylegesen megnyitott fizikai telefon
--- profiljat tesszuk a kozos karakter-profil alapjava. Nem olvasztunk ossze mas, esetleg
--- mar eladott keszulekeket. A galeria phone_id-ja is ugyanarra a kozos profile ID-ra kerul.
local function migrateToSharedProfileIfNeeded(src, currentDevice, context)
    if arePhonesSeparate() then return end
    if not context or not context.phoneId then return end

    -- Kulon migration marker kell, mert egy korabbi hibas shared profil mar letezhet ugy is,
    -- hogy a regi physical phone_id alatt maradtak a fotok.
    local migrationKey = key('shared-migration-v2', context.phoneId)
    if GetResourceKvpString(migrationKey) then return end

    -- Az a keszulek lesz a shared profil alapja, amelyiket most tenylegesen megnyitjuk.
    -- F1/resource restart utan a requestOpen eleve a legutobb hasznalt fizikai itemet
    -- valasztja vissza; explicit inventory-kattintasnal pedig a kattintott keszulek nyer.
    local sourceDeviceId = currentDevice.phoneDeviceId

    if not GetResourceKvpString(key('profile', context.phoneId)) then
        local oldProfile = readJson(key('profile', sourceDeviceId), nil)
        if type(oldProfile) == 'table' then
            oldProfile.phoneId = context.phoneId
            oldProfile.deviceId = currentDevice.phoneDeviceId
            oldProfile.phoneNumber = context.phoneNumber
            oldProfile.allowFrameChange = Config.AllowFrameChange ~= false
            oldProfile.settings = oldProfile.settings or {}
            oldProfile.defaultFrame = oldProfile.settings.frameId or oldProfile.defaultFrame or currentDevice.phoneFrame or Config.DefaultFrame
            oldProfile.settings.frameId = oldProfile.settings.frameId or oldProfile.defaultFrame
            saveProfile(context.phoneId, oldProfile)
        end
    end

    for _, prefix in ipairs({ 'setup', 'installs', 'layout', 'music' }) do
        copyKvpIfMissing(prefix, sourceDeviceId, context.phoneId)
    end

    -- A regi Galeria nem veszhet el modvaltaskor. Csak a most megnyitott/legutobb
    -- valasztott fizikai telefon kepeit koltoztetjuk a kozos phone_id ala.
    local migrationOk = true
    if sourceDeviceId ~= context.phoneId and MySQL and MySQL.update and MySQL.update.await then
        local ownerIdentifier = getOwnerIdentifier(src)
        local ok, affected = pcall(function()
            return MySQL.update.await(
                'UPDATE `nexus_phone_photos` SET `phone_id` = ? WHERE `phone_id` = ? AND `owner_identifier` = ?',
                { context.phoneId, sourceDeviceId, ownerIdentifier }
            )
        end)
        migrationOk = ok
        if Config.Debug then
            print(('^3[NEXUS PHONE DEBUG]^7 Shared-profile migration %s -> %s, photos=%s, ok=%s'):format(
                tostring(sourceDeviceId), tostring(context.phoneId), tostring(affected or 0), tostring(ok)
            ))
        end
    end

    if migrationOk then
        SetResourceKvp(migrationKey, tostring(sourceDeviceId))
    end
end

local function repairDuplicateDeviceMetadata(src, slot, metadata)
    if not (Config.DeviceIdentity and Config.DeviceIdentity.RepairDuplicateMetadata) then
        return metadata, false
    end
    if not slot or type(metadata) ~= 'table' or not metadata.phoneDeviceId then
        return metadata, false
    end
    if GetResourceState('ox_inventory') ~= 'started' or Config.Inventory == 'standalone' then
        return metadata, false
    end

    local matchingSlots = {}
    for _, item in ipairs(getInventoryPhoneItems(src)) do
        local itemMetadata = type(item.metadata) == 'table' and item.metadata or {}
        if itemMetadata.phoneDeviceId == metadata.phoneDeviceId then
            matchingSlots[#matchingSlots + 1] = tonumber(item.slot)
        end
    end

    if #matchingSlots <= 1 then
        return metadata, false
    end

    table.sort(matchingSlots)
    local canonicalSlot = matchingSlots[1]
    if tonumber(slot) == canonicalSlot then
        return metadata, false
    end

    local repaired = cloneMetadata(metadata)
    repaired.phoneDeviceId = nil
    repaired.phoneNumber = nil
    repaired.label = nil

    if Config.Debug then
        print(('^3[NEXUS PHONE DEBUG]^7 Duplicate phone metadata repaired in slot %s; original stays in slot %s.'):format(tostring(slot), tostring(canonicalSlot)))
    end

    return repaired, true
end

local function openDevice(src, metadata, slot, itemName, options)
    options = type(options) == 'table' and options or {}
    -- A slot csak az item helye. A fizikai identitas mindig metadata.phoneDeviceId.
    local repairedMetadata, duplicateRepaired = repairDuplicateDeviceMetadata(src, slot, metadata)
    local device, changed = ensureDevice(repairedMetadata, itemName)
    changed = changed or duplicateRepaired

    -- A player has one NUI/voice endpoint, therefore changing the physical
    -- inventory phone must terminate a call that belongs to the old device.
    local previousDevice = activeDevices[src]
    if previousDevice and previousDevice.deviceId ~= device.phoneDeviceId and activeCalls[src] and finishCall
        and options.preserveCall ~= true then
        finishCall(src, 'device_switched')
    end

    if changed and slot and GetResourceState('ox_inventory') == 'started' then
        local ok, err = pcall(function()
            exports.ox_inventory:SetMetadata(src, slot, device)
        end)
        if not ok then
            print(('^1[NEXUS PHONE]^7 Failed to persist phone metadata for slot %s: %s'):format(tostring(slot), tostring(err)))
        end
    end

    local context = makePhoneContext(src, device)
    cleanupSharedPhysicalNumberRoutes(src, context.phoneNumber)
    migrateToSharedProfileIfNeeded(src, device, context)
    local profile = loadProfile(context)

    activeDevices[src] = {
        deviceId = device.phoneDeviceId,       -- fizikai inventory item
        phoneId = context.phoneId,             -- adatbazis/KVP profil kulcs
        phoneNumber = context.phoneNumber,
        itemPhoneNumber = device.phoneNumber,
        frameId = profile.defaultFrame or context.phoneFrame,
        itemFrameId = device.phoneFrame,
        slot = slot,
        itemName = itemName,
        ownerIdentifier = getOwnerIdentifier(src),
        peekOnly = options.peekOnly == true,
    }

    rememberLastDevice(src, device.phoneDeviceId)

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG]^7 Open phone: src=%s deviceId=%s phoneId=%s separate=%s slot=%s'):format(
            tostring(src), tostring(device.phoneDeviceId), tostring(context.phoneId), tostring(arePhonesSeparate()), tostring(slot)
        ))
    end

    TriggerClientEvent('nexus-phone:openDevice', src, profile, {
        peekOnly = options.peekOnly == true,
    })
end

--- Megkeresi az aktív fizikai telefont az inventoryban akkor is, ha közben másik slotba került.
--- Így a Galéria/Kamera/Üzenetek nem egy régi slothoz, hanem a phoneDeviceId-hoz kötődnek.
function GetActivePhoneDevice(src)
    local active = activeDevices[src]
    if not active then return nil end

    if GetResourceState('ox_inventory') ~= 'started' or Config.Inventory == 'standalone' then
        return active
    end

    if active.slot then
        local ok, slotItem = pcall(function()
            return exports.ox_inventory:GetSlot(src, active.slot)
        end)
        if ok and slotItem and isPhoneItem(slotItem.name) then
            local metadata = type(slotItem.metadata) == 'table' and slotItem.metadata or {}
            if metadata.phoneDeviceId == active.deviceId then
                return active
            end
        end
    end

    -- A slot megváltozhat, a phoneDeviceId viszont nem. Keressük meg ugyanazt a fizikai itemet.
    for _, item in ipairs(getInventoryPhoneItems(src)) do
        local metadata = type(item.metadata) == 'table' and item.metadata or {}
        if metadata.phoneDeviceId == active.deviceId then
            active.slot = item.slot
            active.itemName = item.name
            active.itemFrameId = metadata.phoneFrame or frameForItem(item.name) or active.itemFrameId
            active.itemPhoneNumber = metadata.phoneNumber or active.itemPhoneNumber

            -- Kulon telefon modban az item frame/szam maga a profil resze.
            -- Kozos modban viszont a kozos profile frame/szamat nem irhatja felul egy slotmozgas.
            if arePhonesSeparate() then
                active.phoneId = active.deviceId
                active.frameId = active.itemFrameId or active.frameId
                active.phoneNumber = active.itemPhoneNumber or active.phoneNumber
            end
            return active
        end
    end

    -- A telefon már nincs a játékos inventoryjában. Ne használjunk player identifier fallbackot.
    activeDevices[src] = nil
    return nil
end

function GetActivePhoneId(src)
    local active = GetActivePhoneDevice(src)
    return active and active.phoneId or nil
end

RegisterNetEvent('nexus-phone:requestOpen', function(slot, suppliedMetadata, suppliedItemName, fromItemUse)
    local src = source
    if GetResourceState('ox_inventory') == 'started' and Config.Inventory ~= 'standalone' then
        slot = tonumber(slot)
        if slot then
            local item = exports.ox_inventory:GetSlot(src, slot)
            if item and isPhoneItem(item.name) then return openDevice(src, item.metadata, slot, item.name) end
        end

        -- Ha egy konkret inventory itemre kattintottak, csak ugyanazt az
        -- itemtipust keressuk. Igy az iPhone soha nem esik vissza egy S25-re.
        if fromItemUse == true then
            -- Duplikalt modellek esetén tilos az "első ilyen item" fallback,
            -- mert az egy masik fizikai telefon profiljat nyitna meg.
            TriggerClientEvent('nexus-phone:noPhoneItem', src)
            return
        end

        -- F1 / parancs es resource restart utani elso nyitas: ugyanazt a fizikai
        -- keszuleket valasztjuk vissza, amelyiket a jatekos legutobb hasznalta.
        local preferred = getPreferredInventoryPhone(src)
        if preferred then
            return openDevice(src, preferred.metadata, preferred.slot, preferred.name)
        end
        TriggerClientEvent('nexus-phone:noPhoneItem', src)
        return
    end
    if Config.RequireItem and Config.Inventory ~= 'standalone' then
        TriggerClientEvent('nexus-phone:noPhoneItem', src)
        return
    end
    local identifier = GetPlayerIdentifierByType(src, 'license') or ('player-' .. src)
    openDevice(src, suppliedMetadata or { phoneDeviceId = identifier }, nil, Config.ItemName)
end)

RegisterNetEvent('nexus-phone:openSecondaryDevice', function(request)
    local src = source
    request = type(request) == 'table' and request or {}
    if not arePhonesSeparate() or not request.deviceId then return end
    if request.phoneId and tostring(request.phoneId) ~= tostring(request.deviceId) then return end

    local item = findInventoryPhoneByDeviceId(src, request.deviceId)
    if not item then return end
    openDevice(src, item.metadata, item.slot, item.name)
end)

RegisterNetEvent('nexus-phone:promotePeekDevice', function(context)
    local src = source
    local active = activeDevices[src]
    if not active or type(context) ~= 'table' then return end
    if context.deviceId and tostring(context.deviceId) ~= tostring(active.deviceId) then return end
    if context.phoneId and tostring(context.phoneId) ~= tostring(active.phoneId) then return end
    active.peekOnly = false
end)

--- Visszafele kompatibilis szerveroldali ox_inventory export.
--- Az uj telepitesekhez a client.export = 'nexus-phone.usePhone' ajanlott; a szerver
--- minden esetben GetSlot-tal ujra ellenorzi a kliens altal megadott slotot.
exports('usePhoneItem', function(event, item, inventory, slot, data)
    if event ~= 'usingItem' then return end

    local src = nil
    if type(inventory) == 'table' then
        src = tonumber(inventory.id)
    else
        src = tonumber(inventory)
    end
    slot = tonumber(slot)

    if not src or not slot then return end

    local slotItem = exports.ox_inventory:GetSlot(src, slot)
    if not slotItem or not isPhoneItem(slotItem.name) then
        TriggerClientEvent('nexus-phone:noPhoneItem', src)
        return
    end

    openDevice(src, slotItem.metadata, slot, slotItem.name)
end)

--- Már az item létrehozásakor egyedi device ID-t és telefonszámot adunk.
--- Így minden stack=false telefon valóban külön fizikai készülék, és az identitása
--- átadáskor / slotmozgatáskor a metadata részeként vele együtt mozog.
local oxPhoneCreateHookId = nil
local function registerOxPhoneCreateHook()
    if not (Config.DeviceIdentity and Config.DeviceIdentity.AssignOnCreate) then return end
    if GetResourceState('ox_inventory') ~= 'started' then return end
    if oxPhoneCreateHookId then return end

    local itemFilter = {}
    if Config.UseModelItems then
        for itemName in pairs(Config.PhoneItems) do
            itemFilter[itemName] = true
        end
    else
        itemFilter[Config.ItemName] = true
    end

    local ok, hookId = pcall(function()
        return exports.ox_inventory:registerHook('createItem', function(payload)
            local itemName = payload and payload.item and payload.item.name
            if not itemName or not isPhoneItem(itemName) then
                return payload and payload.metadata or {}
            end

            local metadata = cloneMetadata(payload.metadata)
            local device = ensureDevice(metadata, itemName)
            return device
        end, {
            itemFilter = itemFilter
        })
    end)

    if ok then
        oxPhoneCreateHookId = hookId
        if Config.Debug then
            print('^2[NEXUS PHONE DEBUG]^7 ox_inventory phone createItem hook registered.')
        end
    else
        print(('^3[NEXUS PHONE]^7 Could not register ox_inventory createItem hook: %s'):format(tostring(hookId)))
    end
end

CreateThread(function()
    -- ox_inventory normál esetben már elindult, de adjunk neki rövid időt az exportokhoz.
    for _ = 1, 20 do
        if GetResourceState('ox_inventory') == 'started' then
            registerOxPhoneCreateHook()
            break
        end
        Wait(500)
    end
end)

RegisterNetEvent('nexus-phone:deviceClosed', function()
    local src = source
    if activeCalls[src] and finishCall then
        local call = activeCalls[src]
        local reason = call.status == 'active' and 'ended' or (call.caller == src and 'cancelled' or 'declined')
        finishCall(src, reason)
    end
    if Config.DeviceIdentity == nil or Config.DeviceIdentity.ClearActiveOnClose ~= false then
        activeDevices[src] = nil
    end
end)

local function contextFromActive(active)
    return {
        phoneId = active.phoneId,
        phoneDeviceId = active.deviceId,
        phoneNumber = active.phoneNumber,
        phoneFrame = active.frameId or active.itemFrameId or Config.DefaultFrame,
    }
end

local function requestMatchesActiveDevice(active, data)
    if not active then return false end
    if type(data) ~= 'table' then return true end
    if data.deviceId and tostring(data.deviceId) ~= tostring(active.deviceId) then return false end
    if data.phoneId and tostring(data.phoneId) ~= tostring(active.phoneId) then return false end
    return true
end

RegisterNetEvent('nexus-phone:getSetupState', function(data)
    local src, active = source, activeDevices[source]
    if not requestMatchesActiveDevice(active, data) then return end
    local payload = readJson(key('setup', active.phoneId), { completed = false, owner = '', completedAt = nil })
    payload.deviceId = active.deviceId
    payload.phoneId = active.phoneId
    TriggerClientEvent('nexus-phone:setupState', src, payload)
end)

RegisterNetEvent('nexus-phone:saveSetupState', function(data)
    local active = activeDevices[source]
    if type(data) ~= 'table' or not requestMatchesActiveDevice(active, data) then return end
    writeJson(key('setup', active.phoneId), { completed = data.completed == true, owner = data.owner or '', completedAt = data.completedAt })
end)

RegisterNetEvent('nexus-phone:getInstalledApps', function(data)
    local src, active = source, activeDevices[source]
    if not requestMatchesActiveDevice(active, data) then return end
    local payload = readJson(key('installs', active.phoneId), { installed = {}, accounts = {} })
    payload.phoneId = active.phoneId
    payload.deviceId = active.deviceId
    TriggerClientEvent('nexus-phone:installedApps', src, payload)
end)

RegisterNetEvent('nexus-phone:saveInstalledApps', function(data)
    local active = activeDevices[source]
    if type(data) ~= 'table' or not requestMatchesActiveDevice(active, data) then return end
    writeJson(key('installs', active.phoneId), { installed = data.installed or {}, accounts = data.accounts or {} })
end)

RegisterNetEvent('nexus-phone:getAppLayout', function(data)
    local src, active = source, activeDevices[source]
    if not requestMatchesActiveDevice(active, data) then return end
    local payload = readJson(key('layout', active.phoneId), { gridSlots = false, dockAppIds = false })
    payload.phoneId = active.phoneId
    payload.deviceId = active.deviceId
    TriggerClientEvent('nexus-phone:appLayout', src, payload)
end)

RegisterNetEvent('nexus-phone:saveAppLayout', function(data)
    local active = activeDevices[source]
    if type(data) ~= 'table' or not requestMatchesActiveDevice(active, data) then return end
    writeJson(key('layout', active.phoneId), {
        gridSlots = type(data.gridSlots) == 'table' and data.gridSlots or false,
        dockAppIds = type(data.dockAppIds) == 'table' and data.dockAppIds or false,
    })
end)

RegisterNetEvent('nexus-phone:getMusicLibrary', function(data)
    local src, active = source, activeDevices[source]
    if not requestMatchesActiveDevice(active, data) then return end
    local payload = readJson(key('music', active.phoneId), { playlists = {} })
    payload.phoneId = active.phoneId
    payload.deviceId = active.deviceId
    TriggerClientEvent('nexus-phone:musicLibrary', src, payload)
end)

RegisterNetEvent('nexus-phone:saveMusicLibrary', function(data)
    local active = activeDevices[source]
    if type(data) ~= 'table' or not requestMatchesActiveDevice(active, data) then return end
    writeJson(key('music', active.phoneId), { playlists = type(data.playlists) == 'table' and data.playlists or {} })
end)

RegisterNetEvent('nexus-phone:saveSettings', function(data)
    local active = activeDevices[source]
    if type(data) ~= 'table' or not requestMatchesActiveDevice(active, data) then return end
    local settings = type(data.settings) == 'table' and data.settings or data

    local profile = loadProfile(contextFromActive(active))
    if arePhonesSeparate() and Config.UseModelItems then
        -- Kulon fizikai keszulek modban a modell item hatarozza meg a frame-et.
        settings.frameId = active.itemFrameId or active.frameId or Config.DefaultFrame
    elseif not arePhonesSeparate() and settings.frameId then
        -- Kozos modban a frame a kozos profil resze, Settingsbol valtoztathato.
        active.frameId = settings.frameId
    end

    profile.settings = settings
    profile.locale = settings.locale or profile.locale
    profile.defaultFrame = settings.frameId or profile.defaultFrame
    saveProfile(active.phoneId, profile)
end)

RegisterNetEvent('nexus-phone:saveNexusAccounts', function(data)
    local active = activeDevices[source]
    if type(data) ~= 'table' or not requestMatchesActiveDevice(active, data) then return end

    local accounts = {}
    if type(data.accounts) == 'table' then
        for _, account in ipairs(data.accounts) do
            if type(account) == 'table' and type(account.id) == 'string' and account.id ~= '' then
                accounts[#accounts + 1] = account
                if #accounts >= 10 then break end
            end
        end
    end

    local activeAccountId = type(data.activeAccountId) == 'string' and data.activeAccountId or nil
    if activeAccountId then
        local found = false
        for _, account in ipairs(accounts) do
            if account.id == activeAccountId then found = true break end
        end
        if not found then activeAccountId = nil end
    end

    local profile = loadProfile(contextFromActive(active))
    profile.nexusAccounts = { accounts = accounts, activeAccountId = activeAccountId }
    saveProfile(active.phoneId, profile)
end)

RegisterNetEvent('nexus-phone:clearBadge', function(data)
    local active = activeDevices[source]
    if not active or type(data) ~= 'table' then return end
    local profile = loadProfile(contextFromActive(active))
    profile.badges[data.appId or data.app or ''] = nil
    saveProfile(active.phoneId, profile)
end)

local function onlineSourceForPhoneId(phoneId, autoOpen)
    for playerSrc, device in pairs(activeDevices) do
        if tostring(device.phoneId) == tostring(phoneId) then return playerSrc, false, nil end
    end

    if GetResourceState('ox_inventory') ~= 'started' then return nil, false, nil end

    local hiddenPeek = Config.HiddenPeek or {}
    local useIncomingPeek = hiddenPeek.Enabled ~= false and hiddenPeek.ShowIncomingCalls ~= false

    for _, playerId in ipairs(GetPlayers()) do
        local playerSrc = tonumber(playerId)

        if not arePhonesSeparate() then
            -- Shared mod: a phoneId karakterhez kotott, nem fizikai itemhez.
            if getPhoneProfileId(playerSrc, nil) == phoneId then
                local preferred = getPreferredInventoryPhone(playerSrc)
                if preferred then
                    if autoOpen then
                        openDevice(playerSrc, preferred.metadata, preferred.slot, preferred.name, { peekOnly = useIncomingPeek })
                        return playerSrc, false, preferred
                    end
                    return playerSrc, activeDevices[playerSrc] ~= nil, preferred
                end
            end
        else
            local item = findInventoryPhoneByDeviceId(playerSrc, phoneId)
            if item then
                local current = activeDevices[playerSrc]
                if current and tostring(current.phoneId) ~= tostring(phoneId) then
                    -- A jatekos kezeben mar egy masik fizikai telefon van. Ezt nem
                    -- csereljuk le: a kliens a masodik telefont kulon peek-kent mutatja.
                    return playerSrc, true, item
                end
                -- Do not destroy an existing call by silently replacing the
                -- participant's active physical phone. The caller will get busy.
                if activeCalls[playerSrc] then return playerSrc, false, item end
                if autoOpen then
                    openDevice(playerSrc, item.metadata, item.slot, item.name, { peekOnly = useIncomingPeek })
                    return playerSrc, false, item
                end
                return playerSrc, true, item
            end
        end
    end

    return nil, false, nil
end


-- --------------------------------------------------------------------------
-- Nexus Maps: temporary live-location sessions
-- --------------------------------------------------------------------------
local liveMapSessions = {}
local liveMapOwnerSessions = {}

local function mapsLiveConfig()
    local maps = (Config and Config.Maps) or {}
    return type(maps.LiveShare) == 'table' and maps.LiveShare or {}
end

local function mapNowMs()
    return os.time() * 1000
end

local function sanitizeLivePoint(point, src)
    point = type(point) == 'table' and point or {}

    -- OneSync alatt a szerver saját entity koordinátája az elsődleges forrás.
    local ped = GetPlayerPed(src)
    if ped and ped ~= 0 then
        local okCoords, coords = pcall(GetEntityCoords, ped)
        if okCoords and coords then
            local heading = 0.0
            pcall(function() heading = GetEntityHeading(ped) + 0.0 end)
            return {
                x = coords.x + 0.0,
                y = coords.y + 0.0,
                z = coords.z + 0.0,
                heading = heading,
                updatedAt = mapNowMs(),
            }
        end
    end

    local x, y = tonumber(point.x), tonumber(point.y)
    if not x or not y then return nil end
    if math.abs(x) > 20000 or math.abs(y) > 20000 then return nil end
    return {
        x = x,
        y = y,
        z = tonumber(point.z),
        heading = tonumber(point.heading),
        updatedAt = tonumber(point.updatedAt) or mapNowMs(),
    }
end

local function liveSessionPayload(session, point)
    point = point or session.lastPoint or {}
    return {
        sessionId = session.id,
        x = point.x,
        y = point.y,
        z = point.z,
        heading = point.heading,
        label = session.label,
        ownerNumber = session.ownerNumber,
        active = session.active ~= false,
        expiresAt = session.expiresAt,
        updatedAt = point.updatedAt or mapNowMs(),
    }
end

local function removeOwnerLiveSession(owner, sessionId)
    local sessions = liveMapOwnerSessions[owner]
    if not sessions then return end
    sessions[sessionId] = nil
    if next(sessions) == nil then liveMapOwnerSessions[owner] = nil end
end

local function rejectLiveMapShare(src, sessionId, reason)
    TriggerClientEvent('nexus-phone:mapsLiveShareRejected', src, {
        sessionId = tostring(sessionId or ''),
        error = reason or 'rejected',
    })
end

local function endLiveMapSession(sessionId, reason)
    local session = liveMapSessions[sessionId]
    if not session then return end
    session.active = false
    session.expiresAt = math.min(tonumber(session.expiresAt) or mapNowMs(), mapNowMs())

    local ended = {
        sessionId = sessionId,
        expiresAt = session.expiresAt,
        reason = reason or 'ended',
    }

    if GetPlayerName(session.ownerSource) then
        TriggerClientEvent('nexus-phone:mapsLiveShareEnded', session.ownerSource, ended)
    end

    for phoneId in pairs(session.recipientPhoneIds or {}) do
        local targetSrc = session.recipientSources and session.recipientSources[phoneId] or nil
        if not targetSrc or not GetPlayerName(targetSrc) then
            targetSrc = select(1, onlineSourceForPhoneId(phoneId, false))
        end
        if targetSrc and targetSrc ~= session.ownerSource then
            TriggerClientEvent('nexus-phone:mapsLiveShareEnded', targetSrc, ended)
        end
    end

    liveMapSessions[sessionId] = nil
    removeOwnerLiveSession(session.ownerSource, sessionId)
end

RegisterNetEvent('nexus-phone:mapsStartLiveShare', function(data)
    local src = source
    local liveCfg = mapsLiveConfig()
    data = type(data) == 'table' and data or {}
    local sessionId = tostring(data.sessionId or ''):sub(1, 96)

    if liveCfg.Enabled == false then
        rejectLiveMapShare(src, sessionId, 'disabled')
        return
    end

    local active = GetActivePhoneDevice(src)
    if not active then
        rejectLiveMapShare(src, sessionId, 'no_active_phone')
        return
    end

    if sessionId == '' or liveMapSessions[sessionId] then
        rejectLiveMapShare(src, sessionId, 'invalid_session')
        return
    end

    liveMapOwnerSessions[src] = liveMapOwnerSessions[src] or {}
    local sessionCount = 0
    for _ in pairs(liveMapOwnerSessions[src]) do sessionCount = sessionCount + 1 end
    local maxSessions = math.max(1, math.min(10, tonumber(liveCfg.MaxSessionsPerPlayer) or 4))
    if sessionCount >= maxSessions then
        rejectLiveMapShare(src, sessionId, 'too_many_sessions')
        return
    end

    local maxDuration = math.max(60, tonumber(liveCfg.MaxDuration) or 3600)
    local duration = math.max(60, math.min(maxDuration, tonumber(data.duration) or tonumber(liveCfg.DefaultDuration) or 900))
    local point = sanitizeLivePoint(data.initial, src)
    if not point then
        rejectLiveMapShare(src, sessionId, 'invalid_position')
        return
    end

    local recipientPhoneIds = {}
    local recipientSources = {}
    local seenNumbers = {}
    local targets = type(data.targetNumbers) == 'table' and data.targetNumbers or {}

    for _, rawNumber in ipairs(targets) do
        local number = normalizePhoneNumber(rawNumber)
        if number and number ~= '' and number ~= active.phoneNumber and not seenNumbers[number] then
            seenNumbers[number] = true
            local phoneId = GetResourceKvpString(key('number-owner', number))
            if phoneId then
                recipientPhoneIds[phoneId] = number
                local targetSrc = select(1, onlineSourceForPhoneId(phoneId, false))
                if targetSrc and targetSrc ~= src then recipientSources[phoneId] = targetSrc end
            end
        end
    end

    if next(recipientPhoneIds) == nil then
        rejectLiveMapShare(src, sessionId, 'no_recipients')
        return
    end

    local session = {
        id = sessionId,
        ownerSource = src,
        ownerPhoneId = active.phoneId,
        ownerDeviceId = active.deviceId,
        ownerNumber = active.phoneNumber,
        label = tostring(data.label or 'Élő helyzet'):sub(1, 128),
        active = true,
        expiresAt = mapNowMs() + duration * 1000,
        lastPoint = point,
        lastBroadcastAt = 0,
        lastResolveAt = 0,
        recipientPhoneIds = recipientPhoneIds,
        recipientSources = recipientSources,
    }

    liveMapSessions[sessionId] = session
    liveMapOwnerSessions[src][sessionId] = true

    TriggerClientEvent('nexus-phone:mapsLiveShareAccepted', src, {
        sessionId = sessionId,
        ownerNumber = active.phoneNumber,
        expiresAt = session.expiresAt,
        active = true,
    })

    for phoneId in pairs(recipientPhoneIds) do
        local targetSrc = recipientSources[phoneId]
        if targetSrc and targetSrc ~= src then
            TriggerClientEvent('nexus-phone:mapsLiveShareStarted', targetSrc, {
                sessionId = sessionId,
                ownerNumber = active.phoneNumber,
                label = session.label,
                expiresAt = session.expiresAt,
                initial = point,
            })
        end
    end
end)

RegisterNetEvent('nexus-phone:mapsLivePosition', function(sessionId, point)
    local src = source
    sessionId = tostring(sessionId or '')
    local session = liveMapSessions[sessionId]
    if not session or session.ownerSource ~= src or session.active == false then return end

    local now = mapNowMs()
    if now >= (tonumber(session.expiresAt) or 0) then
        endLiveMapSession(sessionId, 'expired')
        return
    end

    -- A live share annak a fizikai telefonnak a sessionje marad, amelyikről elindították.
    -- Ha SeparatePhones módban az item már nincs a küldőnél, a megosztás megszűnik.
    if arePhonesSeparate() and GetResourceState('ox_inventory') == 'started' and session.ownerDeviceId then
        if not findInventoryPhoneByDeviceId(src, session.ownerDeviceId) then
            endLiveMapSession(sessionId, 'phone_transferred')
            return
        end
    end

    local minInterval = math.max(400, tonumber(mapsLiveConfig().UpdateInterval) or 1000)
    if now - (session.lastBroadcastAt or 0) < minInterval * 0.7 then return end

    local safePoint = sanitizeLivePoint(point, src)
    if not safePoint then return end
    session.lastPoint = safePoint
    session.lastBroadcastAt = now

    -- Ha valaki közben újra belép / megnyitja a telefont, időnként újra feloldjuk a source-át.
    if now - (session.lastResolveAt or 0) >= 5000 then
        session.lastResolveAt = now
        for phoneId in pairs(session.recipientPhoneIds) do
            local targetSrc = session.recipientSources[phoneId]
            if not targetSrc or not GetPlayerName(targetSrc) then
                targetSrc = select(1, onlineSourceForPhoneId(phoneId, false))
                session.recipientSources[phoneId] = targetSrc
                if targetSrc and targetSrc ~= src then
                    TriggerClientEvent('nexus-phone:mapsLiveShareStarted', targetSrc, {
                        sessionId = session.id,
                        ownerNumber = session.ownerNumber,
                        label = session.label,
                        expiresAt = session.expiresAt,
                        initial = safePoint,
                    })
                end
            end
        end
    end

    local payload = liveSessionPayload(session, safePoint)
    for phoneId in pairs(session.recipientPhoneIds) do
        local targetSrc = session.recipientSources[phoneId]
        if targetSrc and targetSrc ~= src and GetPlayerName(targetSrc) then
            TriggerClientEvent('nexus-phone:mapsLivePosition', targetSrc, payload)
        end
    end
end)

RegisterNetEvent('nexus-phone:mapsStopLiveShare', function(sessionId)
    local src = source
    sessionId = tostring(sessionId or '')
    local session = liveMapSessions[sessionId]
    if not session or session.ownerSource ~= src then return end
    endLiveMapSession(sessionId, 'stopped')
end)

CreateThread(function()
    while true do
        Wait(10000)
        local now = mapNowMs()
        local expired = {}
        for sessionId, session in pairs(liveMapSessions) do
            if session.active == false or now >= (tonumber(session.expiresAt) or 0) or not GetPlayerName(session.ownerSource) then
                expired[#expired + 1] = sessionId
            end
        end
        for _, sessionId in ipairs(expired) do
            endLiveMapSession(sessionId, 'expired')
        end
    end
end)

AddEventHandler('playerDropped', function()
    local src = source
    local owned = liveMapOwnerSessions[src]
    if not owned then return end
    local ids = {}
    for sessionId in pairs(owned) do ids[#ids + 1] = sessionId end
    for _, sessionId in ipairs(ids) do endLiveMapSession(sessionId, 'owner_left') end
end)

local function appendConversation(profile, conversationId, otherNumber, message, unread, displayName)
    profile.conversations = profile.conversations or {}
    local conversation = nil
    for _, existing in ipairs(profile.conversations) do
        if existing.id == conversationId or normalizePhoneNumber(existing.number) == normalizePhoneNumber(otherNumber) then
            conversation = existing
            break
        end
    end

    local resolvedName = otherNumber
    if type(displayName) == 'string' then
        local cleaned = displayName:gsub('[\r\n\t]', ' '):sub(1, 64)
        if cleaned ~= '' then resolvedName = cleaned end
    end

    if not conversation then
        conversation = {
            id = conversationId,
            convId = conversationId,
            name = resolvedName,
            number = otherNumber,
            unread = false,
            unreadCount = 0,
            messages = {}
        }
        table.insert(profile.conversations, 1, conversation)
    elseif resolvedName ~= otherNumber then
        -- Persist the saved contact name even if the conversation was originally
        -- created before the number was added to Contacts.
        conversation.name = resolvedName
    end

    conversation.messages = conversation.messages or {}

    -- Message IDs are authoritative dedupe keys. Rapid NUI sends or network retries
    -- must never append the same logical message twice.
    if type(message) == 'table' and message.id then
        for _, existingMessage in ipairs(conversation.messages) do
            if tostring(existingMessage.id) == tostring(message.id) then
                return conversation, false
            end
        end
    end

    conversation.messages[#conversation.messages + 1] = message
    if unread then
        conversation.unread = true
        conversation.unreadCount = (conversation.unreadCount or 0) + 1
    end
    return conversation, true
end

local function callConfig()
    return Config.Calls or {}
end

local function callDebug(message)
    if callConfig().Debug or Config.Debug then
        print(('^5[NEXUS PHONE CALLS]^7 %s'):format(message))
    end
end

local function callDeviceSnapshot(device)
    if type(device) ~= 'table' then return nil end
    return {
        phoneId = device.phoneId,
        deviceId = device.deviceId,
        phoneNumber = device.phoneNumber,
        frameId = device.frameId or device.itemFrameId or Config.DefaultFrame,
    }
end

local function callIdentity(snapshot)
    return {
        phoneId = snapshot and snapshot.phoneId or nil,
        deviceId = snapshot and snapshot.deviceId or nil,
        phoneNumber = snapshot and snapshot.phoneNumber or nil,
        frameId = snapshot and snapshot.frameId or nil,
        phoneLabel = snapshot and snapshot.phoneLabel or nil,
    }
end

local function addCallIdentity(payload, snapshot)
    payload = payload or {}
    payload.phoneId = snapshot and snapshot.phoneId or nil
    payload.deviceId = snapshot and snapshot.deviceId or nil
    payload.phoneNumber = snapshot and snapshot.phoneNumber or nil
    payload.frameId = snapshot and snapshot.frameId or nil
    payload.phoneLabel = snapshot and snapshot.phoneLabel or nil
    return payload
end

local function callProfile(snapshot)
    if not snapshot or not snapshot.phoneId then return nil end
    return loadProfile({
        phoneId = snapshot.phoneId,
        phoneDeviceId = snapshot.deviceId or snapshot.phoneId,
        phoneNumber = snapshot.phoneNumber,
        phoneFrame = snapshot.frameId or Config.DefaultFrame,
    })
end

local function cleanCallName(value, fallback)
    if type(value) ~= 'string' then return fallback end
    local result = value:gsub('[\r\n\t]', ' '):sub(1, 64)
    if result == '' then return fallback end
    return result
end

local function contactNameFor(profile, number, fallback)
    local normalized = normalizePhoneNumber(number)
    for _, contact in ipairs((profile and profile.contacts) or {}) do
        if normalizePhoneNumber(contact.number) == normalized then
            return cleanCallName(contact.name, fallback), contact
        end
    end
    return fallback, nil
end

local function detectVoiceProvider()
    local cfg = callConfig()
    local requested = tostring(cfg.VoiceProvider or 'auto'):lower()
    if requested ~= 'auto' then
        if requested == 'native' then return 'native' end
        if requested == 'custom' then
            local custom = cfg.Custom or {}
            if custom.Resource ~= '' and GetResourceState(custom.Resource) == 'started' then return 'custom' end
            return 'native'
        end
        if GetResourceState(requested) == 'started' then return requested end
        return 'native'
    end

    for _, resourceName in ipairs(cfg.VoiceResources or {
        'pma-voice', 'mumble-voip', 'saltychat', 'tokovoip_script', 'toko-voip'
    }) do
        if GetResourceState(resourceName) == 'started' then return resourceName end
    end

    local custom = cfg.Custom or {}
    if custom.Resource ~= '' and GetResourceState(custom.Resource) == 'started' then return 'custom' end
    return 'native'
end

local function callVoiceJoin(call, playerSrc, peerSrc)
    local provider = call.voiceProvider
    if provider == 'pma-voice' then
        local ok, err = pcall(function()
            exports['pma-voice']:setPlayerCall(playerSrc, call.channel)
        end)
        if not ok then callDebug(('pma-voice join failed: %s'):format(tostring(err))) end
    elseif provider == 'saltychat' then
        local ok, err = pcall(function()
            exports['saltychat']:AddPlayerToCall(call.id, playerSrc)
        end)
        if not ok then callDebug(('saltychat join failed: %s'):format(tostring(err))) end
    elseif provider == 'custom' then
        local custom = callConfig().Custom or {}
        if custom.Resource ~= '' and custom.JoinServerExport ~= '' then
            local ok, err = pcall(function()
                exports[custom.Resource][custom.JoinServerExport](playerSrc, call.channel, call.id, peerSrc)
            end)
            if not ok then callDebug(('custom VOIP join failed: %s'):format(tostring(err))) end
        end
    else
        local participantPhone = playerSrc == call.caller and call.callerPhone or call.calleePhone
        TriggerClientEvent('nexus-phone:callVoice', playerSrc, addCallIdentity({
            provider = provider,
            channel = call.channel,
            callId = call.id,
            peer = peerSrc,
            active = true,
        }, participantPhone))
    end
end

local function callVoiceLeave(call, playerSrc, peerSrc)
    local provider = call.voiceProvider
    if provider == 'pma-voice' then
        pcall(function() exports['pma-voice']:setPlayerCall(playerSrc, 0) end)
    elseif provider == 'saltychat' then
        pcall(function() exports['saltychat']:SetPhoneSpeaker(playerSrc, false) end)
        pcall(function() exports['saltychat']:RemovePlayerFromCall(call.id, playerSrc) end)
    elseif provider == 'custom' then
        local custom = callConfig().Custom or {}
        if custom.Resource ~= '' and custom.LeaveServerExport ~= '' then
            pcall(function()
                exports[custom.Resource][custom.LeaveServerExport](playerSrc, call.channel, call.id, peerSrc)
            end)
        end
    else
        local participantPhone = playerSrc == call.caller and call.callerPhone or call.calleePhone
        TriggerClientEvent('nexus-phone:callVoice', playerSrc, addCallIdentity({
            provider = provider,
            channel = 0,
            callId = call.id,
            peer = peerSrc,
            active = false,
        }, participantPhone))
    end
end

local function makeCallRecord(call, side, reason, duration)
    local callerSide = side == 'caller'
    local answered = call.status == 'active' or call.answeredAt ~= nil
    local missed = not answered
    if not callerSide and reason == 'declined' then missed = false end

    return {
        id = ('%s-%s'):format(call.id, side),
        name = callerSide and call.calleeName or call.callerName,
        number = callerSide and call.calleePhone.phoneNumber or call.callerPhone.phoneNumber,
        direction = callerSide and 'outgoing' or 'incoming',
        missed = missed,
        time = os.date('%H:%M'),
        duration = duration or 0,
        reason = reason,
    }
end

local function saveCallRecord(snapshot, record, missedBadge)
    local profile = callProfile(snapshot)
    if not profile then return 0 end
    profile.callHistory = profile.callHistory or {}
    table.insert(profile.callHistory, 1, record)

    local limit = math.max(10, tonumber(callConfig().HistoryLimit) or 100)
    while #profile.callHistory > limit do table.remove(profile.callHistory) end

    if missedBadge then
        profile.badges = profile.badges or {}
        profile.badges.phone = (tonumber(profile.badges.phone) or 0) + 1
    end
    saveProfile(snapshot.phoneId, profile)
    return tonumber(profile.badges and profile.badges.phone) or 0
end

local function pushCallHistoryRecord(playerSrc, snapshot, record)
    if not playerSrc or not snapshot or not record or not GetPlayerName(playerSrc) then return end
    TriggerClientEvent('nexus-phone:callHistoryRecord', playerSrc, addCallIdentity({
        record = record,
    }, snapshot))
end

local function sendCallFailure(src, callerPhone, callerName, targetNumber, reason, targetPhone, targetName, requestId)
    nextCallId = nextCallId + 1
    local failedCall = {
        id = ('call-%d-%d-failed'):format(os.time(), nextCallId),
        callerPhone = callerPhone,
        calleePhone = targetPhone or { phoneId = nil, phoneNumber = targetNumber },
        callerName = callerName or (callerPhone and callerPhone.phoneNumber),
        calleeName = targetName or targetNumber,
        status = 'failed',
        callerRequestId = requestId,
    }
    local callerRecord = makeCallRecord(failedCall, 'caller', reason, 0)
    saveCallRecord(callerPhone, callerRecord, false)
    pushCallHistoryRecord(src, callerPhone, callerRecord)

    local calleeRecord = nil
    if targetPhone and (reason == 'unavailable' or reason == 'no_answer') then
        calleeRecord = makeCallRecord(failedCall, 'callee', reason, 0)
        saveCallRecord(targetPhone, calleeRecord, true)
    end

    TriggerClientEvent('nexus-phone:callStatus', src, addCallIdentity({
        status = 'failed',
        reason = reason,
        requestId = requestId,
        number = targetNumber,
        name = targetName or targetNumber,
        record = callerRecord,
    }, callerPhone))
    SetTimeout(1800, function()
        if GetPlayerName(src) then
            TriggerClientEvent('nexus-phone:endCall', src, addCallIdentity({
                callId = failedCall.id,
                requestId = requestId,
                reason = reason,
                record = callerRecord,
            }, callerPhone))
        end
    end)
end

local function notifyCallTerminated(call, reason, duration)
    local payloadReason = reason or 'ended'

    -- Ket sajat fizikai telefon ugyanazon player source-a mogott van. Ilyenkor
    -- ugyanarra a kliensre ket callTerminated event kuldese race-et okozhatott:
    -- az egyik mar bezarta a call UI-t, a masik ujra egy masik device identityvel
    -- futott ra. Egy authoritative, callId-alapu reset eleg mindket keszulekhez.
    if call.caller == call.callee then
        if GetPlayerName(call.caller) then
            TriggerClientEvent('nexus-phone:callTerminated', call.caller, addCallIdentity({
                callId = call.id,
                requestId = call.callerRequestId,
                reason = payloadReason,
                duration = duration or 0,
                secondaryDeviceId = call.calleePhone and call.calleePhone.deviceId or nil,
                secondaryPhoneId = call.calleePhone and call.calleePhone.phoneId or nil,
            }, call.callerPhone))
        end
        return
    end

    if GetPlayerName(call.caller) then
        TriggerClientEvent('nexus-phone:callTerminated', call.caller, addCallIdentity({
            callId = call.id,
            requestId = call.callerRequestId,
            reason = payloadReason,
            duration = duration or 0,
        }, call.callerPhone))
    end

    if GetPlayerName(call.callee) then
        TriggerClientEvent('nexus-phone:callTerminated', call.callee, addCallIdentity({
            callId = call.id,
            requestId = call.calleeRequestId,
            reason = payloadReason,
            duration = duration or 0,
        }, call.calleePhone))
    end
end

finishCall = function(playerSrc, reason)
    local call = activeCalls[playerSrc]
    if not call or call.finished then return false end
    call.finished = true

    local wasActive = call.status == 'active' or call.answeredAt ~= nil
    local duration = wasActive and math.max(0, os.time() - (call.answeredAt or os.time())) or 0
    call.status = 'ended'
    activeCalls[call.caller] = nil
    activeCalls[call.callee] = nil

    -- A masik kliens csorgese/UI-ja AZONNAL alljon le. Ezt meg a history/KVP
    -- mentes elott kuldjuk, igy egy lassabb mentestol sem marad beragadt hivas.
    notifyCallTerminated(call, reason or 'ended', duration)

    if call.caller ~= call.callee then
        callVoiceLeave(call, call.caller, call.callee)
        callVoiceLeave(call, call.callee, call.caller)
    end

    local callerRecord = makeCallRecord(call, 'caller', reason or 'ended', duration)
    local calleeRecord = makeCallRecord(call, 'callee', reason or 'ended', duration)
    local calleeMissed = calleeRecord.missed == true
    saveCallRecord(call.callerPhone, callerRecord, false)
    local calleeBadgeCount = saveCallRecord(call.calleePhone, calleeRecord, calleeMissed)
    pushCallHistoryRecord(call.caller, call.callerPhone, callerRecord)
    pushCallHistoryRecord(call.callee, call.calleePhone, calleeRecord)

    if GetPlayerName(call.caller) then
        local callerEndPayload = addCallIdentity({
            callId = call.id,
            requestId = call.callerRequestId,
            reason = reason or 'ended',
            duration = duration,
            record = callerRecord,
        }, call.callerPhone)
        if not wasActive and (reason == 'no_answer' or reason == 'declined') then
            TriggerClientEvent('nexus-phone:callStatus', call.caller, addCallIdentity({
                callId = call.id,
                requestId = call.callerRequestId,
                status = 'failed',
                reason = reason,
                number = call.calleePhone.phoneNumber,
                name = call.calleeName,
                record = callerRecord,
            }, call.callerPhone))
            SetTimeout(1800, function()
                if GetPlayerName(call.caller) then
                    TriggerClientEvent('nexus-phone:endCall', call.caller, callerEndPayload)
                end
            end)
        else
            TriggerClientEvent('nexus-phone:endCall', call.caller, callerEndPayload)
        end
    end
    if GetPlayerName(call.callee) then
        TriggerClientEvent('nexus-phone:endCall', call.callee, addCallIdentity({
            callId = call.id,
            requestId = call.calleeRequestId,
            reason = reason or 'ended',
            duration = duration,
            record = calleeRecord,
        }, call.calleePhone))
        if calleeMissed then
            TriggerClientEvent('nexus-phone:missedCall', call.callee, addCallIdentity({
                callId = call.id,
                requestId = call.calleeRequestId,
                number = call.callerPhone.phoneNumber,
                name = call.callerName,
                record = calleeRecord,
            }, call.calleePhone))
            TriggerClientEvent('nexus-phone:setBadge', call.callee, 'phone', calleeBadgeCount, callIdentity(call.calleePhone))
        end
    end

    -- Az automatikusan, csak a bejovo hivas elonezetehez aktivalt telefon
    -- ne maradjon szerveroldalon nyitott keszulekkent a hivas utan.
    SetTimeout(100, function()
        local participants = {
            { source = call.caller, phone = call.callerPhone },
            { source = call.callee, phone = call.calleePhone },
        }
        for _, participant in ipairs(participants) do
            local active = activeDevices[participant.source]
            if active and active.peekOnly == true
                and tostring(active.deviceId) == tostring(participant.phone.deviceId)
                and tostring(active.phoneId) == tostring(participant.phone.phoneId) then
                TriggerClientEvent(
                    'nexus-phone:closePeekDevice',
                    participant.source,
                    callIdentity(participant.phone)
                )
                activeDevices[participant.source] = nil
            end
        end
    end)

    callDebug(('Call %s ended (%s, %ss)'):format(call.id, tostring(reason), tostring(duration)))
    return true
end

local function startPhoneCall(src, data)
    data = type(data) == 'table' and data or {}
    local cfg = callConfig()
    local active = activeDevices[src]
    local requestId = data.requestId and tostring(data.requestId) or nil

    if not active then return false end
    if data.deviceId and tostring(data.deviceId) ~= tostring(active.deviceId) then return false end
    if data.phoneId and tostring(data.phoneId) ~= tostring(active.phoneId) then return false end
    if cfg.Enabled == false then
        TriggerClientEvent('nexus-phone:callStatus', src, addCallIdentity({ status = 'failed', reason = 'call_disabled', requestId = requestId }, active))
        return false
    end
    local nowMs = GetGameTimer()
    local rapidCooldown = math.max(0, tonumber(cfg.RapidRecallCooldown) or 120)
    if rapidCooldown > 0 and callStartCooldowns[src] and nowMs - callStartCooldowns[src] < rapidCooldown then
        -- Do not leave the NUI in a fake dialing state when the anti-spam guard fires.
        TriggerClientEvent('nexus-phone:callStatus', src, addCallIdentity({
            status = 'failed', reason = 'call_cooldown', requestId = requestId
        }, active))
        return false
    end
    callStartCooldowns[src] = nowMs

    local callerPhone = callDeviceSnapshot(active)
    local callerProfile = callProfile(callerPhone)
    local targetNumber = normalizePhoneNumber(data.number)
    local requestedName = cleanCallName(data.name, targetNumber)

    if not targetNumber then
        sendCallFailure(src, callerPhone, active.phoneNumber, tostring(data.number or ''), 'invalid_number', nil, requestedName, requestId)
        return false
    end
    if callerProfile and callerProfile.settings and callerProfile.settings.airplaneMode == true then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'airplane_mode', nil, requestedName, requestId)
        return false
    end
    if activeCalls[src] then
        TriggerClientEvent('nexus-phone:callStatus', src, addCallIdentity({ status = 'failed', reason = 'already_in_call', requestId = requestId }, active))
        return false
    end

    local targetPhoneId = GetResourceKvpString(key('number-owner', targetNumber))
    if not targetPhoneId or targetPhoneId == '' then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'invalid_number', nil, requestedName, requestId)
        return false
    end
    if targetPhoneId == active.phoneId then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'self_call', nil, requestedName, requestId)
        return false
    end
    -- A jelenlegi keszulek sajat szama fent mindig tiltott. A jatekosnal levo
    -- masik fizikai telefon hivhatosaga kulon konfiguracio.
    local targetIsOwnOtherPhone = arePhonesSeparate()
        and tostring(targetPhoneId) ~= tostring(active.phoneId)
        and findInventoryPhoneByDeviceId(src, targetPhoneId) ~= nil
    if targetIsOwnOtherPhone and cfg.AllowCallingOwnOtherPhones ~= true then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'self_call', nil, requestedName, requestId)
        return false
    end

    local targetProfile = loadProfile({
        phoneId = targetPhoneId,
        phoneDeviceId = targetPhoneId,
        phoneNumber = targetNumber,
        phoneFrame = Config.DefaultFrame,
    })
    local targetName = contactNameFor(callerProfile, targetNumber, requestedName or targetNumber)
    local callerName, callerContact = contactNameFor(targetProfile, active.phoneNumber, active.phoneNumber)

    if callerContact and callerContact.blocked == true then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'unavailable', nil, targetName, requestId)
        return false
    end
    if targetProfile.settings and targetProfile.settings.airplaneMode == true then
        local targetPhone = {
            phoneId = targetPhoneId,
            deviceId = targetProfile.deviceId or targetPhoneId,
            phoneNumber = targetNumber,
            frameId = targetProfile.defaultFrame or Config.DefaultFrame,
        }
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'unavailable', targetPhone, targetName, requestId)
        return false
    end

    local targetSrc, targetIsSecondary, targetItem = onlineSourceForPhoneId(targetPhoneId, cfg.AutoOpenIncoming ~= false)
    local targetActive = targetSrc and not targetIsSecondary and activeDevices[targetSrc] or nil
    local targetItemMetadata = targetItem and type(targetItem.metadata) == 'table' and targetItem.metadata or {}
    local targetPhone = targetActive and callDeviceSnapshot(targetActive) or {
        phoneId = targetPhoneId,
        deviceId = targetProfile.deviceId or targetPhoneId,
        phoneNumber = targetNumber,
        frameId = targetItemMetadata.phoneFrame or frameForItem(targetItem and targetItem.name) or targetProfile.defaultFrame or Config.DefaultFrame,
        phoneLabel = targetItemMetadata.label,
    }

    if not targetSrc then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'unavailable', targetPhone, targetName, requestId)
        return false
    end
    if targetSrc == src and not targetIsOwnOtherPhone then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'self_call', nil, targetName, requestId)
        return false
    end
    if activeCalls[targetSrc] then
        sendCallFailure(src, callerPhone, active.phoneNumber, targetNumber, 'busy', nil, targetName, requestId)
        return false
    end

    nextCallChannel = nextCallChannel + 1
    if nextCallChannel > 999999 then nextCallChannel = 1001 end
    nextCallId = nextCallId + 1
    local provider = detectVoiceProvider()
    local call = {
        id = ('call-%d-%d'):format(os.time(), nextCallId),
        caller = src,
        callee = targetSrc,
        callerPhone = callerPhone,
        calleePhone = targetPhone,
        callerName = callerName,
        calleeName = targetName,
        channel = nextCallChannel,
        voiceProvider = provider,
        status = 'ringing',
        createdAt = os.time(),
        callerRequestId = requestId,
        calleeRequestId = nil,
        silent = targetProfile.settings and (
            targetProfile.settings.dndMode == true
            or targetProfile.settings.soundMode == 'silent'
            or targetProfile.settings.soundMode == 'vibrate'
            or tonumber(targetProfile.settings.ringtoneVolume) == 0
        ),
        calleeSecondary = targetIsSecondary == true,
    }
    call.calleeRequestId = call.id
    activeCalls[src] = call
    activeCalls[targetSrc] = call

    TriggerClientEvent('nexus-phone:callStatus', src, addCallIdentity({
        callId = call.id,
        requestId = call.callerRequestId,
        status = 'ringing',
        number = targetNumber,
        name = targetName,
        voiceProvider = provider,
    }, call.callerPhone))
    TriggerClientEvent('nexus-phone:receiveCall', targetSrc, addCallIdentity({
        callId = call.id,
        requestId = call.calleeRequestId,
        status = 'incoming',
        number = active.phoneNumber,
        name = callerName,
        voiceProvider = provider,
        silent = call.silent,
        secondary = call.calleeSecondary,
    }, call.calleePhone))

    local timeout = math.max(5000, tonumber(cfg.RingTimeout) or 30000)
    SetTimeout(timeout, function()
        local current = activeCalls[src]
        if current and current.id == call.id and current.status == 'ringing' then
            finishCall(src, 'no_answer')
        end
    end)

    callDebug(('Call %s ringing %s -> %s using %s'):format(call.id, active.phoneNumber, targetNumber, provider))
    return true
end

local function unpackCallRequest(request)
    if type(request) == 'table' then
        return request.callId, request.deviceId, request.phoneId
    end
    return request, nil, nil
end

local function participantPhoneFor(call, src, requestedDeviceId, requestedPhoneId)
    if call and call.caller == src and call.callee == src then
        local calleeMatches = (not requestedDeviceId or tostring(requestedDeviceId) == tostring(call.calleePhone.deviceId))
            and (not requestedPhoneId or tostring(requestedPhoneId) == tostring(call.calleePhone.phoneId))
        if calleeMatches and (requestedDeviceId or requestedPhoneId) then return call.calleePhone end

        local callerMatches = (not requestedDeviceId or tostring(requestedDeviceId) == tostring(call.callerPhone.deviceId))
            and (not requestedPhoneId or tostring(requestedPhoneId) == tostring(call.callerPhone.phoneId))
        if callerMatches then return call.callerPhone end
        return nil
    end
    if call and call.caller == src then return call.callerPhone end
    if call and call.callee == src then return call.calleePhone end
    return nil
end

local function requestMatchesCallDevice(src, call, requestedDeviceId, requestedPhoneId)
    local active = activeDevices[src]
    local participantPhone = participantPhoneFor(call, src, requestedDeviceId, requestedPhoneId)
    if not participantPhone then return false end
    if requestedDeviceId and tostring(requestedDeviceId) ~= tostring(participantPhone.deviceId) then return false end
    if requestedPhoneId and tostring(requestedPhoneId) ~= tostring(participantPhone.phoneId) then return false end

    if active
        and tostring(active.deviceId) == tostring(participantPhone.deviceId)
        and tostring(active.phoneId) == tostring(participantPhone.phoneId) then
        return true
    end

    -- A masodlagos telefon hivasat a hozza tartozo inventory itemrol is el lehet
    -- utasitani/fogadni anelkul, hogy elobb felulirnank az aktiv telefon UI-jat.
    return arePhonesSeparate()
        and findInventoryPhoneByDeviceId(src, participantPhone.deviceId) ~= nil
end

local function answerPhoneCall(src, request)
    local requestedCallId, requestedDeviceId, requestedPhoneId = unpackCallRequest(request)
    local call = activeCalls[src]
    if not call or call.callee ~= src or call.status ~= 'ringing' then return false end
    if requestedCallId and tostring(requestedCallId) ~= tostring(call.id) then return false end
    if not requestMatchesCallDevice(src, call, requestedDeviceId, requestedPhoneId) then return false end

    call.status = 'active'
    call.answeredAt = os.time()
    -- Ket sajat fizikai telefon ugyanazon jatekos voice endpointja. A UI hivas
    -- mukodik, de a jatekost nem kotjuk sajat magaval VOIP csatornaba.
    if call.caller ~= call.callee then
        callVoiceJoin(call, call.caller, call.callee)
        callVoiceJoin(call, call.callee, call.caller)
    end

    TriggerClientEvent('nexus-phone:callAnswered', call.caller, addCallIdentity({
        callId = call.id, requestId = call.callerRequestId, status = 'active', voiceProvider = call.voiceProvider
    }, call.callerPhone))
    TriggerClientEvent('nexus-phone:callAnswered', call.callee, addCallIdentity({
        callId = call.id, requestId = call.calleeRequestId, status = 'active', voiceProvider = call.voiceProvider
    }, call.calleePhone))
    callDebug(('Call %s answered'):format(call.id))
    return true
end

RegisterNetEvent('nexus-phone:calls:start', function(data)
    startPhoneCall(source, data)
end)

RegisterNetEvent('nexus-phone:calls:answer', function(request)
    answerPhoneCall(source, request)
end)

RegisterNetEvent('nexus-phone:calls:answerSecondary', function(request)
    local src = source
    request = type(request) == 'table' and request or {}
    local call = activeCalls[src]
    if not call or call.callee ~= src or call.status ~= 'ringing' then return end
    if request.callId and tostring(request.callId) ~= tostring(call.id) then return end
    if not requestMatchesCallDevice(src, call, request.deviceId, request.phoneId) then return end

    local item = findInventoryPhoneByDeviceId(src, call.calleePhone.deviceId)
    if not item then return end

    -- Elfogadaskor ez lesz az aktiv keszulek, de a mar csorgo hivast nem szakitjuk meg.
    openDevice(src, item.metadata, item.slot, item.name, { preserveCall = true })
    TriggerClientEvent('nexus-phone:receiveCall', src, addCallIdentity({
        callId = call.id,
        requestId = call.calleeRequestId,
        status = 'incoming',
        number = call.callerPhone.phoneNumber,
        name = call.callerName,
        voiceProvider = call.voiceProvider,
        silent = true,
        secondary = false,
    }, call.calleePhone))
    answerPhoneCall(src, request)
end)

RegisterNetEvent('nexus-phone:calls:end', function(request)
    local src = source
    local call = activeCalls[src]
    if not call then return end

    local requestedCallId, requestedDeviceId, requestedPhoneId = unpackCallRequest(request)
    if requestedCallId and tostring(requestedCallId) ~= tostring(call.id) then return end

    -- Ket kulon jatekos kozotti hivasnal maga a source bizonyitja, hogy a sajat
    -- aktiv hivasat bontja. A device/session ellenorzes itt korabban olyan race-t
    -- okozott, hogy a hivo UI bezart, de a szerver nem bontotta a hivasat.
    -- Csak a sajat ket fizikai telefon kozotti specialis esetben kell tudnunk,
    -- melyik keszulek oldalarol erkezett a bontas.
    local endingPhone
    if call.caller == call.callee then
        if not requestMatchesCallDevice(src, call, requestedDeviceId, requestedPhoneId) then return end
        endingPhone = participantPhoneFor(call, src, requestedDeviceId, requestedPhoneId)
    elseif call.caller == src then
        endingPhone = call.callerPhone
    elseif call.callee == src then
        endingPhone = call.calleePhone
    else
        return
    end

    local endingAsCallee = call.callee == src and endingPhone == call.calleePhone
        and (call.caller ~= src or call.callerPhone.deviceId ~= call.calleePhone.deviceId)
    local reason = call.status == 'active' and 'ended' or (endingAsCallee and 'declined' or 'cancelled')
    finishCall(src, reason)
end)

RegisterNetEvent('nexus-phone:calls:speaker', function(request)
    local src = source
    local call = activeCalls[src]
    if not call or call.status ~= 'active' then return end
    local requestedCallId, requestedDeviceId, requestedPhoneId = unpackCallRequest(request)
    if requestedCallId and tostring(requestedCallId) ~= tostring(call.id) then return end
    if not requestMatchesCallDevice(src, call, requestedDeviceId, requestedPhoneId) then return end
    local toggle = type(request) == 'table' and request.enabled == true or request == true
    if call.voiceProvider == 'saltychat' then
        pcall(function() exports['saltychat']:SetPhoneSpeaker(src, toggle == true) end)
    elseif call.voiceProvider == 'custom' then
        local custom = callConfig().Custom or {}
        if custom.Resource ~= '' and custom.SpeakerServerExport ~= '' then
            pcall(function() exports[custom.Resource][custom.SpeakerServerExport](src, toggle == true, call.id) end)
        end
    end
end)

RegisterNetEvent('nexus-phone:calls:webrtcSignal', function(request)
    request = type(request) == 'table' and request or {}
    local src = source
    local call = activeCalls[src]
    if not call or call.status ~= 'active' or tostring(request.callId or '') ~= tostring(call.id) then return end
    local active = activeDevices[src]
    if not active or tostring(request.deviceId or '') ~= tostring(active.deviceId) or tostring(request.phoneId or '') ~= tostring(active.phoneId) then return end
    local peer = call.caller == src and call.callee or call.caller
    local peerPhone = call.caller == src and call.calleePhone or call.callerPhone
    if GetPlayerName(peer) then
        TriggerClientEvent('nexus-phone:callWebRTCSignal', peer, addCallIdentity({ callId = call.id, signal = request.signal }, peerPhone))
    end
end)

RegisterNetEvent('nexus-phone:nuiAction', function(action, data)
    local src, active = source, activeDevices[source]
    if not active or type(action) ~= 'string' or type(data) ~= 'table' then return end
    if data.deviceId and tostring(data.deviceId) ~= tostring(active.deviceId) then return end
    if data.phoneId and tostring(data.phoneId) ~= tostring(active.phoneId) then return end
    local profile = loadProfile(contextFromActive(active))

    local function cleanContact(input, fallback)
        input = type(input) == 'table' and input or {}
        fallback = type(fallback) == 'table' and fallback or {}
        local contact = {
            id = tostring(input.id or fallback.id or ('contact-' .. os.time() .. '-' .. math.random(1000, 9999))),
            name = tostring(input.name or fallback.name or ''):sub(1, 64),
            number = tostring(input.number or fallback.number or ''):sub(1, 32),
            favorite = input.favorite == true,
            blocked = input.blocked == true,
        }
        if type(input.avatar) == 'string' and input.avatar ~= '' then
            contact.avatar = input.avatar:sub(1, 1024)
        elseif fallback.avatar then
            contact.avatar = fallback.avatar
        end
        if type(input.note) == 'string' and input.note ~= '' then
            contact.note = input.note:sub(1, 256)
        elseif fallback.note then
            contact.note = fallback.note
        end
        return contact
    end

    local function syncContacts()
        saveProfile(active.phoneId, profile)
        TriggerClientEvent('nexus-phone:contactsUpdated', src, {
            deviceId = active.deviceId,
            phoneId = active.phoneId,
            contacts = profile.contacts or {},
        })
    end

    if action == 'addContact' then
        profile.contacts = profile.contacts or {}
        local nextContact = cleanContact(data)
        local replaced = false
        for index, contact in ipairs(profile.contacts) do
            if tostring(contact.id) == nextContact.id then
                profile.contacts[index] = nextContact
                replaced = true
                break
            end
        end
        if not replaced then profile.contacts[#profile.contacts + 1] = nextContact end
        syncContacts()
    elseif action == 'editContact' then
        profile.contacts = profile.contacts or {}
        local found = false
        for i, contact in ipairs(profile.contacts or {}) do
            if tostring(contact.id) == tostring(data.id) then
                profile.contacts[i] = cleanContact(data, contact)
                found = true
                break
            end
        end
        if not found and data.id then profile.contacts[#profile.contacts + 1] = cleanContact(data) end
        syncContacts()
    elseif action == 'removeContact' then
        for i = #(profile.contacts or {}), 1, -1 do
            if tostring(profile.contacts[i].id) == tostring(data.id) then table.remove(profile.contacts, i) end
        end
        syncContacts()
    elseif action == 'toggleFavoriteContact' then
        for _, contact in ipairs(profile.contacts or {}) do
            if tostring(contact.id) == tostring(data.id) then
                contact.favorite = contact.favorite ~= true
                break
            end
        end
        syncContacts()
    elseif action == 'blockNumber' or action == 'unblockNumber' then
        local requestedNumber = normalizePhoneNumber(data.number)
        for _, contact in ipairs(profile.contacts or {}) do
            if normalizePhoneNumber(contact.number) == requestedNumber then
                contact.blocked = action == 'blockNumber'
            end
        end
        syncContacts()
    elseif action == 'sendMessage' then
        local requestId = tostring(data.requestId or data.clientMessageId or '')
        local clientMessageId = tostring(data.clientMessageId or '')
        if requestId == '' then requestId = ('msgreq-%d-%06d'):format(os.time(), math.random(0, 999999)) end
        if clientMessageId == '' then clientMessageId = ('client-%d-%06d'):format(os.time(), math.random(0, 999999)) end
        requestId = requestId:sub(1, 96)
        clientMessageId = clientMessageId:sub(1, 96)

        processedMessageRequests[src] = processedMessageRequests[src] or {}
        local cached = processedMessageRequests[src][requestId]
        if cached then
            TriggerClientEvent('nexus-phone:messageAck', src, cached)
        else
            local rawTargets = type(data.targetNumbers) == 'table' and data.targetNumbers or { data.to or data.number or data.recipient }
            local targets, seenTargets = {}, {}
            for _, rawTarget in ipairs(rawTargets) do
                local normalizedTarget = normalizePhoneNumber(rawTarget)
                if normalizedTarget and normalizedTarget ~= '' and not seenTargets[normalizedTarget] then
                    seenTargets[normalizedTarget] = true
                    targets[#targets + 1] = normalizedTarget
                end
            end

            local conversationId = tostring(data.convId or ('sms-' .. active.phoneNumber .. '-' .. (targets[1] or 'unknown'))):sub(1, 128)
            local messageId = ('msg-%d-%06d'):format(os.time(), math.random(0, 999999))

            local liveLocationData = nil
            if type(data.liveLocationData) == 'table' then
                local liveSessionId = tostring(data.liveLocationData.sessionId or ''):sub(1, 96)
                local liveSession = liveMapSessions[liveSessionId]
                if liveSession and liveSession.ownerSource == src and liveSession.active ~= false then
                    local last = liveSession.lastPoint or {}
                    liveLocationData = {
                        sessionId = liveSessionId,
                        ownerNumber = active.phoneNumber,
                        label = tostring(data.liveLocationData.label or liveSession.label or ''):sub(1, 128),
                        expiresAt = tonumber(liveSession.expiresAt),
                        active = true,
                        last = {
                            x = tonumber(last.x), y = tonumber(last.y), z = tonumber(last.z),
                            heading = tonumber(last.heading),
                            label = tostring(data.liveLocationData.label or liveSession.label or ''):sub(1, 128),
                        },
                    }
                end
            end

            local senderMessage = {
                id = messageId, convId = conversationId, ['from'] = 'me',
                text = tostring(data.content or data.text or data.message or ''):sub(1, 8000),
                type = data.msgType or 'text', mediaUrl = data.mediaUrl, replyToId = data.replyToId,
                contactData = type(data.contactData) == 'table' and data.contactData or nil,
                locationData = type(data.locationData) == 'table' and {
                    x = tonumber(data.locationData.x),
                    y = tonumber(data.locationData.y),
                    label = tostring(data.locationData.label or ''):sub(1, 128),
                } or nil,
                liveLocationData = liveLocationData,
                time = os.date('%H:%M'), status = 'delivered', requestId = requestId
            }

            local deliveredTargets = 0
            local senderAppended = false
            local firstTarget = targets[1]

            for _, targetNumber in ipairs(targets) do
                local targetPhoneId = GetResourceKvpString(key('number-owner', targetNumber))
                if targetPhoneId then
                    if not senderAppended then
                        local targetDisplayName = contactNameFor(profile, targetNumber, targetNumber)
                        appendConversation(profile, conversationId, targetNumber, senderMessage, false, targetDisplayName)
                        senderAppended = true
                    end

                    local targetProfile = loadProfile({ phoneId = targetPhoneId, phoneDeviceId = targetPhoneId, phoneNumber = targetNumber, phoneFrame = Config.DefaultFrame })
                    local senderDisplayName = contactNameFor(targetProfile, active.phoneNumber, active.phoneNumber)
                    local incomingMessage = {
                        id = messageId, convId = conversationId, ['from'] = 'them', sender = active.phoneNumber,
                        senderName = senderDisplayName,
                        text = senderMessage.text, type = senderMessage.type, mediaUrl = senderMessage.mediaUrl,
                        replyToId = senderMessage.replyToId, contactData = senderMessage.contactData,
                        locationData = senderMessage.locationData,
                        liveLocationData = senderMessage.liveLocationData,
                        time = senderMessage.time, status = 'delivered', requestId = requestId
                    }
                    local _, wasInserted = appendConversation(targetProfile, conversationId, active.phoneNumber, incomingMessage, true, senderDisplayName)
                    saveProfile(targetPhoneId, targetProfile)
                    deliveredTargets = deliveredTargets + 1

                    if wasInserted then
                        local targetSrc, targetIsSecondary, targetItem = onlineSourceForPhoneId(targetPhoneId, false)
                        if targetSrc then
                            if targetIsSecondary then
                                local targetItemMetadata = targetItem and type(targetItem.metadata) == 'table' and targetItem.metadata or {}
                                TriggerClientEvent('nexus-phone:secondaryNotification', targetSrc, {
                                    kind = 'notification', id = messageId, deviceId = targetProfile.deviceId or targetPhoneId,
                                    phoneId = targetPhoneId, phoneNumber = targetNumber,
                                    frameId = targetItemMetadata.phoneFrame or frameForItem(targetItem and targetItem.name) or targetProfile.defaultFrame or Config.DefaultFrame,
                                    phoneLabel = targetItemMetadata.label, appId = 'messages',
                                    title = senderDisplayName or active.phoneNumber, body = incomingMessage.text,
                                    tile = 'bg-gradient-to-br from-app-blue to-app-sky',
                                    payload = {
                                        conversationId = conversationId,
                                        convId = conversationId,
                                        number = active.phoneNumber,
                                        senderName = senderDisplayName or active.phoneNumber,
                                        messageId = messageId,
                                        notificationGroupKey = conversationId,
                                        messageLines = {
                                            { id = messageId, text = incomingMessage.text, time = incomingMessage.time }
                                        },
                                    },
                                })
                            else
                                TriggerClientEvent('nexus-phone:receiveMessage', targetSrc, incomingMessage)
                            end
                        end
                    end
                end
            end

            if senderAppended then saveProfile(active.phoneId, profile) end

            local ack = {
                ok = deliveredTargets > 0,
                requestId = requestId,
                clientMessageId = clientMessageId,
                messageId = messageId,
                convId = conversationId,
                deliveredTargets = deliveredTargets,
                error = deliveredTargets > 0 and nil or 'recipient_unavailable',
                phoneId = active.phoneId,
                deviceId = active.deviceId,
            }
            processedMessageRequests[src][requestId] = ack
            TriggerClientEvent('nexus-phone:messageAck', src, ack)

            SetTimeout(30000, function()
                if processedMessageRequests[src] then
                    processedMessageRequests[src][requestId] = nil
                    if next(processedMessageRequests[src]) == nil then processedMessageRequests[src] = nil end
                end
            end)
        end
    elseif action == 'startCall' then
        startPhoneCall(src, data)
    elseif action == 'answerCall' then
        answerPhoneCall(src, data.callId)
    elseif action == 'endCall' then
        local call = activeCalls[src]
        if call then
            local reason = call.status == 'active' and 'ended' or (call.caller == src and 'cancelled' or 'declined')
            finishCall(src, reason)
        end
    elseif action == 'instasnap_createPost' then
        -- Új poszt mentése & értesítés a többi játékosnak
        TriggerClientEvent('nexus-phone:notification', -1, {
            appId = 'instasnap',
            title = 'InstaSnap ✨',
            body = (data.post and data.post.author and data.post.author.username or 'Valaki') .. ' új posztot osztott meg!',
            time = os.date('%H:%M')
        })
    elseif action == 'instasnap_postStory' then
        -- Új 24 órás sztori értesítés
        TriggerClientEvent('nexus-phone:notification', -1, {
            appId = 'instasnap',
            title = 'Új Sztori 📸',
            body = (data.story and data.story.author and data.story.author.username or 'Ismerősöd') .. ' új 24h történetet tett közzé.',
            time = os.date('%H:%M')
        })
    elseif action == 'instasnap_startLive' then
        -- Élő közvetítés indítása: szerver szintű broadcast
        TriggerClientEvent('nexus-phone:notification', -1, {
            appId = 'instasnap',
            title = '🔴 InstaSnap Live!',
            body = (data.live and data.live.streamer and data.live.streamer.username or 'Valaki') .. ' élő adást indított: ' .. (data.live and data.live.title or 'Nézd meg most!'),
            time = os.date('%H:%M')
        })
    elseif action == 'instasnap_sendTip' then
        -- Borravaló küldése (pl. $100 a stream készítőnek)
        print(('[nexus-phone] InstaSnap Tip: %s sent $%s'):format(active.phoneNumber, tostring(data.amount or 0)))
    end

    TriggerEvent('nexus-phone:action', src, active.phoneId, active.phoneNumber, action, data, active.deviceId)
end)

AddEventHandler('playerDropped', function()
    finishCall(source, 'disconnected')
    callStartCooldowns[source] = nil
    processedMessageRequests[source] = nil
    activeDevices[source] = nil
end)

AddEventHandler('onResourceStop', function(resourceName)
    if resourceName ~= GetCurrentResourceName() then return end
    local calls = {}
    for _, call in pairs(activeCalls) do calls[call.id] = call end
    for _, call in pairs(calls) do
        if not call.finished then finishCall(call.caller, 'resource_restart') end
    end
end)

-- Központi, perzisztens telefonértesítés. Banki és más külső resource is ezt használhatja.
-- A megfelelő telefonprofilt választja ki SeparatePhones=true/false módban is.
function NexusPhonePushNotification(targetSrc, data)
    targetSrc = tonumber(targetSrc)
    data = type(data) == 'table' and data or {}
    if not targetSrc or not GetPlayerName(targetSrc) then return false end

    local active = GetActivePhoneDevice(targetSrc)
    local phoneId, deviceId, phoneNumber, frameId, phoneLabel

    if active then
        phoneId = active.phoneId
        deviceId = active.deviceId
        phoneNumber = active.phoneNumber
        frameId = active.frameId or active.itemFrameId or Config.DefaultFrame
    else
        local preferred = getPreferredInventoryPhone(targetSrc)
        if preferred then
            local metadata = type(preferred.metadata) == 'table' and cloneMetadata(preferred.metadata) or {}
            local device, changed = ensureDevice(metadata, preferred.name)
            if changed and preferred.slot and GetResourceState('ox_inventory') == 'started' then
                pcall(function() exports.ox_inventory:SetMetadata(targetSrc, preferred.slot, device) end)
            end
            local context = makePhoneContext(targetSrc, device)
            phoneId = context.phoneId
            deviceId = device.phoneDeviceId
            phoneNumber = context.phoneNumber
            frameId = device.phoneFrame or frameForItem(preferred.name) or Config.DefaultFrame
            phoneLabel = device.label
        elseif not arePhonesSeparate() and Config.RequireItem == false then
            -- Ha a szerver nem kér telefon itemet, shared módban stabil karakter-kulcs használható.
            phoneId = getPhoneProfileId(targetSrc, 'shared')
        end
    end

    if not phoneId then return false end

    local profile = loadProfile({
        phoneId = phoneId,
        phoneDeviceId = deviceId or phoneId,
        phoneNumber = phoneNumber,
        phoneFrame = frameId or Config.DefaultFrame,
    })

    local appId = tostring(data.appId or data.app or 'phone')
    local appNotifications = profile.settings and profile.settings.appNotifications
    if type(appNotifications) == 'table' and appNotifications[appId] == false then
        return false
    end

    local notification = {
        id = tostring(data.id or ('notif-%d-%06d'):format(os.time(), math.random(0, 999999))),
        appId = appId,
        title = tostring(data.title or 'Értesítés'),
        body = tostring(data.body or data.message or data.text or ''),
        time = tostring(data.time or os.date('%H:%M')),
        tile = data.tile,
        payload = data.payload,
    }

    if data.persist ~= false then
        profile.notifications = type(profile.notifications) == 'table' and profile.notifications or {}
        table.insert(profile.notifications, 1, notification)
        local historyLimit = math.max(1, tonumber(data.historyLimit) or 50)
        while #profile.notifications > historyLimit do table.remove(profile.notifications) end
    end

    if data.badge ~= false then
        profile.badges = type(profile.badges) == 'table' and profile.badges or {}
        profile.badges[appId] = math.max(0, tonumber(profile.badges[appId]) or 0) + 1
    end

    saveProfile(phoneId, profile)

    notification.phoneId = phoneId
    notification.deviceId = deviceId
    notification.phoneNumber = phoneNumber
    notification.frameId = frameId
    notification.phoneLabel = phoneLabel

    if active and tostring(active.phoneId) == tostring(phoneId) then
        TriggerClientEvent('nexus-phone:notification', targetSrc, notification)
        if data.badge ~= false then
            TriggerClientEvent('nexus-phone:setBadge', targetSrc, appId, profile.badges[appId], {
                deviceId = deviceId,
                phoneId = phoneId,
            })
        end
    else
        notification.kind = 'notification'
        TriggerClientEvent('nexus-phone:secondaryNotification', targetSrc, notification)
    end

    return true, notification
end

RegisterNetEvent('nexus-phone:notifications:dismiss', function(notificationId)
    local src = source
    local active = GetActivePhoneDevice(src)
    if not active or not notificationId then return end
    local profile = loadProfile({
        phoneId = active.phoneId,
        phoneDeviceId = active.deviceId,
        phoneNumber = active.phoneNumber,
        phoneFrame = active.frameId or Config.DefaultFrame,
    })
    for index = #(profile.notifications or {}), 1, -1 do
        if tostring(profile.notifications[index].id) == tostring(notificationId) then
            table.remove(profile.notifications, index)
            break
        end
    end
    saveProfile(active.phoneId, profile)
end)

RegisterNetEvent('nexus-phone:notifications:clear', function()
    local src = source
    local active = GetActivePhoneDevice(src)
    if not active then return end
    local profile = loadProfile({
        phoneId = active.phoneId,
        phoneDeviceId = active.deviceId,
        phoneNumber = active.phoneNumber,
        phoneFrame = active.frameId or Config.DefaultFrame,
    })
    profile.notifications = {}
    saveProfile(active.phoneId, profile)
end)

exports('CallNumber', function(callerSrc, number, name)
    return startPhoneCall(tonumber(callerSrc), { number = number, name = name })
end)

exports('EndCall', function(playerSrc)
    return finishCall(tonumber(playerSrc), 'ended')
end)

exports('IsInCall', function(playerSrc)
    local call = activeCalls[tonumber(playerSrc)]
    if not call then return false, nil end
    return true, { id = call.id, status = call.status, channel = call.channel, voiceProvider = call.voiceProvider }
end)

exports('SetAppBadge', function(targetSrc, appId, count) TriggerClientEvent('nexus-phone:setBadge', targetSrc, appId, count) end)
exports('ClearAppBadge', function(targetSrc, appId) TriggerClientEvent('nexus-phone:clearBadge', targetSrc, appId) end)
exports('SendNotification', function(targetSrc, data)
    return NexusPhonePushNotification(targetSrc, data)
end)
exports('SendMessage', function(targetSrc, msgData) TriggerClientEvent('nexus-phone:receiveMessage', targetSrc, msgData) end)
exports('SendMissedCall', function(targetSrc, callData) TriggerClientEvent('nexus-phone:missedCall', targetSrc, callData) end)

--- Admin diagnosztika: megmutatja, hogy az inventoryban lévő fizikai telefonok
--- melyik stabil device ID-val rendelkeznek, illetve milyen photo ID-k vannak az adatbázisban.
RegisterCommand('nexusphone:devices', function(commandSource, args)
    local target = tonumber(args[1]) or (commandSource ~= 0 and commandSource or nil)
    if not target then
        return print('^1[nexus-phone]^7 use: nexusphone:devices <playerId>')
    end

    print(('^2[nexus-phone]^7 phones for player %s (SeparatePhones=%s, activeProfile=%s):'):format(
        target, tostring(arePhonesSeparate()), tostring(activeDevices[target] and activeDevices[target].phoneId or 'none')
    ))
    for _, item in ipairs(getInventoryPhoneItems(target)) do
        local metadata = type(item.metadata) == 'table' and item.metadata or {}
        print(('  slot=%s item=%s deviceId=%s number=%s frame=%s'):format(
            tostring(item.slot),
            tostring(item.name),
            tostring(metadata.phoneDeviceId or 'MISSING'),
            tostring(metadata.phoneNumber or 'MISSING'),
            tostring(metadata.phoneFrame or frameForItem(item.name) or 'MISSING')
        ))
    end

    local identifier = Bridge and Bridge.GetIdentifier and Bridge.GetIdentifier(target)
    if identifier and GetResourceState('oxmysql') == 'started' then
        MySQL.query('SELECT `phone_id`, COUNT(*) AS `photos` FROM `nexus_phone_photos` WHERE `owner_identifier` = ? GROUP BY `phone_id` ORDER BY `photos` DESC', { identifier }, function(rows)
            print(('^2[nexus-phone]^7 gallery phone_id values for %s:'):format(tostring(identifier)))
            for _, row in ipairs(rows or {}) do
                print(('  phoneId=%s photos=%s'):format(tostring(row.phone_id), tostring(row.photos)))
            end
        end)
    end
end, true)

--- Egyszeri helyreállító parancs a korábbi slot-alapú ID-regenerálási bug miatt.
--- Példa: nexusphone:recoveritem 12 5 nx-OLD-DEVICE-ID
--- A megadott fizikai itemet visszaköti a régi device ID-hoz; ezután a régi galéria
--- és minden deviceId-hoz kötött KVP profil ismét ugyanahhoz a telefonhoz tartozik.
RegisterCommand('nexusphone:recoveritem', function(_, args)
    local target = tonumber(args[1])
    local slot = tonumber(args[2])
    local oldDeviceId = args[3]

    if not target or not slot or not oldDeviceId then
        return print('^1[nexus-phone]^7 use: nexusphone:recoveritem <playerId> <slot> <oldDeviceId>')
    end
    if GetResourceState('ox_inventory') ~= 'started' then
        return print('^1[nexus-phone]^7 ox_inventory is not started.')
    end

    local item = exports.ox_inventory:GetSlot(target, slot)
    if not item or not isPhoneItem(item.name) then
        return print('^1[nexus-phone]^7 the selected slot is not a Nexus phone.')
    end

    local metadata = cloneMetadata(item.metadata)
    local oldProfile = readJson(key('profile', oldDeviceId), nil)
    metadata.phoneDeviceId = oldDeviceId
    if oldProfile and oldProfile.phoneNumber then
        metadata.phoneNumber = oldProfile.phoneNumber
    elseif not metadata.phoneNumber then
        metadata.phoneNumber = allocateNumber()
    end
    metadata.phoneFrame = frameForItem(item.name) or metadata.phoneFrame
    metadata.label = ('NexusPhone (' .. tostring(metadata.phoneNumber) .. ')')

    exports.ox_inventory:SetMetadata(target, slot, metadata)
    SetResourceKvp(key('number-owner', metadata.phoneNumber), oldDeviceId)
    activeDevices[target] = nil

    print(('^2[nexus-phone]^7 recovered slot %s for player %s -> deviceId=%s number=%s'):format(
        tostring(slot), tostring(target), tostring(oldDeviceId), tostring(metadata.phoneNumber)
    ))
end, true)

RegisterCommand('nexusphone:reset', function(_, args)
    local id = args[1]
    if not id then return print('^1[nexus-phone]^7 use: nexusphone:reset <deviceId>') end
    DeleteResourceKvp(key('profile', id)); DeleteResourceKvp(key('setup', id)); DeleteResourceKvp(key('installs', id)); DeleteResourceKvp(key('layout', id)); DeleteResourceKvp(key('music', id))
    print(('^2[nexus-phone]^7 device reset: %s'):format(id))
end, true)
local spatialMusicOwners = {}

local function musicCoords(value)
    if type(value) == 'vector3' then return value end
    if type(value) ~= 'table' then return nil end
    local x, y, z = tonumber(value.x), tonumber(value.y), tonumber(value.z)
    if not x or not y or not z then return nil end
    return vector3(x, y, z)
end

local function xsoundReady()
    return GetResourceState('xsound') == 'started'
end

RegisterNetEvent('nexus-phone:music:spatialPlay', function(data)
    local src = source
    if type(data) ~= 'table' or type(data.url) ~= 'string' or data.url == '' then return end
    local coords = musicCoords(data.coords)
    if not coords or not xsoundReady() then return end

    local soundId = 'nexus_music_' .. tostring(src)
    local volume = math.max(0.0, math.min(1.0, tonumber(data.volume) or 0.75))
    local distance = (Config.Music and Config.Music.maxSpeakerDistance) or 15.0
    local position = math.max(0, tonumber(data.position) or 0)
    spatialMusicOwners[src] = {
        position = position,
        volume = volume,
        vehicleNetId = tonumber(data.vehicleNetId) or 0,
        openness = math.max(0, math.min(1, tonumber(data.openness) or 1))
    }
    exports.xsound:Destroy(-1, soundId)
    exports.xsound:PlayUrlPos(-1, soundId, data.url, volume, coords, false)
    exports.xsound:Distance(-1, soundId, distance)
    if position > 0 then exports.xsound:setTimeStamp(-1, soundId, position) end
    TriggerClientEvent('nexus-phone:music:acousticState', -1, {
        owner = src, volume = volume,
        vehicleNetId = spatialMusicOwners[src].vehicleNetId,
        openness = spatialMusicOwners[src].openness
    })
end)

RegisterNetEvent('nexus-phone:music:spatialPause', function(paused)
    local src = source
    if not spatialMusicOwners[src] then return end
    if not xsoundReady() then return end
    local soundId = 'nexus_music_' .. tostring(src)
    if paused then exports.xsound:Pause(-1, soundId)
    else exports.xsound:Resume(-1, soundId) end
end)

RegisterNetEvent('nexus-phone:music:spatialPosition', function(coords)
    local src = source
    local request = coords
    coords = musicCoords(type(request) == 'table' and request.coords or request)
    local state = spatialMusicOwners[src]
    if not state or not coords or not xsoundReady() then return end
    state.vehicleNetId = tonumber(type(request) == 'table' and request.vehicleNetId) or 0
    state.openness = math.max(0, math.min(1, tonumber(type(request) == 'table' and request.openness) or 1))
    exports.xsound:Position(-1, 'nexus_music_' .. tostring(src), coords)
    TriggerClientEvent('nexus-phone:music:acousticState', -1, {
        owner = src, volume = state.volume,
        vehicleNetId = state.vehicleNetId, openness = state.openness
    })
end)

RegisterNetEvent('nexus-phone:music:spatialSeek', function(position)
    local src = source
    if not spatialMusicOwners[src] or not xsoundReady() then return end
    position = math.max(0, tonumber(position) or 0)
    spatialMusicOwners[src].position = position
    exports.xsound:setTimeStamp(-1, 'nexus_music_' .. tostring(src), position)
end)

RegisterNetEvent('nexus-phone:music:spatialVolume', function(volume)
    local src = source
    if not spatialMusicOwners[src] or not xsoundReady() then return end
    volume = math.max(0, math.min(1, tonumber(volume) or 0.75))
    spatialMusicOwners[src].volume = volume
    exports.xsound:setVolume(-1, 'nexus_music_' .. tostring(src), volume)
    TriggerClientEvent('nexus-phone:music:acousticState', -1, {
        owner = src, volume = volume,
        vehicleNetId = spatialMusicOwners[src].vehicleNetId,
        openness = spatialMusicOwners[src].openness
    })
end)

RegisterNetEvent('nexus-phone:music:spatialSpeaker', function(request)
    local src = source
    local state = spatialMusicOwners[src]
    if not state or not xsoundReady() or type(request) ~= 'table' then return end

    local soundId = 'nexus_music_' .. tostring(src)
    local position = math.max(0, tonumber(request.position) or state.position or 0)
    local volume = math.max(0, math.min(1, tonumber(request.volume) or state.volume or 0.75))
    state.position = position

    if request.enabled == true then
        state.volume = volume
        exports.xsound:setTimeStamp(-1, soundId, position)
        exports.xsound:setVolume(-1, soundId, volume)
        if request.playing == false then exports.xsound:Pause(-1, soundId)
        else exports.xsound:Resume(-1, soundId) end
        TriggerClientEvent('nexus-phone:music:acousticState', -1, {
            owner = src, volume = volume,
            vehicleNetId = state.vehicleNetId, openness = state.openness
        })
    else
        -- A hang idővonala fut tovább, csak minden kliensen teljesen néma.
        exports.xsound:setVolume(-1, soundId, 0.0)
        TriggerClientEvent('nexus-phone:music:acousticState', -1, {
            owner = src, volume = 0.0,
            vehicleNetId = state.vehicleNetId, openness = state.openness
        })
    end
end)

RegisterNetEvent('nexus-phone:music:spatialStop', function()
    local src = source
    spatialMusicOwners[src] = nil
    if xsoundReady() then exports.xsound:Destroy(-1, 'nexus_music_' .. tostring(src)) end
    TriggerClientEvent('nexus-phone:music:acousticState', -1, { owner = src, clear = true })
end)

AddEventHandler('playerDropped', function()
    local src = source
    if not spatialMusicOwners[src] then return end
    spatialMusicOwners[src] = nil
    if xsoundReady() then exports.xsound:Destroy(-1, 'nexus_music_' .. tostring(src)) end
    TriggerClientEvent('nexus-phone:music:acousticState', -1, { owner = src, clear = true })
end)
