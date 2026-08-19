Config = Config or {}

Config.Camera = {
    Enabled = true,

    -- Alapértelmezett kameramód megnyitáskor: 'rear' vagy 'selfie'
    DefaultMode = 'rear',

    -- Mozgás engedélyezése kamera használata közben (lassú séta / forgás)
    AllowMovement = true,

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
        Offset = vector3(0.0, 0.82, 0.72), -- Arc/szemmagasság, ne a mellkast célozza
        Distance = 1.1,
        Height = 0.72,
        VerticalMin = -16.0,
        VerticalMax = 18.0,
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

    -- Telefonkamerás forgatás:
    -- gyalog a vízszintes input a karaktert fordítja a telefonnal együtt;
    -- járműben a kamera oldalnézete limitált, hogy ne tudjon a ped mögé fordulni.
    Rotation = {
        Enabled = true,
        Sensitivity = 1.0,
        FreeLookSensitivity = 1.0,
        VehicleHorizontalLimit = 70.0,
        PlayerTurnSmoothing = 10.0, -- kisebb = lágyabb, nagyobb = gyorsabb követés
        VerticalMin = -85.0,
        VerticalMax = 85.0,
        Smoothing = 18.0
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

        -- Kamera közben felemelt, kétkezes telefonos tartás.
        -- Ez a GTA natív "mobile film" animáció, LB-szerű kameratartással.
        CameraMaleDict = 'amb@world_human_mobile_film_shocking@male@base',
        CameraFemaleDict = 'amb@world_human_mobile_film_shocking@female@base',
        AnimCamera = 'base',
        AnimFlag = 49,
        BlendInSpeed = 4.0,
        BlendOutSpeed = 4.0,

        PropModel = 'prop_phone_cs_frank',
        Bone = 28422, -- jobb kéz
        Offset = vector3(0.0, -0.005, 0.0),
        Rotation = vector3(0.0, 0.0, 0.0),
        RotationLandscape = vector3(0.0, 0.0, 90.0),
        HideLocalPropInPreview = true
    }
}
