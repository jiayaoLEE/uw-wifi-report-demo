// Small inline icons (stroke = currentColor).
const svg = (body, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  pin: (s) => svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', s),
  "wifi-off": (s) => svg('<path d="M3 3l18 18"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 4.2-2.6"/><path d="M14.8 10.3A10 10 0 0 1 19 12.9"/><path d="M2 8.8a15 15 0 0 1 4.2-2.7"/><path d="M11 5.1A15 15 0 0 1 22 8.8"/><circle cx="12" cy="20" r=".6"/>', s),
  slow: (s) => svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>', s),
  drop: (s) => svg('<path d="M5 12.6a10 10 0 0 1 14 0"/><path d="M8.5 16.1a5 5 0 0 1 7 0"/><path d="M2 9a15 15 0 0 1 20 0"/><path d="M12 20h0"/><path d="M17 3l-3 4h4l-3 4"/>', s),
  site: (s) => svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M9.5 13.5l5 4"/><path d="M14.5 13.5l-5 4"/>', s),
  check: (s) => svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>', s),
  mail: (s) => svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', s),
  shortcut: (s) => svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/>', s),
  wifi: (s) => svg('<path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.6a10 10 0 0 1 14 0"/><path d="M8.5 16.1a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>', s),
  router: (s) => svg('<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.01M11 16.5h.01"/><path d="M15 13V9"/><path d="M12 6.5a4.5 4.5 0 0 1 6 0"/><path d="M10 4a8 8 0 0 1 10 0"/>', s),
  bars: (s) => svg('<path d="M5 20v-3"/><path d="M10 20v-7"/><path d="M15 20v-11"/><path d="M20 20V5"/>', s),
  wave: (s) => svg('<path d="M2 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0"/><path d="M22 12h0"/>', s),
  chip: (s) => svg('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9h6v6H9z"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>', s),
  person: (s) => svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', s),
  photo: (s) => svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', s),
  message: (s) => svg('<path d="M4 5h16v11H9l-5 4z"/>', s),
  globe: (s) => svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>', s),
  tap: (s) => svg('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4 15.5a1.6 1.6 0 0 1 2.6-1.8L9 16"/>', s),
  form: (s) => svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>', s),
  send: (s) => svg('<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', s),
  download: (s) => svg('<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>', s),
  mic: (s) => svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>', s),
  phoneBack: (s) => svg('<rect x="6" y="2" width="12" height="20" rx="3"/><rect x="8" y="4" width="4" height="4" rx="1"/>', s),
  trash: (s) => svg('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>', s),
  lock: (s) => svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', s),
  arrow: (s) => svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>', s),
};

// Fill every <span data-icon="name" data-size="20"> on the page.
export function fillIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    const f = ICONS[el.dataset.icon];
    if (f) el.innerHTML = f(+el.dataset.size || 20);
  });
}
