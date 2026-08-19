local callActive = false
local callAnswered = false
local callId = nil
local voiceProvider = 'native'
local ringtoneSoundId = nil
local muted = false
local speaker = false
local activeDeviceId = nil
local activePhoneId = nil
local activeRequestId = nil
local secondaryCalls = {}
local recentlyEndedCalls = {}


local function rememberEndedCall(endedCallId)
    if not endedCallId then return end
    recentlyEndedCalls[tostring(endedCallId)] = GetGameTimer()
end

local function wasRecentlyEnded(endedCallId, maxAgeMs)
    if not endedCallId then return false end
    local key = tostring(endedCallId)
    local endedAt = recentlyEndedCalls[key]
    if not endedAt then return false end
    local age = GetGameTimer() - endedAt
    if age > (tonumber(maxAgeMs) or 5000) then
        recentlyEndedCalls[key] = nil
        return false
    end
    return true
end

local function hasSecondaryCall()
    return next(secondaryCalls) ~= nil
end

local function callsConfig()
    return Config.Calls or {}
end

local function stopRingtone()
    if ringtoneSoundId then
        StopSound(ringtoneSoundId)
        ReleaseSoundId(ringtoneSoundId)
        ringtoneSoundId = nil
    end
end

local function startRingtone(incoming)
    stopRingtone()
    ringtoneSoundId = GetSoundId()
    PlaySoundFrontend(
        ringtoneSoundId,
        incoming and 'Remote_Ring' or 'Dial_and_Remote_Ring',
        'Phone_SoundSet_Default',
        true
    )
end

local function setCallVolume(isSpeaker)
    local cfg = callsConfig()
    if GetResourceState('pma-voice') == 'started' then
        pcall(function()
            exports['pma-voice']:setCallVolume(
                isSpeaker and (cfg.SpeakerCallVolume or 100) or (cfg.DefaultCallVolume or 60)
            )
        end)
    end
end

local function resetCallAudio()
    stopRingtone()
    muted = false
    speaker = false
    NetworkSetVoiceActive(true)
    setCallVolume(false)
end

local function currentDeviceContext()
    if NexusPhoneGetActiveDeviceContext then
        return NexusPhoneGetActiveDeviceContext()
    end
    if not activeDeviceId then return nil end
    return { deviceId = activeDeviceId, phoneId = activePhoneId }
end

local function matchesActiveDevice(payload)
    payload = type(payload) == 'table' and payload or {}
    local active = currentDeviceContext()
    if not active then return false end
    if payload.deviceId and tostring(payload.deviceId) ~= tostring(active.deviceId) then return false end
    if payload.phoneId and tostring(payload.phoneId) ~= tostring(active.phoneId) then return false end
    return true
end

AddEventHandler('nexus-phone:client:deviceContextChanged', function(context)
    context = type(context) == 'table' and context or nil
    activeDeviceId = context and context.deviceId or nil
    activePhoneId = context and (context.phoneId or context.deviceId) or nil
    if context then
        for secondaryCallId, payload in pairs(secondaryCalls) do
            if tostring(payload.deviceId) == tostring(activeDeviceId)
                and tostring(payload.phoneId) == tostring(activePhoneId) then
                secondaryCalls[secondaryCallId] = nil
                SendNUIMessage({
                    action = 'phone:secondaryCallEnded',
                    payload = { callId = secondaryCallId, deviceId = payload.deviceId },
                })
            end
        end
    end
    callActive = false
    callAnswered = false
    callId = nil
    activeRequestId = nil
    resetCallAudio()
end)

local function setLegacyVoiceChannel(payload)
    payload = type(payload) == 'table' and payload or {}
    local provider = payload.provider or voiceProvider or 'native'
    local channel = tonumber(payload.channel) or 0
    local active = payload.active == true and channel > 0

    if provider == 'mumble-voip' and GetResourceState('mumble-voip') == 'started' then
        pcall(function() exports['mumble-voip']:SetCallChannel(active and channel or 0) end)
    elseif (provider == 'tokovoip_script' or provider == 'toko-voip') and GetResourceState(provider) == 'started' then
        if active then
            local ok = pcall(function() exports[provider]:addPlayerToCall(channel) end)
            if not ok then pcall(function() exports[provider]:SetCallChannel(channel) end) end
        else
            local ok = pcall(function() exports[provider]:removePlayerFromCall() end)
            if not ok then pcall(function() exports[provider]:SetCallChannel(0) end) end
        end
    end
end

RegisterNetEvent('nexus-phone:callVoice', function(payload)
    if payload and payload.active == true and not matchesActiveDevice(payload) then return end
    if payload and payload.callId and callId and tostring(payload.callId) ~= tostring(callId) then return end
    voiceProvider = (payload and payload.provider) or voiceProvider
    setLegacyVoiceChannel(payload)
end)

