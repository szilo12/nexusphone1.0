--[[
    ===================================================================
    NEXUS PHONE - PRODUCTION-READY SCRIPTED CAMERA SYSTEM (FIVEM)
    ===================================================================
    - Valódi GTA scripted camera kezelés (Rear & Selfie)
    - Smooth zoom és FOV interpoláció
    - Valós idejű egérrel forgatás clampelt yaw/pitch értékekkel
    - Raycast alapú fal/collision védelem szelfi módban
    - Telefon prop és natív animáció kezelés (timeout védelemmel)
    - UI-free tiszta képernyőfotó (screenshot capture flow)
    - Integráció a Fivemanage presigned upload és MySQL pipeline-nal
    - Teljes életciklus és idempotens CleanupCamera rendszer
    ===================================================================
]]

local CameraState = {
    active = false,
    mode = "rear", -- "rear" | "selfie"
    cam = nil,
    yaw = 0.0,
    pitch = 0.0,
    targetYaw = 0.0,
    targetPitch = 0.0,
    playerTargetHeading = nil,
    lastPlayerTurnAt = 0,
    orientation = "portrait",
    freeLook = false,
    currentFov = 50.0,
    targetFov = 50.0,
    isCapturing = false,
    readyAt = 0,
    phoneProp = nil,
    isCleaningUp = false
}

local activeUploadCallback = nil

--- Segédfüggvény: Animációs dictionary betöltése timeout védelemmel
local function loadAnimDictWithTimeout(dict, timeoutMs)
    timeoutMs = timeoutMs or 1500
    if not HasAnimDictLoaded(dict) then
        RequestAnimDict(dict)
        local start = GetGameTimer()
        while not HasAnimDictLoaded(dict) and (GetGameTimer() - start) < timeoutMs do
            Wait(10)
        end
    end
    return HasAnimDictLoaded(dict)
end

--- Segédfüggvény: Modell betöltése timeout védelemmel
local function loadModelWithTimeout(model, timeoutMs)
    timeoutMs = timeoutMs or 1500
    local hash = type(model) == 'number' and model or GetHashKey(model)
    if not HasModelLoaded(hash) then
        RequestModel(hash)
        local start = GetGameTimer()
        while not HasModelLoaded(hash) and (GetGameTimer() - start) < timeoutMs do
            Wait(10)
        end
    end
    return hash, HasModelLoaded(hash)
end

--- Központi ellenőrzés: Használható-e a kamera a jelenlegi játékos állapotban
function CanUseCamera()
    if not Config.Camera or Config.Camera.Enabled == false then
        return false, 'camera_disabled'
    end

    local ped = PlayerPedId()
    if not DoesEntityExist(ped) or IsEntityDead(ped) then
        return false, 'player_dead'
    end

    local blocked = Config.Camera.BlockedStates or {}
    if blocked.Dead and IsEntityDead(ped) then
        return false, 'player_dead'
    end

    if blocked.Ragdoll and IsPedRagdoll(ped) then
        return false, 'player_ragdoll'
    end

    if blocked.Falling and IsPedFalling(ped) then
        return false, 'player_falling'
    end

    if blocked.Swimming and IsPedSwimming(ped) then
        return false, 'player_swimming'
    end

    if not Config.Camera.AllowInVehicle and IsPedInAnyVehicle(ped, false) then
        return false, 'camera_unavailable_in_vehicle'
    end

    return true, nil
end

--- Kamera animáció kiválasztása. Kamera módban a GTA natív, felemelt
--- kétkezes telefonos tartást használjuk, külön férfi/női dictionaryvel.
local function getCameraAnimData(ped)
    local animCfg = Config.Camera and Config.Camera.Animation or {}
    local dict

    if IsPedMale(ped) then
        dict = animCfg.CameraMaleDict or 'amb@world_human_mobile_film_shocking@male@base'
    else
        dict = animCfg.CameraFemaleDict or 'amb@world_human_mobile_film_shocking@female@base'
    end

    return dict, (animCfg.AnimCamera or 'base')
end

