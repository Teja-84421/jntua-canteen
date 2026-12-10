import { Utensils } from "lucide-react";
import { useState } from "react";

const TINTS = ["bg-primary-50 text-primary-400", "bg-secondary-50 text-secondary-500", "bg-accent-50 text-accent-600"];

/** Shows the uploaded photo; falls back to a soft tinted tile when an item has no (or a broken) image. */
export function FoodImage({ src, alt, seed = 0, className = "" }: { src: string | null; alt: string; seed?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center ${TINTS[seed % TINTS.length]} ${className}`} role="img" aria-label={alt}>
        <Utensils className="h-1/3 w-1/3 opacity-70" />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}
