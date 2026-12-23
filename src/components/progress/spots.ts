/** Where each part of the build sits on the map, and the line icon on its pin. */
export const SPOTS: Record<string, [number, number]> = {
  setup: [150, 470], invites: [265, 540], guide: [390, 565], tribes: [515, 572],
  challenges: [640, 565], bunker: [765, 540], chat: [860, 462], safety: [790, 368],
  council: [660, 324], exile: [175, 205], finale: [245, 382], host: [515, 236],
  island: [410, 446], gamification: [625, 446], payments: [55, 590], admin: [950, 428],
  bigscreen: [945, 600], foundations: [515, 690],
};

/** The parts a season runs through, in order. The dotted trail joins them up. */
export const TRAIL = [
  "setup", "invites", "guide", "tribes", "challenges", "bunker", "chat", "safety", "council", "exile", "finale",
];

export const WHEN: Record<string, string> = {
  setup: "Week 0",
  tribes: "Week 1",
  council: "Every council night",
  exile: "From the first vote",
  finale: "Week 6",
};

/** 24 by 24 line icons. */
export const ICONS: Record<string, string> = {
  foundations: "M12 3 3 8l9 5 9-5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5",
  setup: "M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4",
  invites: "M3 6h18v12H3zM3 7l9 6 9-6",
  payments: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5",
  guide: "M4 5h16v11H9l-5 4zM9 10.5h.01M12 10.5h.01M15 10.5h.01",
  tribes: "M5 21V4h9l-1 3h6v8h-8l1-3H5",
  challenges: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1z",
  bunker: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8 12h8M12 8v8",
  chat: "M3 5h12v8H8l-4 3v-3H3zM18 9h3v7h-1v3l-4-3H9v-1",
  safety: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  council: "M12 22v-9M9 13h6l-1-3h-4zM12 10c-2.2-1.6-2.2-3.8 0-6.5 2.2 2.7 2.2 4.9 0 6.5z",
  exile: "M2 19c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 16.5a4 2 0 0 1 8 0M12 15V8M12 8c-2-2-5-1.5-6 .5M12 8c2-2 5-1.5 6 .5M12 8c-.8-2-2.6-3.2-5-3M12 8c.8-2 2.6-3.2 5-3",
  finale: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 21h6M10 17h4v4h-4z",
  host: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6",
  island: "M12 21v-9M12 12c-2-3-6-3-8-1M12 12c2-3 6-3 8-1M12 12c-1-3-3-5-6-5M12 12c1-3 3-5 6-5M6 21h12",
  gamification: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  admin: "M10 21l1-12h2l1 12M9 9h6M10.5 6h3l-.5 3h-2zM12 3v3M5 5l3 1M19 5l-3 1M7 21h10",
  bigscreen: "M3 5h18v12H3zM8 21h8M12 17v4",
};
