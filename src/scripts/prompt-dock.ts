// Prompt dock: a combobox of slash commands and a polite reply line. Ported from docs/mockups/e-trace-session.html.
// The dock ships `hidden`; this script reveals it, so without JS it never shows.

export type Cmd = {
  cmd: string;
  desc: string;
  href?: string;
  /** Its window in the universe, where there is WebGL. */
  route?: string;
  action?: 'help' | 'email' | 'graph';
};
export type DockConfig = {
  commands: Cmd[];
  email: string;
  home: string;
  text: { phase2: string; copied: string; going: string; help: string };
};

/** Prefix matches first, then substring matches on the command or its description. */
export function filterCommands(commands: Cmd[], query: string): Cmd[] {
  const q = query.trim().toLowerCase();
  if (!q.startsWith('/')) return [];
  const bare = q.slice(1);
  const prefix: Cmd[] = [];
  const rest: Cmd[] = [];
  for (const c of commands) {
    if (c.cmd.startsWith(q)) prefix.push(c);
    else if (c.cmd.includes(bare) || c.desc.toLowerCase().includes(bare)) rest.push(c);
  }
  return [...prefix, ...rest];
}

function init(dock: HTMLElement) {
  const config = JSON.parse(dock.dataset.config ?? '{}') as DockConfig;
  const form = dock.querySelector<HTMLFormElement>('[data-dock-form]');
  const input = dock.querySelector<HTMLInputElement>('[role="combobox"]');
  const list = dock.querySelector<HTMLUListElement>('[role="listbox"]');
  const reply = dock.querySelector<HTMLElement>('[data-dock-reply]');
  if (!form || !input || !list || !reply) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  // Keep page content (incl. the footer) clear of the fixed dock, unless the CSS says the dock
  // sits in a row of its own (`--dock-reserve: 0`, the wide home) and reserves no band.
  const syncHeight = () => {
    const reserve = getComputedStyle(dock).getPropertyValue('--dock-reserve').trim() !== '0';
    root.style.setProperty('--dock-h', `${reserve ? dock.offsetHeight : 0}px`);
  };
  new ResizeObserver(syncHeight).observe(dock);

  // ---- combobox ----
  let matches: Cmd[] = [];
  let active = -1;

  const optionId = (i: number) => `dock-opt-${i}`;
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };
  const setActive = (i: number) => {
    active = i;
    list.querySelectorAll('[role="option"]').forEach((el, j) => {
      el.setAttribute('aria-selected', String(j === i));
    });
    if (i < 0) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    input.setAttribute('aria-activedescendant', optionId(i));
    document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' });
  };
  const render = () => {
    matches = filterCommands(config.commands, input.value);
    list.replaceChildren(
      ...matches.map((c, i) => {
        const li = document.createElement('li');
        li.id = optionId(i);
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        const name = document.createElement('b');
        name.textContent = c.cmd;
        const desc = document.createElement('span');
        desc.textContent = c.desc;
        li.append(name, desc);
        // mousedown keeps focus in the input; click runs the command.
        li.addEventListener('mousedown', (e) => e.preventDefault());
        li.addEventListener('click', () => run(c));
        return li;
      }),
    );
    if (matches.length) {
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      setActive(-1);
    } else close();
  };

  const say = (text: string) => {
    reply.textContent = text;
  };

  const run = async (c: Cmd) => {
    input.value = '';
    close();
    const universe = 'WebGL2RenderingContext' in window && !root.classList.contains('no-gl');
    const to = (universe && c.route) || c.href;
    if (to) {
      say(`${config.text.going} ${to}`);
      input.blur(); // on the home nothing reloads: the window that opens takes the focus
      window.location.assign(to);
      return;
    }
    switch (c.action) {
      case 'help':
        say(`${config.text.help} ${config.commands.map((x) => x.cmd).join('  ')}`);
        break;
      case 'email':
        try {
          await navigator.clipboard.writeText(config.email);
          say(`${config.text.copied} ${config.email}`);
        } catch {
          say(`→ ${config.email}`);
        }
        break;
      case 'graph':
        if (!document.querySelector('[data-constellation]')) {
          window.location.assign(config.home);
          return;
        }
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        document.dispatchEvent(new CustomEvent('orchestrator:run'));
        say(`→ ${c.desc}`);
        break;
    }
  };

  input.addEventListener('input', render);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.hidden) render();
      if (!matches.length) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + matches.length) % matches.length);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (!list.hidden) close();
      else input.blur();
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = active >= 0 ? matches[active] : undefined;
    const v = input.value.trim().toLowerCase();
    if (!chosen && !v) return;
    const c = chosen ?? config.commands.find((x) => x.cmd === v);
    if (c) {
      run(c);
      return;
    }
    input.value = '';
    close();
    say(config.text.phase2);
  });

  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      input.focus();
    }
  });

  dock.hidden = false;
  root.classList.add('has-dock');
  syncHeight();
}

const dock = document.querySelector<HTMLElement>('[data-dock]');
if (dock) init(dock);