--- Telefon prop és kamera animáció beállítása
local function setupCameraAnimAndProp(_isSelfie)
    local ped = PlayerPedId()
    if not DoesEntityExist(ped) then return end

    local animCfg = Config.Camera and Config.Camera.Animation or {}
    local dict, anim = getCameraAnimData(ped)
    local flag = tonumber(animCfg.AnimFlag) or 49
    local blendIn = tonumber(animCfg.BlendInSpeed) or 4.0
    local blendOut = tonumber(animCfg.BlendOutSpeed) or 4.0

    -- A normál telefonolvasó animáció ne keveredjen a kamera tartással.
    StopAnimTask(ped, animCfg.Dict or 'cellphone@', animCfg.AnimNormal or 'cellphone_text_read_base', 1.0)

    if loadAnimDictWithTimeout(dict, 1200) then
        TaskPlayAnim(ped, dict, anim, blendIn, blendOut, -1, flag, 0.0, false, false, false)
        RemoveAnimDict(dict)
    elseif Config.Debug then
        print(('^3[NEXUS PHONE DEBUG] Failed to load camera anim dict "%s", proceeding without anim.^7'):format(dict))
    end

    if not CameraState.phoneProp or not DoesEntityExist(CameraState.phoneProp) then
        local propModel = animCfg.PropModel or 'prop_phone_cs_frank'
        local hash, loaded = loadModelWithTimeout(propModel, 1200)
        if loaded then
            local coords = GetEntityCoords(ped)
            CameraState.phoneProp = CreateObject(hash, coords.x, coords.y, coords.z, true, true, false)
            SetModelAsNoLongerNeeded(hash)
            SetEntityCollision(CameraState.phoneProp, false, false)
            SetEntityAsMissionEntity(CameraState.phoneProp, true, true)
        elseif Config.Debug then
            print(('^3[NEXUS PHONE DEBUG] Failed to load prop model "%s", camera active without prop.^7'):format(tostring(propModel)))
        end
    end

    -- Mindig újra attacholjuk, mert animáció/mód/orientáció váltás után a régi
    -- transzformáció vizuálisan elcsúszhat.
    if CameraState.phoneProp and DoesEntityExist(CameraState.phoneProp) then
        local bone = GetPedBoneIndex(ped, animCfg.Bone or 28422)
        local offset = animCfg.Offset or vector3(0.0, -0.005, 0.0)
        local rot = CameraState.orientation == 'landscape'
            and (animCfg.RotationLandscape or vector3(0.0, 0.0, 90.0))
            or (animCfg.Rotation or vector3(0.0, 0.0, 0.0))

        AttachEntityToEntity(
            CameraState.phoneProp, ped, bone,
            offset.x, offset.y, offset.z,
            rot.x, rot.y, rot.z,
            true, true, false, false, 2, true
        )
    end
end

function SetPhoneCameraOrientation(orientation)
    if orientation ~= 'landscape' then orientation = 'portrait' end
    CameraState.orientation = orientation

    if CameraState.active and CameraState.phoneProp and DoesEntityExist(CameraState.phoneProp) then
        local ped = PlayerPedId()
        local animCfg = Config.Camera and Config.Camera.Animation or {}
        local bone = GetPedBoneIndex(ped, animCfg.Bone or 28422)
        local offset = animCfg.Offset or vector3(0.0, 0.0, 0.0)
        local rot = orientation == 'landscape'
            and (animCfg.RotationLandscape or vector3(0.0, 0.0, 90.0))
            or (animCfg.Rotation or vector3(0.0, 0.0, 0.0))
        AttachEntityToEntity(CameraState.phoneProp, ped, bone, offset.x, offset.y, offset.z,
            rot.x, rot.y, rot.z, true, true, false, false, 2, true)
    end
end

function BeginPhoneCameraFreeLook()
    if not CameraState.active or CameraState.isCapturing or CameraState.freeLook then return end
    CameraState.freeLook = true
    SetNuiFocus(false, false)
    SetNuiFocusKeepInput(true)
end

local function EndPhoneCameraFreeLook()
    if not CameraState.freeLook then return end
    CameraState.freeLook = false
    if CameraState.active then
        SetNuiFocus(true, true)
        SetNuiFocusKeepInput(true)
    end
end

