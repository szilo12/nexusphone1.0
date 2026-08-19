Config = Config or {}

Config.Camera = {
    Enabled = true,

    -- Alapértelmezett kameramód megnyitáskor: 'rear' vagy 'selfie'
    DefaultMode = 'rear',

    -- Mozgás engedélyezése kamera használata közben (lassú séta / forgás)
    AllowMovement = false,

    -- Használható-e járműben ülve
    AllowInVehicle = true,

    -- Letiltott játékos állapotok
    BlockedStates = {
        Dead = true,
        Ragdoll = true,
        Falling = true,
        Swimming = false
    },

    -- Hátsó kamera beállításai (GTA Scripted Camera)
    Rear = {
        Fov = 50.0,
        MinFov = 20.0,
        MaxFov = 75.0,
        Offset = vector3(0.0, 0.45, 0.65), -- Eltolás a ped fejéhez képest előre
        LookAtOffset = vector3(0.0, 50.0, 0.65)
    },

    -- Szelfi (előlapi) kamera beállításai
    Selfie = {
        Fov = 55.0,
        MinFov = 25.0,
        MaxFov = 75.0,
        Offset = vector3(0.0, 0.75, 0.60), -- Karakter előtt szemmagasságban
        Distance = 1.1,
        Height = 0.58,
        CollisionCheck = true, -- Falba lógás elleni védelem raycasttal
        MirrorPreview = true
    },

    -- Zoomolás beállításai (görgő / NUI gombok)
    Zoom = {
        Enabled = true,
        SmoothSpeed = 6.0,
        SmoothInterpolation = true,
        Levels = {
            { label = "0.5x", fov = 70.0 },
            { label = "1x",   fov = 50.0 },
            { label = "2x",   fov = 35.0 },
            { label = "3x",   fov = 25.0 }
        }
    },

    -- NPWD-szerű kameraforgatás: vízszintesen korlátlan, függőlegesen clampelt
    Rotation = {
        Enabled = true,
        Sensitivity = 1.0,
        FreeLookSensitivity = 1.0,
        VerticalMin = -85.0,
        VerticalMax = 85.0,
        Smoothing = 18.0,

        -- Selfie kamera: a ped teste is forduljon a telefon/kamera irányába.
        -- Járműben automatikusan relatív kameraforgatás marad.
        PlayerFollow = {
            Enabled = true,
            Smoothing = 10.0,
            MaxTurnSpeed = 220.0, -- fok / másodperc

            -- Forgatás közben a ped azonnal kövesse a telefont/kamerát.
            -- Így a selfie kamera nem tud a karakter körül megfordulni.
            LockWhileRotating = true,
            FreeLookTurnScale = 12.0,
            DragTurnScale = 0.22
        }
    },

    -- Zárkioldó és animáció
    Shutter = {
        Cooldown = 1500, -- ms
        FlashDuration = 150, -- ms
        PlaySound = true
    },

    -- Segédrács (kompozíciós rács)
    Grid = {
        DefaultEnabled = true
    },

    -- Prop & Animációk
    Animation = {
        Dict = 'cellphone@',
        AnimNormal = 'cellphone_text_read_base',
        AnimSelfie = 'cellphone_selfie_read_base',
        Flag = 49,

        -- GTA/LB-stílusú kézben tartott telefonprop.
        PropModel = 'prop_phone_cs_frank',
        Bone = 28422, -- jobb kéz

        -- Normál / hátsó kamera
        Offset = vector3(0.0, -0.005, 0.0),
        Rotation = vector3(0.0, 0.0, 0.0),
        RotationLandscape = vector3(0.0, 0.0, 90.0),

        -- Selfie kamera. Külön állítható, ha egy custom pednél finomhangolni kell.
        SelfieOffset = vector3(0.0, -0.005, 0.0),
        SelfieRotation = vector3(0.0, 0.0, 0.0),
        SelfieRotationLandscape = vector3(0.0, 0.0, 90.0)
    }
}
