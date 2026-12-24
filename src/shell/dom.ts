type Props = Record<string, string | ((e: Event) => void) | undefined>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Node | string | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v);
    else if (v !== undefined) el.setAttribute(k, v);
  }
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}
export const button = (label: string, onclick: () => void, props: Props = {}) => h('button', { type: 'button', ...props, onclick }, label);