--- Telefon prop és animáció eltávolítása
local function removeCameraAnimAndProp()
    local ped = PlayerPedId()
    if DoesEntityExist(ped) then
        local animCfg = Config.Camera and Config.Camera.Animation or {}
        StopAnimTask(ped, animCfg.Dict or 'cellphone@', animCfg.AnimNormal or 'cellphone_text_read_base', 2.0)
        StopAnimTask(ped, animCfg.CameraMaleDict or 'amb@world_human_mobile_film_shocking@male@base', animCfg.AnimCamera or 'base', 2.0)
        StopAnimTask(ped, animCfg.CameraFemaleDict or 'amb@world_human_mobile_film_shocking@female@base', animCfg.AnimCamera or 'base', 2.0)
    end
    if CameraState.phoneProp and DoesEntityExist(CameraState.phoneProp) then
        DeleteEntity(CameraState.phoneProp)
        CameraState.phoneProp = nil
    end
end

local function updateLocalPhonePropVisibility()
    if not CameraState.active then return end
    if not CameraState.phoneProp or not DoesEntityExist(CameraState.phoneProp) then return end

    local animCfg = Config.Camera and Config.Camera.Animation or {}
    if animCfg.HideLocalPropInPreview == false then return end

    -- Saját kamera-previewben ne lógjon bele a fizikai telefon. Más kliensek
    -- továbbra is látják, hogy a karakter ténylegesen a kezében tartja.
    SetEntityLocallyInvisible(CameraState.phoneProp)
end

local function getVerticalLimits()
    local rotCfg = Config.Camera and Config.Camera.Rotation or {}
    if CameraState.mode == 'selfie' then
        local selfieCfg = Config.Camera and Config.Camera.Selfie or {}
        return tonumber(selfieCfg.VerticalMin) or -16.0, tonumber(selfieCfg.VerticalMax) or 18.0
    end

    return tonumber(rotCfg.VerticalMin) or -85.0, tonumber(rotCfg.VerticalMax) or 85.0
end

--- Raycast alapú falütközés detektálás a szelfi kamerához
local function applyHorizontalPhoneTurn(delta, scale)
    local ped = PlayerPedId()
    if not DoesEntityExist(ped) then return end

    local rotCfg = Config.Camera and Config.Camera.Rotation or {}
    local amount = tonumber(delta) or 0.0
    local multiplier = tonumber(scale) or 1.0

    -- Gyalog nem rántjuk közvetlenül a ped headingjét minden egér eventnél.
    -- Csak egy célirányt módosítunk, amit a render thread frame-enként simán
    -- követ. Ettől járás/sprint közben sem törik meg a locomotion animáció.
    if not IsPedInAnyVehicle(ped, false) then
        local currentHeading = GetEntityHeading(ped)
        local targetHeading = CameraState.playerTargetHeading
        if targetHeading == nil then targetHeading = currentHeading end

        CameraState.playerTargetHeading = (targetHeading - (amount * multiplier)) % 360.0
        CameraState.lastPlayerTurnAt = GetGameTimer()
        CameraState.targetYaw = 0.0
        CameraState.yaw = 0.0
        return
    end

    CameraState.playerTargetHeading = nil

    -- Járműben a ped headingjét nem írjuk felül. Itt csak egy természetes,
    -- limitált oldalnézet engedélyezett, hogy ne lehessen 180 fokkal hátranézni.
    local vehicleLimit = tonumber(rotCfg.VehicleHorizontalLimit) or 70.0
    CameraState.targetYaw = math.max(-vehicleLimit, math.min(vehicleLimit,
        CameraState.targetYaw - (amount * multiplier)))
end

local function checkCameraCollision(startCoords, targetCoords, ped)
    local ray = StartShapeTestRay(startCoords.x, startCoords.y, startCoords.z, targetCoords.x, targetCoords.y, targetCoords.z, 1 + 16, ped, 0)
    local _, hit, hitCoords = GetShapeTestResult(ray)
    if hit == 1 and hitCoords ~= vector3(0,0,0) then
        -- Ha falat értünk, visszahúzzuk a pozíciót a fal elé 15 cm-rel
        local dir = startCoords - targetCoords
        local dist = #(dir)
        if dist > 0.01 then
            local norm = dir / dist
            return hitCoords + (norm * 0.15)
        end
        return hitCoords
    end
    return targetCoords
end

