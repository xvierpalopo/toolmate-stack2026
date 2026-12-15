"use client";

import { useEffect } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  LOCALIZED_ATTRIBUTES,
  hasIndonesianMapping,
  localizeUiText,
} from "@/lib/demoLocalization";

/**
 * Display-only Indonesian layer. In `id` mode it translates the visible text
 * (and placeholder / title / aria-label / alt) of every screen through the
 * phrase map in `lib/demoLocalization.ts`. English mode restores the original
 * text exactly. It never touches inputs the user typed, scripts or styles.
 *
 * React splits `{count} job{s}` into several adjacent text nodes, so an element
 * whose children are all text is translated as one joined sentence first and
 * falls back to node-by-node fragments when the joined text has no mapping.
 */

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "TEXTAREA",
  "NOSCRIPT",
  "CODE",
  "PRE",
  "SVG",
]);

interface TextRecord {
  original: string;
  translated: string;
}

interface GroupRecord {
  nodes: Text[];
  originals: string[];
  applied: string[];
}

const textRecords = new WeakMap<Text, TextRecord>();
const groupRecords = new WeakMap<Element, GroupRecord>();
const attrRecords = new WeakMap<Element, Map<string, TextRecord>>();

function isSkipped(el: Element | null): boolean {
  for (let cur = el; cur; cur = cur.parentElement) {
    if (SKIP_TAGS.has(cur.tagName.toUpperCase())) return true;
    if (cur.hasAttribute("data-no-translate")) return true;
  }
  return false;
}

function isGroupCandidate(el: Element | null): el is Element {
  if (!el || el.childNodes.length < 2) return false;
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType !== Node.TEXT_NODE) return false;
  }
  return true;
}

/** Returns true when the element's text is handled as one joined sentence. */
function applyGroup(el: Element, active: boolean): boolean {
  const nodes = Array.from(el.childNodes) as Text[];
  const rec = groupRecords.get(el);
  const originals = nodes.map((node, i) =>
    rec && rec.nodes[i] === node && node.data === rec.applied[i]
      ? rec.originals[i]
      : node.data
  );

  if (!active) {
    if (rec) {
      nodes.forEach((node, i) => {
        if (node.data !== originals[i]) node.data = originals[i];
      });
      groupRecords.delete(el);
    }
    return false;
  }

  if (
    rec &&
    rec.nodes.length === nodes.length &&
    nodes.every((node, i) => rec.nodes[i] === node && node.data === rec.applied[i])
  ) {
    return true;
  }

  if (isSkipped(el)) return false;
  const combined = originals.join("");
  const translated = hasIndonesianMapping(combined)
    ? localizeUiText("id", combined)
    : combined;
  if (translated === combined) {
    if (rec) {
      nodes.forEach((node, i) => {
        if (node.data !== originals[i]) node.data = originals[i];
      });
      groupRecords.delete(el);
    }
    return false;
  }

  const applied = nodes.map((_, i) => (i === 0 ? translated : ""));
  nodes.forEach((node, i) => {
    node.data = applied[i];
  });
  groupRecords.set(el, { nodes, originals, applied });
  return true;
}

function applyText(node: Text, active: boolean) {
  const parent = node.parentElement;
  if (isGroupCandidate(parent) || (parent && groupRecords.has(parent))) {
    if (applyGroup(parent as Element, active)) return;
  }
  const rec = textRecords.get(node);
  const current = node.data;
  if (!active) {
    if (rec) {
      if (current === rec.translated) node.data = rec.original;
      textRecords.delete(node);
    }
    return;
  }
  if (rec && current === rec.translated) return;
  if (isSkipped(parent)) return;
  const translated = localizeUiText("id", current);
  if (translated !== current) {
    textRecords.set(node, { original: current, translated });
    node.data = translated;
  } else if (rec) {
    textRecords.delete(node);
  }
}

function applyAttrs(el: Element, active: boolean) {
  for (const attr of LOCALIZED_ATTRIBUTES) {
    if (!el.hasAttribute(attr)) continue;
    const map = attrRecords.get(el) ?? new Map<string, TextRecord>();
    const rec = map.get(attr);
    const current = el.getAttribute(attr) ?? "";
    if (!active) {
      if (rec && current === rec.translated) el.setAttribute(attr, rec.original);
      map.delete(attr);
      continue;
    }
    if (rec && current === rec.translated) continue;
    if (el.tagName === "INPUT" && attr === "title") continue;
    const translated = localizeUiText("id", current);
    if (translated !== current) {
      map.set(attr, { original: current, translated });
      el.setAttribute(attr, translated);
    } else {
      map.delete(attr);
    }
    attrRecords.set(el, map);
  }
}

function sweep(root: Node, active: boolean) {
  if (root.nodeType === Node.TEXT_NODE) {
    applyText(root as Text, active);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (SKIP_TAGS.has(el.tagName.toUpperCase())) return;
  const walker = document.createTreeWalker(
    el,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );
  applyAttrs(el, active);
  if (isGroupCandidate(el)) applyGroup(el, active);
  let n: Node | null = walker.nextNode();
  while (n) {
    if (n.nodeType === Node.TEXT_NODE) {
      applyText(n as Text, active);
    } else {
      const child = n as Element;
      if (SKIP_TAGS.has(child.tagName.toUpperCase())) {
        n = walker.nextSibling() ?? nextAfter(walker, child);
        continue;
      }
      applyAttrs(child, active);
    }
    n = walker.nextNode();
  }
}

function nextAfter(walker: TreeWalker, from: Element): Node | null {
  walker.currentNode = from;
  let cur: Node | null = from;
  while (cur && cur !== walker.root) {
    const sib: Node | null = cur.nextSibling;
    if (sib) {
      walker.currentNode = sib;
      return sib;
    }
    cur = cur.parentNode;
  }
  return null;
}

export function LocaleTextBridge() {
  const { locale } = useLanguage();

  useEffect(() => {
    const active = locale === "id";
    const body = document.body;
    sweep(body, active);
    if (!active) return;

    const OBSERVE: MutationObserverInit = {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...LOCALIZED_ATTRIBUTES],
    };
    const pending = new Set<Node>();
    let frame = 0;
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "childList") {
          m.addedNodes.forEach((n) => pending.add(n));
          if (m.target.nodeType === Node.ELEMENT_NODE) pending.add(m.target);
        } else {
          pending.add(m.target);
        }
      }
      if (!frame) frame = window.requestAnimationFrame(flush);
    });
    function flush() {
      frame = 0;
      observer.disconnect();
      for (const node of pending) {
        if (node.isConnected) sweep(node, true);
      }
      pending.clear();
      observer.observe(body, OBSERVE);
    }
    observer.observe(body, OBSERVE);
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [locale]);

  return null;
}