RegisterNetEvent('nexus-phone:callStatus', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if not matchesActiveDevice(payload) then return end
    local payloadRequestId = payload.requestId and tostring(payload.requestId) or nil
    if payloadRequestId and activeRequestId and payloadRequestId ~= tostring(activeRequestId) then return end
    if payloadRequestId then activeRequestId = payloadRequestId end
    callActive = payload.status ~= 'failed' and payload.status ~= 'ended'
    callAnswered = payload.status == 'active'
    callId = payload.callId or callId
    voiceProvider = payload.voiceProvider or voiceProvider

    if payload.status == 'ringing' then
        startRingtone(false)
    elseif payload.status == 'failed' or payload.status == 'ended' then
        resetCallAudio()
    end

    SendNUIMessage({ action = 'callStatus', payload = payload })
end)

RegisterNetEvent('nexus-phone:callHistoryRecord', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if not matchesActiveDevice(payload) then return end
    if type(payload.record) ~= 'table' then return end
    SendNUIMessage({ action = 'callHistoryRecord', payload = payload })
end)

RegisterNetEvent('nexus-phone:receiveCall', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if payload.secondary == true then
        if not payload.callId or not payload.deviceId or not payload.phoneId then return end
        -- Uj bejovo hivas mindig felulirja a korabbi secondary notification/peek
        -- vizualis allapotot. A szerver busy logikaja miatt egyszerre csak egy
        -- valodi aktiv hivas lehet ezen a kliensen.
        SendNUIMessage({ action = 'phone:secondaryCallStarting', payload = { callId = tostring(payload.callId) } })
        secondaryCalls[tostring(payload.callId)] = payload
        if payload.silent ~= true then startRingtone(true) else stopRingtone() end
        SendNUIMessage({ action = 'phone:secondaryCall', payload = payload })
        return
    end
    if not matchesActiveDevice(payload) then return end
    callActive = true
    callAnswered = false
    callId = payload.callId
    activeRequestId = payload.requestId and tostring(payload.requestId) or (payload.callId and tostring(payload.callId) or nil)
    voiceProvider = payload.voiceProvider or voiceProvider
    if payload.silent ~= true then startRingtone(true) else stopRingtone() end
    SendNUIMessage({ action = 'receiveCall', payload = payload })
end)

RegisterNetEvent('nexus-phone:callAnswered', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if not matchesActiveDevice(payload) then return end
    local payloadRequestId = payload.requestId and tostring(payload.requestId) or nil
    if payloadRequestId and activeRequestId and payloadRequestId ~= tostring(activeRequestId) then return end
    if payloadRequestId then activeRequestId = payloadRequestId end
    callActive = true
    callAnswered = true
    callId = payload.callId or callId
    voiceProvider = payload.voiceProvider or voiceProvider
    stopRingtone()
    SendNUIMessage({ action = 'callAnswered', payload = payload })
end)

local function terminateLocalCall(payload, forceByCallId)
    payload = type(payload) == 'table' and payload or {}
    local endedCallId = payload.callId and tostring(payload.callId) or nil

    -- Egyetlen authoritative UI-reset minden lezart hivasra. Ez a React oldalon
    -- a normal callState-et, a secondary incoming peeket es minden ugyanahhoz a
    -- callId-hoz kotott stale overlayt egyszerre takaritja.
    rememberEndedCall(endedCallId)
    SendNUIMessage({
        action = 'phone:callUiReset',
        payload = {
            callId = endedCallId,
            requestId = payload.requestId,
            deviceId = payload.deviceId,
            phoneId = payload.phoneId,
            reason = payload.reason,
        },
    })

    -- A masodlagos/peek hivas mindig a callId alapjan zarhato. Itt nem szabad
    -- az aktualis telefon kontextusatol fuggeni, mert kozben masik keszulek lehet aktiv.
    local secondaryPayload = endedCallId and secondaryCalls[endedCallId] or nil
    if secondaryPayload then
        secondaryCalls[endedCallId] = nil

        -- Fontos: ugyanazon player ket kulon fizikai telefonja kozotti hivasnal
        -- a szerver ket callTerminated esemenyt kuldhet ugyanazzal a callId-val,
        -- de eltero deviceId-val (caller/callee). A secondary overlayt mindig
        -- annak a keszuleknek az identitasaval kell bezarni, amelyiken tenylegesen
        -- megjelent a bejovo hivas. Ha itt a caller payload deviceId-ja menne at,
        -- a React jogosan nem zarna be a masik telefon overlayet.
        SendNUIMessage({
            action = 'phone:secondaryCallEnded',
            payload = {
                callId = endedCallId,
                deviceId = secondaryPayload.deviceId,
                phoneId = secondaryPayload.phoneId,
            },
        })
    end

    local payloadRequestId = payload.requestId and tostring(payload.requestId) or nil
    local requestMatches = not payloadRequestId or not activeRequestId or payloadRequestId == tostring(activeRequestId)

    -- Old termination events may arrive after the user has already started a new
    -- outgoing call. If the new call does not have a server callId yet, requestId
    -- is the only safe generation token. Never let an old event reset its audio/UI.
    if not requestMatches then return end

    local currentMatches = callActive and (
        not endedCallId
        or not callId
        or endedCallId == tostring(callId)
    )

    if not currentMatches then
        if secondaryPayload then resetCallAudio() end
        return
    end

    -- Normal endCall esemenynel tovabbra is figyeljuk a device azonositot.
    -- A szerver altal kuldott callTerminated viszont authoritative: ha ugyanaz
    -- a callId, akkor session/device valtas utan is azonnal le kell allitani a csorgest.
    if forceByCallId ~= true and not matchesActiveDevice(payload) then return end

    callActive = false
    callAnswered = false
    callId = nil
    activeRequestId = nil
    resetCallAudio()
    SendNUIMessage({ action = 'endCall', payload = payload })
