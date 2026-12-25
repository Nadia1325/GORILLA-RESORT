import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api, mediaSrc } from "../api";

// Images an administrator assigned to fixed places on the website, from the
// dashboard's Media Library. Each component passes its original image as the
// default, so nothing changes visually until a different image is assigned.

type SiteImageMap = Record<string, { url: string; alt: string }>;

const CACHE_KEY = "grr_site_images_v1";

function readCache(): SiteImageMap {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

let current: SiteImageMap = readCache();
let requested = false;
const listeners = new Set<() => void>();

function load() {
  if (requested) return;
  requested = true;
  api
    .siteImages()
    .then((map) => {
      current = map;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(map));
      } catch {
        /* storage full or blocked: the in-memory copy is enough */
      }
      listeners.forEach((listener) => listener());
    })
    .catch(() => {
      // Server unreachable: keep the cached/default images.
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => current;

export function useSiteImages() {
  const map = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(load, []);
  return useCallback(
    (key: string, defaultSrc: string, defaultAlt = "") => {
      const entry = map[key];
      return { src: mediaSrc(entry?.url) || defaultSrc, alt: entry?.alt || defaultAlt };
    },
    [map]
  );
}

export function useSiteImage(key: string, defaultSrc: string, defaultAlt = "") {
  return useSiteImages()(key, defaultSrc, defaultAlt);
}
