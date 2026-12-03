import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ArrowUpDown,
  ChevronLeft,
  ClipboardCheck,
  Crop,
  Folder,
  Funnel,
  Info,
  Keyboard,
  Layers,
  LayoutGrid,
  Loader2,
  PanelBottom,
  PanelLeft,
  PanelRight,
  RectangleHorizontal,
  Send,
  Settings,
  Sparkles,
  Zap,
  type LucideIcon,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { hasActiveFilter, useStore, speedCulling } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { SortKey, ViewMode } from "@/lib/types";
import { AiBar, AiCardButton } from "./AiBar";
import { CompactFilters, FilterBar } from "./FilterBar";
import { MenuMark } from "./symbols";
import { decideFold, isFolded, newFoldMemory, type Fold } from "./toolbar-fold";

/** How a toolbar button looks, lit or not. */
const TOOL = "flex size-8 shrink-0 items-center justify-center rounded-md transition-colors [&_svg]:size-[15px]";
const IDLE = "text-[var(--ui-text-737373)] hover:text-[var(--ui-text-b3b3b3)]";

/** A toolbar button with its name on hover. */
function Tool({ label, active, onClick, children, className }: { label: string; active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          className={cn(TOOL, active ? "bg-brand/15 text-brand" : IDLE, className)}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

function Divider({ className }: { className?: string }) {
  return <span className={cn("mx-3 h-[26px] w-px shrink-0 bg-[var(--ui-surface-2e2e2e)]", className)} />;
}

const REVIEW_NOTE = {
  review: "Source files stay untouched.",
  copied: "Copied files: edits apply to the destination.",
  "in-place": "Imported in place: source files stay untouched.",
} as const;

const SORTS: { key: SortKey; title: string; up: string; down: string }[] = [
  { key: "captureTime", title: "Capture Time", up: "Oldest first", down: "Newest first" },
  { key: "filename", title: "Filename", up: "A → Z", down: "Z → A" },
  { key: "rating", title: "Rating", up: "Low → High", down: "High → Low" },
];

/** A toolbar item's width with its margins; a bar that scrolls counts at its full width. */
function outerWidth(e: Element): number {
  const style = getComputedStyle(e);
  return Math.max(e.getBoundingClientRect().width, e.scrollWidth) + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
}

/**
 * How far the toolbar is folded (see toolbar-fold.ts) to keep it on one line.
 *
 * Steady: it is measured as if the AI and Filter bars were both open, along
 * with the grid size and the Speed Cull light, so opening or closing any of
 * them never folds or unfolds anything else. Whatever is closed is drawn out
 * of sight in `ghost`, just to be measured; a closed bar only leaves more
 * empty space in the middle.
 */
function useFoldLevel(row: RefObject<HTMLDivElement | null>, ghost: RefObject<HTMLDivElement | null>): number {
  const [level, setLevel] = useState(0);
  const memory = useRef(newFoldMemory());
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const widths = (items: Iterable<Element>) => [...items].reduce((w, k) => w + outerWidth(k), 0);
    const check = () => {
      const style = getComputedStyle(el);
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // The stretch between the left and right groups needs only its least width, 8 px.
      const shown = [...el.children].filter((k) => {
        const tag = (k as HTMLElement).dataset;
        return !tag.spacer && !tag.ghost;
      });
      const need = 8 + widths(shown) + widths(ghost.current?.children ?? []);
      const next = decideFold(level, need, room, memory.current);
      if (next !== level) setLevel(next);
    };
    check();
    const resized = new ResizeObserver(check);
    resized.observe(el);
    if (ghost.current) resized.observe(ghost.current);
    const changed = new MutationObserver(check);
    changed.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  }, [row, ghost, level]);
  return level;
}

/**
 * The bar across the top of the culling view.
 *
 * It is also what the window is dragged by. On a Mac the window's own buttons
 * sit over its left end, so everything starts to the right of them.
 *
 * It never goes onto a second line: as the window narrows, things fold away
 * one at a time instead (see toolbar-fold.ts for the order).
 */
