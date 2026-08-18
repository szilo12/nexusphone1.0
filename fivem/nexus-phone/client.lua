local phoneOpen = false
local phoneNumber = nil
local activeProfile = nil
local peekOnlySession = false
local pendingPeekOpen = nil

local function hiddenPeekConfig()
    local cfg = Config.HiddenPeek or {}
    return {
        enabled = cfg.Enabled ~= false,
        showNotifications = cfg.ShowNotifications ~= false,
        notificationDurationMs = math.max(500, tonumber(cfg.NotificationDuration) or 3000),
        showIncomingCalls = cfg.ShowIncomingCalls ~= false,
        incomingCallDurationMs = math.max(0, tonumber(cfg.IncomingCallDuration) or 0),
        allowCallActions = cfg.AllowCallActions ~= false,
    }
end

local function sendHiddenPeekConfig()
    SendNUIMessage({ action = 'phone:peekConfig', payload = hiddenPeekConfig() })
end

function NexusPhoneGetActiveDeviceContext()
    if type(activeProfile) ~= 'table' or not activeProfile.deviceId then return nil end
    return {
        deviceId = activeProfile.deviceId,
        phoneId = activeProfile.phoneId or activeProfile.deviceId,
        phoneNumber = activeProfile.phoneNumber or phoneNumber,
    }
end

function NexusPhoneMatchesActiveDevice(deviceId, phoneId)
    local active = NexusPhoneGetActiveDeviceContext()
    if not active then return false end
    if deviceId and tostring(deviceId) ~= tostring(active.deviceId) then return false end
    if phoneId and tostring(phoneId) ~= tostring(active.phoneId) then return false end
    return true
end

local function activeDeviceRequest(data)
    local active = NexusPhoneGetActiveDeviceContext()
    if not active then return nil end
    local payload = type(data) == 'table' and data or {}
    if payload.deviceId and tostring(payload.deviceId) ~= tostring(active.deviceId) then return nil end
    if payload.phoneId and tostring(payload.phoneId) ~= tostring(active.phoneId) then return nil end
    payload.deviceId = active.deviceId
    payload.phoneId = active.phoneId
    return payload
end

local function setPhoneVisible(state)
    local wasOpen = phoneOpen
    phoneOpen = state

    if not state then
        if CleanupCamera then
            CleanupCamera('phone_closed')
        end

        -- A szerver ne tartson aktívként egy már bezárt készüléket.
        -- Következő megnyitáskor mindig az inventoryból kiválasztott fizikai item
        -- phoneDeviceId-ja lesz az aktuális telefon.
        if wasOpen then
            local closedContext = NexusPhoneGetActiveDeviceContext()
            SendNUIMessage({ action = 'phone:deviceClosed', payload = closedContext })
            TriggerServerEvent('nexus-phone:deviceClosed')
            TriggerEvent('nexus-phone:client:deviceContextChanged', nil, closedContext)
            activeProfile = nil
            phoneNumber = nil
            peekOnlySession = false
        end
    end

    SetNuiFocus(state, state)
    SendNUIMessage({ action = 'setVisible', visible = state })
end

--- a NUI kéri az induló adatokat (nyelv, keret, szám, névjegyek, stb.)
RegisterNUICallback('getPhoneData', function(_, cb)
    local data = {}
    if type(activeProfile) == 'table' then
        for key, value in pairs(activeProfile) do data[key] = value end
    else
        data.locale = Config.Locale
        data.defaultFrame = Config.DefaultFrame
        data.allowFrameChange = (not Config.UseModelItems) and Config.AllowFrameChange
        data.phoneNumber = phoneNumber or (Config.NumberPrefix .. '0199')
    end
    data.peekConfig = hiddenPeekConfig()
    cb(data)
end)

--- első beállítás állapota (új telefon = nincs mentett adat)
local setupCb = nil
local setupCbContext = nil

RegisterNetEvent('nexus-phone:setupState', function(payload)
    if setupCb and type(payload) == 'table'
        and NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId)
        and NexusPhoneMatchesActiveDevice(setupCbContext and setupCbContext.deviceId, setupCbContext and setupCbContext.phoneId) then
        setupCb(payload or { completed = false, owner = '', completedAt = nil })
        setupCb = nil
        setupCbContext = nil
    end
end)

