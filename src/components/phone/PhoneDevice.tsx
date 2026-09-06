import { useEffect, useState } from "react";
import { PhoneFrame } from "./PhoneFrame";
import { HomeScreen } from "./HomeScreen";
import { LockScreen } from "./LockScreen";
import { NotificationCenter } from "./NotificationCenter";
import { CallOverlay } from "./CallOverlay";
import { HeadsUpNotification } from "./HeadsUpNotification";
import { DynamicIsland } from "./DynamicIsland";
import { SetupWizard } from "./SetupWizard";
import { getApp } from "@/phone/apps";
import { getFrame } from "@/phone/frames";
import { usePhone, useSetupStore } from "@/phone/store";

export function PhoneDevice() {
  const { frameId, locked, currentApp, openApp, closeApp, dark, brightness } = usePhone();
  const { needsSetup } = useSetupStore();
  const [ncOpen, setNcOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const app = currentApp ? getApp(currentApp) : undefined;
  const Screen = app?.screen;

  return (
    <PhoneFrame spec={getFrame(frameId)} transparentScreen={currentApp === "camera"}>
      <div
        style={{ filter: currentApp === "camera" ? undefined : `brightness(${brightness}%)` }}
        className="relative h-full w-full overflow-hidden transition-[filter] duration-150"
      >
        {!needsSetup && <DynamicIsland />}

        {needsSetup ? (
          <SetupWizard />
        ) : locked ? (
          <LockScreen />
        ) : Screen ? (

          <Screen onBack={closeApp} />
        ) : (
          <HomeScreen onOpen={openApp} onPullDown={() => setNcOpen(true)} />
        )}

        {/* Heads Up Banner overlay when in apps */}
        <HeadsUpNotification />

        {/* Notification shade with real-time gesture dragging */}
        {!locked && !needsSetup && (
          <NotificationCenter
            open={ncOpen}
            onOpen={() => setNcOpen(true)}
            onClose={() => setNcOpen(false)}
          />
        )}


        {/* Fullscreen Call overlay */}
        <CallOverlay />
      </div>
    </PhoneFrame>
  );
}
