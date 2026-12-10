import { Camera, CheckCircle2, QrCode, ScanLine, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { OrderItemsTable } from "../../components/OrderParts";
import { Button } from "../../components/ui/Button";
import { PageHeader } from "../../components/ui/Layout";
import { useToast } from "../../contexts/ToastContext";
import { pickupService } from "../../services/pickups";
import type { Order } from "../../types/api";
import { parseError } from "../../utils/errors";
import { formatDate, formatTime } from "../../utils/format";

interface Detector { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type DetectorCtor = new (options: { formats: string[] }) => Detector;
const getDetector = () => (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;

export default function AdminScanPage() {
  const toast = useToast();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: true; order: Order } | { ok: false; message: string } | null>(null);
  const [camera, setCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inFlight = useRef(false);
  const cameraCooldownUntil = useRef(0);

  const verify = useCallback(async (value: string, fromCamera = false) => {
    const t = value.trim();
    if (!t || inFlight.current) return;
    // the camera sees the same code many times a second: ignore repeats for a moment (manual entry is never delayed)
    if (fromCamera && Date.now() < cameraCooldownUntil.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const order = await pickupService.verifyQr(t);
      setResult({ ok: true, order });
      toast.success(`Pickup completed for ${order.order_number}`);
      setToken("");
    } catch (e) {
      setResult({ ok: false, message: parseError(e).message });
    } finally {
      setBusy(false);
      inFlight.current = false;
      if (fromCamera) cameraCooldownUntil.current = Date.now() + 2500;
    }
  }, [toast]);

  // Camera scanning uses the browser's built-in BarcodeDetector (Chrome/Edge/Android). Manual entry always works.
  useEffect(() => {
    if (!camera) return;
    const Detector = getDetector();
    if (!Detector) { setCameraError("Camera scanning is not supported in this browser. Paste the code instead."); setCamera(false); return; }
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const detector = new Detector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then((s) => {
      if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      if (video.current) { video.current.srcObject = s; void video.current.play(); }
      timer = window.setInterval(async () => {
        if (!video.current || video.current.readyState < 2) return;
        try {
          const codes = await detector.detect(video.current);
          if (codes[0]) void verify(codes[0].rawValue, true);
        } catch { /* ignore frames that fail to decode */ }
      }, 400);
    }).catch(() => { setCameraError("Could not open the camera. Allow camera access or paste the code instead."); setCamera(false); });
    return () => { stopped = true; window.clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera, verify]);

  const submit = (e: FormEvent) => { e.preventDefault(); void verify(token); };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Verify pickup" subtitle="Scan the student’s QR code to hand over the order. Each code works once." />
      <div className="card p-5">
        {camera ? (
          <div className="mb-4 overflow-hidden rounded-xl bg-ink-900"><video ref={video} muted playsInline className="aspect-video w-full object-cover" aria-label="Camera preview" /></div>
        ) : (
          <div className="mb-4 flex items-center justify-center rounded-xl bg-primary-50 py-10 text-primary-400"><QrCode className="h-14 w-14" /></div>
        )}
        {cameraError && <p role="alert" className="mb-3 text-sm text-red-600">{cameraError}</p>}
        <Button variant={camera ? "outline" : "primary"} className="mb-5 w-full" onClick={() => { setCameraError(null); setCamera((c) => !c); }}><Camera className="h-4 w-4" />{camera ? "Stop camera" : "Scan with camera"}</Button>
        <form onSubmit={submit} className="flex gap-2">
          <input value={token} onChange={(e) => setToken(e.target.value)} aria-label="QR code value" placeholder="Or paste / type the code" className="input" autoComplete="off" />
          <Button type="submit" loading={busy} disabled={!token.trim()}><ScanLine className="h-4 w-4" />Verify</Button>
        </form>
      </div>

      {result?.ok === true && (
        <div className="card mt-5 border-secondary-200 p-5" role="status">
          <div className="mb-3 flex items-center gap-2 text-secondary-700"><CheckCircle2 className="h-6 w-6" /><p className="font-semibold">Pickup verified — order completed</p></div>
          <p className="text-sm text-ink-700"><strong>{result.order.order_number}</strong> · {result.order.customer_name} · {formatDate(result.order.pickup_date)} {formatTime(result.order.pickup_start)}</p>
          <div className="mt-3"><OrderItemsTable order={result.order} /></div>
        </div>
      )}
      {result?.ok === false && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"><XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-500" /><div><p className="font-semibold text-ink-900">Could not verify</p><p className="text-sm text-ink-700">{result.message}</p></div></div>
      )}
    </div>
  );
}