RegisterNUICallback('getSetupState', function(data, cb)
    local payload = activeDeviceRequest(data)
    if not payload then
        cb({ completed = false, owner = '', completedAt = nil, ok = false })
        return
    end
    setupCb = cb
    local requestCb = cb
    setupCbContext = { deviceId = payload.deviceId, phoneId = payload.phoneId }
    TriggerServerEvent('nexus-phone:getSetupState', payload)
    -- ha a szerver nem válaszol, új telefonként kezeljük
    SetTimeout(3000, function()
        if setupCb == requestCb then
            setupCb({ completed = false, owner = '', completedAt = nil })
            setupCb = nil
            setupCbContext = nil
        end
    end)
end)

RegisterNUICallback('saveSetupState', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:saveSetupState', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('getInstalledApps', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:getInstalledApps', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('saveInstalledApps', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:saveInstalledApps', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('getAppLayout', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:getAppLayout', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('saveAppLayout', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:saveAppLayout', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('getMusicLibrary', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:getMusicLibrary', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('saveMusicLibrary', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:saveMusicLibrary', payload) end
    cb({ ok = payload ~= nil })
end)

--- Zenelejátszó & FiveM Kihangosító (3D Térhatás xsound / pma integrációval)
local activeMusicSoundId = nil
local activeMusicPlaying = false
local activeMusicSpeaker = false
local activeMusicVolume = 0.75

local function stopSpatialMusic()
    if activeMusicSoundId and GetResourceState('xsound') == 'started' then
        pcall(function()
            exports.xsound:Destroy(activeMusicSoundId)
        end)
    end
    activeMusicSoundId = nil
    activeMusicPlaying = false
end

RegisterNUICallback('musicPlay', function(data, cb)
    local track = data.track
    activeMusicSpeaker = data.isSpeaker == true
    activeMusicVolume = ((tonumber(data.volume) or 75) / 100)
    activeMusicPlaying = true

    if activeMusicSpeaker and track and track.url and GetResourceState('xsound') == 'started' and Config.Music and Config.Music.useXSound then
        stopSpatialMusic()
        local ped = PlayerPedId()
        local coords = GetEntityCoords(ped)
        activeMusicSoundId = 'nexus_music_' .. GetPlayerServerId(PlayerId())
        pcall(function()
            local distance = Config.Music.maxSpeakerDistance or 15.0
            exports.xsound:PlayUrlPos(activeMusicSoundId, track.url, activeMusicVolume, coords, false)
            exports.xsound:Distance(activeMusicSoundId, distance)
        end)
    else
        stopSpatialMusic()
    end
    cb('ok')
end)

RegisterNUICallback('musicPause', function(_, cb)
    activeMusicPlaying = false
    if activeMusicSoundId and GetResourceState('xsound') == 'started' then
        pcall(function() exports.xsound:Pause(activeMusicSoundId) end)
    end
    cb('ok')
end)

RegisterNUICallback('musicResume', function(_, cb)
    activeMusicPlaying = true
    if activeMusicSoundId and GetResourceState('xsound') == 'started' then
        pcall(function() exports.xsound:Resume(activeMusicSoundId) end)
    end
    cb('ok')
end)

RegisterNUICallback('musicStop', function(_, cb)
    stopSpatialMusic()
    cb('ok')
end)

RegisterNUICallback('musicSpeaker', function(data, cb)
    activeMusicSpeaker = data.isSpeaker == true
    activeMusicVolume = ((tonumber(data.volume) or 75) / 100)
    if not activeMusicSpeaker then
        stopSpatialMusic()
    end
    cb('ok')
end)

--- Pozíció frissítése a kihangosított 3D zenéhez mozgás közben
CreateThread(function()
    while true do
        if activeMusicSoundId and activeMusicPlaying and activeMusicSpeaker and GetResourceState('xsound') == 'started' then
            local ped = PlayerPedId()
            local coords = GetEntityCoords(ped)
            pcall(function()
                exports.xsound:Position(activeMusicSoundId, coords)
            end)
            Wait(250)
        else
            Wait(1000)
        end
    end
end)

RegisterNUICallback('saveSettings', function(data, cb)
    local payload = activeDeviceRequest(data)
    if payload then TriggerServerEvent('nexus-phone:saveSettings', payload) end
    cb({ ok = payload ~= nil })
end)

RegisterNUICallback('close', function(_, cb)
    setPhoneVisible(false)
    cb('ok')
end)

RegisterNetEvent('nexus-phone:setNumber', function(number)
    phoneNumber = number
    if activeProfile then activeProfile.phoneNumber = number end
    SendNUIMessage({ action = 'setPhoneNumber', payload = number })
end)

RegisterNetEvent('nexus-phone:openDevice', function(profile, options)
    options = type(options) == 'table' and options or {}
    activeProfile = profile or {}
    phoneNumber = activeProfile.phoneNumber
    peekOnlySession = options.peekOnly == true
    local deviceContext = NexusPhoneGetActiveDeviceContext()
    TriggerEvent('nexus-phone:client:deviceContextChanged', deviceContext)
    SendNUIMessage({
        action = 'phone:deviceReady',
        payload = {
            deviceId = activeProfile.deviceId,
            phoneId = activeProfile.phoneId or activeProfile.deviceId,
            phoneNumber = phoneNumber
        }
    })
    SendNUIMessage({ action = 'setPhoneNumber', payload = phoneNumber })
    SendNUIMessage({ action = 'hydrateSettings', payload = activeProfile.settings or {} })
    SendNUIMessage({ action = 'setContacts', payload = activeProfile.contacts or {} })
    SendNUIMessage({ action = 'setConversations', payload = activeProfile.conversations or {} })
    SendNUIMessage({ action = 'setCallHistory', payload = activeProfile.callHistory or {} })
    SendNUIMessage({ action = 'setNotifications', payload = activeProfile.notifications or {} })
    SendNUIMessage({ action = 'setBankData', payload = activeProfile.bankData or {} })
    SendNUIMessage({ action = 'setBadges', payload = activeProfile.badges or {} })
    sendHiddenPeekConfig()

    if peekOnlySession then
        phoneOpen = false
        SetNuiFocus(false, false)
        SendNUIMessage({ action = 'setVisible', visible = false })
    else
        setPhoneVisible(true)
        if pendingPeekOpen and pendingPeekOpen.appId then
            SendNUIMessage({
                action = 'openApp',
                payload = { appId = pendingPeekOpen.appId, payload = pendingPeekOpen.payload }
            })
        end
        pendingPeekOpen = nil
    end
end)

RegisterNetEvent('nexus-phone:closePeekDevice', function(context)
    if phoneOpen or not peekOnlySession then return end
    context = type(context) == 'table' and context or {}
    if not NexusPhoneMatchesActiveDevice(context.deviceId, context.phoneId) then return end

    local closedContext = NexusPhoneGetActiveDeviceContext()
    local closePayload = closedContext or {}
    closePayload.preserveHeadsUp = true
    SendNUIMessage({ action = 'phone:deviceClosed', payload = closePayload })
    TriggerEvent('nexus-phone:client:deviceContextChanged', nil, closedContext)
    activeProfile = nil
    phoneNumber = nil
    peekOnlySession = false
end)

RegisterNUICallback('openFromPeek', function(data, cb)
    data = type(data) == 'table' and data or {}
    local requestedApp = type(data.appId) == 'string' and data.appId or nil

    if activeProfile then
        if peekOnlySession then
            local context = NexusPhoneGetActiveDeviceContext()
            TriggerServerEvent('nexus-phone:promotePeekDevice', context)
            peekOnlySession = false
        end
        setPhoneVisible(true)
        if requestedApp then
            SendNUIMessage({ action = 'openApp', payload = { appId = requestedApp, payload = data.payload } })
        end
    else
        pendingPeekOpen = { appId = requestedApp, payload = data.payload }
        TriggerServerEvent('nexus-phone:requestOpen')
    end

    cb({ ok = true, pending = activeProfile == nil })
end)

RegisterNUICallback('openSecondaryPhone', function(data, cb)
    data = type(data) == 'table' and data or {}
    if not data.deviceId or not data.phoneId then
        cb({ ok = false, error = 'invalid_phone' })
        return
    end

    pendingPeekOpen = {
        appId = type(data.appId) == 'string' and data.appId or nil,
        payload = data.payload,
    }
    TriggerServerEvent('nexus-phone:openSecondaryDevice', {
        deviceId = data.deviceId,
        phoneId = data.phoneId,
    })
    cb({ ok = true, pending = true })
end)

RegisterNetEvent('nexus-phone:noPhoneItem', function()
    TriggerEvent('chat:addMessage', { args = { '^1NexusPhone', 'Nincs hasznĂˇlhatĂł telefon item nĂˇlad.' } })
end)

RegisterNetEvent('nexus-phone:installedApps', function(payload)
    SendNUIMessage({ action = 'setInstalledApps', payload = payload })
end)

RegisterNetEvent('nexus-phone:appLayout', function(payload)
    SendNUIMessage({ action = 'setAppLayout', payload = payload or {} })
end)

RegisterNetEvent('nexus-phone:musicLibrary', function(payload)
    SendNUIMessage({ action = 'setMusicLibrary', payload = payload or { playlists = {} } })
end)

RegisterNetEvent('nexus-phone:notification', function(payload)
    SendNUIMessage({ action = 'notification', payload = payload })
end)

RegisterNetEvent('nexus-phone:secondaryNotification', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId) then
        SendNUIMessage({ action = 'notification', payload = payload })
        return
    end
    -- With the phone closed there is no active device context. Route the
    -- preferred inventory phone's alert to HiddenPhonePeek.
    if not NexusPhoneGetActiveDeviceContext() then
        SendNUIMessage({ action = 'notification', payload = payload })
        return
    end
    SendNUIMessage({ action = 'phone:secondaryNotification', payload = payload })
end)

RegisterNetEvent('nexus-phone:contactsUpdated', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if not NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId) then return end
    local contacts = type(payload.contacts) == 'table' and payload.contacts or {}
    if activeProfile then activeProfile.contacts = contacts end
    SendNUIMessage({ action = 'setContacts', payload = contacts })
end)

CreateThread(function()
    Wait(250)
    sendHiddenPeekConfig()
end)

RegisterNetEvent('nexus-phone:receiveMessage', function(payload)
    SendNUIMessage({ action = 'receiveMessage', payload = payload })
end)

RegisterNetEvent('nexus-phone:messageAck', function(payload)
    SendNUIMessage({ action = 'messages:messageAck', payload = payload or {} })
end)

RegisterNetEvent('nexus-phone:bankTransaction', function(payload)
    SendNUIMessage({ action = 'bankTransaction', payload = payload })
end)

RegisterNetEvent('nexus-phone:setBadge', function(appId, count, context)
    if type(context) == 'table' and not NexusPhoneMatchesActiveDevice(context.deviceId, context.phoneId) then return end
    SendNUIMessage({ action = 'setBadge', payload = { appId = appId, count = count } })
end)

RegisterNetEvent('nexus-phone:clearBadge', function(appId, context)
    if type(context) == 'table' and not NexusPhoneMatchesActiveDevice(context.deviceId, context.phoneId) then return end
    SendNUIMessage({ action = 'clearBadge', payload = { appId = appId } })
end)

RegisterNetEvent('nexus-phone:setBadges', function(badges)
    SendNUIMessage({ action = 'setBadges', payload = badges })
end)

RegisterNetEvent('nexus-phone:openApp', function(appId, payload)
    SendNUIMessage({ action = 'openApp', payload = { appId = appId, payload = payload } })
end)

RegisterNUICallback('clearBadge', function(data, cb)
    TriggerServerEvent('nexus-phone:clearBadge', data)
    cb('ok')
end)

RegisterNUICallback('markReadConversation', function(data, cb)
    TriggerServerEvent('nexus-phone:markReadConversation', data)
    cb('ok')
end)

RegisterNUICallback('appOpened', function(data, cb)
    TriggerServerEvent('nexus-phone:appOpened', data)
    cb('ok')
end)

local function nexusAccountsState()
    if type(activeProfile) ~= 'table' then return nil end
    if type(activeProfile.nexusAccounts) ~= 'table' then
        activeProfile.nexusAccounts = { accounts = {}, activeAccountId = nil }
    end
    if type(activeProfile.nexusAccounts.accounts) ~= 'table' then
        activeProfile.nexusAccounts.accounts = {}
    end
    return activeProfile.nexusAccounts
end

local function saveNexusAccountsState()
    local state = nexusAccountsState()
    if not state then return false end
    local payload = activeDeviceRequest({
        accounts = state.accounts,
        activeAccountId = state.activeAccountId,
    })
    if not payload then return false end
    TriggerServerEvent('nexus-phone:saveNexusAccounts', payload)
    return true
end

local function upsertNexusAccount(account)
    local state = nexusAccountsState()
    if not state or type(account) ~= 'table' or type(account.id) ~= 'string' then return nil end
    local replaced = false
    for index, existing in ipairs(state.accounts) do
        if type(existing) == 'table' and tostring(existing.id) == tostring(account.id) then
            state.accounts[index] = account
            replaced = true
            break
        end
    end
    if not replaced then table.insert(state.accounts, 1, account) end
    while #state.accounts > 10 do table.remove(state.accounts) end
    return account
end

-- A Nexus-fiókok is a fizikai telefon profiljában élnek, nem a közös NUI
-- localStorage-ban. Így két inventory telefon nem örökli egymás bejelentkezését.
RegisterNUICallback('auth_getAccounts', function(data, cb)
    if not activeDeviceRequest(data) then
        cb({ accounts = {}, activeAccountId = nil, ok = false })
        return
    end
    local state = nexusAccountsState() or { accounts = {}, activeAccountId = nil }
    cb({ accounts = state.accounts, activeAccountId = state.activeAccountId, ok = true })
end)

RegisterNUICallback('auth_register', function(data, cb)
    if not activeDeviceRequest(data) then return cb({ success = false, error = 'stale_phone_session' }) end
    local account = upsertNexusAccount(data.account)
    if not account then return cb({ success = false, error = 'invalid_account' }) end
    local state = nexusAccountsState()
    state.activeAccountId = account.id
    saveNexusAccountsState()
    cb({ success = true, account = account })
end)

RegisterNUICallback('auth_login', function(data, cb)
    if not activeDeviceRequest(data) then return cb({ success = false, error = 'stale_phone_session' }) end
    local account = upsertNexusAccount(data.account)
    if not account then return cb({ success = false, error = 'invalid_account' }) end
    local state = nexusAccountsState()
    state.activeAccountId = account.id
    saveNexusAccountsState()
    cb({ success = true, account = account })
end)

RegisterNUICallback('auth_switchAccount', function(data, cb)
    if not activeDeviceRequest(data) then return cb({ success = false, error = 'stale_phone_session' }) end
    local state = nexusAccountsState()
    local selected = nil
    for _, account in ipairs(state.accounts) do
        if type(account) == 'table' and tostring(account.id) == tostring(data.accountId) then
            selected = account
            break
        end
    end
    if not selected then return cb({ success = false, error = 'account_not_found' }) end
    state.activeAccountId = selected.id
    saveNexusAccountsState()
    cb({ success = true, account = selected })
end)

RegisterNUICallback('auth_logout', function(data, cb)
    if not activeDeviceRequest(data) then return cb({ success = false, error = 'stale_phone_session' }) end
    local state = nexusAccountsState()
    state.activeAccountId = nil
    saveNexusAccountsState()
    cb({ success = true })
end)

RegisterNUICallback('auth_updateProfile', function(data, cb)
    if not activeDeviceRequest(data) then return cb({ success = false, error = 'stale_phone_session' }) end
    local account = upsertNexusAccount(data.account)
    if not account then return cb({ success = false, error = 'invalid_account' }) end
    saveNexusAccountsState()
    cb({ success = true, account = account })
end)

RegisterNUICallback('auth_removeAccount', function(data, cb)
    if not activeDeviceRequest(data) then return cb({ success = false, error = 'stale_phone_session' }) end
    local state = nexusAccountsState()
    for index = #state.accounts, 1, -1 do
        local account = state.accounts[index]
        if type(account) == 'table' and tostring(account.id) == tostring(data.accountId) then
            table.remove(state.accounts, index)
        end
    end
    if tostring(state.activeAccountId) == tostring(data.accountId) then
        state.activeAccountId = state.accounts[1] and state.accounts[1].id or nil
    end
    saveNexusAccountsState()
    cb({ success = true, activeAccountId = state.activeAccountId })
end)

local forwardedCallbacks = {
    'addReaction',
    'takePhoto', 'addPhoto', 'deletePhoto',
    'sendServiceCall', 'showWalletCard', 'garageAction', 'bankTransfer', 'transferMoney',
    'phone:getPlayerData', 'phone:sendSMS', 'phone:transferBank'
}

RegisterNUICallback('sendMessage', function(data, cb)
    local payload = activeDeviceRequest(data)
    if not payload then
        cb({ ok = false, error = 'stale_phone_session' })
        return
    end
    TriggerServerEvent('nexus-phone:nuiAction', 'sendMessage', payload)
    cb({ ok = true, pending = true, requestId = payload.requestId })
end)

local contactCallbacks = {
    'addContact', 'editContact', 'removeContact', 'toggleFavoriteContact',
    'blockNumber', 'unblockNumber'
}

for _, callbackName in ipairs(contactCallbacks) do
    local actionName = callbackName
    RegisterNUICallback(actionName, function(data, cb)
        local payload = activeDeviceRequest(data)
        if not payload then
            cb({ ok = false, error = 'stale_phone_session' })
            return
        end
        TriggerServerEvent('nexus-phone:nuiAction', actionName, payload)
        cb({ ok = true, pending = true })
    end)
end

for _, callbackName in ipairs(forwardedCallbacks) do
    local actionName = callbackName
    RegisterNUICallback(actionName, function(data, cb)
        TriggerServerEvent('nexus-phone:nuiAction', actionName, data or {})
        cb({ ok = true })
    end)
end

RegisterNUICallback('setWaypoint', function(data, cb)
    local x, y = tonumber(data.x), tonumber(data.y)
    if x and y then SetNewWaypoint(x + 0.0, y + 0.0) end
    cb({ ok = x ~= nil and y ~= nil })
end)

--- Kliens oldali FiveM exportok
exports('SetAppBadge', function(appId, count)
    SendNUIMessage({ action = 'setBadge', payload = { appId = appId, count = count } })
end)

exports('ClearAppBadge', function(appId)
    SendNUIMessage({ action = 'clearBadge', payload = { appId = appId } })
end)

exports('SendNotification', function(data)
    SendNUIMessage({ action = 'notification', payload = data })
end)

exports('OpenApp', function(appId, payload)
    SendNUIMessage({ action = 'openApp', payload = { appId = appId, payload = payload } })
end)

--- ox_inventory item export: client.export = 'nexus-phone.usePhone'
--- Az ox_inventory hivatalos useItem flow-jat hasznaljuk, majd a szerver GetSlot-tal
--- ujra ellenorzi a tenyleges fizikai itemet. Ettol az item-kattintas megbizhato marad,
--- mikozben azonos modellbol tobb teljesen kulon telefon is biztonsagosan kezelheto.
exports('usePhone', function(data, slot)
    local function requestOpen(usedData)
        usedData = type(usedData) == 'table' and usedData or data

        local itemSlot = nil
        if type(usedData) == 'table' then itemSlot = tonumber(usedData.slot) end
        if not itemSlot and type(slot) == 'number' then itemSlot = tonumber(slot) end
        if not itemSlot and type(slot) == 'table' then itemSlot = tonumber(slot.slot) end
        if not itemSlot and type(data) == 'table' then itemSlot = tonumber(data.slot) end

        local itemName = type(usedData) == 'table' and usedData.name or nil
        local metadata = type(usedData) == 'table' and usedData.metadata or nil
        if not itemName and type(slot) == 'table' then itemName = slot.name end
        if not metadata and type(slot) == 'table' then metadata = slot.metadata end
        if not itemName and type(data) == 'table' then itemName = data.name end
        if not metadata and type(data) == 'table' then metadata = data.metadata end

        TriggerServerEvent('nexus-phone:requestOpen', itemSlot, metadata, itemName, true)
    end

    if GetResourceState('ox_inventory') == 'started' then
        exports.ox_inventory:useItem(data, function(usedData)
            if usedData then requestOpen(usedData) end
        end)
    else
        requestOpen(data)
    end
end)

RegisterCommand('phone', function()
    if phoneOpen then setPhoneVisible(false) else TriggerServerEvent('nexus-phone:requestOpen') end
end, false)

RegisterKeyMapping('phone', 'Telefon megnyitása', 'keyboard', Config.OpenKey)

AddEventHandler('onResourceStop', function(resource)
    if resource == GetCurrentResourceName() then
        stopSpatialMusic()
        if phoneOpen then
            SetNuiFocus(false, false)
        end
    end
end)
