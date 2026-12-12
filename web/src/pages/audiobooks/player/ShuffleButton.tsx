import { Shuffle } from "lucide-react";
import { MUSIC_LABELS } from "@/lib/music";
import { cn } from "@/lib/utils";

/** Turns shuffle on and off for a music album (shuffle.ts). */
export function ShuffleButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const label = on ? MUSIC_LABELS.shuffleOn : MUSIC_LABELS.shuffleOff;
  return (
    <button
      type="button"
      // data-active marks it as the speed presets do: white with an amber dot.
      className={cn("player-utility-btn px-2", on && "text-[#e8b86e]")}
      data-active={on ? "true" : undefined}
      onClick={() => onChange(!on)}
      aria-label={label}
      aria-pressed={on}
      title={label}
    >
      <Shuffle className="h-4 w-4" />
    </button>
  );
}
