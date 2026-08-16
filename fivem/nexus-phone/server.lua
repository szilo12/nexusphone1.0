activeDevices = activeDevices or {}
local activeCalls = {}
local nextCallChannel = 1000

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

local function openDevice(src, metadata, slot, itemName)
    -- A slot csak az item helye. A fizikai identitas mindig metadata.phoneDeviceId.
    local repairedMetadata, duplicateRepaired = repairDuplicateDeviceMetadata(src, slot, metadata)
    local device, changed = ensureDevice(repairedMetadata, itemName)
    changed = changed or duplicateRepaired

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
    }

    rememberLastDevice(src, device.phoneDeviceId)

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG]^7 Open phone: src=%s deviceId=%s phoneId=%s separate=%s slot=%s'):format(
            tostring(src), tostring(device.phoneDeviceId), tostring(context.phoneId), tostring(arePhonesSeparate()), tostring(slot)
        ))
    end

    TriggerClientEvent('nexus-phone:openDevice', src, profile)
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

RegisterNetEvent('nexus-phone:getSetupState', function()
    local src, active = source, activeDevices[source]
    if not active then return TriggerClientEvent('nexus-phone:setupState', src, { completed = false }) end
    TriggerClientEvent('nexus-phone:setupState', src, readJson(key('setup', active.phoneId), { completed = false, owner = '', completedAt = nil }))
end)

RegisterNetEvent('nexus-phone:saveSetupState', function(data)
    local active = activeDevices[source]
    if not active or type(data) ~= 'table' then return end
    writeJson(key('setup', active.phoneId), { completed = data.completed == true, owner = data.owner or '', completedAt = data.completedAt })
end)

RegisterNetEvent('nexus-phone:getInstalledApps', function()
    local src, active = source, activeDevices[source]
    if not active then return end
    TriggerClientEvent('nexus-phone:installedApps', src, readJson(key('installs', active.phoneId), { installed = {}, accounts = {} }))
end)

RegisterNetEvent('nexus-phone:saveInstalledApps', function(data)
    local active = activeDevices[source]
    if not active or type(data) ~= 'table' then return end
    writeJson(key('installs', active.phoneId), { installed = data.installed or {}, accounts = data.accounts or {} })
end)

RegisterNetEvent('nexus-phone:getAppLayout', function()
    local src, active = source, activeDevices[source]
    if not active then return end
    TriggerClientEvent('nexus-phone:appLayout', src, readJson(key('layout', active.phoneId), { gridSlots = false, dockAppIds = false }))
end)

RegisterNetEvent('nexus-phone:saveAppLayout', function(data)
    local active = activeDevices[source]
    if not active or type(data) ~= 'table' then return end
    writeJson(key('layout', active.phoneId), {
        gridSlots = type(data.gridSlots) == 'table' and data.gridSlots or false,
        dockAppIds = type(data.dockAppIds) == 'table' and data.dockAppIds or false,
    })
end)

RegisterNetEvent('nexus-phone:getMusicLibrary', function()
    local src, active = source, activeDevices[source]
    if not active then return end
    TriggerClientEvent('nexus-phone:musicLibrary', src, readJson(key('music', active.phoneId), { playlists = {} }))
end)

RegisterNetEvent('nexus-phone:saveMusicLibrary', function(data)
    local active = activeDevices[source]
    if not active or type(data) ~= 'table' then return end
    writeJson(key('music', active.phoneId), { playlists = type(data.playlists) == 'table' and data.playlists or {} })
end)

