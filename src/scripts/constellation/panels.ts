// The panels beside the galaxies, one per section: what it holds, its way back and, in a crowded
// one, the category that is open.
import type { SectionId } from '../../components/types';

export type Panels = ReturnType<typeof createPanels>;

/** `toCategories`: what a way back says while a category is open. */
export function createPanels(ids: readonly SectionId[], toCategories: string) {
  const panels = ids.map((id) => document.getElementById(`p-${id}`) as HTMLElement);
  const of = (i: number) => panels[i] as HTMLElement;
  return {
    of,
    open(i: number) {
      const el = of(i);
      el.hidden = false;
      requestAnimationFrame(() => el.classList.add('open'));
      el.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
    },
    /** It slides away; `hide` takes it off the page once nobody sees it. */
    close(i: number) {
      of(i).classList.remove('open');
    },
    hide(i: number) {
      of(i).hidden = true;
    },
    /** The focus back from the window that its link opened. */
    focusLink(i: number) {
      panels[i]?.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true });
    },
    /** Says which category is open (none: ''). */
    showCategory(i: number, name: string) {
      const panel = panels[i];
      if (!panel) return;
      for (const b of panel.querySelectorAll<HTMLElement>('[data-back]')) {
        b.dataset.label ??= b.textContent?.trim() ?? '';
        b.textContent = name ? toCategories : (b.dataset.label as string);
      }
      for (const el of panel.querySelectorAll<HTMLElement>('[data-arm]'))
        el.classList.toggle('on', el.dataset.arm === name);
    },
  };
}
