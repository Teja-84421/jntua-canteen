import { Outlet } from "react-router-dom";

import { Brand } from "../components/Brand";

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas lg:flex-row">
      <aside className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-primary-50 via-white to-secondary-50 p-12 lg:flex">
        <Brand />
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-snug">Skip the queue.<br />Your food is ready when you are.</h2>
          <p className="mt-4 text-ink-500">Order from the JNTUA campus canteen, choose a pickup time, pay online and collect with a one-time QR code.</p>
          <ul className="mt-8 space-y-3 text-sm text-ink-700">
            {["Browse the live menu with real-time availability", "Pick a time slot that fits your timetable", "Pay securely and track your order"].map((t) => (
              <li key={t} className="flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-secondary-500" />{t}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-ink-400">© JNTUA College Canteen</p>
      </aside>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
