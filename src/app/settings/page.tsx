import { Planned } from "@/components/ui/card";
export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Settings</h1>
      <Planned milestone={2}>Configurable keyboard shortcuts, inspection, hold time, themes and future smart-timer pairing.</Planned>
    </div>
  );
}