--- Scripted Camera pozíció és forgásszög frissítése (minden frame-ben)
local function updateCameraTransform()
    if not CameraState.cam or not DoesCamExist(CameraState.cam) then return end
    local ped = PlayerPedId()
    if not DoesEntityExist(ped) then return end

    local frameTime = GetFrameTime()
    local rotCfg = Config.Camera and Config.Camera.Rotation or {}

    -- A telefon scripted kamerája alatt a GTA továbbra is a háttérben lévő
    -- gameplay kamera irányából számolja a WASD mozgásvektort. Ha ez az irány
    -- nincs szinkronban a telefon kamerájával, W-re a karakter oldalasan indul.
    -- Ezért gyalog a rejtett gameplay kamerát mindig a ped/telefon irányához
    -- igazítjuk, és a ped célheadingjét mozgás közben sem engedjük elcsúszni.
    if not IsPedInAnyVehicle(ped, false) then
        local currentHeading = GetEntityHeading(ped)

        if Config.Camera and Config.Camera.AllowMovement ~= false then
            -- 0 fok relatív heading = a GTA mozgás alapja pontosan arra néz,
            -- amerre a telefon/rear kamera is. Így W mindig előre visz a kép
            -- irányába, A/D pedig valódi bal/jobb mozgás lesz a nézethez képest.
            SetGameplayCamRelativeHeading(0.0)
        end

        if CameraState.playerTargetHeading == nil then
            CameraState.playerTargetHeading = currentHeading
        end

        local targetHeading = CameraState.playerTargetHeading
        local headingDelta = ((targetHeading - currentHeading + 540.0) % 360.0) - 180.0
        local turnSmooth = tonumber(rotCfg.PlayerTurnSmoothing) or 10.0
        local turnBlend = math.min(1.0, turnSmooth * frameTime)

        if math.abs(headingDelta) > 0.03 then
            SetEntityHeading(ped, (currentHeading + headingDelta * turnBlend) % 360.0)
        end
    else
        CameraState.playerTargetHeading = nil
    end

    local pedHeading = GetEntityHeading(ped)

    -- NPWD-szeru folyamatos kameraerzet: az input egy celiranyt mozgat,
    -- amit frame-enkent simitunk, igy nincs NUI-callback miatti rangatas.
    local smoothing = rotCfg.Smoothing or 18.0
    local blend = math.min(1.0, smoothing * frameTime)
    -- A yaw itt marad signed tartományban. Gyalog a vízszintes input a pedet
    -- forgatja, ezért a kamera yaw-ja 0 körül marad. Járműben csak egy
    -- korlátozott oldalnézetet engedünk, hogy a kamera ne tudjon a ped mögé
    -- fordulni és saját magára visszanézni.
    local yawDelta = CameraState.targetYaw - CameraState.yaw
    CameraState.yaw = CameraState.yaw + yawDelta * blend
    CameraState.pitch = CameraState.pitch + (CameraState.targetPitch - CameraState.pitch) * blend

    if CameraState.mode == 'selfie' then
        -- 1. SZELFI KAMERA POZÍCIÓ ÉS ROTÁCIÓ
        local selfieCfg = Config.Camera and Config.Camera.Selfie or {}
        local dist = selfieCfg.Distance or 1.1
        local height = selfieCfg.Height or 0.58
        local offset = selfieCfg.Offset or vector3(0.0, dist, height)

        local headBone = GetPedBoneIndex(ped, 31086)
        local headCoords = headBone ~= -1 and GetWorldPositionOfEntityBone(ped, headBone) or (GetEntityCoords(ped) + vector3(0,0,0.65))

        local desiredCamPos = GetOffsetFromEntityInWorldCoords(ped, offset.x, offset.y, offset.z)

        -- Falba lógás elleni védelem (collision check)
        if selfieCfg.CollisionCheck ~= false then
            desiredCamPos = checkCameraCollision(headCoords, desiredCamPos, ped)
        end

        SetCamCoord(CameraState.cam, desiredCamPos.x, desiredCamPos.y, desiredCamPos.z)

        -- A kamera a játékos arcára néz (+180 fok fordulat) + a játékos yaw/pitch módosítása
        local targetHeading = (pedHeading + 180.0 + CameraState.yaw) % 360.0
        SetCamRot(CameraState.cam, -CameraState.pitch, 0.0, targetHeading, 2)
    else
        -- 2. HÁTSÓ KAMERA POZÍCIÓ ÉS ROTÁCIÓ
        local rearCfg = Config.Camera and Config.Camera.Rear or {}
        local offset = rearCfg.Offset or vector3(0.0, 0.45, 0.65)
        local camPos = GetOffsetFromEntityInWorldCoords(ped, offset.x, offset.y, offset.z)

        SetCamCoord(CameraState.cam, camPos.x, camPos.y, camPos.z)

        local targetHeading = (pedHeading + CameraState.yaw) % 360.0
        SetCamRot(CameraState.cam, CameraState.pitch, 0.0, targetHeading, 2)
    end

    -- 3. Smooth FOV interpoláció a prémium mobilérzethez
    if math.abs(CameraState.currentFov - CameraState.targetFov) > 0.05 then
        local speed = (Config.Camera and Config.Camera.Zoom and Config.Camera.Zoom.SmoothSpeed) or 6.0
        CameraState.currentFov = CameraState.currentFov + (CameraState.targetFov - CameraState.currentFov) * math.min(1.0, speed * frameTime)
        SetCamFov(CameraState.cam, CameraState.currentFov)
    end