end

RegisterNetEvent('nexus-phone:callTerminated', function(payload)
    terminateLocalCall(payload, true)
end)

RegisterNetEvent('nexus-phone:endCall', function(payload)
    terminateLocalCall(payload, false)
end)

RegisterNetEvent('nexus-phone:missedCall', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if not matchesActiveDevice(payload) then
        if payload.deviceId and payload.phoneId then
            local missedCallId = payload.callId and tostring(payload.callId) or nil

            -- A szerver a callTerminated utan kuldi a missedCall-t. Ha azonnal
            -- kirajzolnank egy masodik mini telefont, az a bezarodo incoming
            -- panellel osszecsuszna. Varunk egy rovid animacios ablakot, es ha
            -- kozben uj hivas erkezett, a missed heads-upot nem rajzoljuk ra.
            local function pushSecondaryMissedNotification()
                if callActive or hasSecondaryCall() then return end
                SendNUIMessage({
                    action = 'phone:secondaryNotification',
                    payload = {
                        kind = 'notification',
                        id = 'missed-' .. tostring(missedCallId or GetGameTimer()),
                        callId = missedCallId,
                        deviceId = payload.deviceId,
                        phoneId = payload.phoneId,
                        phoneNumber = payload.phoneNumber,
                        frameId = payload.frameId,
                        appId = 'phone',
                        title = 'Nem fogadott hivas',
                        body = payload.name or payload.number or 'Ismeretlen hivo',
                        number = payload.number,
                        payload = { number = payload.number, callId = missedCallId },
                    },
                })
            end

            if wasRecentlyEnded(missedCallId, 5000) then
                SetTimeout(650, pushSecondaryMissedNotification)
            else
                pushSecondaryMissedNotification()
            end
        end
        return
    end
    SendNUIMessage({ action = 'missedCall', payload = payload or {} })
end)

RegisterNUICallback('startCall', function(data, cb)
    local number = data and data.number
    if type(number) ~= 'string' and type(number) ~= 'number' then
        cb({ ok = false, error = 'invalid_number' })
        return
    end

    local context = currentDeviceContext()
    if not context then
        cb({ ok = false, error = 'no_active_phone' })
        return
    end
    if data and data.deviceId and tostring(data.deviceId) ~= tostring(context.deviceId) then
        cb({ ok = false, error = 'stale_phone_session' })
        return
    end

    activeRequestId = data and data.requestId and tostring(data.requestId) or nil
    callActive = true
    callAnswered = false
    callId = nil
    TriggerServerEvent('nexus-phone:calls:start', {
        number = tostring(number),
        name = data and data.name or nil,
        requestId = activeRequestId,
        deviceId = context.deviceId,
        phoneId = context.phoneId,
    })
    cb({ ok = true, pending = true })
end)

RegisterNUICallback('answerCall', function(data, cb)
    if not callActive then
        cb({ ok = false, error = 'no_active_call' })
        return
    end
    local context = currentDeviceContext()
    TriggerServerEvent('nexus-phone:calls:answer', {
        callId = (data and data.callId) or callId,
        deviceId = context and context.deviceId or nil,
        phoneId = context and context.phoneId or nil,
    })
    cb({ ok = true, pending = true })
end)

