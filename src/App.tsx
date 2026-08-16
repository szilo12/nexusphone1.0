import { PhoneAppContainer } from "@/components/phone/PhoneAppContainer";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export default function App() {
  return (
    <TooltipProvider>
      <PhoneAppContainer />
      <Toaster position="top-right" />
    </TooltipProvider>
  );
}