end

--- Kamera indítása
function OpenPhoneCamera(mode)
    local canUse, errReason = CanUseCamera()
    if not canUse then
        if Config.Debug then
            print(('^3[NEXUS PHONE DEBUG] Cannot open camera: %s^7'):format(tostring(errReason)))
        end
        SendNUIMessage({
            action = 'camera:error',
            payload = { error = errReason or 'cannot_open_camera' }
        })
        return false
    end

    if CameraState.active and CameraState.cam and DoesCamExist(CameraState.cam) then
        SetNuiFocusKeepInput(true)
        SwitchCameraMode(mode or CameraState.mode)
        return true
    end

    CameraState.mode = mode or (Config.Camera and Config.Camera.DefaultMode) or 'rear'
    local cfg = (CameraState.mode == 'selfie' and Config.Camera.Selfie) or Config.Camera.Rear or {}
    CameraState.currentFov = cfg.Fov or 50.0
    CameraState.targetFov = CameraState.currentFov
    CameraState.yaw = 0.0
    CameraState.pitch = 0.0
    CameraState.targetYaw = 0.0
    CameraState.targetPitch = 0.0
    CameraState.playerTargetHeading = GetEntityHeading(PlayerPedId())
    CameraState.lastPlayerTurnAt = 0
    CameraState.isCapturing = false
    CameraState.readyAt = GetGameTimer() + 300
    CameraState.orientation = 'portrait'
    CameraState.freeLook = false

    -- GTA Scripted camera létrehozása és aktiválása
    CameraState.cam = CreateCam('DEFAULT_SCRIPTED_CAMERA', true)
    SetCamFov(CameraState.cam, CameraState.currentFov)
    SetCamActive(CameraState.cam, true)
    RenderScriptCams(true, true, 250, true, false)

    setupCameraAnimAndProp(CameraState.mode == 'selfie')
    CameraState.active = true
    -- A kurzor a telefon UI-t kezeli, a WASD/járművezérlés viszont az LB
    -- Phone-hoz hasonlóan továbbra is eljut a játékhoz.
    SetNuiFocusKeepInput(true)

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG] Camera opened: %s^7'):format(CameraState.mode))
    end

    SendNUIMessage({
        action = 'camera:setMode',
        payload = { mode = CameraState.mode }
    })

    -- Kamera render és követési ciklus (csak aktív állapotban)
    CreateThread(function()
        local nextAnimationRefresh = 0
        while CameraState.active do
            if not CameraState.cam or not DoesCamExist(CameraState.cam) then
                if Config.Debug then
                    print('^1[NEXUS PHONE DEBUG] Camera handle lost, cleaning up.^7')
                end
                CleanupCamera('cam_lost')
                break
            end

            -- Mozgás tiltás ellenőrzés (ha Config.Camera.AllowMovement == false)
            if Config.Camera and Config.Camera.AllowMovement == false then
                DisableControlAction(0, 30, true) -- Move left/right
                DisableControlAction(0, 31, true) -- Move up/down
                DisableControlAction(0, 21, true) -- Sprint
                DisableControlAction(0, 22, true) -- Jump
            end

            -- A játékinput megmarad, de fotózás közben ne lehessen lőni,
            -- ütni vagy a gameplay kamerát a NUI mögött elforgatni.
            DisableControlAction(0, 1, true)   -- Look left/right
            DisableControlAction(0, 2, true)   -- Look up/down
            DisableControlAction(0, 24, true)  -- Attack
            DisableControlAction(0, 25, true)  -- Aim
            DisableControlAction(0, 22, true)  -- Jump / camera shutter (Space)
            DisableControlAction(0, 37, true)  -- Weapon wheel
            DisableControlAction(0, 44, true)  -- Cover
            DisableControlAction(0, 140, true) -- Melee light
            DisableControlAction(0, 141, true) -- Melee heavy
            DisableControlAction(0, 142, true) -- Melee alternate

            -- Jobb egergomb: NPWD/GTA-s gyors szabad kameraforgatas. Ilyenkor
            -- a NUI kurzor eltunik, es kozvetlenul a nyers mouse inputot olvassuk.
            if IsDisabledControlJustPressed(0, 25) then
                BeginPhoneCameraFreeLook()
            end

            if CameraState.freeLook then
                local rotCfg = Config.Camera and Config.Camera.Rotation or {}
                local sens = rotCfg.FreeLookSensitivity or 1.0
                local lookX = GetDisabledControlNormal(0, 1)
                local lookY = GetDisabledControlNormal(0, 2)
                local vMin, vMax = getVerticalLimits()

                applyHorizontalPhoneTurn(lookX, sens * 12.0)
                CameraState.targetPitch = math.max(vMin, math.min(vMax,
                    CameraState.targetPitch - (lookY * sens * 10.0)))

                if IsDisabledControlJustReleased(0, 25) then
                    EndPhoneCameraFreeLook()
                end
            end

            -- Space: azonnali exponalas. A control le van tiltva, ezert a karakter
            -- nem ugrik fel a kep keszitese kozben.
            if IsDisabledControlJustPressed(0, 22) and not CameraState.isCapturing then
                TakePhonePhoto(nil)
            end

            -- Mozgás közben más resource-ok felülírhatják a felsőtest
            -- animációt; időszakosan visszaállítjuk a kézben tartott telefont.
            local now = GetGameTimer()
            if now >= nextAnimationRefresh then
                local ped = PlayerPedId()
                local dict, anim = getCameraAnimData(ped)
                if not IsEntityPlayingAnim(ped, dict, anim, 3) then
                    setupCameraAnimAndProp(CameraState.mode == 'selfie')
                end
                nextAnimationRefresh = now + 1000
            end

            updateLocalPhonePropVisibility()
            updateCameraTransform()
            Wait(0)
        end
    end)

    return true
