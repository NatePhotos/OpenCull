import { useMemo, type ReactNode } from "react";
import { ChevronDown, CircleX, Flag, Images, Star } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { hasActiveFilter, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { COLORS, type Color, type FlagFilter } from "@/lib/types";
import { FlagSymbol, RatingSymbol } from "./symbols";

/** One filter: an icon over a count, lit while it is the one applied. */
function Cell({ count, active, title, onClick, children }: { count: number; active: boolean; title: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn("flex h-8 min-w-[30px] flex-col items-center justify-center gap-px px-1.5 leading-none [&_svg]:size-[13px]", active ? "bg-brand/25" : "hover:bg-foreground/[0.08]")}
    >
      {children}
      <span className={cn("font-mono text-[9px]", active ? "text-foreground" : count === 0 ? "text-[var(--ui-text-4d4d4d)]" : "text-[var(--ui-text-8c8c8c)]")}>{count}</span>
    </button>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 gap-px overflow-hidden rounded-md bg-foreground/[0.07]">{children}</div>;
}

/**
 * How many photos each filter would show. Of the whole folder, not of what
 * is currently filtered, so they say what is there to be found rather than
 * what is already on screen.
 */
function useCounts() {
  const photos = useStore((s) => s.photos);
  const order = useStore((s) => s.order);
  return useMemo(() => {
    const flags = { pick: 0, none: 0, reject: 0 };
    const ratings = [0, 0, 0, 0, 0, 0];
    const colors: Record<string, number> = {};
    for (const i of order) {
      const p = photos[i];
      flags[p.flag]++;
      ratings[p.rating]++;
      colors[p.color] = (colors[p.color] ?? 0) + 1;
    }
    return { all: order.length, flags, ratings, colors };
  }, [photos, order]);
}

/**
 * Clears every filter. Its room is kept while nothing is filtered, so
 * choosing a filter never makes the toolbar wider.
 */
function ClearFilters() {
  const filtering = useStore(hasActiveFilter);
  return (
    <>
      <span className="h-[22px] w-px shrink-0 bg-[#383838]" />
      <button
        type="button"
        title="Clear Filters"
        onClick={() => useStore.getState().clearFilters()}
        aria-hidden={!filtering || undefined}
        tabIndex={filtering ? undefined : -1}
        className={cn("shrink-0 text-[var(--ui-text-808080)] hover:text-foreground", !filtering && "invisible")}
      >
        <CircleX className="size-3.5" />
      </button>
    </>
  );
}

const COLOUR_NAMES: Record<Color, string> = { none: "No colour label", red: "Red", yellow: "Yellow", green: "Green", blue: "Blue", purple: "Purple" };

function ColourDot({ color }: { color: Color }) {
  return color === "none" ? (
    <span className="size-3 shrink-0 rounded-full border-[1.5px] border-[var(--ui-text-8c8c8c)]" />
  ) : (
    <span className="size-3 shrink-0 rounded-full" style={{ background: `var(--opencull-${color})` }} />
  );
}

/** Filters, with a count on each of how many photos it would show. */
export function FilterBar() {
  const flagFilter = useStore((s) => s.flagFilter);
  const ratingFilter = useStore((s) => s.ratingFilter);
  const colorFilters = useStore((s) => s.colorFilters);
  const counts = useCounts();
  const s = useStore.getState();

  const flag = (filter: FlagFilter) => () => s.setFlagFilter(flagFilter === filter ? "all" : filter);
  const sep = <span className="h-[22px] w-px shrink-0 bg-[#383838]" />;

  return (
    <div className="ml-1.5 flex min-w-0 shrink items-center gap-2 overflow-x-auto">
      <Group>
        <Cell count={counts.flags.pick} active={flagFilter === "picks"} title="Flagged" onClick={flag("picks")}>
          <FlagSymbol flag="pick" lit={flagFilter === "picks"} />
        </Cell>
        <Cell count={counts.flags.none} active={flagFilter === "unflagged"} title="Unflagged" onClick={flag("unflagged")}>
          <FlagSymbol flag="none" lit={flagFilter === "unflagged"} />
        </Cell>
        <Cell count={counts.flags.reject} active={flagFilter === "rejects"} title="Rejected" onClick={flag("rejects")}>
          <FlagSymbol flag="reject" lit={flagFilter === "rejects"} />
        </Cell>
      </Group>
      {sep}
      <Group>
        {[0, 1, 2, 3, 4, 5].map((n) => {
          const active = ratingFilter === n;
          return (
            <Cell key={n} count={counts.ratings[n]} active={active} title={n === 0 ? "Unrated" : `Exactly ${n} star${n === 1 ? "" : "s"}`} onClick={() => s.setRatingFilter(active ? null : n)}>
              <RatingSymbol rating={n} lit={active} behind="bg-toolbar" />
            </Cell>
          );
        })}
      </Group>
      <Group>
        <Cell count={counts.colors.none ?? 0} active={colorFilters.has("none")} title={COLOUR_NAMES.none} onClick={() => s.toggleColorFilter("none")}>
          <span className={cn("size-3 rounded-full border-[1.5px]", colorFilters.has("none") ? "border-foreground" : "border-[var(--ui-text-8c8c8c)]")} />
        </Cell>
        {COLORS.map((c) => (
          <Cell key={c} count={counts.colors[c] ?? 0} active={colorFilters.has(c)} title={COLOUR_NAMES[c]} onClick={() => s.toggleColorFilter(c)}>
            <span className="size-3 rounded-full" style={{ background: `var(--opencull-${c})` }} />
          </Cell>
        ))}
      </Group>
      <ClearFilters />
    </div>
  );
}

/** One of the folded filter buttons: a fixed width, so choosing never moves the toolbar; the icon and tint say what is chosen. */
function FilterMenu({ label, on, icon, children }: { label: string; on: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={label}
              className={cn(
                "flex h-8 w-[42px] shrink-0 items-center justify-center gap-1 rounded-md [&_svg]:size-[13px]",
                on ? "bg-brand/20 text-brand" : "bg-foreground/[0.07] text-[var(--ui-text-8c8c8c)] hover:bg-foreground/[0.12] data-[state=open]:bg-foreground/[0.12]",
              )}
            >
              {icon}
              <ChevronDown className="size-2.5! opacity-60" />
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-52">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Count({ n }: { n: number }) {
  return <span className="ml-auto pl-4 font-mono text-[11px] text-muted-foreground tabular-nums">{n.toLocaleString()}</span>;
}

const FLAG_CHOICES: { filter: Exclude<FlagFilter, "all">; flag: "pick" | "none" | "reject"; label: string }[] = [
  { filter: "picks", flag: "pick", label: "Flagged" },
  { filter: "unflagged", flag: "none", label: "Unflagged" },
  { filter: "rejects", flag: "reject", label: "Rejected" },
];

/**
 * The Filter bar folded into three small buttons, Flags, Stars and Colour,
 * for windows too narrow for the whole bar. Each opens a list with the
 * same counts.
 */
export function CompactFilters() {
  const flagFilter = useStore((s) => s.flagFilter);
  const ratingFilter = useStore((s) => s.ratingFilter);
  const colorFilters = useStore((s) => s.colorFilters);
  const counts = useCounts();
  const s = useStore.getState();
  const flagChoice = FLAG_CHOICES.find((x) => x.filter === flagFilter);
  const firstColour = (["none", ...COLORS] as Color[]).find((c) => colorFilters.has(c));

  return (
    <div className="ml-1.5 flex shrink-0 items-center gap-1">
      <FilterMenu
        label={`Flags: ${flagChoice?.label ?? "all photos"}`}
        on={!!flagChoice}
        icon={flagChoice ? <FlagSymbol flag={flagChoice.flag} lit /> : <Flag />}
      >
        <DropdownMenuLabel>Show</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={flagFilter} onValueChange={(v) => s.setFlagFilter(v as FlagFilter)}>
          <DropdownMenuRadioItem value="all">
            <Images className="size-3.5" />
            All photos
            <Count n={counts.all} />
          </DropdownMenuRadioItem>
          {FLAG_CHOICES.map((x) => (
            <DropdownMenuRadioItem key={x.filter} value={x.filter} className="[&_svg]:size-3.5">
              <FlagSymbol flag={x.flag} lit={false} />
              {x.label}
              <Count n={counts.flags[x.flag]} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </FilterMenu>

      <FilterMenu
        label={`Stars: ${ratingFilter === null ? "all photos" : ratingFilter === 0 ? "unrated" : `exactly ${ratingFilter}`}`}
        on={ratingFilter !== null}
        icon={ratingFilter === null ? <Star /> : <RatingSymbol rating={ratingFilter} lit behind="bg-[color-mix(in_oklch,var(--opencull-toolbar),var(--opencull-accent)_20%)]" />}
      >
        <DropdownMenuLabel>Show</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={ratingFilter === null ? "all" : String(ratingFilter)} onValueChange={(v) => s.setRatingFilter(v === "all" ? null : Number(v))}>
          <DropdownMenuRadioItem value="all">
            <Images className="size-3.5" />
            All photos
            <Count n={counts.all} />
          </DropdownMenuRadioItem>
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <DropdownMenuRadioItem key={n} value={String(n)} className="[&_svg]:size-3.5">
              <RatingSymbol rating={n} lit={false} behind="bg-popover" />
              <span className="ml-1">{n === 0 ? "Unrated" : `${n} star${n === 1 ? "" : "s"}`}</span>
              <Count n={counts.ratings[n]} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </FilterMenu>

      <FilterMenu
        label={colorFilters.size === 0 ? "Colour labels: all photos" : `Colour labels: ${[...colorFilters].map((c) => COLOUR_NAMES[c].toLowerCase()).join(", ")}`}
        on={colorFilters.size > 0}
        icon={
          firstColour ? (
            <span className="relative flex">
              <ColourDot color={firstColour} />
              {/* More than one chosen: a second edge peeks out behind the first. */}
              {colorFilters.size > 1 && <span className="absolute top-0 -right-[3px] -z-10 size-3 rounded-full bg-foreground/70" />}
            </span>
          ) : (
            <span className="size-3 rounded-full" style={{ background: "conic-gradient(var(--opencull-red), var(--opencull-yellow), var(--opencull-green), var(--opencull-blue), var(--opencull-purple), var(--opencull-red))" }} />
          )
        }
      >
        <DropdownMenuLabel>Show colour labels</DropdownMenuLabel>
        {(["none", ...COLORS] as Color[]).map((c) => (
          <DropdownMenuCheckboxItem
            key={c}
            checked={colorFilters.has(c)}
            // Stays open, since more than one can be chosen.
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={() => s.toggleColorFilter(c)}
          >
            <ColourDot color={c} />
            {c === "none" ? "No label" : COLOUR_NAMES[c]}
            <Count n={counts.colors[c] ?? 0} />
          </DropdownMenuCheckboxItem>
        ))}
      </FilterMenu>

      <ClearFilters />
    </div>
  );
}
