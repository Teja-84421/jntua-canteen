import { useEffect, useState } from "react";

import { orderService } from "../services/orders";
import { errorMessage } from "../utils/errors";
import { Spinner } from "./ui/Feedback";

export function QRImage({ orderId }: { orderId: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    orderService
      .qrImage(orderId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [orderId]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!url) return <div className="flex h-48 w-48 items-center justify-center"><Spinner /></div>;
  return <img src={url} alt="Pickup QR code" className="h-48 w-48 rounded-lg" />;
}
