import { useId, type KeyboardEvent } from "react";
import { Eraser, Loader2, PartyPopper, Sparkles, Trophy, Users, Wand2, type LucideIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ShootKind } from "@/lib/types";
import { MenuMark } from "./symbols";

const SHOOT_KINDS: { kind: ShootKind; label: string; Icon: LucideIcon }[] = [
  { kind: "events", label: "Events", Icon: PartyPopper },
  { kind: "portraits", label: "Portraits & family", Icon: Users },
  { kind: "sports", label: "Sports & dance", Icon: Trophy },
];

const button = "flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-[var(--ui-text-cccccc)] hover:bg-white/10 disabled:opacity-40";

/** Keeps Space and Enter on the button they were pressed on, ahead of the viewer shortcuts. */
function keepKeys(event: KeyboardEvent) {
  if (event.key === " " || event.key === "Enter") event.stopPropagation();
}

/** What the bar and the card both show, read once. */
function useAi() {
  const showWhy = useStore((s) => s.showWhy);
  const busy = useStore((s) => s.autocullBusy);
  // Until the scan and every burst comparison are done, some photos would go without their burst.
  const scanning = useStore((s) => s.aiRunning || s.comparing > 0);
  const judging = useStore((s) => s.judging > 0);
  const kind = useStore((s) => s.autoCullKind);
  const current = SHOOT_KINDS.find((choice) => choice.kind === kind) ?? SHOOT_KINDS[0];
  const s = useStore.getState();
  return {
    showWhy,
    busy,
    current,
    labelBlocked: busy !== null || scanning || judging,
    labelHint: scanning ? "Waits for the AI scan to finish" : judging ? "Waits for the AI to finish judging" : "Colour-label this folder from the AI's judgement",
    choose: (choice: ShootKind) => { if (useStore.getState().autoCullKind !== choice) void s.setAutoCullKind(choice); },
    setShowWhy: (on: boolean) => {
      s.set("showWhy", on);
      // The reason is shown in the left panel, so turning this on opens it; turning it off leaves the panel as it is.
      if (on) s.set("showExif", true);
    },
    label: () => void s.runAutoCull(),
    clear: () => void s.clearAutoCull(),
  };
}

/** A small on/off with its name beside it, short enough for the toolbar. */
function Toggle({ label, checked, onChange, labelClass = "" }: { label: string; checked: boolean; onChange: (on: boolean) => void; labelClass?: string }) {
  // The bar can be drawn twice, once out of sight to be measured, so its id is its own.
  const id = useId();
  return (
    // The name is also the tooltip, for windows too narrow to show it.
    <span className="flex shrink-0 items-center gap-1.5" title={label}>
      <Switch id={id} size="sm" checked={checked} onCheckedChange={onChange} aria-label={label} />
      <label htmlFor={id} className={`cursor-pointer whitespace-nowrap text-[11px] font-medium text-[var(--ui-text-cccccc)] ${labelClass}`}>
        {label}
      </label>
    </span>
  );
}

/**
 * The AI's controls, opened from the AI button, which shows only with
 * Advanced AI on: the shoot type, Show why, and Auto-label with Clear.
 */