end

--- Kameramód váltása (Rear <-> Selfie)
function SwitchCameraMode(newMode)
    if not CameraState.active or CameraState.isCapturing then return end

    local targetMode = newMode or (CameraState.mode == 'rear' and 'selfie' or 'rear')
    if targetMode == CameraState.mode then return end

    CameraState.mode = targetMode
    local cfg = (CameraState.mode == 'selfie' and Config.Camera.Selfie) or Config.Camera.Rear or {}
    CameraState.targetFov = cfg.Fov or 50.0
    CameraState.yaw = 0.0
    CameraState.pitch = 0.0
    CameraState.targetYaw = 0.0
    CameraState.targetPitch = 0.0
    CameraState.playerTargetHeading = GetEntityHeading(PlayerPedId())
    CameraState.lastPlayerTurnAt = 0

    setupCameraAnimAndProp(CameraState.mode == 'selfie')

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG] Camera switched: %s^7'):format(CameraState.mode))
    end

    -- Szinkronizáció a NUI / React felé
    SendNUIMessage({
        action = 'camera:setMode',
        payload = { mode = CameraState.mode }
    })
end

--- Kamera forgatása egér mozgatással (Viewport Drag)
function RotatePhoneCamera(deltaX, deltaY)
    if not CameraState.active or CameraState.isCapturing then return end
    local rotCfg = Config.Camera and Config.Camera.Rotation or {}
    if rotCfg.Enabled == false then return end

    local sens = rotCfg.Sensitivity or 1.0
    local vMin, vMax = getVerticalLimits()

    -- Vízszintes húzáskor gyalog maga a karakter fordul a telefonnal együtt.
    -- Emiatt a rear kamerát sem lehet többé 180°-kal visszafordítani a pedre.
    applyHorizontalPhoneTurn(deltaX, sens * 0.22)
    CameraState.targetPitch = math.max(vMin, math.min(vMax,
        CameraState.targetPitch - (deltaY * sens * 0.18)))