export function Toolbar() {
  const name = useStore((s) => s.session?.name ?? "");
  const kinds = useStore((s) => s.session?.fileKinds ?? "both");
  const platform = useStore((s) => s.platform);
  const viewMode = useStore((s) => s.viewMode);
  const gridColumns = useStore((s) => s.gridColumns);
  const showFilterBar = useStore((s) => s.showFilterBar);
  const showAiBar = useStore((s) => s.showAiBar);
  const aiEnabled = useStore((s) => s.aiEnabled);
  const aiAdvanced = useStore((s) => s.aiAdvanced);
  const filtering = useStore(hasActiveFilter);
  const showExif = useStore((s) => s.showExif);
  const showFilmstrip = useStore((s) => s.showFilmstrip);
  const showInfo = useStore((s) => s.showInfo);
  const cropOpen = useStore((s) => s.cropOpen);
  const showFaces = useStore((s) => s.showFaces);
  const speedCull = useStore(speedCulling);
  // Held on by the Caps Lock light rather than the switch: clicking can't turn the light off.
  const speedCullByCaps = useStore((s) => s.speedCull && !s.speedCullAlways);
  const reviewStage = useStore((s) => s.review?.stage ?? null);
  const loading = useStore((s) => s.loading);
  const s = useStore.getState();
  const rowRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const level = useFoldLevel(rowRef, ghostRef);
  const folded = (fold: Fold) => isFolded(level, fold);
  const inset = platform === "macos" ? "pl-[calc(78px/var(--ui-scale,1))]" : "pl-3";
  const ai = aiEnabled && aiAdvanced;
  const aiBarOpen = ai && showAiBar && !folded("ai");
  const Filters = folded("filters") ? CompactFilters : FilterBar;
  const showName = !folded("folder");
  const badges = reviewStage !== null || kinds !== "both";
  const shipLook = cn(
    "ml-1.5 flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md accent-action bg-[color-mix(in_oklch,var(--opencull-accent),black_25%)] text-[11px] font-semibold text-white hover:brightness-110 disabled:opacity-50",
    folded("ship") ? "w-8" : "px-4",
  );

  return (
    <div data-tauri-drag-region className="relative z-10 shrink-0 overflow-x-clip border-b border-[var(--ui-line-2e2e2e)] bg-toolbar">
    <div ref={rowRef} data-tauri-drag-region className={cn("flex min-h-[50px] items-center py-1 pr-2.5", inset)}>
      <Tool label={showName ? "Back to Home" : `Back to Home: ${name}`} onClick={() => s.closeFolder()} className="w-9">
        <ChevronLeft className="size-[17px]!" strokeWidth={2.5} />
      </Tool>

      {(showName || badges) && (
        <>
          <Divider className="ml-0 mr-2" />
          <h1 data-tauri-drag-region className="flex min-w-0 max-w-[210px] shrink-0 items-center gap-1.5 text-base font-semibold text-[var(--ui-text-bfbfbf)]" title={name}>
            {showName && (
              <>
                <Folder className="size-3.5 shrink-0 text-[var(--ui-text-808080)]" />
                <span className="truncate">{name}</span>
              </>
            )}
            {reviewStage && (
              <span className="shrink-0 rounded bg-primary/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary" title={REVIEW_NOTE[reviewStage]}>
                {reviewStage === "review" ? "Card review" : reviewStage === "copied" ? "Card review · copied" : "Card review · in place"}
              </span>
            )}
            {kinds !== "both" && (
              <span className="shrink-0 rounded bg-foreground/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ui-text-a6a6a6)]" title={`Showing only ${kinds === "raw" ? "RAW files" : "JPEGs"}. Change it in Settings, under Culling.`}>
                {kinds === "raw" ? "RAW only" : "JPEG only"}
              </span>
            )}
          </h1>
        </>
      )}
      <AutoCullAsk />

      <Divider className="mx-2" />
      {ai &&
        (folded("ai") ? (
          <AiCardButton />
        ) : (
          <Tool label="AI" active={showAiBar} onClick={() => s.toggle("showAiBar")}>
            <Sparkles />
          </Tool>
        ))}
      {aiBarOpen && <AiBar />}
      <Tool label="Filter Images" active={showFilterBar} onClick={() => s.toggle("showFilterBar")}>
        <Funnel className={cn(filtering && "fill-current")} />
      </Tool>
      {showFilterBar && <Filters />}

      {/* What the folder is busy with, in whatever room is left here; its progress line is always along the bottom. */}
      <span data-tauri-drag-region data-spacer="1" className="@container relative min-w-2 flex-1 self-stretch">
        <StatusChip />
      </span>

      {speedCull && (
        // On while marking a photo moves to the next one; clicking it turns Speed Cull off.
        <Tool label={speedCullByCaps ? "Speed Cull: on while Caps Lock is on" : "Speed Cull: marking moves to the next photo. Click to turn off"} onClick={() => useStore.setState({ speedCull: false, speedCullAlways: false })} className="mr-2 bg-[#ffcc33]/15 text-star hover:bg-[#ffcc33]/25 hover:text-star">
          <Zap className="fill-current" />
        </Tool>
      )}

      {folded("views") ? (
        <ViewMenu />
      ) : (
        <>
          <div className="flex shrink-0 overflow-hidden rounded-md bg-foreground/[0.07]">
            {VIEWS.map(({ mode, label, Icon, fill }) => (
              <Mode key={mode} mode={mode} label={label} current={viewMode}>
                <Icon className={cn(fill && "fill-current")} />
              </Mode>
            ))}
          </div>
          {viewMode === "grid" && (
            <>
              <Divider className="mx-2.5" />
              <Slider className="w-[70px] shrink-0" min={3} max={6} step={1} value={[gridColumns]} onValueChange={([v]) => s.set("gridColumns", v)} />
            </>
          )}
          <Divider />
          <SortMenu />
        </>
      )}

      <Divider />
      {folded("panels") ? (
        <PanelsButton />
      ) : (
        <>
          <Tool label="EXIF Info Panel (H)" active={showExif} onClick={() => s.toggle("showExif")}>
            <PanelLeft />
          </Tool>
          <Tool label="Filmstrip (F)" active={showFilmstrip} onClick={() => s.toggle("showFilmstrip")}>
            <PanelBottom />
          </Tool>
          <Tool label="Face Panel (.)" active={showFaces} onClick={() => s.toggle("showFaces")}>
            <PanelRight />
          </Tool>
          <Tool label="Info Overlay (I)" active={showInfo} onClick={() => s.toggle("showInfo")}>
            <Info />
          </Tool>
        </>
      )}
      <Tool label="Crop and Straighten (R)" active={cropOpen} onClick={() => (cropOpen ? s.closeCrop(true) : s.openCrop())}>
        <Crop />
      </Tool>

      {reviewStage ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label="Finish review" disabled={loading} onClick={() => useStore.setState({ reviewFinishOpen: true })} className={shipLook}>
              <ClipboardCheck className="size-3.5" />
              {!folded("ship") && "Finish review"}
            </button>
          </TooltipTrigger>
          <TooltipContent>Choose which card files to copy or import. {REVIEW_NOTE[reviewStage]}</TooltipContent>
        </Tooltip>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label="Ship" onClick={() => s.openShip()} className={shipLook}>
              <Send className="size-3 fill-current" />
              {!folded("ship") && "Ship"}
            </button>
          </TooltipTrigger>
          <TooltipContent>Ship images — export, copy, or open in Lightroom</TooltipContent>
        </Tooltip>
      )}

      <Divider />
      {!folded("shortcuts") && (
        <Tool label="Keyboard Shortcuts" onClick={() => s.set("shortcutsOpen", true)}>
          <Keyboard />
        </Tool>
      )}
      {/* Keyboard Shortcuts is also a tab in Settings, so folding its button away loses nothing. */}
      <Tool label={folded("shortcuts") ? "Settings and Keyboard Shortcuts" : "Settings"} onClick={() => s.set("settingsOpen", true)}>
        <Settings />
      </Tool>

      {/* Out of sight, only to be measured: whatever is closed now but takes room when open. */}
      <div ref={ghostRef} data-ghost="1" aria-hidden="true" inert className="pointer-events-none invisible absolute top-0 left-0 flex h-0 w-max items-center overflow-hidden">
        {ai && !showAiBar && !folded("ai") && <AiBar />}
        {!showFilterBar && <Filters />}
        {!speedCull && <span className="mr-2 size-8 shrink-0" />}
        {!folded("views") && viewMode !== "grid" && (
          <>
            <Divider className="mx-2.5" />
            <span className="w-[70px] shrink-0" />
          </>
        )}
      </div>
    </div>
    <StatusLine />
    </div>
  );
}

