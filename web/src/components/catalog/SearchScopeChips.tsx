import { useT, type MessageKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { isMusicLibraryType, MUSIC_LABELS } from "@/lib/music";
import { useMusicLibraryList } from "@/hooks/useIsMusicLibrary";
import { isAudiobookLibraryType } from "@/pages/libraryPageSearchParams";
import type { SearchMediaScope } from "@/hooks/useSearchMediaScope";

const SCOPE_OPTIONS: Array<{ value: SearchMediaScope; label: MessageKey }> = [
  { value: "video", label: "web.catalog.mediaType.media" },
  { value: "audiobook", label: "web.catalog.mediaType.audiobooks" },
  { value: "all", label: "web.catalog.mediaType.all" },
];

export interface SearchScopeChipsProps {
  activeScope: SearchMediaScope;
  onScopeChange: (scope: SearchMediaScope) => void;
}

/**
 * Coarse search-scope toggle shown under the search bar: Media (movies &
 * series), Audiobooks (Music, or Audiobooks & music, by the viewer's audio
 * libraries), or All. Selecting a chip both filters the current
 * results and saves the choice as the user's default search scope.
 */
export default function SearchScopeChips({ activeScope, onScopeChange }: SearchScopeChipsProps) {
  const t = useT();
  const audioLabel = useAudioScopeLabel();
  return (
    <div
      role="radiogroup"
      aria-label={t("web.catalog.search.scopeLabel")}
      className="search-paint-surface inline-flex items-center gap-1 rounded-full border p-1"
    >
      {SCOPE_OPTIONS.map((option) => {
        const isActive = option.value === activeScope;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => {
              if (!isActive) {
                onScopeChange(option.value);
              }
            }}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.value === "audiobook" && audioLabel ? audioLabel : t(option.label)}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The audio scope covers audiobook and music libraries alike. It reads Music
 * when every audio library the viewer can open is music, and names both when
 * there are some of each; otherwise the translated Audiobooks label stays.
 */
function useAudioScopeLabel(): string | null {
  const libraries = useMusicLibraryList(true);
  const audio = (libraries ?? []).filter((library) => isAudiobookLibraryType(library.type));
  const music = audio.filter((library) => isMusicLibraryType(library.type)).length;
  if (music === 0) return null;
  return music === audio.length ? MUSIC_LABELS.music : MUSIC_LABELS.audiobooksAndMusic;
}
