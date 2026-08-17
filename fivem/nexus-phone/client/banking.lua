local bankRequests = {}
local bankRequestSequence = 0

RegisterNUICallback('bank_request', function(data, cb)
    bankRequestSequence = bankRequestSequence + 1
    local requestId = ('%s:%s:%s'):format(GetPlayerServerId(PlayerId()), GetGameTimer(), bankRequestSequence)
    bankRequests[requestId] = cb
    TriggerServerEvent('nexus-phone:bank:request', requestId, tostring(data and data.action or 'getData'), data and data.payload or {})

    SetTimeout(12000, function()
        local pending = bankRequests[requestId]
        if not pending then return end
        bankRequests[requestId] = nil
        pending({ success = false, message = 'A bank nem válaszolt időben.' })
    end)
end)

RegisterNetEvent('nexus-phone:bank:response', function(requestId, payload)
    local pending = bankRequests[tostring(requestId)]
    if not pending then return end
    bankRequests[tostring(requestId)] = nil
    pending(payload or { success = false, message = 'Érvénytelen banki válasz.' })
end)

RegisterNetEvent('szd_banking:client:updateBalances', function()
    SendNUIMessage({ action = 'bank:externalUpdate', payload = true })
end)

RegisterNetEvent('szd_banking:client:addTransaction', function(transaction)
    SendNUIMessage({ action = 'bankTransaction', payload = transaction })
end)


RegisterNetEvent('nexus-phone:bank:moneyChanged', function(payload)
    SendNUIMessage({ action = 'bank:moneyChanged', payload = payload or {} })
    SendNUIMessage({ action = 'bank:externalUpdate', payload = true })
end)

RegisterNetEvent('nexus-phone:bank:dataUpdated', function(payload)
    if type(payload) ~= 'table' then return end
    SendNUIMessage({ action = 'setBankData', payload = payload })
end)
