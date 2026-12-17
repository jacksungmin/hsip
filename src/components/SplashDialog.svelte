<script lang="ts">
  import { marked } from 'marked'
  import * as Dialog from '$lib/components/ui/dialog'
  import { Button } from '$lib/components/ui/button'
  import { loadingState } from '../state/loadingState.svelte'
  import { identity, support } from '../data/appConfig'
  import hgacLogo from '../../config/assets/logo.png'
  import splashMarkdown from '../../config/splash.md?raw'
  import { HSIP_CRASH_DATA, HSIP_GUIDELINES, HSIP_PERIOD_LABEL } from '../data/hsipProgram'
  import { PREVIEW_LABEL } from '../data/release'
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right'
  import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle'
  import CheckIcon from '@lucide/svelte/icons/check'
  import BookOpenIcon from '@lucide/svelte/icons/book-open'
  import CirclePlayIcon from '@lucide/svelte/icons/circle-play'

  let open = $state(true)

  function dismiss() {
    open = false
  }

  // Same treatment as the report cover page (ReportAbout.svelte): strip the
  // file's editing-guidance comment, substitute tokens, then render. Only
  // build-time values are offered as tokens (config/hsip/hsip_program.yaml):
  // the splash shows before the data has loaded, so nothing here may depend
  // on it.
  const tokens: Record<string, string> = {
    guidelines: HSIP_GUIDELINES,
    analysisRange: HSIP_PERIOD_LABEL,
    crashData: HSIP_CRASH_DATA,
  }
  const splashHtml = marked.parse(
    splashMarkdown
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\{\{(\w+)\}\}/g, (match, key: string) => tokens[key] ?? match),
    { async: false },
  )
</script>

<!-- onOpenAutoFocus: the dialog would otherwise focus its first link (the
     user guide) on open and draw a focus ring around it. -->
<Dialog.Root bind:open>
  <Dialog.Content
    showCloseButton={false}
    class="sm:max-w-xl gap-0 p-0 overflow-hidden max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]"
    onInteractOutside={(e) => e.preventDefault()}
    onOpenAutoFocus={(e) => e.preventDefault()}
    onEscapeKeydown={(e) => { if (!loadingState.done) e.preventDefault() }}
  >
    <div class="border-b px-6 py-4">
      <h2 class="text-lg leading-snug font-semibold tracking-tight">
        Welcome to {identity.fullName}
      </h2>
      {#if PREVIEW_LABEL}
        <p class="mt-1.5 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-900">
          <strong>{PREVIEW_LABEL}.</strong> This is a review version, not the official tool. Reports from it are for review only.
        </p>
      {/if}
    </div>

    <!-- On a short screen (a phone) the dialog is capped at the screen height
         and only this middle part scrolls, so the heading and the footer with
         Enter workspace stay in view. Without the cap the centered dialog
         runs off the top and bottom of the screen, and the page behind it is
         locked, so the button cannot be reached. -->
    <div class="min-h-0 overflow-y-auto overscroll-contain px-6 pt-5 pb-4">
      <!-- overflow-hidden makes this div a block formatting context so it
           contains the floated logo; without it the float escapes the div's
           height and can overlap the workflow cards below. -->
      <div class="overflow-hidden">
        <!-- Decorative: the agency name is in the heading directly above, so
             alt text here would repeat it, and a swappable logo should not
             carry one agency's name in the markup. -->
        <img src={hgacLogo} alt="" class="float-left mr-4 mb-1 size-22 rounded" />
        <div class="splash-prose">
          {@html splashHtml}
        </div>
      </div>

      <!-- Side by side with an arrow from sm up; stacked on phones, where two
           columns squeeze the text to a word per line. -->
      <div class="mt-5 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch gap-3">
        <div class="flex items-start gap-3 rounded-lg border p-3">
          <span class="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">01</span>
          <div class="min-w-0">
            <div class="text-sm font-semibold">Diagnose</div>
            <div class="mt-0.5 text-xs text-muted-foreground leading-snug">
              Select candidate sites, review crash history and breakdown.
            </div>
          </div>
        </div>

        <div class="hidden sm:grid place-items-center text-muted-foreground/50">
          <ArrowRightIcon size={14} />
        </div>

        <div class="flex items-start gap-3 rounded-lg border p-3">
          <span class="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">02</span>
          <div class="min-w-0">
            <div class="text-sm font-semibold">Plan</div>
            <div class="mt-0.5 text-xs text-muted-foreground leading-snug">
              Compare potential improvement alternatives, export countermeasure report.
            </div>
          </div>
        </div>
      </div>

      <!-- Help links from config/app.yaml (also in the navbar). New tab, so
           the loading progress here is not interrupted. -->
      {#if support.guideUrl || support.videoUrl}
        <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span class="text-muted-foreground">New to the tool?</span>
          {#if support.guideUrl}
            <a href={support.guideUrl} target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 text-primary underline">
              <BookOpenIcon size={14} />
              Read the user guide
            </a>
          {/if}
          {#if support.videoUrl}
            <a href={support.videoUrl} target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 text-primary underline">
              <CirclePlayIcon size={14} />
              Watch the video tutorial
            </a>
          {/if}
        </div>
      {/if}
    </div>

    <div class="border-t bg-muted/30 px-6 py-4">
      <div class="mb-2 flex items-center gap-2">
        {#if loadingState.done}
          <CheckIcon size={14} class="text-primary" />
        {:else}
          <LoaderCircleIcon size={14} class="animate-spin text-muted-foreground" />
        {/if}
        <span class="text-sm text-muted-foreground">{loadingState.label}</span>
      </div>

      <div class="h-1.5 overflow-hidden rounded-full bg-border">
        <div
          class="h-full rounded-full transition-[width] duration-150 ease-linear {loadingState.done ? 'bg-primary' : 'bg-primary/70'}"
          style:width="{(loadingState.overall * 100).toFixed(1)}%"
        ></div>
      </div>

      <div class="mt-2 flex items-center justify-between">
        <span class="font-mono text-xs text-muted-foreground tabular-nums">
          {Math.round(loadingState.overall * 100)}%
        </span>

        {#if loadingState.done}
          <Button size="sm" onclick={dismiss}>
            Enter workspace
            <ArrowRightIcon size={14} />
          </Button>
        {/if}
      </div>
    </div>
  </Dialog.Content>
</Dialog.Root>

<style>
  /* The prose is injected as raw HTML at runtime, so Svelte's compiler never
     sees those <p> and <strong> elements and cannot add its scoping class to
     them. :global() opts these rules out of scoping; the .splash-prose prefix
     keeps them from leaking to the rest of the dialog.

     This replaces per-paragraph utility classes that could not survive the
     move to markdown, and reproduces what they did: the opening paragraph at
     full contrast, later ones muted, and bold text pulled back to full
     contrast so the two phase names stand out of the muted paragraph. */
  .splash-prose :global(p) {
    font-size: 0.875rem;
    line-height: 1.625;
    color: var(--muted-foreground);
  }

  .splash-prose :global(p:first-child) {
    color: var(--foreground);
  }

  .splash-prose :global(p + p) {
    margin-top: 0.75rem;
  }

  .splash-prose :global(strong) {
    font-weight: 600;
    color: var(--foreground);
  }

  .splash-prose :global(a) {
    color: var(--primary);
    text-decoration: underline;
  }
</style>
