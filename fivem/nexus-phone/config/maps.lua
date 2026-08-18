Config = Config or {}

-- Nexus Maps / LB-compatible GTA map geometry
--
-- A pozíció pontosságát a tile-készlet geometriája határozza meg. Ez a
-- konfiguráció ugyanazt a GTA világ-határt, natív felbontást és zoom geometriát
-- használja, mint a referenciaként megadott LB Phone térkép.
--
-- A TileUrl szabadon cserélhető saját CDN-re. Ha saját tile-okat használsz,
-- azoknak ugyanilyen 2:3 arányú / 256px-es tile geometriát kell követniük,
-- vagy a Projection értékeit is hozzájuk kell igazítani.
Config.Maps = {
    Enabled = true,

    -- LB-compatible layer names: render / game / print
    TileUrl = 'https://assets.loaf-scripts.com/map-tiles/gtav/main/{layer}/{z}/{x}/{y}.jpg',
    DefaultStyle = 'render',
    MinZoom = 2,
    MaxZoom = 7,
    DefaultZoom = 3,

    -- Exact Los Santos projection used by the reference map.
    Projection = {
        ImageWidth = 16384,
        ImageHeight = 24576,
        TopLeftX = -4140.0,
        TopLeftY = 8400.0,
        BottomRightX = 4860.0,
        BottomRightY = -5100.0,
        NativeMaxZoom = 7,
        TileSize = 256,
    },

    -- Player position polling. High-frequency exact float coordinates without integer rounding.
    UpdateInterval = 100, -- ms
    MovementThreshold = 0.05, -- GTA units/metres
    HeadingThreshold = 1.0, -- degrees

    LiveShare = {
        Enabled = true,
        DefaultDuration = 15 * 60,
        MaxDuration = 60 * 60,
        UpdateInterval = 1000,
        MaxSessionsPerPlayer = 4,
    },

    EnableLocationSharing = true,
    Debug = false,
}
