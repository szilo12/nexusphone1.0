local cachedPhotos = {}

RegisterNetEvent('nexus-phone:gallery:photosResult', function(data)
    SendNUIMessage({
        action = 'gallery:setPhotos',
        payload = data
    })
end)

RegisterNetEvent('nexus-phone:gallery:addPhoto', function(photo)
    SendNUIMessage({
        action = 'gallery:addPhoto',
        payload = photo
    })
end)

RegisterNetEvent('nexus-phone:gallery:deleteResult', function(res)
    SendNUIMessage({
        action = 'gallery:deleteResult',
        payload = res
    })
end)

RegisterNetEvent('nexus-phone:gallery:favouriteResult', function(res)
    SendNUIMessage({
        action = 'gallery:favouriteResult',
        payload = res
    })
end)

RegisterNetEvent('nexus-phone:camera:photoSaved', function(res)
    SendNUIMessage({
        action = 'camera:photoSaved',
        payload = res
    })
end)