const VIEWS: { mode: ViewMode; label: string; name: string; Icon: LucideIcon; fill?: boolean; key?: string }[] = [
  { mode: "loupe", label: "Loupe View", name: "Loupe", Icon: RectangleHorizontal, fill: true },
  { mode: "scene", label: "Scene View — bursts and poses grouped", name: "Scene: bursts grouped", Icon: Layers },
  { mode: "grid", label: "Grid View (G)", name: "Grid", Icon: LayoutGrid, key: "G" },
];

/**
 * Loupe, Scene and Grid, the grid's size and the sort, folded into one
 * button for narrow windows. It shows the view that is on.
 */
function ViewMenu() {
  const viewMode = useStore((s) => s.viewMode);
  const gridColumns = useStore((s) => s.gridColumns);
  const sort = useStore((s) => s.sort);
  const ascending = useStore((s) => s.sortAscending);
  const current = VIEWS.find((v) => v.mode === viewMode) ?? VIEWS[0];
  const chosen = SORTS.find((x) => x.key === sort)!;
  const s = useStore.getState();

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`View: ${current.name}`} className={cn(TOOL, "relative bg-foreground/[0.07] text-foreground hover:bg-foreground/[0.13] data-[state=open]:bg-foreground/[0.13]")}>
              <current.Icon className={cn(current.fill && "fill-current")} />
              <MenuMark />
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          View: {current.name} · Sort: {chosen.title}, {ascending ? chosen.up : chosen.down}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>View</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={viewMode} onValueChange={(v) => s.set("viewMode", v as ViewMode)}>
          {VIEWS.map(({ mode, name, Icon, fill, key }) => (
            <DropdownMenuRadioItem key={mode} value={mode}>
              <Icon className={cn("size-3.5", fill && "fill-current")} />
              {name}
              {key && <DropdownMenuShortcut>{key}</DropdownMenuShortcut>}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <div
          className="flex items-center gap-3 px-1.5 py-2"
          // The arrow keys move the slider, not the menu's highlight.
          onKeyDown={(e) => { if (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End") e.stopPropagation(); }}
        >
          <span className="whitespace-nowrap text-sm">Photos per row</span>
          <Slider className="flex-1" min={3} max={6} step={1} value={[gridColumns]} onValueChange={([v]) => s.set("gridColumns", v)} aria-label="Photos per row in Grid View" />
          <span className="w-3 text-right text-xs tabular-nums text-muted-foreground">{gridColumns}</span>
        </div>
        <DropdownMenuSeparator />
        <SortChoices />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A tiny window with a strip along its bottom: the Panels button's icon. */
function LayoutIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      <rect x={1.2} y={2.2} width={13.6} height={11.6} rx={2} />
      <rect x={2.6} y={10.2} width={10.8} height={2.2} rx={0.6} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** One part of the window in the Panels card, lit while it shows. */
function Region({ on, label, keyName, onClick, className }: { on: boolean; label: string; keyName: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium transition-colors",
        on ? "bg-brand/20 text-brand ring-1 ring-brand/50" : "bg-foreground/[0.05] text-[var(--ui-text-8c8c8c)] hover:bg-foreground/[0.1] hover:text-[var(--ui-text-cccccc)]",
        className,
      )}
    >
      {label}
      <kbd className="font-mono text-[10px] opacity-70">{keyName}</kbd>
    </button>
  );
}

/**
 * The four panel buttons folded into one, for narrow windows. It opens a map
 * of the window where clicking a part shows or hides it.
 */
function PanelsButton() {
  const exif = useStore((s) => s.showExif);
  const film = useStore((s) => s.showFilmstrip);
  const faces = useStore((s) => s.showFaces);
  const info = useStore((s) => s.showInfo);
  const s = useStore.getState();

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Panels" className={cn(TOOL, IDLE, "relative data-[state=open]:bg-brand/15 data-[state=open]:text-brand")}>
              <LayoutIcon />
              <MenuMark />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">Panels</TooltipContent>
      </Tooltip>
      {/* Keys pressed in the card are the card's, not the viewer's. */}
      <PopoverContent align="end" className="w-[248px]" onKeyDown={(e) => e.stopPropagation()}>
        <div className="mb-2 text-[13px] font-semibold">Panels</div>
        <div className="grid h-[136px] grid-cols-[58px_1fr_58px] grid-rows-[1fr_32px] gap-1 rounded-lg bg-black/30 p-1 ring-1 ring-foreground/10">
          <Region on={exif} label="EXIF" keyName="H" onClick={() => s.toggle("showExif")} />
          <div className="flex items-start justify-center pt-1.5">
            <Region on={info} label="Overlay" keyName="I" onClick={() => s.toggle("showInfo")} className="h-10 w-full" />
          </div>
          <Region on={faces} label="Faces" keyName="." onClick={() => s.toggle("showFaces")} />
          <Region on={film} label="Filmstrip" keyName="F" onClick={() => s.toggle("showFilmstrip")} className="col-span-3 flex-row gap-2" />
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Click a part of the window to show or hide it.</p>
      </PopoverContent>
    </Popover>
  );
}

function Mode({ mode, label, current, children }: { mode: ViewMode; label: string; current: ViewMode; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={current === mode}
          onClick={() => useStore.getState().set("viewMode", mode)}
          className={cn("flex size-8 items-center justify-center rounded-md [&_svg]:size-[15px]", current === mode ? "bg-foreground/[0.13] text-foreground" : "text-[var(--ui-text-737373)] hover:text-[var(--ui-text-b3b3b3)]")}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** Asked before Auto-label replaces colours that OpenCull did not set. Mounted whether or not the AI bar is open. */
function AutoCullAsk() {
  const ask = useStore((s) => s.autocullAsk);
  const run = useStore((s) => s.runAutoCull);
  return (
    <AlertDialog open={ask !== null} onOpenChange={(open) => { if (!open) useStore.setState({ autocullAsk: null }); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Replace colours OpenCull didn't set?</AlertDialogTitle>
          <AlertDialogDescription>
            This folder has {ask?.toLocaleString()} colour label{ask === 1 ? "" : "s"} OpenCull didn't set. Replace them with Auto-label's colours, or leave those photos as they are?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => void run(false)}>Leave them</AlertDialogCancel>
          <AlertDialogAction onClick={() => void run(true)}>Replace</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Something the folder is doing, and how far along it is (null when that can't be told). */
interface Work {
  label: string;
  /** What is left when there is little room: a count or a percentage. */
  short: string | null;
  fraction: number | null;
  colour: string;
  title: string;
}

/** What the folder is doing, while it is still doing it. */
function useWork(): Work | null {
  const loading = useStore((s) => s.loading);
  const progress = useStore((s) => s.metaProgress);
  const total = useStore((s) => s.photos.length);
  const preparing = useStore((s) => s.warmRemaining);
  const toPrepare = useStore((s) => s.warmTotal);
  const analysing = useStore((s) => s.aiRunning);
  const analysed = useStore((s) => s.aiDone);
  const trashing = useStore((s) => s.trashProgress);
  const blue = "text-[#66b3ff]";
  const percent = (label: string, fraction: number, colour: string, title: string): Work => {
    const n = Math.floor(fraction * 100);
    return { label, short: `${n}%`, fraction, colour, title: `${title} — ${n}%` };
  };

  if (loading) return { label: "Opening folder…", short: null, fraction: null, colour: blue, title: "Listing the folder" };
  // First, since the photos being trashed are still on screen until it is done.
  if (trashing) {
    return {
      label: "Moving to Trash…",
      short: `${trashing.done.toLocaleString()} of ${trashing.total.toLocaleString()}`,
      fraction: trashing.total > 0 ? trashing.done / trashing.total : null,
      colour: "text-[#f28080]",
      title: "Moving photos to the Trash. They leave the view once it is done.",
    };
  }
  if (total === 0) return null;
  if (progress < 1) return percent("Reading photo info…", progress, blue, "Reading capture times, ratings and camera details");
  // Never shown as finished while it is still going.
  if (analysing) return percent("AI scanning…", Math.min(0.99, analysed / total), blue, "Finding and judging faces. Stands aside while you move between photos.");
  if (preparing > 0) {
    // Counted from how many there were when this round began. Never shown
    // as finished while any are left.
    const done = toPrepare > 0 ? Math.min(0.99, Math.max(0, 1 - preparing / toPrepare)) : 0;
    return percent("Preparing previews…", done, "text-[var(--ui-text-8c8c8c)]", "Getting nearby photos ready so they open at once. Pauses while you work.");
  }
  // Nothing left to do: nothing to show.
  return null;
}

/**
 * What the folder is doing, in words, in the empty stretch of the toolbar.
 * It takes no room of its own, so it never folds anything: with little room
 * the words go first and the number last, and with none it hides, leaving
 * the progress line.
 */
function StatusChip() {
  const work = useWork();
  if (!work) return null;
  return (
    <span
      className={cn("absolute top-1/2 left-3 hidden -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-black/40 px-2 py-1 text-[11px] font-medium @min-[96px]:flex", work.colour)}
      title={work.title}
    >
      <Loader2 className="size-3 shrink-0 animate-spin" />
      <span className="hidden @min-[240px]:inline">{work.label}</span>
      {work.short && <span className="tabular-nums">{work.short}</span>}
    </span>
  );
}

/** A thin line along the bottom of the toolbar, as far along as the work is. */
function StatusLine() {
  const work = useWork();
  if (!work) return null;
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-[2px]", work.colour)}>
      {work.fraction === null ? (
        <div className="h-full w-full animate-pulse bg-current opacity-60" />
      ) : (
        <div className="h-full bg-current transition-[width] duration-300" style={{ width: `${Math.max(1, work.fraction * 100)}%` }} />
      )}
    </div>
  );
}

/** Sort by, and which way. In the Sort button's menu, and the View button's once it has folded. */
function SortChoices() {
  const sort = useStore((s) => s.sort);
  const ascending = useStore((s) => s.sortAscending);
  const chosen = SORTS.find((x) => x.key === sort)!;
  return (
    <>
      <DropdownMenuLabel>Sort by</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={sort} onValueChange={(v) => useStore.getState().setSort(v as SortKey, ascending)}>
        {SORTS.map((x) => (
          <DropdownMenuRadioItem key={x.key} value={x.key}>
            {x.title}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Order</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={ascending ? "up" : "down"} onValueChange={(v) => useStore.getState().setSort(sort, v === "up")}>
        <DropdownMenuRadioItem value="up">{chosen.up}</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="down">{chosen.down}</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </>
  );
}

function SortMenu() {
  const sort = useStore((s) => s.sort);
  const ascending = useStore((s) => s.sortAscending);
  const isDefault = sort === "captureTime" && ascending;
  const chosen = SORTS.find((x) => x.key === sort)!;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={`Sort: ${chosen.title}, ${ascending ? chosen.up : chosen.down}`}
          className={cn("flex size-8 shrink-0 items-center justify-center rounded-md [&_svg]:size-[15px]", isDefault ? "text-[var(--ui-text-737373)] hover:text-[var(--ui-text-b3b3b3)]" : "bg-brand/15 text-brand")}
        >
          <ArrowUpDown />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <SortChoices />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
