// Made from design/ by pnpm gen. Change it there.
import type { Movement } from './domain/shapes.ts';
export const themes = {
  "light": {
    "background": "#E6E8ED",
    "pane": "#F4F5F8",
    "panel": "#FFFFFF",
    "composer": "#FFFFFF",
    "bubble": "#DDE1E8",
    "ink": "#15171C",
    "ink-quiet": "#535964",
    "ink-soft": "#30343C",
    "line": "#DADDE3",
    "fill": "#E9EBF0",
    "fill-strong": "#D5DAE2",
    "on-ink": "#FFFFFF",
    "paper": "#FFFFFF",
    "approval": "#FFF4F0",
    "bad": "#A3203C",
    "bad-fill": "#FDE8EC",
    "shadow": "0 1px 2px rgba(20,25,40,0.08)",
    "chosen": "#FFFFFF",
    "fill-hover": "#C8CED8",
    "line-strong": "#A9AFBA",
    "app-line": "rgba(15,18,25,.10)",
    "scrim": "rgba(40,45,60,.34)",
    "lift": "0 14px 36px rgba(20,25,40,.16)",
    "here": "#FFFFFF",
    "here-line": "#DADDE3",
    "raised": "#FFFFFF",
    "page": "#F4F5F8",
    "coral": "#FF6B4A",
    "coral-light": "#FF9A78",
    "coral-deep": "#C9432A",
    "coral-text": "#A62E15",
    "coral-wash": "#FFF0ED",
    "coral-tint": "#FFE4DE",
    "coral-strong": "#FFCDC1",
    "coral-edge": "#FFB5A5",
    "sky": "#4AA8FF",
    "sky-light": "#8CCBFF",
    "sky-deep": "#1F72C4",
    "sky-text": "#14609F",
    "sky-wash": "#EDF6FF",
    "sky-tint": "#DEEFFF",
    "sky-strong": "#C1E1FF",
    "sky-edge": "#A5D4FF",
    "mint": "#2ED3A0",
    "mint-light": "#7FF0CB",
    "mint-deep": "#14946E",
    "mint-text": "#0B6B4F",
    "mint-wash": "#EAFBF6",
    "mint-tint": "#D9F7EE",
    "mint-strong": "#B8F0DF",
    "mint-edge": "#97E9D0",
    "amber": "#FFB938",
    "amber-light": "#FFD987",
    "amber-deep": "#C98410",
    "amber-text": "#7D4E00",
    "amber-wash": "#FFF8EB",
    "amber-tint": "#FFF2DB",
    "amber-strong": "#FFE7BB",
    "amber-edge": "#FFDC9C",
    "pink": "#F472B6",
    "pink-light": "#FBB3D8",
    "pink-deep": "#B83E82",
    "pink-text": "#A02E6C",
    "pink-wash": "#FEF1F8",
    "pink-tint": "#FDE6F2",
    "pink-strong": "#FBCFE6",
    "pink-edge": "#FAB9DB",
    "violet": "#9B8CFF",
    "violet-light": "#C9C0FF",
    "violet-deep": "#6A58DB",
    "violet-text": "#5443C4",
    "violet-wash": "#F5F4FF",
    "violet-tint": "#EDEAFF",
    "violet-strong": "#DDD8FF",
    "violet-edge": "#CDC6FF",
    "own": "#8E95A3",
    "own-light": "#CDD1DA",
    "own-deep": "#565C68",
    "own-text": "#3F444E",
    "own-wash": "#F4F4F6",
    "own-tint": "#EBECEE",
    "own-strong": "#D9DBE0",
    "own-edge": "#C7CAD1",
    "white": "#FFFFFF",
    "on-coral": "#1F0B06",
    "on-hue": "#14161B",
    "terminal": "#0B0D11",
    "terminal-panel": "#14171D",
    "terminal-line": "#23272F",
    "terminal-ink": "#C6CCD8",
    "terminal-bright": "#F2F3F5",
    "terminal-quiet": "#9A9FA9",
    "terminal-good": "#7FF0CB",
    "person-1": "#565C68",
    "person-2": "#1F72C4",
    "person-3": "#6A58DB",
    "person-4": "#0F7F5D",
    "person-5": "#B83E82"
  },
  "dark": {
    "background": "#0C0D10",
    "pane": "#121317",
    "panel": "#191B20",
    "composer": "#1A1C21",
    "bubble": "#2B2E36",
    "ink": "#F2F3F5",
    "ink-quiet": "#9A9FA9",
    "ink-soft": "#D3D6DC",
    "line": "#2A2D35",
    "fill": "#202329",
    "fill-strong": "#2C2F37",
    "on-ink": "#111317",
    "paper": "#191B20",
    "approval": "#211A1A",
    "bad": "#FF8FA3",
    "bad-fill": "#35202A",
    "shadow": "0 1px 2px rgba(0,0,0,0.4)",
    "chosen": "#30333B",
    "fill-hover": "#373B45",
    "line-strong": "#4A4F5A",
    "app-line": "rgba(255,255,255,.14)",
    "scrim": "rgba(4,5,7,.66)",
    "lift": "0 14px 36px rgba(0,0,0,.5)",
    "here": "#2C2F37",
    "here-line": "#2C2F37",
    "raised": "#202329",
    "page": "#0C0D10",
    "coral": "#FF6B4A",
    "coral-light": "#FF9A78",
    "coral-deep": "#C9432A",
    "coral-text": "#FF9A78",
    "coral-wash": "#2E2122",
    "coral-tint": "#412825",
    "coral-strong": "#66352C",
    "coral-edge": "#8B4234",
    "sky": "#4AA8FF",
    "sky-light": "#8CCBFF",
    "sky-deep": "#1F72C4",
    "sky-text": "#8CCBFF",
    "sky-wash": "#1C2734",
    "sky-tint": "#203346",
    "sky-strong": "#284A6A",
    "sky-edge": "#31618E",
    "mint": "#2ED3A0",
    "mint-light": "#7FF0CB",
    "mint-deep": "#14946E",
    "mint-text": "#7FF0CB",
    "mint-wash": "#192C2A",
    "mint-tint": "#1B3A35",
    "mint-strong": "#1F584A",
    "mint-edge": "#23765F",
    "amber": "#FFB938",
    "amber-light": "#FFD987",
    "amber-deep": "#C98410",
    "amber-text": "#FFD987",
    "amber-wash": "#2E2920",
    "amber-tint": "#413622",
    "amber-strong": "#664F26",
    "amber-edge": "#8B692B",
    "pink": "#F472B6",
    "pink-light": "#FBB3D8",
    "pink-deep": "#B83E82",
    "pink-text": "#FBB3D8",
    "pink-wash": "#2D222C",
    "pink-tint": "#3F2939",
    "pink-strong": "#623751",
    "pink-edge": "#86466A",
    "violet": "#9B8CFF",
    "violet-light": "#C9C0FF",
    "violet-deep": "#6A58DB",
    "violet-text": "#C9C0FF",
    "violet-wash": "#242534",
    "violet-tint": "#2F2E46",
    "violet-strong": "#44406A",
    "violet-edge": "#59538E",
    "own": "#8E95A3",
    "own-light": "#CDD1DA",
    "own-deep": "#565C68",
    "own-text": "#CDD1DA",
    "own-wash": "#23252A",
    "own-tint": "#2C2F35",
    "own-strong": "#3F434B",
    "own-edge": "#535760",
    "white": "#FFFFFF",
    "on-coral": "#1F0B06",
    "on-hue": "#14161B",
    "terminal": "#0B0D11",
    "terminal-panel": "#14171D",
    "terminal-line": "#23272F",
    "terminal-ink": "#C6CCD8",
    "terminal-bright": "#F2F3F5",
    "terminal-quiet": "#9A9FA9",
    "terminal-good": "#7FF0CB",
    "person-1": "#565C68",
    "person-2": "#1F72C4",
    "person-3": "#6A58DB",
    "person-4": "#0F7F5D",
    "person-5": "#B83E82"
  }
} as const;
export const hues = {
  "coral": {
    "base": "#FF6B4A",
    "light": "#FF9A78",
    "dark": "#C9432A",
    "textOnLight": "#A62E15",
    "onDark": {
      "wash": "#2E2122",
      "tint": "#412825",
      "strong": "#66352C",
      "edge": "#8B4234"
    },
    "onLight": {
      "wash": "#FFF0ED",
      "tint": "#FFE4DE",
      "strong": "#FFCDC1",
      "edge": "#FFB5A5"
    }
  },
  "sky": {
    "base": "#4AA8FF",
    "light": "#8CCBFF",
    "dark": "#1F72C4",
    "textOnLight": "#14609F",
    "onDark": {
      "wash": "#1C2734",
      "tint": "#203346",
      "strong": "#284A6A",
      "edge": "#31618E"
    },
    "onLight": {
      "wash": "#EDF6FF",
      "tint": "#DEEFFF",
      "strong": "#C1E1FF",
      "edge": "#A5D4FF"
    }
  },
  "mint": {
    "base": "#2ED3A0",
    "light": "#7FF0CB",
    "dark": "#14946E",
    "textOnLight": "#0B6B4F",
    "onDark": {
      "wash": "#192C2A",
      "tint": "#1B3A35",
      "strong": "#1F584A",
      "edge": "#23765F"
    },
    "onLight": {
      "wash": "#EAFBF6",
      "tint": "#D9F7EE",
      "strong": "#B8F0DF",
      "edge": "#97E9D0"
    }
  },
  "amber": {
    "base": "#FFB938",
    "light": "#FFD987",
    "dark": "#C98410",
    "textOnLight": "#7D4E00",
    "onDark": {
      "wash": "#2E2920",
      "tint": "#413622",
      "strong": "#664F26",
      "edge": "#8B692B"
    },
    "onLight": {
      "wash": "#FFF8EB",
      "tint": "#FFF2DB",
      "strong": "#FFE7BB",
      "edge": "#FFDC9C"
    }
  },
  "pink": {
    "base": "#F472B6",
    "light": "#FBB3D8",
    "dark": "#B83E82",
    "textOnLight": "#A02E6C",
    "onDark": {
      "wash": "#2D222C",
      "tint": "#3F2939",
      "strong": "#623751",
      "edge": "#86466A"
    },
    "onLight": {
      "wash": "#FEF1F8",
      "tint": "#FDE6F2",
      "strong": "#FBCFE6",
      "edge": "#FAB9DB"
    }
  },
  "violet": {
    "base": "#9B8CFF",
    "light": "#C9C0FF",
    "dark": "#6A58DB",
    "textOnLight": "#5443C4",
    "onDark": {
      "wash": "#242534",
      "tint": "#2F2E46",
      "strong": "#44406A",
      "edge": "#59538E"
    },
    "onLight": {
      "wash": "#F5F4FF",
      "tint": "#EDEAFF",
      "strong": "#DDD8FF",
      "edge": "#CDC6FF"
    }
  },
  "own": {
    "base": "#8E95A3",
    "light": "#CDD1DA",
    "dark": "#565C68",
    "textOnLight": "#3F444E",
    "onDark": {
      "wash": "#23252A",
      "tint": "#2C2F35",
      "strong": "#3F434B",
      "edge": "#535760"
    },
    "onLight": {
      "wash": "#F4F4F6",
      "tint": "#EBECEE",
      "strong": "#D9DBE0",
      "edge": "#C7CAD1"
    }
  }
} as const;
export const sizes = {
  "control": {
    "web": 36,
    "webMain": 42,
    "phone": 44,
    "phoneMain": 50,
    "box": {
      "web": 48,
      "phone": 54
    }
  },
  "layout": {
    "leftBar": 232,
    "foldedBar": 64,
    "sidePanel": 320,
    "head": 68,
    "pagePadding": 22,
    "gap": 16,
    "phoneTabs": 50,
    "phoneSafeBottom": 34
  },
  "radius": {
    "mark": 4,
    "chip": 6,
    "button": 8,
    "tile": 10,
    "input": 10,
    "row": 8,
    "panel": 12,
    "part": 12,
    "composer": 12,
    "pane": 16,
    "sheet": 20
  },
  "lines": {
    "picked": 1.5
  },
  "widths": {
    "side": 1190,
    "narrow": 760
  },
  "type": {
    "site": {
      "size": 96,
      "weight": 700,
      "spacing": -0.048
    },
    "siteTitle": {
      "size": 64,
      "weight": 700,
      "spacing": -0.04
    },
    "welcome": {
      "size": 50,
      "weight": 600,
      "spacing": -0.032
    },
    "display": {
      "size": 40,
      "weight": 600,
      "spacing": -0.032
    },
    "h1": {
      "size": 28,
      "weight": 600,
      "spacing": -0.032
    },
    "h2": {
      "size": 20,
      "weight": 600,
      "spacing": -0.032
    },
    "h3": {
      "size": 18,
      "weight": 600,
      "spacing": -0.032
    },
    "lead": {
      "size": 16,
      "weight": 400,
      "spacing": 0
    },
    "row": {
      "size": 15,
      "weight": 500,
      "spacing": 0
    },
    "body": {
      "size": 15,
      "weight": 400,
      "spacing": 0
    },
    "ui": {
      "size": 14,
      "weight": 500,
      "spacing": 0
    },
    "small": {
      "size": 13,
      "weight": 400,
      "spacing": 0
    },
    "tiny": {
      "size": 12,
      "weight": 500,
      "spacing": 0
    }
  },
  "indic": {
    "lineHeight": 1.5,
    "letterSpacing": 0
  }
} as const;
export const fonts = {
  "sans": "Geist",
  "mono": "Geist Mono",
  "indic": "Noto Sans Devanagari"
} as const;
export const times = {
  "tap": 60,
  "leave": 90,
  "swap": 120,
  "press": 150,
  "page": 180,
  "panel": 220,
  "travel": 320
} as const;
export const curves = {
  "arrive": [
    0.2,
    0.8,
    0.2,
    1
  ],
  "leave": [
    0.4,
    0,
    1,
    1
  ],
  "move": [
    0.3,
    0,
    0.2,
    1
  ],
  "press": [
    0,
    0,
    0.58,
    1
  ],
  "sheet": [
    0.32,
    0.72,
    0,
    1
  ],
  "steady": [
    0,
    0,
    1,
    1
  ]
} as const;
const all = {
  "pageChange": {
    "id": "page-change",
    "on": "web",
    "length": 240,
    "tracks": [
      {
        "el": "old-page",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "new-page",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "new-page",
        "prop": "y",
        "from": 6,
        "to": 0,
        "at": 60,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "new-bar",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      }
    ]
  },
  "windowOpens": {
    "id": "window-opens",
    "on": "web",
    "length": 360,
    "tracks": [
      {
        "el": "window",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "window-was",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "old-page",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "new-bar",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "window",
        "prop": "left",
        "from": 680,
        "to": 560,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "top",
        "from": 60,
        "to": 12,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "w",
        "from": 366,
        "to": 864,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "h",
        "from": 324,
        "to": 876,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "corner",
        "from": 12,
        "to": 16,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "fill",
        "from": "$panel",
        "to": "$pane",
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 300,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "shared-picture",
        "prop": "x",
        "from": 57,
        "to": 0,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "y",
        "from": -345,
        "to": 0,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "sx",
        "from": 0.762,
        "to": 1,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "sy",
        "from": 0.932,
        "to": 1,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 360,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "new-page",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 80,
        "for": 180,
        "ease": "arrive"
      }
    ]
  },
  "taskCloses": {
    "id": "task-closes",
    "on": "web",
    "length": 270,
    "tracks": [
      {
        "el": "old-page",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "new-bar",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "shared-picture",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "left",
        "from": 560,
        "to": 680,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "top",
        "from": 12,
        "to": 60,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "w",
        "from": 864,
        "to": 366,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "h",
        "from": 876,
        "to": 324,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "corner",
        "from": 16,
        "to": 12,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "fill",
        "from": "$pane",
        "to": "$panel",
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 210,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "shared-picture",
        "prop": "x",
        "from": 0,
        "to": 57,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "y",
        "from": 0,
        "to": -345,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "sx",
        "from": 1,
        "to": 0.762,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "sy",
        "from": 1,
        "to": 0.932,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 260,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "new-page",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 100,
        "for": 150,
        "ease": "arrive"
      }
    ]
  },
  "panelOpens": {
    "id": "panel-opens",
    "on": "web",
    "length": 1150,
    "tracks": [
      {
        "el": "side",
        "prop": "w",
        "from": 0,
        "to": 336,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "side",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "side",
        "prop": "w",
        "from": 336,
        "to": 0,
        "at": 1000,
        "for": 150,
        "ease": "leave"
      },
      {
        "el": "side",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1060,
        "for": 90,
        "ease": "leave"
      }
    ]
  },
  "chatBeside": {
    "id": "chat-beside",
    "on": "web",
    "length": 1350,
    "tracks": [
      {
        "el": "chat",
        "prop": "x",
        "from": 424,
        "to": 0,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "chat",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "word*",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 260,
        "for": 120,
        "ease": "arrive",
        "each": 16
      },
      {
        "el": "chat",
        "prop": "x",
        "from": 0,
        "to": 424,
        "at": 1200,
        "for": 150,
        "ease": "leave"
      },
      {
        "el": "chat",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1260,
        "for": 90,
        "ease": "leave"
      }
    ]
  },
  "barFolds": {
    "id": "bar-folds",
    "on": "web",
    "length": 260,
    "tracks": [
      {
        "el": "open-bar",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "folded-bar",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "bar",
        "prop": "w",
        "from": 232,
        "to": 64,
        "at": 40,
        "for": 220,
        "ease": "move"
      }
    ]
  },
  "liveForms": {
    "id": "live-forms",
    "on": "web",
    "length": 970,
    "tracks": [
      {
        "el": "title",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "title",
        "prop": "y",
        "from": 8,
        "to": 0,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "part*",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 80,
        "for": 180,
        "ease": "arrive",
        "each": 40
      },
      {
        "el": "part*",
        "prop": "y",
        "from": 10,
        "to": 0,
        "at": 80,
        "for": 220,
        "ease": "arrive",
        "each": 40
      },
      {
        "el": "box",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "late-real",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 820,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "late-wait",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 820,
        "for": 150,
        "ease": "press"
      }
    ]
  },
  "liveChanges": {
    "id": "live-changes",
    "on": "web",
    "length": 1400,
    "tracks": [
      {
        "el": "new*",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 180,
        "ease": "arrive",
        "each": 30
      },
      {
        "el": "tint",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "tint",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 900,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "said-why",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 180,
        "ease": "arrive"
      }
    ]
  },
  "searchOpens": {
    "id": "search-opens",
    "on": "web",
    "length": 1020,
    "tracks": [
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "window",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "y",
        "from": -6,
        "to": 0,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 900,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 900,
        "for": 90,
        "ease": "leave"
      }
    ]
  },
  "themeChanges": {
    "id": "theme-changes",
    "on": "web",
    "length": 180,
    "tracks": [
      {
        "el": "next",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 180,
        "ease": "move"
      }
    ]
  },
  "siteOpens": {
    "id": "site-opens",
    "on": "web",
    "length": 880,
    "tracks": [
      {
        "el": "app",
        "prop": "y",
        "from": 60,
        "to": 0,
        "at": 0,
        "for": 420,
        "ease": "arrive"
      },
      {
        "el": "app",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "helper*",
        "prop": "y",
        "from": 90,
        "to": 0,
        "at": 320,
        "for": 320,
        "ease": "arrive",
        "each": 80
      },
      {
        "el": "helper*",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 320,
        "for": 60,
        "ease": "arrive",
        "each": 80
      }
    ]
  },
  "phonePush": {
    "id": "phone-push",
    "on": "phone",
    "length": 400,
    "tracks": [
      {
        "el": "old-page",
        "prop": "x",
        "from": 0,
        "to": -98,
        "at": 0,
        "for": 400,
        "ease": "sheet"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0,
        "to": 0.3,
        "at": 0,
        "for": 400,
        "ease": "sheet"
      },
      {
        "el": "new-page",
        "prop": "x",
        "from": 390,
        "to": 0,
        "at": 0,
        "for": 400,
        "ease": "sheet"
      }
    ]
  },
  "phoneSwipeBack": {
    "id": "phone-swipe-back",
    "on": "phone",
    "length": 720,
    "finger": {
      "moves": "new-page",
      "way": "x",
      "follows": 1,
      "leavesPast": 0.33,
      "leavesAt": 500
    },
    "tracks": [
      {
        "el": "new-page",
        "prop": "x",
        "from": 0,
        "to": 206,
        "at": 0,
        "for": 500,
        "ease": "steady"
      },
      {
        "el": "new-page",
        "prop": "x",
        "from": 206,
        "to": 390,
        "at": 500,
        "for": 220,
        "ease": "sheet"
      },
      {
        "el": "old-page",
        "prop": "x",
        "from": -98,
        "to": -46,
        "at": 0,
        "for": 500,
        "ease": "steady"
      },
      {
        "el": "old-page",
        "prop": "x",
        "from": -46,
        "to": 0,
        "at": 500,
        "for": 220,
        "ease": "sheet"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0.3,
        "to": 0.14,
        "at": 0,
        "for": 500,
        "ease": "steady"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0.14,
        "to": 0,
        "at": 500,
        "for": 220,
        "ease": "sheet"
      }
    ]
  },
  "phoneTabs": {
    "id": "phone-tabs",
    "on": "phone",
    "length": 120,
    "tracks": [
      {
        "el": "new-page",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "arrive"
      }
    ]
  },
  "phoneSheet": {
    "id": "phone-sheet",
    "on": "phone",
    "length": 1540,
    "finger": {
      "moves": "sheet",
      "way": "y",
      "follows": 1,
      "leavesPast": 0.33,
      "leavesAt": 500,
      "against": 0.2
    },
    "tracks": [
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 220,
        "ease": "press"
      },
      {
        "el": "sheet",
        "prop": "y",
        "from": 440,
        "to": 0,
        "at": 0,
        "for": 320,
        "ease": "sheet"
      },
      {
        "el": "sheet",
        "prop": "y",
        "from": 0,
        "to": 200,
        "at": 900,
        "for": 420,
        "ease": "steady"
      },
      {
        "el": "sheet",
        "prop": "y",
        "from": 200,
        "to": 440,
        "at": 1320,
        "for": 220,
        "ease": "sheet"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 1,
        "to": 0.5,
        "at": 900,
        "for": 420,
        "ease": "steady"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0.5,
        "to": 0,
        "at": 1320,
        "for": 220,
        "ease": "sheet"
      }
    ]
  },
  "phoneWindowOpens": {
    "id": "phone-window-opens",
    "on": "phone",
    "length": 360,
    "tracks": [
      {
        "el": "window",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "window-was",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "old-page",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "new-page",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 80,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "left",
        "from": 16,
        "to": 16,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "top",
        "from": 368,
        "to": 106,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "w",
        "from": 270,
        "to": 358,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "h",
        "from": 194,
        "to": 296,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 300,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "shared-picture",
        "prop": "x",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "y",
        "from": 274,
        "to": 0,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "sx",
        "from": 0.732,
        "to": 1,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "sy",
        "from": 0.432,
        "to": 1,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "shared-picture",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 360,
        "for": 0,
        "ease": "steady"
      }
    ]
  },
  "messageGoes": {
    "id": "message-goes",
    "on": "both",
    "length": 600,
    "tracks": [
      {
        "el": "send",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": -60,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "send",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "typed",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "hint",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 120,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "said",
        "prop": "y",
        "from": 74,
        "to": 0,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "said",
        "prop": "x",
        "from": -90,
        "to": 0,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "said",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "working",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 180,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "arrow",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 40,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "arrow",
        "prop": "scale",
        "from": 1,
        "to": 0.6,
        "at": 40,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "stop",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 90,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "stop",
        "prop": "scale",
        "from": 0.6,
        "to": 1,
        "at": 90,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 0.997,
        "at": 420,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 0.634,
        "at": 420,
        "for": 180,
        "ease": "move"
      }
    ]
  },
  "answerComes": {
    "id": "answer-comes",
    "on": "both",
    "length": 1270,
    "tracks": [
      {
        "el": "did",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "tick",
        "prop": "scale",
        "from": 0.4,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "word*",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 120,
        "for": 120,
        "ease": "arrive",
        "each": 30
      },
      {
        "el": "next",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1120,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "arrow",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": -100,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "arrow",
        "prop": "scale",
        "from": 1,
        "to": 0.6,
        "at": -100,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "stop",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": -50,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "stop",
        "prop": "scale",
        "from": 0.6,
        "to": 1,
        "at": -50,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "stop",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1080,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "arrow",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1130,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "arrow",
        "prop": "scale",
        "from": 0.6,
        "to": 1,
        "at": 1130,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 0.906,
        "at": 0,
        "for": 150,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 0.906,
        "at": 0,
        "for": 150,
        "ease": "move"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 700,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 780,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 700,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 780,
        "for": 90,
        "ease": "press"
      }
    ]
  },
  "workingLine": {
    "id": "working-line",
    "on": "both",
    "length": 6000,
    "loop": 6000,
    "tracks": [
      {
        "el": "line0",
        "prop": "opacity",
        "from": 1,
        "to": 1,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "line1",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "line2",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "line0",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 2100,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "line1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 2170,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "line1",
        "prop": "y",
        "from": 4,
        "to": 0,
        "at": 2170,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "line1",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 4100,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "line2",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 4170,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "line2",
        "prop": "y",
        "from": 4,
        "to": 0,
        "at": 4170,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "line2",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 5900,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "line0",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 5920,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 1.5,
        "at": 300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 0.938,
        "at": 300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 1.5,
        "to": -1.5,
        "at": 1300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0.938,
        "to": 0.938,
        "at": 1300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 2050,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 2130,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 2050,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 2130,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": -1.5,
        "to": 0,
        "at": 2300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0.938,
        "to": 1.5,
        "at": 2300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 1.5,
        "at": 3600,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 1.5,
        "to": 0,
        "at": 3600,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 4050,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 4130,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 4050,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 4130,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 1.5,
        "to": 0,
        "at": 5400,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 0,
        "at": 5400,
        "for": 220,
        "ease": "move"
      }
    ]
  },
  "yesCardComes": {
    "id": "yes-card-comes",
    "on": "both",
    "length": 690,
    "tracks": [
      {
        "el": "card",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "card",
        "prop": "y",
        "from": 12,
        "to": 0,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 0,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 1.725,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 0,
        "at": 300,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 1.725,
        "to": 0,
        "at": 300,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 520,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 600,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 520,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 600,
        "for": 90,
        "ease": "press"
      }
    ]
  },
  "yesPressed": {
    "id": "yes-pressed",
    "on": "both",
    "length": 1160,
    "tracks": [
      {
        "el": "yes",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": -60,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "yes",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "label",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 30,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "sending",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "ring",
        "prop": "turn",
        "from": 0,
        "to": 540,
        "at": 0,
        "for": 1000,
        "ease": "steady"
      },
      {
        "el": "other*",
        "prop": "opacity",
        "from": 1,
        "to": 0.35,
        "at": 40,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "all",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 760,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "card",
        "prop": "h",
        "from": 386,
        "to": 58,
        "at": 780,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "card",
        "prop": "fill",
        "from": "$approval",
        "to": "$panel",
        "at": 780,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "card",
        "prop": "line",
        "from": "$coral-edge",
        "to": "$line",
        "at": 780,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "done",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 900,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "tick",
        "prop": "scale",
        "from": 0.3,
        "to": 1,
        "at": 940,
        "for": 220,
        "ease": "arrive"
      }
    ]
  },
  "yesRefused": {
    "id": "yes-refused",
    "on": "both",
    "length": 310,
    "tracks": [
      {
        "el": "no",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": -60,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "no",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "all",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 30,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "card",
        "prop": "h",
        "from": 386,
        "to": 58,
        "at": 40,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "card",
        "prop": "fill",
        "from": "$approval",
        "to": "$panel",
        "at": 40,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "card",
        "prop": "line",
        "from": "$coral-edge",
        "to": "$line",
        "at": 40,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "done",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 160,
        "for": 150,
        "ease": "arrive"
      }
    ]
  },
  "holdToTalk": {
    "id": "hold-to-talk",
    "on": "phone",
    "length": 2400,
    "loop": 2400,
    "finger": {
      "moves": "row",
      "way": "x",
      "follows": 0.5,
      "leavesPast": 0.33,
      "leavesAt": 500
    },
    "tracks": [
      {
        "el": "bar0",
        "prop": "sy",
        "from": 0.15,
        "to": 0.5,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar0",
        "prop": "sy",
        "from": 0.5,
        "to": 0.23,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar0",
        "prop": "sy",
        "from": 0.23,
        "to": 0.45,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar0",
        "prop": "sy",
        "from": 0.45,
        "to": 0.15,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar0",
        "prop": "sy",
        "from": 0.15,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar1",
        "prop": "sy",
        "from": 0.25,
        "to": 0.87,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar1",
        "prop": "sy",
        "from": 0.87,
        "to": 0.26,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar1",
        "prop": "sy",
        "from": 0.26,
        "to": 0.86,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar1",
        "prop": "sy",
        "from": 0.86,
        "to": 0.27,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar1",
        "prop": "sy",
        "from": 0.27,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar2",
        "prop": "sy",
        "from": 0.19,
        "to": 1,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar2",
        "prop": "sy",
        "from": 1,
        "to": 0.3,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar2",
        "prop": "sy",
        "from": 0.3,
        "to": 0.78,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar2",
        "prop": "sy",
        "from": 0.78,
        "to": 0.29,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar2",
        "prop": "sy",
        "from": 0.29,
        "to": 0.19,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar3",
        "prop": "sy",
        "from": 0.21,
        "to": 0.79,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar3",
        "prop": "sy",
        "from": 0.79,
        "to": 0.33,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar3",
        "prop": "sy",
        "from": 0.33,
        "to": 0.6,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar3",
        "prop": "sy",
        "from": 0.6,
        "to": 0.18,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar3",
        "prop": "sy",
        "from": 0.18,
        "to": 0.21,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar4",
        "prop": "sy",
        "from": 0.24,
        "to": 0.61,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar4",
        "prop": "sy",
        "from": 0.61,
        "to": 0.36,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar4",
        "prop": "sy",
        "from": 0.36,
        "to": 0.9,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar4",
        "prop": "sy",
        "from": 0.9,
        "to": 0.26,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar4",
        "prop": "sy",
        "from": 0.26,
        "to": 0.24,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar5",
        "prop": "sy",
        "from": 0.15,
        "to": 0.94,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar5",
        "prop": "sy",
        "from": 0.94,
        "to": 0.39,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar5",
        "prop": "sy",
        "from": 0.39,
        "to": 0.66,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar5",
        "prop": "sy",
        "from": 0.66,
        "to": 0.3,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar5",
        "prop": "sy",
        "from": 0.3,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar6",
        "prop": "sy",
        "from": 0.25,
        "to": 0.97,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar6",
        "prop": "sy",
        "from": 0.97,
        "to": 0.41,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar6",
        "prop": "sy",
        "from": 0.41,
        "to": 0.73,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar6",
        "prop": "sy",
        "from": 0.73,
        "to": 0.21,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar6",
        "prop": "sy",
        "from": 0.21,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar7",
        "prop": "sy",
        "from": 0.16,
        "to": 0.69,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar7",
        "prop": "sy",
        "from": 0.69,
        "to": 0.43,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar7",
        "prop": "sy",
        "from": 0.43,
        "to": 0.89,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar7",
        "prop": "sy",
        "from": 0.89,
        "to": 0.23,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar7",
        "prop": "sy",
        "from": 0.23,
        "to": 0.16,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar8",
        "prop": "sy",
        "from": 0.23,
        "to": 0.72,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar8",
        "prop": "sy",
        "from": 0.72,
        "to": 0.44,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar8",
        "prop": "sy",
        "from": 0.44,
        "to": 0.52,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar8",
        "prop": "sy",
        "from": 0.52,
        "to": 0.3,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar8",
        "prop": "sy",
        "from": 0.3,
        "to": 0.23,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar9",
        "prop": "sy",
        "from": 0.22,
        "to": 0.98,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar9",
        "prop": "sy",
        "from": 0.98,
        "to": 0.45,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar9",
        "prop": "sy",
        "from": 0.45,
        "to": 0.83,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar9",
        "prop": "sy",
        "from": 0.83,
        "to": 0.23,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar9",
        "prop": "sy",
        "from": 0.23,
        "to": 0.22,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar10",
        "prop": "sy",
        "from": 0.18,
        "to": 0.92,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar10",
        "prop": "sy",
        "from": 0.92,
        "to": 0.45,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar10",
        "prop": "sy",
        "from": 0.45,
        "to": 0.82,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar10",
        "prop": "sy",
        "from": 0.82,
        "to": 0.21,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar10",
        "prop": "sy",
        "from": 0.21,
        "to": 0.18,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar11",
        "prop": "sy",
        "from": 0.25,
        "to": 0.58,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar11",
        "prop": "sy",
        "from": 0.58,
        "to": 0.45,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar11",
        "prop": "sy",
        "from": 0.45,
        "to": 0.53,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar11",
        "prop": "sy",
        "from": 0.53,
        "to": 0.3,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar11",
        "prop": "sy",
        "from": 0.3,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar12",
        "prop": "sy",
        "from": 0.15,
        "to": 0.81,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar12",
        "prop": "sy",
        "from": 0.81,
        "to": 0.44,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar12",
        "prop": "sy",
        "from": 0.44,
        "to": 0.89,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar12",
        "prop": "sy",
        "from": 0.89,
        "to": 0.25,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar12",
        "prop": "sy",
        "from": 0.25,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar13",
        "prop": "sy",
        "from": 0.24,
        "to": 1,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar13",
        "prop": "sy",
        "from": 1,
        "to": 0.42,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar13",
        "prop": "sy",
        "from": 0.42,
        "to": 0.72,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar13",
        "prop": "sy",
        "from": 0.72,
        "to": 0.18,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar13",
        "prop": "sy",
        "from": 0.18,
        "to": 0.24,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar14",
        "prop": "sy",
        "from": 0.2,
        "to": 0.85,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar14",
        "prop": "sy",
        "from": 0.85,
        "to": 0.4,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar14",
        "prop": "sy",
        "from": 0.4,
        "to": 0.67,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar14",
        "prop": "sy",
        "from": 0.67,
        "to": 0.29,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar14",
        "prop": "sy",
        "from": 0.29,
        "to": 0.2,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar15",
        "prop": "sy",
        "from": 0.2,
        "to": 0.53,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar15",
        "prop": "sy",
        "from": 0.53,
        "to": 0.38,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar15",
        "prop": "sy",
        "from": 0.38,
        "to": 0.9,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar15",
        "prop": "sy",
        "from": 0.9,
        "to": 0.27,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar15",
        "prop": "sy",
        "from": 0.27,
        "to": 0.2,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar16",
        "prop": "sy",
        "from": 0.24,
        "to": 0.89,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar16",
        "prop": "sy",
        "from": 0.89,
        "to": 0.35,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar16",
        "prop": "sy",
        "from": 0.35,
        "to": 0.59,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar16",
        "prop": "sy",
        "from": 0.59,
        "to": 0.15,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar16",
        "prop": "sy",
        "from": 0.15,
        "to": 0.24,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar17",
        "prop": "sy",
        "from": 0.15,
        "to": 0.99,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar17",
        "prop": "sy",
        "from": 0.99,
        "to": 0.32,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar17",
        "prop": "sy",
        "from": 0.32,
        "to": 0.79,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar17",
        "prop": "sy",
        "from": 0.79,
        "to": 0.28,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar17",
        "prop": "sy",
        "from": 0.28,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar18",
        "prop": "sy",
        "from": 0.25,
        "to": 0.77,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar18",
        "prop": "sy",
        "from": 0.77,
        "to": 0.29,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar18",
        "prop": "sy",
        "from": 0.29,
        "to": 0.86,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar18",
        "prop": "sy",
        "from": 0.86,
        "to": 0.29,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar18",
        "prop": "sy",
        "from": 0.29,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar19",
        "prop": "sy",
        "from": 0.18,
        "to": 0.64,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar19",
        "prop": "sy",
        "from": 0.64,
        "to": 0.25,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar19",
        "prop": "sy",
        "from": 0.25,
        "to": 0.46,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar19",
        "prop": "sy",
        "from": 0.46,
        "to": 0.18,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar19",
        "prop": "sy",
        "from": 0.18,
        "to": 0.18,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar20",
        "prop": "sy",
        "from": 0.22,
        "to": 0.95,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar20",
        "prop": "sy",
        "from": 0.95,
        "to": 0.23,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar20",
        "prop": "sy",
        "from": 0.23,
        "to": 0.87,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar20",
        "prop": "sy",
        "from": 0.87,
        "to": 0.26,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar20",
        "prop": "sy",
        "from": 0.26,
        "to": 0.22,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar21",
        "prop": "sy",
        "from": 0.23,
        "to": 0.96,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar21",
        "prop": "sy",
        "from": 0.96,
        "to": 0.27,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar21",
        "prop": "sy",
        "from": 0.27,
        "to": 0.77,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar21",
        "prop": "sy",
        "from": 0.77,
        "to": 0.3,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar21",
        "prop": "sy",
        "from": 0.3,
        "to": 0.23,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar22",
        "prop": "sy",
        "from": 0.16,
        "to": 0.66,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar22",
        "prop": "sy",
        "from": 0.66,
        "to": 0.3,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar22",
        "prop": "sy",
        "from": 0.3,
        "to": 0.61,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar22",
        "prop": "sy",
        "from": 0.61,
        "to": 0.2,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar22",
        "prop": "sy",
        "from": 0.2,
        "to": 0.16,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar23",
        "prop": "sy",
        "from": 0.25,
        "to": 0.74,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar23",
        "prop": "sy",
        "from": 0.74,
        "to": 0.33,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar23",
        "prop": "sy",
        "from": 0.33,
        "to": 0.9,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar23",
        "prop": "sy",
        "from": 0.9,
        "to": 0.24,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar23",
        "prop": "sy",
        "from": 0.24,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar24",
        "prop": "sy",
        "from": 0.15,
        "to": 0.99,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar24",
        "prop": "sy",
        "from": 0.99,
        "to": 0.36,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar24",
        "prop": "sy",
        "from": 0.36,
        "to": 0.65,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar24",
        "prop": "sy",
        "from": 0.65,
        "to": 0.3,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar24",
        "prop": "sy",
        "from": 0.3,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar25",
        "prop": "sy",
        "from": 0.24,
        "to": 0.91,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar25",
        "prop": "sy",
        "from": 0.91,
        "to": 0.39,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar25",
        "prop": "sy",
        "from": 0.39,
        "to": 0.73,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar25",
        "prop": "sy",
        "from": 0.73,
        "to": 0.23,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar25",
        "prop": "sy",
        "from": 0.23,
        "to": 0.24,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar26",
        "prop": "sy",
        "from": 0.21,
        "to": 0.55,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar26",
        "prop": "sy",
        "from": 0.55,
        "to": 0.41,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar26",
        "prop": "sy",
        "from": 0.41,
        "to": 0.88,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar26",
        "prop": "sy",
        "from": 0.88,
        "to": 0.21,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar26",
        "prop": "sy",
        "from": 0.21,
        "to": 0.21,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar27",
        "prop": "sy",
        "from": 0.19,
        "to": 0.83,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar27",
        "prop": "sy",
        "from": 0.83,
        "to": 0.43,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar27",
        "prop": "sy",
        "from": 0.43,
        "to": 0.51,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar27",
        "prop": "sy",
        "from": 0.51,
        "to": 0.3,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar27",
        "prop": "sy",
        "from": 0.3,
        "to": 0.19,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar28",
        "prop": "sy",
        "from": 0.25,
        "to": 1,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar28",
        "prop": "sy",
        "from": 1,
        "to": 0.44,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar28",
        "prop": "sy",
        "from": 0.44,
        "to": 0.83,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar28",
        "prop": "sy",
        "from": 0.83,
        "to": 0.25,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar28",
        "prop": "sy",
        "from": 0.25,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar29",
        "prop": "sy",
        "from": 0.15,
        "to": 0.83,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar29",
        "prop": "sy",
        "from": 0.83,
        "to": 0.45,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar29",
        "prop": "sy",
        "from": 0.45,
        "to": 0.82,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar29",
        "prop": "sy",
        "from": 0.82,
        "to": 0.19,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar29",
        "prop": "sy",
        "from": 0.19,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar30",
        "prop": "sy",
        "from": 0.25,
        "to": 0.56,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar30",
        "prop": "sy",
        "from": 0.56,
        "to": 0.45,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar30",
        "prop": "sy",
        "from": 0.45,
        "to": 0.54,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar30",
        "prop": "sy",
        "from": 0.54,
        "to": 0.29,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar30",
        "prop": "sy",
        "from": 0.29,
        "to": 0.25,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar31",
        "prop": "sy",
        "from": 0.19,
        "to": 0.91,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar31",
        "prop": "sy",
        "from": 0.91,
        "to": 0.45,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar31",
        "prop": "sy",
        "from": 0.45,
        "to": 0.89,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar31",
        "prop": "sy",
        "from": 0.89,
        "to": 0.27,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar31",
        "prop": "sy",
        "from": 0.27,
        "to": 0.19,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar32",
        "prop": "sy",
        "from": 0.21,
        "to": 0.99,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar32",
        "prop": "sy",
        "from": 0.99,
        "to": 0.44,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar32",
        "prop": "sy",
        "from": 0.44,
        "to": 0.72,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar32",
        "prop": "sy",
        "from": 0.72,
        "to": 0.16,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar32",
        "prop": "sy",
        "from": 0.16,
        "to": 0.21,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar33",
        "prop": "sy",
        "from": 0.24,
        "to": 0.74,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar33",
        "prop": "sy",
        "from": 0.74,
        "to": 0.42,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar33",
        "prop": "sy",
        "from": 0.42,
        "to": 0.68,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar33",
        "prop": "sy",
        "from": 0.68,
        "to": 0.28,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar33",
        "prop": "sy",
        "from": 0.28,
        "to": 0.24,
        "at": 1920,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar34",
        "prop": "sy",
        "from": 0.15,
        "to": 0.67,
        "at": 0,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar34",
        "prop": "sy",
        "from": 0.67,
        "to": 0.4,
        "at": 480,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar34",
        "prop": "sy",
        "from": 0.4,
        "to": 0.9,
        "at": 960,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar34",
        "prop": "sy",
        "from": 0.9,
        "to": 0.29,
        "at": 1440,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "bar34",
        "prop": "sy",
        "from": 0.29,
        "to": 0.15,
        "at": 1920,
        "for": 480,
        "ease": "move"
      }
    ]
  },
  "windowUpdates": {
    "id": "window-updates",
    "on": "both",
    "length": 730,
    "tracks": [
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": -0.297,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 1.366,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": -0.297,
        "to": 0.713,
        "at": 60,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 1.366,
        "to": 1.366,
        "at": 60,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "line-was",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 60,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "line-now",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 120,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "looked",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 60,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "looking",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 100,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "step",
        "prop": "sx",
        "from": 0,
        "to": 1,
        "at": 120,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "cost",
        "prop": "text",
        "from": 0.31,
        "to": 0.33,
        "at": 120,
        "for": 320,
        "ease": "steady",
        "as": "$#",
        "digits": 2
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 560,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 640,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 560,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 640,
        "for": 90,
        "ease": "press"
      }
    ]
  },
  "deckChanges": {
    "id": "deck-changes",
    "on": "both",
    "length": 1240,
    "tracks": [
      {
        "el": "done",
        "prop": "x",
        "from": 20,
        "to": 20,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "done",
        "prop": "y",
        "from": 20,
        "to": 20,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "one",
        "prop": "y",
        "from": 20,
        "to": 20,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "check",
        "prop": "scale",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "done",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 900,
        "for": 150,
        "ease": "leave"
      },
      {
        "el": "done",
        "prop": "scale",
        "from": 1,
        "to": 0.94,
        "at": 900,
        "for": 150,
        "ease": "leave"
      },
      {
        "el": "one",
        "prop": "x",
        "from": 370,
        "to": 20,
        "at": 1020,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "two",
        "prop": "x",
        "from": 20,
        "to": 370,
        "at": 1020,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "two",
        "prop": "y",
        "from": 232,
        "to": 20,
        "at": 1020,
        "for": 220,
        "ease": "move"
      }
    ]
  },
  "faces": {
    "id": "faces",
    "on": "both",
    "length": 6000,
    "loop": 6000,
    "tracks": [
      {
        "el": "a-eyes",
        "prop": "x",
        "from": 0,
        "to": -2.613,
        "at": 0,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "y",
        "from": 0,
        "to": 2.375,
        "at": 0,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "x",
        "from": -2.613,
        "to": 2.613,
        "at": 1500,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "y",
        "from": 2.375,
        "to": 2.375,
        "at": 1500,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "x",
        "from": 2.613,
        "to": 0,
        "at": 2500,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "y",
        "from": 2.375,
        "to": 2.85,
        "at": 2500,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "x",
        "from": 0,
        "to": 0,
        "at": 5600,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "a-eyes",
        "prop": "y",
        "from": 2.85,
        "to": 0,
        "at": 5600,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "a-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 3300,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "a-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 3380,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "a-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 3300,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "a-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 3380,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "b-eyes",
        "prop": "x",
        "from": 0,
        "to": 0,
        "at": 400,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "b-eyes",
        "prop": "y",
        "from": 0,
        "to": -2.613,
        "at": 400,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "b-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 2200,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "b-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 2280,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "b-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 2200,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "b-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 2280,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "b-eyes",
        "prop": "x",
        "from": 0,
        "to": 0,
        "at": 5300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "b-eyes",
        "prop": "y",
        "from": -2.613,
        "to": 0,
        "at": 5300,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "c-eyes",
        "prop": "x",
        "from": 0,
        "to": 2.85,
        "at": 900,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "c-eyes",
        "prop": "y",
        "from": 0,
        "to": -0.712,
        "at": 900,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "c-eyes",
        "prop": "x",
        "from": 2.85,
        "to": 0,
        "at": 4800,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "c-eyes",
        "prop": "y",
        "from": -0.712,
        "to": 0,
        "at": 4800,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "c-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 4100,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "c-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 4180,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "c-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 4100,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "c-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 4180,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "e-open",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 1600,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "e-open",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 1680,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "e-eyes",
        "prop": "sy",
        "from": 1,
        "to": 0.08,
        "at": 1600,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "e-eyes",
        "prop": "sy",
        "from": 0.08,
        "to": 1,
        "at": 1680,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "fig-d",
        "prop": "opacity",
        "from": 1,
        "to": 1,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "fig-e",
        "prop": "y",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 0,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 1.425,
        "at": -10,
        "for": 0,
        "ease": "move"
      }
    ]
  },
  "helperCursor": {
    "id": "helper-cursor",
    "on": "both",
    "length": 1420,
    "tracks": [
      {
        "el": "cursor",
        "prop": "x",
        "from": 70,
        "to": 304,
        "at": 40,
        "for": 400,
        "ease": "move"
      },
      {
        "el": "cursor",
        "prop": "y",
        "from": 60,
        "to": 228,
        "at": 40,
        "for": 400,
        "ease": "move"
      },
      {
        "el": "cursor",
        "prop": "scale",
        "from": 1,
        "to": 0.9,
        "at": 450,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "cursor",
        "prop": "scale",
        "from": 0.9,
        "to": 1,
        "at": 530,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "ring",
        "prop": "scale",
        "from": 0.3,
        "to": 1.15,
        "at": 500,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "ring",
        "prop": "opacity",
        "from": 0,
        "to": 0.9,
        "at": 490,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "ring",
        "prop": "opacity",
        "from": 0.9,
        "to": 0,
        "at": 520,
        "for": 320,
        "ease": "press"
      },
      {
        "el": "picked",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 560,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "cursor",
        "prop": "x",
        "from": 304,
        "to": 470,
        "at": 1100,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "cursor",
        "prop": "y",
        "from": 228,
        "to": 90,
        "at": 1100,
        "for": 320,
        "ease": "move"
      }
    ]
  },
  "takeControl": {
    "id": "take-control",
    "on": "both",
    "length": 1710,
    "tracks": [
      {
        "el": "take",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": -60,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "take",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": 0.5,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 1.1,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 20,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "f-open",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 20,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "f-shut",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 20,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "cursor",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 20,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "scout",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 80,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "you",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 150,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "take",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 80,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "back",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 150,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "frame",
        "prop": "line",
        "from": "$line",
        "to": "$ink",
        "at": 100,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "back",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": 1340,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "back",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 1400,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "you",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1420,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "back",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1420,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "frame",
        "prop": "line",
        "from": "$ink",
        "to": "$line",
        "at": 1420,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "scout",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1500,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "take",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1500,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "cursor",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1560,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "f-shut",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1640,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "f-open",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1640,
        "for": 60,
        "ease": "steady"
      },
      {
        "el": "f-eyes",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1640,
        "for": 60,
        "ease": "steady"
      }
    ]
  },
  "codeComes": {
    "id": "code-comes",
    "on": "both",
    "length": 1280,
    "tracks": [
      {
        "el": "f-eyes",
        "prop": "x",
        "from": 0,
        "to": -1.187,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0,
        "to": 0.891,
        "at": -10,
        "for": 0,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "x",
        "from": -1.187,
        "to": 1.069,
        "at": 60,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "f-eyes",
        "prop": "y",
        "from": 0.891,
        "to": 1.306,
        "at": 60,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "code*",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 90,
        "ease": "arrive",
        "each": 60
      },
      {
        "el": "line-was",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 560,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "line-now",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 620,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "count",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 560,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "count",
        "prop": "text",
        "from": 0,
        "to": 42,
        "at": 580,
        "for": 520,
        "ease": "steady",
        "as": "# of 42 pass"
      },
      {
        "el": "tick",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1100,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tick",
        "prop": "scale",
        "from": 0.3,
        "to": 1,
        "at": 1100,
        "for": 180,
        "ease": "arrive"
      }
    ]
  },
  "chartDraws": {
    "id": "chart-draws",
    "on": "both",
    "length": 630,
    "tracks": [
      {
        "el": "bar*",
        "prop": "sy",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 320,
        "ease": "arrive",
        "each": 24
      },
      {
        "el": "sum",
        "prop": "text",
        "from": 0,
        "to": 12.4,
        "at": 0,
        "for": 560,
        "ease": "arrive",
        "as": "₹#L",
        "digits": 1
      },
      {
        "el": "up",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 480,
        "for": 150,
        "ease": "arrive"
      }
    ]
  },
  "cellsFill": {
    "id": "cells-fill",
    "on": "both",
    "length": 2330,
    "tracks": [
      {
        "el": "cell0",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 30,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint0",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 30,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint0",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1030,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "frame",
        "prop": "y",
        "from": 0,
        "to": 44,
        "at": 100,
        "for": 120,
        "ease": "move"
      },
      {
        "el": "cell1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 230,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 230,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint1",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1230,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "frame",
        "prop": "y",
        "from": 44,
        "to": 88,
        "at": 300,
        "for": 120,
        "ease": "move"
      },
      {
        "el": "cell2",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 430,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint2",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 430,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint2",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1430,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "frame",
        "prop": "y",
        "from": 88,
        "to": 132,
        "at": 500,
        "for": 120,
        "ease": "move"
      },
      {
        "el": "cell3",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 630,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint3",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 630,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint3",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1630,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "frame",
        "prop": "y",
        "from": 132,
        "to": 176,
        "at": 700,
        "for": 120,
        "ease": "move"
      },
      {
        "el": "cell4",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 830,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint4",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 830,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tint4",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1830,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "frame",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1400,
        "for": 150,
        "ease": "leave"
      }
    ]
  },
  "wordsChange": {
    "id": "words-change",
    "on": "both",
    "length": 2000,
    "tracks": [
      {
        "el": "was",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 60,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "tint",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 120,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "now",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 180,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "rest",
        "prop": "y",
        "from": 0,
        "to": -52,
        "at": 200,
        "for": 220,
        "ease": "move"
      },
      {
        "el": "cursor",
        "prop": "x",
        "from": 0,
        "to": 40,
        "at": 0,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "cursor",
        "prop": "y",
        "from": 0,
        "to": -60,
        "at": 0,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "tint",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1500,
        "for": 500,
        "ease": "press"
      },
      {
        "el": "cursor",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1300,
        "for": 150,
        "ease": "leave"
      }
    ]
  },
  "stepDone": {
    "id": "step-done",
    "on": "both",
    "length": 570,
    "tracks": [
      {
        "el": "now1",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 40,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "done1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "done1",
        "prop": "scale",
        "from": 0.5,
        "to": 1,
        "at": 60,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "now2",
        "prop": "scale",
        "from": 0.3,
        "to": 1,
        "at": 260,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "now2",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 260,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "name2",
        "prop": "ink",
        "from": "$ink-quiet",
        "to": "$ink",
        "at": 260,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "note1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 140,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "note2",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 420,
        "for": 150,
        "ease": "arrive"
      }
    ]
  },
  "button": {
    "id": "button",
    "on": "both",
    "length": 2320,
    "tracks": [
      {
        "el": "button",
        "prop": "fill",
        "from": "$fill-strong",
        "to": "$fill-hover",
        "at": -320,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "button",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": -60,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "button",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "label",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 300,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "busy",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 340,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "ring",
        "prop": "turn",
        "from": 0,
        "to": 500,
        "at": 300,
        "for": 900,
        "ease": "steady"
      },
      {
        "el": "busy",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1000,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "done",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1050,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "done",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 2100,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "label",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 2200,
        "for": 120,
        "ease": "press"
      }
    ]
  },
  "choose": {
    "id": "choose",
    "on": "both",
    "length": 1150,
    "tracks": [
      {
        "el": "mark",
        "prop": "x",
        "from": 0,
        "to": 98,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "seg0",
        "prop": "ink",
        "from": "$ink",
        "to": "$ink-quiet",
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "seg1",
        "prop": "ink",
        "from": "$ink-quiet",
        "to": "$ink",
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "switch-dot",
        "prop": "x",
        "from": 0,
        "to": 16,
        "at": 400,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "switch-dot",
        "prop": "fill",
        "from": "$ink-quiet",
        "to": "$on-hue",
        "at": 400,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "switch",
        "prop": "fill",
        "from": "$fill-strong",
        "to": "$mint-light",
        "at": 400,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "switch",
        "prop": "line",
        "from": "$line",
        "to": "$mint-deep",
        "at": 400,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "check",
        "prop": "scale",
        "from": 0.4,
        "to": 1,
        "at": 800,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "check",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 800,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "task",
        "prop": "ink",
        "from": "$ink",
        "to": "$ink-quiet",
        "at": 820,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "chip",
        "prop": "scale",
        "from": 1,
        "to": 0.97,
        "at": 940,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "chip",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 1000,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "chip",
        "prop": "line",
        "from": "$fill-strong",
        "to": "$ink",
        "at": 1000,
        "for": 120,
        "ease": "press"
      }
    ]
  },
  "menu": {
    "id": "menu",
    "on": "both",
    "length": 1190,
    "tracks": [
      {
        "el": "menu",
        "prop": "scale",
        "from": 0.94,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "menu",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "over",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 560,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "over",
        "prop": "y",
        "from": 0,
        "to": 39,
        "at": 640,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "menu",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1100,
        "for": 90,
        "ease": "leave"
      }
    ]
  },
  "tip": {
    "id": "tip",
    "on": "web",
    "length": 790,
    "tracks": [
      {
        "el": "tip0",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 400,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tip0",
        "prop": "y",
        "from": -3,
        "to": 0,
        "at": 400,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "tip0",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 700,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "tip1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 720,
        "for": 60,
        "ease": "press"
      }
    ]
  },
  "dialog": {
    "id": "dialog",
    "on": "both",
    "length": 1120,
    "tracks": [
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "window",
        "prop": "scale",
        "from": 0.97,
        "to": 1,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1000,
        "for": 120,
        "ease": "leave"
      },
      {
        "el": "window",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1000,
        "for": 90,
        "ease": "leave"
      }
    ]
  },
  "toast": {
    "id": "toast",
    "on": "both",
    "length": 2090,
    "finger": {
      "moves": "first",
      "way": "y",
      "follows": 1,
      "leavesPast": 0.33,
      "leavesAt": 500,
      "against": 0.2
    },
    "tracks": [
      {
        "el": "first",
        "prop": "y",
        "from": 70,
        "to": 0,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "first",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "first",
        "prop": "y",
        "from": 0,
        "to": -60,
        "at": 1000,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "second",
        "prop": "y",
        "from": 70,
        "to": 0,
        "at": 1000,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "second",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1000,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "first",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 2000,
        "for": 90,
        "ease": "leave"
      }
    ]
  },
  "fieldWrong": {
    "id": "field-wrong",
    "on": "both",
    "length": 1050,
    "tracks": [
      {
        "el": "field",
        "prop": "line",
        "from": "$line",
        "to": "$bad",
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "why",
        "prop": "h",
        "from": 0,
        "to": 22,
        "at": 0,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "why",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 40,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "bad",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 880,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "good",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 880,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "field",
        "prop": "line",
        "from": "$bad",
        "to": "$line",
        "at": 900,
        "for": 60,
        "ease": "press"
      },
      {
        "el": "why",
        "prop": "h",
        "from": 22,
        "to": 0,
        "at": 900,
        "for": 150,
        "ease": "arrive"
      },
      {
        "el": "why",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 900,
        "for": 60,
        "ease": "press"
      }
    ]
  },
  "waiting": {
    "id": "waiting",
    "on": "both",
    "length": 2800,
    "loop": 2800,
    "tracks": [
      {
        "el": "grey",
        "prop": "opacity",
        "from": 0.55,
        "to": 1,
        "at": 0,
        "for": 700,
        "ease": "move"
      },
      {
        "el": "grey",
        "prop": "opacity",
        "from": 1,
        "to": 0.55,
        "at": 700,
        "for": 700,
        "ease": "move"
      },
      {
        "el": "grey",
        "prop": "opacity",
        "from": 0.55,
        "to": 0.9,
        "at": 1400,
        "for": 420,
        "ease": "move"
      },
      {
        "el": "grey",
        "prop": "opacity",
        "from": 0.9,
        "to": 0,
        "at": 1850,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "real",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "real",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1850,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "real",
        "prop": "opacity",
        "from": 1,
        "to": 1,
        "at": 2799,
        "for": 0,
        "ease": "arrive"
      }
    ]
  },
  "rows": {
    "id": "rows",
    "on": "both",
    "length": 2140,
    "tracks": [
      {
        "el": "tint0",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "tint1",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "tint2",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "row0",
        "prop": "y",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "row1",
        "prop": "y",
        "from": 56,
        "to": 56,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "row1",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "row2",
        "prop": "y",
        "from": 112,
        "to": 56,
        "at": 80,
        "for": 150,
        "ease": "move"
      },
      {
        "el": "row3",
        "prop": "y",
        "from": 0,
        "to": 0,
        "at": -2,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "row3",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "row0",
        "prop": "y",
        "from": 0,
        "to": 56,
        "at": 620,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "row2",
        "prop": "y",
        "from": 56,
        "to": 112,
        "at": 620,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "row3",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 740,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "tint3",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 740,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "tint3",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1740,
        "for": 400,
        "ease": "press"
      }
    ]
  },
  "dragCard": {
    "id": "drag-card",
    "on": "both",
    "length": 940,
    "tracks": [
      {
        "el": "card",
        "prop": "scale",
        "from": 1,
        "to": 1.03,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "card",
        "prop": "x",
        "from": 0,
        "to": 216,
        "at": 120,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "card",
        "prop": "y",
        "from": 0,
        "to": -76,
        "at": 120,
        "for": 320,
        "ease": "move"
      },
      {
        "el": "b",
        "prop": "y",
        "from": 0,
        "to": 84,
        "at": 520,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "d",
        "prop": "y",
        "from": 0,
        "to": 84,
        "at": 520,
        "for": 180,
        "ease": "move"
      },
      {
        "el": "card",
        "prop": "x",
        "from": 216,
        "to": 220,
        "at": 760,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "card",
        "prop": "y",
        "from": -76,
        "to": -84,
        "at": 760,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "card",
        "prop": "scale",
        "from": 1.03,
        "to": 1,
        "at": 760,
        "for": 180,
        "ease": "arrive"
      }
    ]
  },
  "limit": {
    "id": "limit",
    "on": "both",
    "length": 1380,
    "tracks": [
      {
        "el": "bar",
        "prop": "sx",
        "from": 0.71,
        "to": 0.81,
        "at": 0,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "sum",
        "prop": "text",
        "from": 1.42,
        "to": 1.62,
        "at": 0,
        "for": 320,
        "ease": "arrive",
        "as": "$# of $2.00",
        "digits": 2
      },
      {
        "el": "bar",
        "prop": "fill",
        "from": "$sky",
        "to": "$amber",
        "at": 260,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "say0",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 300,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "say1",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 360,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "bar",
        "prop": "sx",
        "from": 0.81,
        "to": 1,
        "at": 900,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "sum",
        "prop": "text",
        "from": 1.62,
        "to": 2,
        "at": 900,
        "for": 320,
        "ease": "arrive"
      },
      {
        "el": "say1",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1200,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "say2",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1260,
        "for": 120,
        "ease": "press"
      }
    ]
  },
  "offline": {
    "id": "offline",
    "on": "both",
    "length": 3300,
    "tracks": [
      {
        "el": "note",
        "prop": "h",
        "from": 0,
        "to": 40,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "note",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "page",
        "prop": "y",
        "from": 0,
        "to": 54,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "still",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "still",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1000,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "lost",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1060,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "back",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1120,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "note",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 3100,
        "for": 90,
        "ease": "press"
      },
      {
        "el": "note",
        "prop": "h",
        "from": 40,
        "to": 0,
        "at": 3120,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "page",
        "prop": "y",
        "from": 54,
        "to": 0,
        "at": 3120,
        "for": 180,
        "ease": "arrive"
      }
    ]
  },
  "fileComes": {
    "id": "file-comes",
    "on": "both",
    "length": 1260,
    "tracks": [
      {
        "el": "ghost",
        "prop": "x",
        "from": 430,
        "to": 120,
        "at": -500,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "ghost",
        "prop": "y",
        "from": 10,
        "to": 96,
        "at": -500,
        "for": 480,
        "ease": "move"
      },
      {
        "el": "ghost",
        "prop": "scale",
        "from": 1,
        "to": 0.7,
        "at": 0,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "ghost",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "box",
        "prop": "line",
        "from": "$line",
        "to": "$ink",
        "at": -240,
        "for": 120,
        "ease": "press"
      },
      {
        "el": "box",
        "prop": "line",
        "from": "$ink",
        "to": "$line",
        "at": 60,
        "for": 150,
        "ease": "press"
      },
      {
        "el": "box",
        "prop": "h",
        "from": 54,
        "to": 120,
        "at": 0,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "file",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 60,
        "for": 120,
        "ease": "arrive"
      },
      {
        "el": "bar",
        "prop": "sx",
        "from": 0.05,
        "to": 1,
        "at": 160,
        "for": 900,
        "ease": "steady"
      },
      {
        "el": "going",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 1080,
        "for": 90,
        "ease": "leave"
      },
      {
        "el": "there",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 1140,
        "for": 120,
        "ease": "press"
      }
    ]
  },
  "keyboardFocus": {
    "id": "keyboard-focus",
    "on": "web",
    "length": 800,
    "tracks": [
      {
        "el": "ring-a",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "ring-a",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 200,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "ring-a",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 500,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "ring-b",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "ring-b",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 500,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "ring-b",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 800,
        "for": 0,
        "ease": "steady"
      },
      {
        "el": "ring-c",
        "prop": "opacity",
        "from": 0,
        "to": 0,
        "at": -1,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "ring-c",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 800,
        "for": 0,
        "ease": "steady"
      }
    ]
  },
  "photoOpens": {
    "id": "photo-opens",
    "on": "both",
    "length": 980,
    "finger": {
      "moves": "photo",
      "way": "y",
      "follows": 1,
      "leavesPast": 0.2,
      "leavesAt": 500
    },
    "tracks": [
      {
        "el": "under",
        "prop": "show",
        "from": 1,
        "to": 0,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 0,
        "to": 1,
        "at": 0,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "photo",
        "prop": "left",
        "from": 24,
        "to": 40,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "top",
        "from": 24,
        "to": 16,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "w",
        "from": 168,
        "to": 480,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "h",
        "from": 153,
        "to": 328,
        "at": 0,
        "for": 220,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "left",
        "from": 40,
        "to": 24,
        "at": 800,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "top",
        "from": 16,
        "to": 24,
        "at": 800,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "w",
        "from": 480,
        "to": 168,
        "at": 800,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "h",
        "from": 328,
        "to": 153,
        "at": 800,
        "for": 180,
        "ease": "arrive"
      },
      {
        "el": "dim",
        "prop": "opacity",
        "from": 1,
        "to": 0,
        "at": 800,
        "for": 180,
        "ease": "press"
      },
      {
        "el": "under",
        "prop": "show",
        "from": 0,
        "to": 1,
        "at": 980,
        "for": 0,
        "ease": "arrive"
      },
      {
        "el": "photo",
        "prop": "show",
        "from": 1,
        "to": 0,
        "at": 980,
        "for": 0,
        "ease": "arrive"
      }
    ]
  }
} satisfies Record<string, Movement>;
export const movements: Record<keyof typeof all, Movement> = all;
