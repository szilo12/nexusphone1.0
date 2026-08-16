NEXUS PHONE - LANDSCAPE CAMERA + FIRST PHOTO FIX
=================================================

Ez a patch a korabbi camera-fit patchre epul.
A fajlokat a Nexus_phone projekt gyokerebe masold be, a meglévőket felulirva.

Modositott fajlok:
- src/components/phone/apps/CameraApp.tsx
- src/components/phone/apps/FiveMGameView.tsx
- src/components/phone/PhoneAppContainer.tsx
- fivem/nexus-phone/client/camera.lua
- fivem/nexus-phone/server/uploads/fivemanage.lua

JAVITASOK
---------
1. Landscape kamera:
   - a viewfinder fekvo modban a teljes telefon kijelzot kitolti;
   - a felso statusz/gyorsgombok overlay-kent jelennek meg;
   - az also shutter/galeria/camera-switch sav overlay-kent jelenik meg;
   - a live FiveM game-view nem szorul egy vekony savba;
   - a zoom a landscape also kezelosav folott marad;
   - a shutter es oldalso gombok fekvo modban kompaktabbak.

2. Elso foto hibauzenet:
   - React oldalon a vegleges siker/hiba egyetlen source of truth-ja a camera:photoSaved event;
   - megszunik a fetchNui eredmeny + NUI event dupla/versenyzo visszajelzese;
   - kamera megnyitasa utan 300 ms ready window ved az elso renderrel valo race ellen;
   - capture-safe UI hide utan 120 ms varakozas tortenik a screenshot elott;
   - a Fivemanage V3 presigned URL keres egy automatikus retry-t kap 250 ms utan;
   - a V3 presigned valaszbol szigoruan a presignedUrl/uploadUrl mezot hasznalja.

TELEPITES
---------
1. Csomagold ki ezt a ZIP-et a projekt gyokerebe.
2. Engedd a fajlok felulirasat.
3. A projekt gyokereben:

   npm install
   npm run lint
   npm run build:fivem

4. FiveM:

   restart nexus-phone

FONTOS
------
A build:fivem kotelezo, mert a FiveM a fivem/nexus-phone/html buildet tolti, nem kozvetlenul a src fajlokat.

TESZT
-----
- Kamera megnyitas -> Fekvo -> a live kep toltse ki az egesz kijelzot.
- Vissza Allo -> portrait maradjon jo.
- Telefon megnyitas utan az elso foto is mentesre keruljon hiba toast nelkul.
- Egymas utan tobb foto is keszuljon.
- Galeria thumbnail frissuljon.