end

--- Zoom érték vagy delta beállítása
function ZoomPhoneCamera(deltaOrLevel)
    if not CameraState.active or CameraState.isCapturing then return end
    local cfg = (CameraState.mode == 'selfie' and Config.Camera.Selfie) or Config.Camera.Rear or {}
    local minFov = cfg.MinFov or 20.0
    local maxFov = cfg.MaxFov or 75.0

    if type(deltaOrLevel) == 'number' then
        if deltaOrLevel >= 15.0 and deltaOrLevel <= 90.0 then
            -- Közvetlen FOV érték
            CameraState.targetFov = math.max(minFov, math.min(maxFov, deltaOrLevel + 0.0))
        else
            -- Delta zoom (pl. egérgörgő)
            local speed = (Config.Camera and Config.Camera.Zoom and Config.Camera.Zoom.Speed) or 4.0
            CameraState.targetFov = math.max(minFov, math.min(maxFov, CameraState.targetFov - (deltaOrLevel * speed)))
        end
    end

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG] Zoom target FOV: %.1f^7'):format(CameraState.targetFov))
    end
end

--- Idempotens központi kamera cleanup függvény
function CleanupCamera(reason)
    if CameraState.isCleaningUp then return end
    CameraState.isCleaningUp = true

    reason = reason or 'manual_close'
    CameraState.active = false
    CameraState.isCapturing = false
    CameraState.freeLook = false
    CameraState.playerTargetHeading = nil
    CameraState.lastPlayerTurnAt = 0
    CameraState.readyAt = 0
    SetNuiFocusKeepInput(false)

    if CameraState.cam and DoesCamExist(CameraState.cam) then
        RenderScriptCams(false, true, 200, true, false)
        DestroyCam(CameraState.cam, false)
        CameraState.cam = nil
    end

    ClearFocus()
    removeCameraAnimAndProp()

    if activeUploadCallback then
        local cb = activeUploadCallback
        activeUploadCallback = nil
        cb({ success = false, error = 'camera_closed' })
    end

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG] Camera closing: %s^7'):format(tostring(reason)))
    end

    CameraState.isCleaningUp = false
end

--- Kép készítése a biztonságos szerveroldali presigned pipeline segítségével
function TakePhonePhoto(cb)
    if CameraState.isCapturing then
        if cb then cb({ success = false, error = 'already_capturing' }) end
        return
    end

    local canUse, errReason = CanUseCamera()
    if not canUse then
        if cb then cb({ success = false, error = errReason }) end
        return
    end

    -- Az első exponálás ne versenyezzen a scripted camera/WebGL viewfinder
    -- első render-frame-jeivel. Legfeljebb néhány száz ms-t várunk csak az
    -- első, kamera megnyitása utáni fotónál.
    local readyDelay = (CameraState.readyAt or 0) - GetGameTimer()
    if readyDelay > 0 then
        Wait(math.min(readyDelay, 350))
    end

    CameraState.isCapturing = true
    activeUploadCallback = cb

    -- Shutter hangeffekt lejátszása
    if Config.Camera and Config.Camera.Shutter and Config.Camera.Shutter.PlaySound then
        PlaySoundFrontend(-1, 'Camera_Shoot', 'Phone_SoundSet_Michael', true)
    end

    if Config.Debug then
        print('^2[NEXUS PHONE DEBUG] Capture started^7')
    end

    -- A fotó közvetlenül a FiveMGameView canvasból készül, ezért nem kell a
    -- teljes telefon NUI-t elrejteni. A canvas nem tartalmazza a telefonkeretet,
    -- shutter gombot, rácsot vagy más DOM overlayt.

    -- 1. Kérés küldése a szervernek (Rate limit, Galéria limit és Presigned URL lekéréshez)
    TriggerServerEvent('nexus-phone:camera:requestUpload', {
        mode = CameraState.mode,
        fov = CameraState.currentFov
    })

    -- 2. Biztonsági kliensoldali timeout (12 mp), hogy soha ne ragadjon be a kamera
    SetTimeout(30000, function()
        if CameraState.isCapturing then
            CameraState.isCapturing = false
            SendNUIMessage({ action = 'camera:captureFinished' })
            SendNUIMessage({
                action = 'camera:photoSaved',
                payload = { success = false, error = 'upload_timeout' }
            })
            if activeUploadCallback then
                local timeoutCb = activeUploadCallback
                activeUploadCallback = nil
                timeoutCb({ success = false, error = 'upload_timeout' })
            end
            if Config.Debug then
                print('^3[NEXUS PHONE DEBUG] Capture timeout reached, capture state released.^7')
            end
        end
    end)