RegisterNUICallback('answerSecondaryCall', function(data, cb)
    data = type(data) == 'table' and data or {}
    local requestedCallId = data.callId and tostring(data.callId) or nil
    local secondary = requestedCallId and secondaryCalls[requestedCallId] or nil
    if not secondary then
        cb({ ok = false, error = 'no_secondary_call' })
        return
    end
    TriggerServerEvent('nexus-phone:calls:answerSecondary', {
        callId = requestedCallId,
        deviceId = secondary.deviceId,
        phoneId = secondary.phoneId,
    })
    cb({ ok = true, pending = true })
end)

RegisterNUICallback('endCall', function(data, cb)
    local context = currentDeviceContext()
    local requestedCallId = (data and data.callId) or callId
    if context and (callActive or requestedCallId) then TriggerServerEvent('nexus-phone:calls:end', {
        callId = requestedCallId,
        deviceId = context and context.deviceId or nil,
        phoneId = context and context.phoneId or nil,
    }) end
    cb({ ok = context ~= nil, pending = context ~= nil })
end)

RegisterNUICallback('endSecondaryCall', function(data, cb)
    data = type(data) == 'table' and data or {}
    local requestedCallId = data.callId and tostring(data.callId) or nil
    local secondary = requestedCallId and secondaryCalls[requestedCallId] or nil
    if not secondary then
        cb({ ok = false, error = 'no_secondary_call' })
        return
    end
    TriggerServerEvent('nexus-phone:calls:end', {
        callId = requestedCallId,
        deviceId = secondary.deviceId,
        phoneId = secondary.phoneId,
    })
    cb({ ok = true, pending = true })
end)

RegisterNUICallback('phone:callNumber', function(data, cb)
    local number = data and (data.number or data.phoneNumber)
    if not number then
        cb({ ok = false, error = 'invalid_number' })
        return
    end
    local context = currentDeviceContext()
    if not context then
        cb({ ok = false, error = 'no_active_phone' })
        return
    end
    activeRequestId = data and data.requestId and tostring(data.requestId) or nil
    callActive = true
    callAnswered = false
    callId = nil
    TriggerServerEvent('nexus-phone:calls:start', {
        number = tostring(number), name = data.name, requestId = activeRequestId,
        deviceId = context.deviceId, phoneId = context.phoneId,
    })
    cb({ ok = true, pending = true })
end)

RegisterNUICallback('callAudioSettings', function(data, cb)
    speaker = data and data.speaker == true
    muted = data and data.muted == true
    setCallVolume(speaker)

    -- Csak az aktiv hivas idejere tiltjuk a mikrofont, es minden kilepesnel visszaallitjuk.
    if callActive then NetworkSetVoiceActive(not muted) end

    if voiceProvider == 'saltychat' and GetResourceState('saltychat') == 'started' then
        local context = currentDeviceContext()
        TriggerServerEvent('nexus-phone:calls:speaker', {
            enabled = speaker,
            callId = callId,
            deviceId = context and context.deviceId or nil,
            phoneId = context and context.phoneId or nil,
        })
    end

    cb({ ok = true, speaker = speaker, muted = muted })
end)

-- WebRTC signalling is relayed only while this player is an authenticated
-- participant of the active Nexus call. Media itself stays peer-to-peer.
RegisterNUICallback('callWebRTC', function(data, cb)
    data = type(data) == 'table' and data or {}
    local context = currentDeviceContext()
    if not context or not callActive or not callId then
        cb({ ok = false, error = 'no_active_call' })
        return
    end
    TriggerServerEvent('nexus-phone:calls:webrtcSignal', {
        callId = callId, deviceId = context.deviceId, phoneId = context.phoneId,
        signal = data.signal,
    })
    cb({ ok = true })
end)

RegisterNetEvent('nexus-phone:callWebRTCSignal', function(payload)
    payload = type(payload) == 'table' and payload or {}
    if not matchesActiveDevice(payload) or tostring(payload.callId or '') ~= tostring(callId or '') then return end
    SendNUIMessage({ action = 'callWebRTCSignal', payload = payload })
end)

RegisterNetEvent('nexus-phone:client:callNumber', function(number, name)
    local context = currentDeviceContext()
    if number and context then TriggerServerEvent('nexus-phone:calls:start', {
        number = tostring(number), name = name,
        deviceId = context.deviceId, phoneId = context.phoneId,
    }) end
end)

exports('CallNumber', function(number, name)
    if not number then return false end
    local context = currentDeviceContext()
    if not context then return false end
    TriggerServerEvent('nexus-phone:calls:start', {
        number = tostring(number), name = name,
        deviceId = context.deviceId, phoneId = context.phoneId,
    })
    return true
end)

exports('IsInCall', function()
    return callActive, callAnswered, callId
end)

AddEventHandler('onResourceStop', function(resourceName)
    if resourceName ~= GetCurrentResourceName() then return end
    if callActive then TriggerServerEvent('nexus-phone:calls:end', callId) end
    resetCallAudio()
end)
