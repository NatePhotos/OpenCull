import { Eraser, PartyPopper, Trophy, Users, Wand2, type LucideIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useStore } from "@/lib/store";
import type { ShootKind } from "@/lib/types";

const SHOOT_KINDS: { kind: ShootKind; label: string; Icon: LucideIcon }[] = [
  { kind: "events", label: "Events", Icon: PartyPopper },
  { kind: "portraits", label: "Portraits & family", Icon: Users },
  { kind: "sports", label: "Sports & dance", Icon: Trophy },
];

const button = "flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-[var(--ui-text-cccccc)] hover:bg-white/10 disabled:opacity-40";

/** A small on/off with its name beside it, short enough for the toolbar. */
function Toggle({ id, label, checked, onChange, labelClass = "" }: { id: string; label: string; checked: boolean; onChange: (on: boolean) => void; labelClass?: string }) {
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
  const showWhy = useStore((s) => s.showWhy);
  const busy = useStore((s) => s.autocullBusy);
  // Until the scan and every burst comparison are done, some photos would go without their burst.
  const scanning = useStore((s) => s.aiRunning || s.comparing > 0);
  const judging = useStore((s) => s.judging > 0);
  const kind = useStore((s) => s.autoCullKind);
  const current = SHOOT_KINDS.find((choice) => choice.kind === kind) ?? SHOOT_KINDS[0];
  const s = useStore.getState();
  const sep = <span className="h-[22px] w-px shrink-0 bg-[#383838]" />;

  return (
    // Never scrolls: when the window is too narrow the toolbar wraps it onto a line of its own,
    // and the button names give way to their icons first.
    <div className="ml-1.5 mr-1 flex shrink-0 items-center gap-1.5">
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Shoot type: ${current.label}`}
                    disabled={busy !== null}
                    onKeyDown={(event) => {
                      // Keep native button activation ahead of the viewer shortcuts.
                      if (event.key === " " || event.key === "Enter") event.stopPropagation();
                    }}
                    className="relative flex size-8 shrink-0 items-center justify-center rounded-md bg-foreground/[0.07] text-[var(--ui-text-cccccc)] hover:bg-foreground/[0.13] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-40 data-[state=open]:bg-foreground/[0.13] data-[state=open]:text-foreground"
                  >
                    <current.Icon aria-hidden="true" className="size-[15px]" />
                    {/* A small corner mark: this button opens a list. */}
                    <svg aria-hidden="true" viewBox="0 0 4 4" className="absolute right-[4px] bottom-[4px] !size-1 fill-current opacity-60"><path d="M4 0V4H0Z" /></svg>
                  </button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Shoot type: {current.label}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuLabel>Shoot type</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={current.kind}
                onValueChange={(choice) => { if (useStore.getState().autoCullKind !== choice) void s.setAutoCullKind(choice as ShootKind); }}
              >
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
          <Toggle id="aibar-show-why" label="Show why" labelClass="hidden xl:inline" checked={showWhy} onChange={(on) => {
            s.set("showWhy", on);
            // The reason is shown in the left panel, so turning this on opens it; turning it off leaves the panel as it is.
            if (on) s.set("showExif", true);
          }} />
          {sep}
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className={button} disabled={busy !== null || scanning || judging} onClick={() => void s.runAutoCull()}>
                <Wand2 className="size-3.5" />
                <span className="hidden xl:inline">{busy === "colouring" ? "Labelling…" : "Auto-label"}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>{scanning ? "Waits for the AI scan to finish" : judging ? "Waits for the AI to finish judging" : "Colour-label this folder from the AI's judgement"}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className={button} disabled={busy !== null} onClick={() => void s.clearAutoCull()}>
                <Eraser className="size-3.5" />
                <span className="sr-only">{busy === "clearing" ? "Clearing…" : "Clear labels"}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>Clear labels: remove the colour labels Auto-label set</TooltipContent>
          </Tooltip>
    </div>
  );
}