RegisterNetEvent('nexus-phone:saveSettings', function(settings)
    local active = activeDevices[source]
    if not active or type(settings) ~= 'table' then return end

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

RegisterNetEvent('nexus-phone:clearBadge', function(data)
    local active = activeDevices[source]
    if not active or type(data) ~= 'table' then return end
    local profile = loadProfile(contextFromActive(active))
    profile.badges[data.appId or data.app or ''] = nil
    saveProfile(active.phoneId, profile)
end)

local function onlineSourceForPhoneId(phoneId, autoOpen)
    for playerSrc, device in pairs(activeDevices) do
        if device.phoneId == phoneId then return playerSrc end
    end

    if not autoOpen or GetResourceState('ox_inventory') ~= 'started' then return nil end

    for _, playerId in ipairs(GetPlayers()) do
        local playerSrc = tonumber(playerId)

        if not arePhonesSeparate() then
            -- Shared mod: a phoneId karakterhez kotott, nem fizikai itemhez.
            if getPhoneProfileId(playerSrc, nil) == phoneId then
                local preferred = getPreferredInventoryPhone(playerSrc)
                if preferred then
                    openDevice(playerSrc, preferred.metadata, preferred.slot, preferred.name)
                    return playerSrc
                end
            end
        else
            local item = findInventoryPhoneByDeviceId(playerSrc, phoneId)
            if item then
                openDevice(playerSrc, item.metadata, item.slot, item.name)
                return playerSrc
            end
        end
    end

    return nil
end

local function appendConversation(profile, conversationId, otherNumber, message, unread)
    profile.conversations = profile.conversations or {}
    local conversation = nil
    for _, existing in ipairs(profile.conversations) do
        if existing.id == conversationId or existing.number == otherNumber then conversation = existing break end
    end
    if not conversation then
        conversation = { id = conversationId, convId = conversationId, name = otherNumber, number = otherNumber, unread = false, unreadCount = 0, messages = {} }
        table.insert(profile.conversations, 1, conversation)
    end
    conversation.messages = conversation.messages or {}
    conversation.messages[#conversation.messages + 1] = message
    if unread then
        conversation.unread = true
        conversation.unreadCount = (conversation.unreadCount or 0) + 1
    end
end

local function setCallChannel(playerSrc, channel)
    if GetResourceState('pma-voice') ~= 'started' then return end
    pcall(function() exports['pma-voice']:setPlayerCall(playerSrc, channel or 0) end)
end

local function finishCall(playerSrc, notifyOther)
    local call = activeCalls[playerSrc]
    if not call then return end
    local other = call.caller == playerSrc and call.callee or call.caller
    activeCalls[call.caller] = nil
    activeCalls[call.callee] = nil
    setCallChannel(call.caller, 0)
    setCallChannel(call.callee, 0)
    if notifyOther and GetPlayerName(other) then TriggerClientEvent('nexus-phone:endCall', other) end
end

RegisterNetEvent('nexus-phone:nuiAction', function(action, data)
    local src, active = source, activeDevices[source]
    if not active or type(action) ~= 'string' or type(data) ~= 'table' then return end
    local profile = loadProfile(contextFromActive(active))

    if action == 'addContact' then
        profile.contacts = profile.contacts or {}
        data.id = data.id or ('contact-' .. os.time() .. '-' .. math.random(1000, 9999))
        profile.contacts[#profile.contacts + 1] = data
        saveProfile(active.phoneId, profile)
    elseif action == 'editContact' then
        for i, contact in ipairs(profile.contacts or {}) do
            if contact.id == data.id then profile.contacts[i] = data break end
        end
        saveProfile(active.phoneId, profile)
    elseif action == 'removeContact' then
        for i = #(profile.contacts or {}), 1, -1 do
            if profile.contacts[i].id == data.id then table.remove(profile.contacts, i) end
        end
        saveProfile(active.phoneId, profile)
    elseif action == 'sendMessage' then
        local targets = type(data.targetNumbers) == 'table' and data.targetNumbers or { data.to or data.number or data.recipient }
        for _, targetNumber in ipairs(targets) do
            targetNumber = normalizePhoneNumber(targetNumber)
            local targetPhoneId = targetNumber and GetResourceKvpString(key('number-owner', targetNumber))
            if targetPhoneId then
                local conversationId = data.convId or ('sms-' .. active.phoneNumber .. '-' .. targetNumber)
                local messageId = ('msg-%d-%06d'):format(os.time(), math.random(0, 999999))
                local senderMessage = {
                    id = messageId, convId = conversationId, ['from'] = 'me',
                    text = data.content or data.text or data.message or '', type = data.msgType or 'text',
                    mediaUrl = data.mediaUrl, replyToId = data.replyToId,
                    time = os.date('%H:%M'), status = 'delivered'
                }
                appendConversation(profile, conversationId, targetNumber, senderMessage, false)

                local targetProfile = loadProfile({ phoneId = targetPhoneId, phoneDeviceId = targetPhoneId, phoneNumber = targetNumber, phoneFrame = Config.DefaultFrame })
                local incomingMessage = {
                    id = messageId, convId = conversationId, ['from'] = 'them', sender = active.phoneNumber,
                    text = senderMessage.text, type = senderMessage.type, mediaUrl = senderMessage.mediaUrl,
                    replyToId = senderMessage.replyToId, time = senderMessage.time, status = 'delivered'
                }
                appendConversation(targetProfile, conversationId, active.phoneNumber, incomingMessage, true)
                saveProfile(targetPhoneId, targetProfile)
                local targetSrc = onlineSourceForPhoneId(targetPhoneId, false)
                if targetSrc then TriggerClientEvent('nexus-phone:receiveMessage', targetSrc, incomingMessage) end
            end
        end
        saveProfile(active.phoneId, profile)
    elseif action == 'startCall' then
        local targetNumber = normalizePhoneNumber(data.number)
        local targetPhoneId = targetNumber and GetResourceKvpString(key('number-owner', targetNumber))
        local targetSrc = targetPhoneId and onlineSourceForPhoneId(targetPhoneId, true)
        if not targetSrc or targetSrc == src or activeCalls[src] or activeCalls[targetSrc] then
            TriggerClientEvent('nexus-phone:endCall', src)
        else
            nextCallChannel = nextCallChannel + 1
            local call = { caller = src, callee = targetSrc, channel = nextCallChannel }
            activeCalls[src] = call
            activeCalls[targetSrc] = call
            TriggerClientEvent('nexus-phone:receiveCall', targetSrc, { number = active.phoneNumber, name = active.phoneNumber })
        end
    elseif action == 'answerCall' then
        local call = activeCalls[src]
        if call and call.callee == src then
            setCallChannel(call.caller, call.channel)
            setCallChannel(call.callee, call.channel)
            TriggerClientEvent('nexus-phone:callAnswered', call.caller)
            TriggerClientEvent('nexus-phone:callAnswered', call.callee)
        end
    elseif action == 'endCall' then
        if data.number then
            profile.callHistory = profile.callHistory or {}
            table.insert(profile.callHistory, 1, data)
            saveProfile(active.phoneId, profile)
        end
        finishCall(src, true)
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
    finishCall(source, true)
    activeDevices[source] = nil
end)

exports('SetAppBadge', function(targetSrc, appId, count) TriggerClientEvent('nexus-phone:setBadge', targetSrc, appId, count) end)
exports('ClearAppBadge', function(targetSrc, appId) TriggerClientEvent('nexus-phone:clearBadge', targetSrc, appId) end)
exports('SendNotification', function(targetSrc, data) TriggerClientEvent('nexus-phone:notification', targetSrc, data) end)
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
