type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** h('button.primary', { onclick }, 'Play') */
export function h<T extends HTMLElement = HTMLElement>(tag: string, props: Props | null = null, ...children: Child[]): T {
  const [name, ...classes] = tag.split('.');
  const [type, id] = name!.split('#');
  const el = document.createElement(type || 'div');
  if (id) el.id = id;
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === false || v === null) continue;
    if (k === 'html') el.innerHTML = String(v);
    else if (k === 'style') el.style.cssText = String(v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.filter((c): c is Node | string => !!c));
  return el as T;
}
export const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