end

--- Szervertől érkező presigned URL kérés eredménye
-- A valódi fotó most már a React FiveMGameView canvasból készül, nem a teljes
-- 16:9-es játékablak screenshotjából. Így az álló/fekvő képarány pontosan
-- megegyezik azzal, amit a játékos a telefon kijelzőjén lát.
RegisterNetEvent('nexus-phone:camera:uploadRequestResult', function(res)
    if not res or not res.success or not res.uploadUrl or not res.requestId then
        CameraState.isCapturing = false
        local err = res and res.error or 'presigned_failed'

        if Config.Debug then
            print(('^1[NEXUS PHONE] Upload request failed on server: %s^7'):format(tostring(err)))
        end

        SendNUIMessage({ action = 'camera:captureFinished' })
        SendNUIMessage({
            action = 'camera:photoSaved',
            payload = { success = false, error = err }
        })

        if activeUploadCallback then
            local cb = activeUploadCallback
            activeUploadCallback = nil
            cb({ success = false, error = err })
        end
        return
    end

    if Config.Debug then
        print(('^2[NEXUS PHONE DEBUG] Canvas capture ready (Request ID: %s)^7'):format(tostring(res.requestId)))
    end

    -- A presigned URL biztonságosan átadható a NUI-nak: rövid életű és nem
    -- tartalmazza a Fivemanage API kulcsot. A React ebből a live game canvasból
    -- készít JPEG Blobot és közvetlenül erre az URL-re tölti fel.
    SendNUIMessage({
        action = 'camera:uploadReady',
        payload = {
            requestId = res.requestId,
            uploadUrl = res.uploadUrl,
            provider = res.provider
        }
    })
end)

--- Fotó mentésének eseménye (sikeres DB mentés után küldi a szerver)
RegisterNetEvent('nexus-phone:camera:photoSaved', function(res)
    CameraState.isCapturing = false
    SendNUIMessage({ action = 'camera:captureFinished' })
    SendNUIMessage({
        action = 'camera:photoSaved',
        payload = res
    })
    if activeUploadCallback then
        local cb = activeUploadCallback
        activeUploadCallback = nil
        cb(res or { success = false, error = 'database_error' })
    end
end)

--- Galéria azonnali szinkronizáció
RegisterNetEvent('nexus-phone:gallery:addPhoto', function(photo)
    SendNUIMessage({
        action = 'gallery:addPhoto',
        payload = photo
    })
end)

--- Játékos halálának figyelése
AddEventHandler('gameEventTriggered', function(name, args)
    if name == 'CEventNetworkEntityDamage' then
        local victim = args[1]
        if victim == PlayerPedId() and IsEntityDead(victim) then
            CleanupCamera('player_death')
        end
    end
end)

--- Resource leállás (Stop / Restart)
AddEventHandler('onResourceStop', function(resource)
    if resource == GetCurrentResourceName() then
        CleanupCamera('resource_stop')
    end
end)

-- Visszafelé kompatibilis alias
function ClosePhoneCamera()
    CleanupCamera('phone_close')
end

-- Kliens oldali FiveM exportok
exports('OpenPhoneCamera', OpenPhoneCamera)
exports('ClosePhoneCamera', ClosePhoneCamera)
exports('CleanupCamera', CleanupCamera)
exports('SwitchCameraMode', SwitchCameraMode)
exports('RotatePhoneCamera', RotatePhoneCamera)
exports('SetPhoneCameraOrientation', SetPhoneCameraOrientation)
exports('BeginPhoneCameraFreeLook', BeginPhoneCameraFreeLook)
exports('ZoomPhoneCamera', ZoomPhoneCamera)
exports('TakePhonePhoto', TakePhonePhoto)
exports('CanUseCamera', CanUseCamera)