export function AiBar() {
  const ai = useAi();
  const sep = <span className="h-[22px] w-px shrink-0 bg-[#383838]" />;

  return (
    // Never scrolls: when the window is too narrow the toolbar folds it into the AI button's card.
    <div className="ml-1.5 mr-1 flex shrink-0 items-center gap-1.5">
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Shoot type: ${ai.current.label}`}
                disabled={ai.busy !== null}
                onKeyDown={keepKeys}
                className="relative flex size-8 shrink-0 items-center justify-center rounded-md bg-foreground/[0.07] text-[var(--ui-text-cccccc)] hover:bg-foreground/[0.13] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-40 data-[state=open]:bg-foreground/[0.13] data-[state=open]:text-foreground"
              >
                <ai.current.Icon aria-hidden="true" className="size-[15px]" />
                <MenuMark />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Shoot type: {ai.current.label}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuLabel>Shoot type</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={ai.current.kind} onValueChange={(choice) => ai.choose(choice as ShootKind)}>
            {SHOOT_KINDS.map(({ kind: choice, label, Icon }) => (
              <DropdownMenuRadioItem key={choice} value={choice}>
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {sep}
      <Toggle label="Show why" labelClass="hidden xl:inline" checked={ai.showWhy} onChange={ai.setShowWhy} />
      {sep}
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className={button} disabled={ai.labelBlocked} onClick={ai.label}>
            <Wand2 className="size-3.5" />
            <span className="hidden xl:inline">{ai.busy === "colouring" ? "Labelling…" : "Auto-label"}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>{ai.labelHint}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className={button} disabled={ai.busy !== null} onClick={ai.clear}>
            <Eraser className="size-3.5" />
            <span className="sr-only">{ai.busy === "clearing" ? "Clearing…" : "Clear labels"}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>Clear labels: remove the colour labels Auto-label set</TooltipContent>
      </Tooltip>
    </div>
  );
}

/**
 * The AI bar folded into one button, for windows too narrow for the bar: it
 * opens a card with the same controls, roomier than the bar has space for.
 */
export function AiCardButton({ className }: { className?: string }) {
  const ai = useAi();
  const whyId = useId();
  const working = ai.busy !== null;

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="AI"
              onKeyDown={keepKeys}
              className={cn(
                "relative flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--ui-text-737373)] transition-colors hover:text-[var(--ui-text-b3b3b3)] data-[state=open]:bg-brand/15 data-[state=open]:text-brand [&_svg]:size-[15px]",
                className,
              )}
            >
              {working ? <Loader2 className="animate-spin" /> : <Sparkles />}
              <MenuMark />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">{ai.busy === "colouring" ? "Labelling…" : ai.busy === "clearing" ? "Clearing…" : `AI: ${ai.current.label}`}</TooltipContent>
      </Tooltip>
      {/* Keys pressed in the card are the card's, not the viewer's. */}
      <PopoverContent align="start" className="w-[288px]" onKeyDown={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-1.5 text-[13px] font-semibold">
          <Sparkles className="size-3.5 text-brand" />
          AI
        </div>
        <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Shoot type</div>
        <div role="radiogroup" aria-label="Shoot type" className="grid grid-cols-3 gap-1.5">
          {SHOOT_KINDS.map(({ kind: choice, label, Icon }) => {
            const on = ai.current.kind === choice;
            return (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={working}
                onClick={() => ai.choose(choice)}
                className={cn(
                  "flex h-[62px] flex-col items-center justify-center gap-1.5 rounded-md px-1 text-center text-[11px] leading-tight font-medium disabled:opacity-40",
                  on ? "bg-brand/15 text-brand ring-1 ring-brand/50" : "bg-foreground/[0.05] text-[var(--ui-text-cccccc)] hover:bg-foreground/[0.1]",
                )}
              >
                <Icon aria-hidden="true" className="size-[18px]" />
                {label}
              </button>
            );
          })}
        </div>
        <label htmlFor={whyId} className="mt-3 flex cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 hover:bg-foreground/[0.05]">
          <span className="flex flex-1 flex-col">
            <span className="text-[12px] font-medium">Show why</span>
            <span className="text-[11px] text-muted-foreground">The AI's reason, in the left panel</span>
          </span>
          <Switch id={whyId} checked={ai.showWhy} onCheckedChange={ai.setShowWhy} />
        </label>
        <div className="mt-3 flex gap-1.5">
          <button
            type="button"
            title={ai.labelHint}
            disabled={ai.labelBlocked}
            onClick={ai.label}
            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md accent-action bg-[color-mix(in_oklch,var(--opencull-accent),black_25%)] text-[12px] font-semibold text-white hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100"
          >
            {ai.busy === "colouring" ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
            {ai.busy === "colouring" ? "Labelling…" : "Auto-label this folder"}
          </button>
          <button
            type="button"
            title="Clear labels: remove the colour labels Auto-label set"
            disabled={working}
            onClick={ai.clear}
            className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium text-[var(--ui-text-cccccc)] hover:bg-foreground/10 disabled:opacity-40"
          >
            <Eraser className="size-3.5" />
            {ai.busy === "clearing" ? "Clearing…" : "Clear"}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
