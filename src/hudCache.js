// Lightweight DOM dirty-checker so animation loops avoid redundant
// getElementById lookups, textContent mutations, and style recalculations.

export function createHudCache(getEl = (id) => (typeof document === 'undefined' ? null : document.getElementById(id))) {
  const elements = new Map();
  const textCache = new Map();
  const hiddenCache = new Map();
  const styleCache = new Map();

  function el(id) {
    if (elements.has(id)) return elements.get(id);
    const node = getEl(id) || null;
    elements.set(id, node);
    return node;
  }

  function setText(id, value) {
    const next = String(value);
    if (textCache.get(id) === next) return false;
    const node = el(id);
    if (!node) return false;
    textCache.set(id, next);
    node.textContent = next;
    return true;
  }

  function setHidden(id, hidden) {
    const next = Boolean(hidden);
    if (hiddenCache.get(id) === next) return false;
    const node = el(id);
    if (!node) return false;
    hiddenCache.set(id, next);
    node.hidden = next;
    return true;
  }

  function setStyleProp(id, prop, value) {
    const next = String(value);
    const key = `${id}:${prop}`;
    if (styleCache.get(key) === next) return false;
    const node = el(id);
    if (!node?.style?.setProperty) return false;
    styleCache.set(key, next);
    node.style.setProperty(prop, next);
    return true;
  }

  function clear() {
    elements.clear();
    textCache.clear();
    hiddenCache.clear();
    styleCache.clear();
  }

  return { el, setText, setHidden, setStyleProp, clear };
}
