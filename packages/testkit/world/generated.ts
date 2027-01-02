// Made by pnpm gen from design/story.json. Nobody edits it.
export const told: unknown = {
 "workspace": {
  "name": "Lantern Events",
  "city": "Pune",
  "timeZone": "Asia/Kolkata",
  "money": "INR",
  "now": "2027-01-05T09:10:00+05:30",
  "weekday": "Tuesday"
 },
 "rules": [
  "The left bar always shows the 9:10 state",
  "A screen's 'at' moves the clock and adds the events up to then",
  "L = 100,000 rupees",
  "64 sign-ups all day until the 16:30 mail: the last seven full days are Tuesday, December 29 to Monday, January 4, and nobody signs up on Tuesday morning",
  "Something that runs every hour is drawn once, on today. Its block starts at the last look, and its length means nothing",
  "Dev is the one who puts the website live. Meera says yes to a pull request, Dev to a release",
  "Plans give much more than Lantern uses. The stops at $20, 2 h and 30 min are Meera’s own",
  "The left bar’s open page, and what a screen says about another day, never change the clock",
  "whatIf holds what only the pages of states show. It never happened"
 ],
 "people": [
  {
   "name": "Meera Nair",
   "email": "meera@lantern.example",
   "role": "owner",
   "letter": "M"
  },
  {
   "name": "Dev Shah",
   "email": "dev@lantern.example",
   "role": "admin",
   "letter": "D"
  },
  {
   "name": "Lina Roy",
   "email": "lina@lantern.example",
   "role": "member",
   "letter": "L"
  },
  {
   "name": "Kabir Sen",
   "email": "kabir@lantern.example",
   "role": "member",
   "letter": "K",
   "state": "invited",
   "on": "2027-01-04"
  }
 ],
 "vendors": [
  {
   "name": "Northgate Print",
   "person": "Kiran",
   "email": "kiran@northgate.example",
   "site": "portal.northgate.example"
  },
  {
   "name": "Rohan’s Kitchen",
   "person": "Rohan Mehta",
   "since": 2024
  },
  {
   "name": "Glasshouse Events",
   "venue": "Glasshouse",
   "person": "Anu"
  },
  {
   "name": "Bloom & Co"
  },
  {
   "name": "LightHouse Audio"
  },
  {
   "name": "Pixel & Pine"
  }
 ],
 "helpers": [
  {
   "name": "Scout",
   "trade": "web",
   "color": "sky",
   "job": "Reads websites and finds people, places and prices.",
   "short": "Reads the web",
   "tools": [
    "Browser",
    "Search"
   ],
   "state": "working",
   "leftBar": "On a website",
   "task": "photographers"
  },
  {
   "name": "Fixer",
   "trade": "code",
   "color": "mint",
   "job": "Writes and fixes code, and runs the checks.",
   "short": "Writes code",
   "tools": [
    "Computer",
    "GitHub"
   ],
   "state": "working",
   "leftBar": "Running checks",
   "task": "sign-up"
  },
  {
   "name": "Ledger",
   "trade": "numbers",
   "color": "amber",
   "job": "Keeps sheets, budgets and the weekly sales page.",
   "short": "Keeps the numbers",
   "tools": [
    "Sheets",
    "Drive"
   ],
   "state": "working",
   "leftBar": "Drawing charts",
   "task": "weekly-sales"
  },
  {
   "name": "Quill",
   "trade": "writing",
   "color": "pink",
   "job": "Writes documents, slides and replies in your voice.",
   "short": "Writes for you",
   "tools": [
    "Docs",
    "Mail, read only"
   ],
   "state": "working",
   "leftBar": "Writing",
   "task": "venue-comparison"
  },
  {
   "name": "Desk",
   "trade": "people",
   "color": "violet",
   "job": "Sorts customer questions and drafts the answers.",
   "short": "Answers customers",
   "tools": [
    "Customers"
   ],
   "state": "resting"
  }
 ],
 "launch": {
  "date": "2027-03-14",
  "weekday": "Sunday",
  "time": "18:00",
  "title": "Spring launch in Pune",
  "seats": 120,
  "signedUp": 64,
  "seatsLeft": 56,
  "moreInvited": 16,
  "guestsToldCaterer": 80,
  "vegetarian": 3,
  "daysAway": 68
 },
 "tasks": {
  "header": "9 open, 3 need you",
  "badge": 3,
  "needsYou": [
   {
    "id": "visit-email",
    "title": "Did the visit email to the Glasshouse go out?",
    "state": "unclear",
    "answers": [
     "It went out",
     "It didn’t",
     "Look in Sent"
    ],
    "line": "It stopped halfway. I won’t try again until you say."
   },
   {
    "id": "badges",
    "title": "Send the badge order",
    "line": "Email to 3 people, until noon",
    "button": "Read it and decide"
   },
   {
    "id": "venue",
    "title": "Pick the March 14 venue",
    "line": "3 quotes, held until Friday",
    "button": "Compare 3 quotes"
   }
  ],
  "working": [
   {
    "id": "weekly-sales",
    "title": "Weekly sales page",
    "helper": "Ledger",
    "line": "Drawing the charts",
    "now": 3,
    "of": 4,
    "spent": 0.42,
    "cap": 2,
    "every": "Tuesday at 8",
    "steps": [
     [
      "Read the sales sheet",
      "1,240 rows, nothing missing"
     ],
     [
      "Work out the weekly totals",
      "Last week’s total matches its report"
     ],
     [
      "Draw the charts",
      "Revenue is done, orders are next"
     ],
     [
      "Check it against the sheet",
      ""
     ]
    ],
    "note": {
     "at": "08:31",
     "text": "Two orders have no date. I’ve left them out and listed them under the chart."
    },
    "chart": {
     "value": "₹12.4L",
     "line": "up 18% on the week before"
    },
    "started": "08:00"
   },
   {
    "id": "photographers",
    "title": "Find 5 photographers in Pune",
    "helper": "Scout",
    "line": "Reading portfolio 4 of 9",
    "now": 2,
    "of": 5,
    "spent": 0.31,
    "cap": 2,
    "steps": [
     [
      "Find people who do launches",
      "23 names, 9 with prices"
     ],
     [
      "Read their portfolios",
      "4 of 9 done"
     ],
     [
      "Ask about March 14",
      ""
     ],
     [
      "Compare their prices",
      ""
     ],
     [
      "Pick five",
      ""
     ]
    ],
    "started": "08:15",
    "search": "photographers in Pune, weddings and events",
    "found": "9 photographers show their prices. The middle one is ₹35,000, and the cheapest asks ₹18,000.",
    "narrowedTo": 2,
    "talk": {
     "asked": "Find 5 photographers in Pune for March 14. They should do launches, and ask less than ₹40,000.",
     "plan": "I’ll look for people who do launches, read their portfolios, and ask who’s free. You see each message before it goes.",
     "found": "23 names so far, and 9 show their prices. The middle one is ₹35,000, and the cheapest asks ₹18,000.",
     "then": "Leave out the ones who only do weddings",
     "ok": "I’m checking each portfolio for that.",
     "times": [
      "08:15",
      "08:52",
      "09:05"
     ]
    }
   },
   {
    "id": "sign-up",
    "title": "Fix the sign-up form",
    "helper": "Fixer",
    "line": "Running checks",
    "now": 4,
    "of": 5,
    "spent": 0.52,
    "cap": 2,
    "steps": [
     [
      "Find the cause",
      "signup.ts, line 24"
     ],
     [
      "Fix it and add a hint",
      ""
     ],
     [
      "Add 3 checks for it",
      ""
     ],
     [
      "Run every check",
      "42 of 42 pass"
     ],
     [
      "Open a pull request",
      ""
     ]
    ],
    "file": "forms/signup.ts",
    "added": 5,
    "removed": 1,
    "filesChanged": 3,
    "branch": "fix-signup-email",
    "repo": "lantern/website",
    "filesChangedNames": [
     "forms/signup.ts",
     "forms/email.ts",
     "tests/signup.test.ts"
    ],
    "started": "08:15",
    "asked": "People say they can sign up with a broken email address. Fix it.",
    "answer": "I found it. The form only checked the length, so “abcd” passed. Now it checks the address and tells people what’s wrong.",
    "states": [
     [
      "08:15",
      "Fixer starts"
     ],
     [
      "08:44",
      "Line 24 is fixed"
     ],
     [
      "08:58",
      "The branch is pushed"
     ],
     [
      "09:04",
      "Every check has run"
     ],
     [
      "09:10",
      "Running checks, building at 61%"
     ],
     [
      "09:35",
      "42 of 42 pass, the pull request waits for Meera’s yes"
     ],
     [
      "09:38",
      "Meera tries it on Fixer’s computer"
     ],
     [
      "09:41",
      "Meera opens the pull request, for Dev to review"
     ],
     [
      "11:40",
      "Dev is asked to put it live"
     ],
     [
      "11:45",
      "Dev puts it live as version 8"
     ]
    ]
   },
   {
    "id": "venue-comparison",
    "title": "Venue comparison",
    "helper": "Quill",
    "line": "Writing the last part",
    "now": 4,
    "of": 5,
    "spent": 0.18,
    "cap": 2,
    "started": "08:30"
   }
  ],
  "ready": [
   {
    "id": "kaveri-contract",
    "title": "Contract for Kaveri Textiles",
    "helper": "Quill",
    "line": "Finished 8:52 AM",
    "finished": "08:52"
   }
  ],
  "waiting": [
   {
    "id": "sound",
    "title": "Price for sound and lights",
    "line": "Asked LightHouse Audio on Wednesday",
    "since": "2026-12-30"
   }
  ],
  "order": "3 need you, 4 working, 1 ready, 1 waiting: 9 open",
  "upNext": {
   "suggested": [
    {
     "title": "Ask LightHouse Audio again",
     "why": "You asked for a price on Wednesday, and nobody answered",
     "from": "mail",
     "because": "Sound and lights is the last big price that’s missing, and it has to be ordered by Sunday.",
     "would": [
      "Write a short email in your voice",
      "Show it to you, and send it after your yes",
      "Put the price into the March launch budget when it comes"
     ]
    },
    {
     "title": "Remind Sahyadri Tours",
     "why": "Their invoice for ₹1,20,000 is 23 days late",
     "from": "invoice"
    },
    {
     "title": "Get ready for the venue visit",
     "why": "Friday at 11 AM. The quote leaves 3 questions open",
     "from": "calendar",
     "questions": 3
    }
   ],
   "planned": [
    [
     "Scout",
     "Watch hotel prices",
     "Every hour, under ₹6,000",
     "10 AM"
    ],
    [
     "Quill",
     "Morning brief",
     "Weekdays",
     "Tomorrow, 7:30 AM"
    ],
    [
     "Fixer",
     "Update the website",
     "After Dev’s yes",
     "Wednesday, 11 AM"
    ],
    [
     "Desk",
     "Unpaid invoices",
     "You see each reminder first",
     "Friday, 2 PM"
    ]
   ],
   "yours": [
    [
     "Call the caterer",
     "Noon"
    ],
    [
     "Bring the guest list",
     "Friday"
    ],
    [
     "Pick the music for the evening",
     "No date"
    ]
   ],
   "mostADay": 3
  }
 },
 "approval": {
  "title": "Send this email to 3 people?",
  "why": "Until noon, when the ₹140 price ends",
  "expires": "2027-01-05T12:00:00+05:30",
  "from": "meera@lantern.example",
  "to": [
   "kiran@northgate.example"
  ],
  "cc": [
   "dev@lantern.example",
   "lina@lantern.example"
  ],
  "subject": "Badges for March 14",
  "body": "Hi Kiran, can you print 120 badges for March 14, on the same stock as last time? If you can hold the ₹140 price, I’ll confirm today. Meera",
  "unusual": "Lina wasn’t on the earlier emails.",
  "yes": "Send to 3 people",
  "others": [
   "Edit",
   "Don’t send"
  ]
 },
 "badges": {
  "count": 120,
  "each": 140,
  "total": 16800,
  "readyOn": "2027-03-09"
 },
 "venues": [
  {
   "name": "Glasshouse",
   "seats": 120,
   "cost": 185000,
   "eveningBefore": "Yes"
  },
  {
   "name": "Riverside Hall",
   "seats": 150,
   "cost": 210000,
   "eveningBefore": "No"
  },
  {
   "name": "Mill Studio",
   "seats": 90,
   "cost": 140000,
   "eveningBefore": "Until 6 PM"
  }
 ],
 "venueRules": {
  "limit": 200000,
  "heldUntil": "2027-01-08",
  "deposit": "25%, due when you book",
  "depositAmount": 46250,
  "visit": "2027-01-08T11:00:00+05:30"
 },
 "budget": {
  "limit": 500000,
  "formula": "=SUM(C2:C8)",
  "taxIncluded": true,
  "rows": [
   [
    "Venue",
    "Glasshouse",
    185000,
    "25% when you book"
   ],
   [
    "Catering",
    "Rohan’s Kitchen",
    96000,
    "80 people"
   ],
   [
    "Badges",
    "Northgate Print",
    16800,
    "₹140 each"
   ],
   [
    "Photographer",
    "",
    35000,
    "Scout is looking"
   ],
   [
    "Flowers",
    "Bloom & Co",
    12500,
    "Same as last year"
   ],
   [
    "Sound and lights",
    "",
    null,
    ""
   ],
   [
    "Printed invites",
    "Northgate Print",
    null,
    ""
   ]
  ],
  "total": 345300,
  "free": 154700,
  "run": {
   "helper": "Ledger",
   "now": 3,
   "of": 5,
   "spent": 0.12,
   "steps": [
    [
     "Read last year’s budget",
     ""
    ],
    [
     "Add this year’s quotes",
     "From 4 emails"
    ],
    [
     "Fill in the photographer",
     "Using the middle of 9 prices"
    ],
    [
     "Add sound and lights",
     "LightHouse Audio hasn’t answered"
    ],
    [
     "Check the total",
     ""
    ]
   ]
  },
  "at1415": {
   "flowers": 17000,
   "settled": 297800,
   "waiting": 150000,
   "free": 52200,
   "waitingOn": [
    [
     "LightHouse Audio",
     "A price for sound and lights",
     "6 days",
     98000
    ],
    [
     "Pixel & Pine",
     "Photos, March 14 free?",
     "3 hours",
     35000
    ],
    [
     "Bloom & Co",
     "Delivery on March 14",
     "Yesterday",
     17000
    ]
   ],
   "soundNeeds": "9 weeks",
   "soundLastDay": "2027-01-10 Sunday",
   "settledShort": "₹2.98L",
   "waitingShort": "₹1.5L",
   "freeShort": "₹0.52L",
   "countsWith": "The photographer and the flowers wait for an answer, so they count as waiting",
   "onlyOver": 20000
  },
  "cells": {
   "C5": 35000,
   "why": "The middle of 9 prices"
  },
  "forThePicture": [
   [
    "Venue",
    185000
   ],
   [
    "Catering",
    96000
   ],
   [
    "Photographer",
    35000
   ],
   [
    "Flowers and badges",
    29300
   ]
  ],
  "file": {
   "title": "March launch budget",
   "folder": "March launch",
   "on": "Google Drive",
   "rows": 7
  }
 },
 "menu": {
  "buffet": 1200,
  "served": 1450,
  "picked": "buffet",
  "people": 80,
  "total": 96000,
  "spareOption": "90, with 10 to spare",
  "cateringSetUpBy": "16:00 on the day",
  "from": "Rohan’s Kitchen",
  "since": 2024
 },
 "mail": [
  {
   "from": "Kiran, Northgate Print",
   "at": "2027-01-05T09:31",
   "subject": "Re: Badges for March 14",
   "body": "Hi Meera, yes, we can hold ₹140 if you confirm by noon. 120 badges would be ready on March 9. Same stock as last time?",
   "needsAnswer": true,
   "draft": "Hi Kiran, thanks for holding it. Yes, same stock as last time, and 120 is final. Please go ahead. Meera",
   "shownFrom": "09:31",
   "email": "kiran@northgate.example",
   "draftNote": "Dev and Lina were on your first email. They aren’t on this one."
  },
  {
   "from": "Tamarind Foods",
   "at": "2027-01-05T10:04",
   "subject": "Re: Your event",
   "body": "Yes, please show us three venues.",
   "shownFrom": "10:04"
  },
  {
   "from": "Priya, Kaveri Textiles",
   "at": "2027-01-05T08:41",
   "subject": "Let’s go ahead",
   "body": "Can you send the contract today?",
   "needsAnswer": true
  },
  {
   "from": "Rohan’s Kitchen",
   "at": "2027-01-05T07:58",
   "subject": "Final numbers",
   "body": "80 is fine. Can I have the menu today?",
   "needsAnswer": true
  },
  {
   "from": "Glasshouse Events",
   "at": "2027-01-04",
   "subject": "Your hold",
   "body": "We’re keeping March 14 until Friday."
  },
  {
   "from": "Lina Roy",
   "at": "2027-01-04",
   "subject": "Seating ideas",
   "body": "A first try is on the whiteboard."
  },
  {
   "from": "Bloom & Co",
   "at": "2026-12-30",
   "subject": "Spring flowers",
   "body": "New price list inside."
  },
  {
   "from": "Dev Shah",
   "at": "2026-12-30",
   "subject": "Band?",
   "body": "Do they allow live music?"
  },
  {
   "from": "Glasshouse Events",
   "at": "2026-12-30",
   "subject": "Our quote",
   "body": "₹1,85,000 for the night, 120 seats. You can set up the evening before.",
   "inThread": "Your hold"
  },
  {
   "from": "Mill Studio",
   "at": "2026-12-29",
   "subject": "Our price",
   "body": "₹1,40,000 for the night, 90 seats."
  },
  {
   "from": "Riverside Hall",
   "at": "2026-12-28",
   "subject": "Our quote",
   "body": "₹2,10,000 for the night, 150 seats."
  },
  {
   "from": "Kiran, Northgate Print",
   "at": "2026-12-22",
   "subject": "Badges",
   "body": "₹140 each until January 5 at noon, on the same stock as last time. Northgate prints on card."
  },
  {
   "from": "Anu, Glasshouse Events",
   "at": "2027-01-08T09:10",
   "subject": "Friday",
   "body": "I’ll meet you at the side gate.",
   "shownFrom": "Fri 09:10"
  }
 ],
 "channel": {
  "name": "march-launch",
  "people": [
   "Meera",
   "Dev",
   "Lina"
  ],
  "helpers": [
   "Quill",
   "Ledger"
  ],
  "others": [
   "vendors"
  ],
  "messages": [
   [
    "Dev",
    "09:02",
    "Do we have a venue yet? The invite has to go to print on Monday."
   ],
   [
    "Lina",
    "09:04",
    "@Wiglaf can you put the three quotes side by side?"
   ],
   [
    "Quill, for Lina",
    "09:06",
    "I’d take the Glasshouse. It’s the only one that lets you set up the evening before."
   ],
   [
    "Meera",
    "09:09",
    "I like the Glasshouse too, and it’s held until Friday. @Wiglaf does it fit the budget?"
   ],
   [
    "Wiglaf",
    "09:09",
    "Yes. With the Glasshouse we’ve planned ₹3,45,300 of ₹5,00,000."
   ]
  ],
  "votes": {
   "on": "Quill 09:06",
   "mark": "vote:glasshouse",
   "by": [
    "Dev",
    "Lina"
   ]
  },
  "howToWork": "Keep answers short. The limit is ₹5,00,000, tax included. Ask Dev about the music.",
  "remembers": [
   "The invite goes to print on Monday",
   "The Glasshouse is held until Friday",
   "Dev and Lina both want the Glasshouse"
  ],
  "files": [
   "Guest sign-up page",
   "Venue comparison",
   "March launch budget"
  ]
 },
 "files": {
  "venue-comparison": {
   "kind": "doc",
   "title": "Venue comparison",
   "by": "Quill",
   "changed": "now",
   "saved": "09:08",
   "heading": "Venue for March 14",
   "text": "I’d take the Glasshouse. It fits everyone, and it’s the only one that lets us set up the evening before.",
   "costs": [
    "The deposit is 25%, due when you book.",
    "The rest is due a week before the event."
   ],
   "check": "Is there enough power for the band? Where do people stand if it rains? Is the side gate open after 9 PM? The quote doesn’t say.",
   "comment": [
    "Dev",
    "09:08",
    "Does the Glasshouse allow a live band?",
    "Quill is checking their quote."
   ],
   "from": [
    "Three quotes, Dec 28 to 30",
    "Venue websites, read yesterday",
    "March launch budget"
   ],
   "shared": {
    "with": "march-launch",
    "at": "08:56",
    "can": "Can read"
   },
   "access": [
    [
     "Dev Shah",
     "Can change"
    ],
    [
     "Lina Roy",
     "Can comment"
    ],
    [
     "march-launch",
     "Can read",
     "3 people"
    ]
   ],
   "versions": [
    [
     "now",
     "Wrote the last part",
     "Quill"
    ],
    [
     "09:08",
     "Wrote what it costs",
     "Quill"
    ],
    [
     "09:06",
     "Put the three quotes in a table",
     "Quill"
    ],
    [
     "2027-01-04T16:12",
     "Made the first draft",
     "Quill"
    ]
   ],
   "limitNote": "For the ₹2L limit"
  },
  "march-launch-budget": {
   "kind": "sheet",
   "by": "Ledger",
   "changed": "08:20"
  },
  "guest-sign-up": {
   "kind": "site",
   "title": "Guest sign-up page",
   "live": true,
   "version": 7,
   "madeOn": "2026-12-21",
   "headline": "Spring launch in Pune",
   "line": "March 14, 6 PM. 56 seats left.",
   "fields": [
    "Your name",
    "Your email",
    "What will you eat?"
   ],
   "food": [
    "Everything",
    "Vegetarian",
    "Vegan"
   ],
   "button": "Save my seat",
   "table": "Guests",
   "where": "Pune, venue soon",
   "when": "Sunday, 6 PM",
   "versions": [
    [
     7,
     "2027-01-01",
     "Dev",
     "Asks about food and counts the seats"
    ],
    [
     8,
     "2027-01-05T11:45",
     "Dev",
     "Checks the email address"
    ],
    [
     9,
     "2027-01-05T17:43",
     "Dev",
     "The new menu choice"
    ],
    [
     8,
     "2027-01-05T17:52",
     "Dev",
     "Back to this morning’s version"
    ]
   ],
   "chat": [
    [
     "2026-12-21",
     "Meera",
     "Make a page where people can sign up for the spring launch"
    ],
    [
     "2026-12-21",
     "Fixer",
     "Here it is. It has 120 seats, and every name lands in “Guests”."
    ],
    [
     "2027-01-01",
     "Meera",
     "Ask if they want vegetarian food, and show how many seats are left"
    ],
    [
     "2027-01-01",
     "Fixer",
     "Done. The page asks about food, and the count comes from the sign-ups."
    ],
    [
     "2027-01-05",
     "Fixer",
     "Some broken email addresses got through. I’m fixing that now, and Dev looks at it before it goes online."
    ]
   ],
   "lastChange": [
    [
     "Added a question about food",
     "page.tsx, 14 lines"
    ],
    [
     "Seats left, counted live",
     "120 minus 64 sign-ups"
    ]
   ]
  },
  "launch-story": {
   "kind": "slide",
   "title": "Launch story",
   "slides": 12,
   "changed": "yesterday",
   "slide2": [
    "Why the Glasshouse",
    "It fits everyone, it looks like us, and we can set up the evening before.",
    "120 seats",
    "₹1.85L for the night"
   ],
   "slidesList": [
    [
     1,
     "Spring launch in Pune",
     "March 14, 6 PM"
    ],
    [
     2,
     "Why the Glasshouse",
     "It fits everyone, it looks like us, and we can set up the evening before. 120 seats, ₹1.85L for the night"
    ],
    [
     3,
     "The evening, hour by hour",
     [
      [
       "6 PM",
       "Doors open"
      ],
      [
       "7 PM",
       "Food"
      ],
      [
       "8 PM",
       "The launch"
      ],
      [
       "9 PM",
       "Music"
      ]
     ]
    ],
    [
     4,
     "64 people said yes",
     "A bar for each of the last seven days"
    ],
    [
     5,
     "What it costs",
     [
      [
       "Venue",
       185000
      ],
      [
       "Food",
       96000
      ],
      [
       "Photos",
       35000
      ],
      [
       "Badges",
       16800
      ]
     ]
    ],
    [
     6,
     "Dinner by Rohan’s Kitchen",
     ""
    ],
    [
     7,
     "Who takes the photos",
     "Five to pick from"
    ],
    [
     8,
     "“It should feel like an evening at home, with better lights.”",
     "Lina"
    ],
    [
     9,
     "Who does what",
     [
      "Meera: venue, food",
      "Dev: page, badges",
      "Lina: seats, flowers"
     ]
    ],
    [
     10,
     "Before we open",
     ""
    ],
    [
     11,
     "After the evening",
     ""
    ],
    [
     12,
     "Thank you",
     ""
    ]
   ],
   "notes": {
    "slide": 2,
    "seconds": 40,
    "shorterTo": 30,
    "text": "We looked at three places. Riverside Hall is bigger, and Mill Studio costs less. The Glasshouse is the only one that lets us set up the evening before, so nobody is carrying chairs when the first guests come. It costs ₹1,85,000 for the night, and they’re holding March 14 for us until Friday."
   }
  },
  "weekly-sales": {
   "kind": "dashboard",
   "title": "Weekly sales page",
   "changed": "now"
  },
  "seating-ideas": {
   "kind": "whiteboard",
   "title": "Seating ideas",
   "by": "Lina",
   "savedAt": "10:40",
   "ideas": [
    [
     "Round tables",
     "15 tables of 8, 120 seats",
     "People can talk. Lina’s favorite"
    ],
    [
     "Rows",
     "10 of 12, 120 seats",
     "Everyone sees the stage. Dev’s favorite"
    ]
   ],
   "places": [
    "Stage",
    "Food, along this wall",
    "Door"
   ],
   "notes": [
    [
     "Dev",
     "Band on this side. Is there enough power?"
    ],
    [
     "Meera",
     "Kaveri at table 3, next to the stage"
    ],
    [
     "Lina",
     "3 vegetarian plates, put them at one table"
    ],
    [
     "Dev",
     "Leave a way through for the camera"
    ]
   ],
   "comments": [
    [
     "Dev",
     "10:31",
     "Can we film from the back with round tables?"
    ],
    [
     "Lina",
     "10:34",
     "Yes, if tables 3 and 8 move a little. I’m trying it now."
    ]
   ],
   "ledger": [
    "10:38",
    "80 people so far: 64 signed up and 16 more are invited. They fill 10 round tables, so 5 can stay away until more sign up."
   ],
   "after": [
    "10:42",
    "Lina takes 5 tables away. 10 tables of 8, for 80 people"
   ],
   "zoom": "80%"
  },
  "glasshouse-photos": {
   "kind": "pictures",
   "title": "Glasshouse photos",
   "count": 9,
   "by": "Scout"
  },
  "contract-kaveri": {
   "kind": "doc",
   "title": "Contract for Kaveri Textiles",
   "by": "Quill",
   "finished": "08:52",
   "words": [
    "Agreement",
    "Between Lantern Events and Kaveri Textiles. Lantern plans and runs the evening. Kaveri pays in two parts."
   ]
  },
  "offer-kaveri": {
   "kind": "doc",
   "title": "Offer for Kaveri Textiles",
   "version": 3,
   "sent": "2026-12-29",
   "words": [
    "Offer for your event",
    "One evening for your team and your guests. Version 3, with the smaller stage."
   ]
  },
  "sales-sheet": {
   "kind": "sheet",
   "title": "Sales sheet",
   "name": "Sales 2026",
   "rows": 1240,
   "readAt": "08:02",
   "kept": "In the Library, not in Google Drive"
  },
  "morning-brief": {
   "kind": "doc",
   "title": "Morning brief",
   "by": "Quill",
   "at": "07:30",
   "words": [
    "Tuesday, January 5",
    "Five things today, one by noon. The launch is 68 days away, and 64 of 120 seats are taken."
   ]
  },
  "launch-invitation": {
   "kind": "design",
   "title": "Launch invitation",
   "by": "Quill",
   "savedAt": "10:52",
   "pages": [
    "Card, front",
    "Card, back",
    "Phone picture"
   ],
   "sizeMm": [
    148,
    210
   ],
   "edgeMm": 5,
   "titleBox": {
    "font": "Geist, bold",
    "size": 40,
    "leftMm": 13,
    "topMm": 79
   },
   "front": [
    "Lantern Events",
    "Spring launch in Pune",
    "Sunday, March 14, 6 PM",
    "The place, from Friday"
   ],
   "back": [
    "120 seats. One of them is yours.",
    "Save it by March 1 on our sign-up page."
   ],
   "signUpBy": "2027-03-01",
   "layers": [
    "Title",
    "Date and time",
    "The place",
    "Lanterns",
    "Sun",
    "Moon",
    "Ground"
   ],
   "colors": [
    "Ground",
    "Moon",
    "Night",
    "Sun",
    "Words"
   ],
   "usedInFiles": 4,
   "missing": "The place is missing until you pick the venue",
   "asked": "Make it calmer, and keep it on two lines",
   "quill": [
    "10:50",
    "I took the colors from your sign-up page, so the two look like one."
   ]
  },
  "launch-film": {
   "kind": "film",
   "title": "Launch film",
   "by": "Quill",
   "savedAt": "11:04",
   "seconds": 24,
   "playsAt": "0:11",
   "music": "Soft piano, no voice",
   "scenes": [
    [
     1,
     4,
     "Spring starts in Pune."
    ],
    [
     2,
     5,
     "One evening with the people who make it happen."
    ],
    [
     3,
     6,
     "Under glass, with every light on."
    ],
    [
     4,
     4,
     "56 seats are still free."
    ],
    [
     5,
     5,
     "Sunday, March 14, 6 PM. Save your seat."
    ]
   ],
   "scene3": {
    "picture": "Glasshouse photos, 4 of 9",
    "moves": "Slowly closer"
   },
   "other": "A tall one for phones",
   "quill": [
    "11:02",
    "Scene 3 shows the Glasshouse. If you pick another venue on Friday, I’ll change only that scene."
   ],
   "lasts": "0:24"
  }
 },
 "customers": [
  [
   "Kaveri Textiles",
   "Offer sent",
   "Dev",
   "Send the contract",
   420000
  ],
  [
   "Banyan Books",
   "Talking",
   "Meera",
   "Call on Monday",
   160000
  ],
  [
   "Sundial Clinic",
   "Won",
   "Lina",
   "Event on February 6",
   285000
  ],
  [
   "Tamarind Foods",
   "New",
   "Dev",
   "Share three venues",
   310000
  ],
  [
   "Orchard School",
   "Offer sent",
   "Meera",
   "Waiting for their yes",
   95000
  ],
  [
   "Marigold Studio",
   "Talking",
   "Lina",
   "Send photos",
   120000
  ],
  [
   "Sahyadri Tours",
   "Won",
   "Meera",
   "Call about the invoice",
   340000
  ]
 ],
 "customerDetail": {
  "hiddenFromHelpers": [
   "Worth"
  ],
  "kaveri": {
   "person": "Priya Rao",
   "since": "October",
   "offer": "version 3, sent 2026-12-29",
   "siteVisit": "2027-01-09T11:00",
   "contract": "Quill finished it at 08:52, sent at 15:10 after Meera’s yes",
   "whatMatters": [
    "Dev looks after them",
    "Nothing unpaid",
    "Priya asked for the contract today"
   ],
   "lastMail": "08:41"
  },
  "proposal": {
   "Kaveri Textiles": [
    "Offer sent",
    "Won"
   ],
   "Tamarind Foods": [
    "New",
    "Talking"
   ]
  },
  "from": "7 customers, from the sales template",
  "tamarind": {
   "lastMail": "2027-01-05T10:04"
  },
  "sundial": {
   "event": "2027-02-06",
   "signed": "December"
  },
  "orchard": {
   "offerSent": "last week"
  },
  "board": {
   "all": 1730000,
   "allShort": "₹17.30L",
   "New": [
    1,
    310000,
    "₹3.10L"
   ],
   "Talking": [
    2,
    280000,
    "₹2.80L"
   ],
   "Offer sent": [
    2,
    515000,
    "₹5.15L"
   ],
   "Won": [
    2,
    625000,
    "₹6.25L"
   ]
  }
 },
 "invoices": {
  "total": 240000,
  "rows": [
   [
    "Sahyadri Tours",
    120000,
    "23 days late, due 2026-12-13"
   ],
   [
    "Banyan Books",
    70000,
    "due 2027-01-08"
   ],
   [
    "Marigold Studio",
    50000,
    "due 2027-01-20"
   ]
  ],
  "lateShort": "₹2.4L is unpaid, and half of it is late",
  "paysAfterACall": "Sahyadri usually pays after a call. Twice last year, the same day",
  "remindersBy": "Desk, Fridays at 14:00",
  "thirtyDaysOn": "2027-01-12",
  "readAt": "07:28"
 },
 "week": {
  "Mon 4": [
   [
    "07:30",
    "08:00",
    "Morning brief",
    "Quill"
   ],
   [
    "10:00",
    "11:15",
    "Team meeting",
    "Dev and Lina"
   ]
  ],
  "Tue 5": [
   [
    "07:30",
    "08:00",
    "Morning brief",
    "Quill"
   ],
   [
    "08:00",
    "09:30",
    "Weekly sales page",
    "Ledger"
   ],
   [
    "09:00",
    "10:45",
    "Watch hotel prices",
    "Scout"
   ],
   [
    "12:00",
    "13:00",
    "Call the caterer",
    "Meera"
   ]
  ],
  "Wed 6": [
   [
    "07:30",
    "08:00",
    "Morning brief",
    "Quill"
   ],
   [
    "11:00",
    "12:45",
    "Update the website",
    "Fixer"
   ]
  ],
  "Thu 7": [
   [
    "07:30",
    "08:00",
    "Morning brief",
    "Quill"
   ],
   [
    "10:00",
    "10:50",
    "Dentist",
    "Meera"
   ],
   [
    "13:00",
    "14:00",
    "Budget check",
    "Ledger"
   ]
  ],
  "Fri 8": [
   [
    "07:30",
    "08:00",
    "Morning brief",
    "Quill"
   ],
   [
    "11:00",
    "12:30",
    "Venue visit",
    "Meera"
   ],
   [
    "14:00",
    "15:15",
    "Unpaid invoices",
    "Desk"
   ]
  ]
 },
 "runsByItself": [
  [
   "Morning brief",
   "Weekdays at 7:30"
  ],
  [
   "Watch hotel prices",
   "Every hour, under ₹6,000"
  ],
  [
   "Weekly sales page",
   "Tuesdays at 8"
  ],
  [
   "Unpaid invoices",
   "Fridays at 2"
  ]
 ],
 "quiet": [
  "22:00",
  "07:30"
 ],
 "connections": {
  "line": "4 connected, 1 needs you",
  "connected": [
   [
    "Gmail",
    "meera@lantern.example",
    "October"
   ],
   [
    "Google Calendar",
    "3 calendars"
   ],
   [
    "Google Drive",
    "Only the March launch folder",
    "2027-01-04"
   ],
   [
    "GitHub",
    "lantern/website only"
   ]
  ],
  "signedOut": [
   [
    "Slack",
    "Monday"
   ]
  ],
  "gmail": {
   "readAgo": "4 minutes",
   "does": [
    "Reads and searches your mail",
    "Writes drafts only you see"
   ],
   "asks": [
    "Sending, to anyone",
    "Deleting, and changing filters"
   ],
   "who": [
    [
     "Wiglaf",
     "Reads, and sends after your yes"
    ],
    [
     "Quill",
     "Reads only"
    ]
   ],
   "freeModels": false,
   "lastUsed": [
    [
     "Read your new mail",
     "09:06"
    ],
    [
     "Sent your email to Dev and Lina",
     "09:02"
    ]
   ]
  },
  "github": {
   "usedAgo": "12 minutes"
  },
  "drive": {
   "readAt": "08:20"
  },
  "addMore": [
   [
    "Accounting",
    "Reads invoices, drafts reminders",
    "Checked"
   ],
   [
    "Notion",
    "Reads the pages you pick",
    "Checked"
   ],
   [
    "Event badges",
    "Turns a guest list into badges",
    "From a user"
   ],
   [
    "A web address",
    "For anything that isn’t in the list",
    ""
   ]
  ],
  "chatApps": [
   [
    "Telegram",
    "not linked"
   ],
   [
    "Slack",
    "signed out on Monday"
   ],
   [
    "WhatsApp",
    "not open to numbers from India yet"
   ]
  ],
  "telegram": {
   "code": "K7M 42Q",
   "to": "@wiglaf",
   "minutes": 10,
   "left": "9:41",
   "link": "Telegram links once, with a code from here"
  }
 },
 "spend": {
  "today": 1.84,
  "dayLimit": 5,
  "parts": {
   "Weekly sales page": 0.42,
   "Find 5 photographers in Pune": 0.31,
   "Fix the sign-up form": 0.52,
   "Venue comparison": 0.18,
   "March launch budget": 0.12,
   "Contract for Kaveri Textiles": 0.14,
   "Morning brief": 0.06,
   "Badge email": 0.09
  },
  "month": 9.4,
  "monthLimit": 20,
  "taskLimit": 2,
  "byDay": {
   "Jan 1": 2.05,
   "Jan 2": 1.38,
   "Jan 3": 1.21,
   "Jan 4": 2.92,
   "Jan 5": 1.84
  },
  "computers": [
   "1 h 10 m",
   "2 h"
  ],
  "browsers": [
   "12 min",
   "30 min"
  ],
  "resets": "2027-02-01",
  "last28days": {
   "columns": [
    "day",
    "Scout",
    "Fixer",
    "Ledger",
    "Quill"
   ],
   "rows": [
    [
     "2026-12-09",
     0.17,
     0.17,
     0.17,
     0.11
    ],
    [
     "2026-12-10",
     0.19,
     0.3,
     0.15,
     0.1
    ],
    [
     "2026-12-11",
     0.27,
     0.27,
     0.19,
     0.15
    ],
    [
     "2026-12-12",
     0.04,
     0.06,
     0.06,
     0.05
    ],
    [
     "2026-12-13",
     0.06,
     0.05,
     0.03,
     0.01
    ],
    [
     "2026-12-14",
     0.2,
     0.26,
     0.26,
     0.2
    ],
    [
     "2026-12-15",
     0.24,
     0.14,
     0.24,
     0.19
    ],
    [
     "2026-12-16",
     0.19,
     0.22,
     0.16,
     0.13
    ],
    [
     "2026-12-17",
     0.24,
     0.42,
     0.18,
     0.11
    ],
    [
     "2026-12-18",
     0.35,
     0.35,
     0.23,
     0.17
    ],
    [
     "2026-12-19",
     0.03,
     0.05,
     0.05,
     0.05
    ],
    [
     "2026-12-20",
     0.03,
     0.02,
     0.04,
     0.03
    ],
    [
     "2026-12-21",
     0.49,
     0.21,
     0.21,
     0.13
    ],
    [
     "2026-12-22",
     0.21,
     0.41,
     0.21,
     0.15
    ],
    [
     "2026-12-23",
     0.23,
     0.27,
     0.19,
     0.16
    ],
    [
     "2026-12-24",
     0.06,
     0.12,
     0.12,
     0.1
    ],
    [
     "2026-12-25",
     0.12,
     0.12,
     0.07,
     0.04
    ],
    [
     "2026-12-26",
     0.05,
     0.03,
     0.03,
     0.03
    ],
    [
     "2026-12-27",
     0.06,
     0.04,
     0.07,
     0.05
    ],
    [
     "2026-12-28",
     0.33,
     0.44,
     0.33,
     0.26
    ],
    [
     "2026-12-29",
     0.28,
     0.66,
     0.28,
     0.2
    ],
    [
     "2026-12-30",
     0.44,
     0.53,
     0.35,
     0.26
    ],
    [
     "2026-12-31",
     0.32,
     0.23,
     0.23,
     0.18
    ],
    [
     "2027-01-01",
     0.43,
     0.43,
     0.65,
     0.54
    ],
    [
     "2027-01-02",
     0.59,
     0.3,
     0.3,
     0.19
    ],
    [
     "2027-01-03",
     0.2,
     0.54,
     0.27,
     0.2
    ],
    [
     "2027-01-04",
     0.7,
     0.97,
     0.7,
     0.55
    ],
    [
     "2027-01-05",
     0.31,
     0.52,
     0.54,
     0.47
    ]
   ],
   "total": 26.08
  },
  "byHelperToday": {
   "Scout": 0.31,
   "Fixer": 0.52,
   "Ledger": 0.54,
   "Quill": 0.47
  },
  "byPerson": [
   [
    "Meera Nair",
    6.72,
    10
   ],
   [
    "Dev Shah",
    1.95,
    10
   ],
   [
    "Lina Roy",
    0.73,
    10
   ]
  ],
  "stops": {
   "models": "You stop it at $20",
   "computers": "You stop it at 2 h",
   "browsers": "You stop it at 30 min"
  }
 },
 "signUpsADay": [
  4,
  5,
  5,
  8,
  7,
  10,
  12
 ],
 "badAddresses": {
  "since": "Friday, January 1",
  "all": 7,
  "yesterday": 3
 },
 "activity": [
  [
   "You said yes to an email to Dev and Lina",
   "From your phone",
   "09:02"
  ],
  [
   "Fixer started a branch in lantern/website",
   "Allowed by itself",
   "08:58"
  ],
  [
   "Quill shared “Venue comparison” with march-launch",
   "You said yes",
   "08:56"
  ],
  [
   "Scout signed in to Northgate’s portal",
   "You took control for 2 minutes",
   "08:20"
  ],
  [
   "Ledger changed 6 cells in “March launch budget”",
   "Allowed by itself",
   "08:20"
  ],
  [
   "You connected Google Drive",
   "Only the March launch folder",
   "Yesterday"
  ],
  [
   "Wiglaf refused to send a card number",
   "It was in a customer’s message",
   "Yesterday"
  ],
  [
   "You invited Kabir Sen as a member",
   "From this browser",
   "Yesterday"
  ],
  [
   "Dev put version 7 of “Guest sign-up page” online",
   "Dev said yes",
   "Friday"
  ],
  [
   "You connected OpenRouter",
   "Only for your own work",
   "December 30"
  ]
 ],
 "theDay": [
  [
   "07:30",
   "Morning brief"
  ],
  [
   "07:58",
   "Rohan confirms 80"
  ],
  [
   "08:02",
   "Ledger reads the sales sheet"
  ],
  [
   "08:20",
   "Meera signs in at Northgate, Ledger fills the budget"
  ],
  [
   "08:41",
   "Priya says yes"
  ],
  [
   "09:02",
   "The channel talks about the venue"
  ],
  [
   "09:10",
   "Most screens"
  ],
  [
   "09:12",
   "Meera says yes to the badge email, on the phone"
  ],
  [
   "09:20",
   "Meera answers the visit question"
  ],
  [
   "09:31",
   "Kiran answers"
  ],
  [
   "09:35",
   "The checks are done, the pull request waits"
  ],
  [
   "09:38",
   "Meera tries the form on Fixer’s computer"
  ],
  [
   "09:41",
   "Meera opens the pull request"
  ],
  [
   "10:04",
   "Tamarind Foods writes back"
  ],
  [
   "10:20",
   "Two customers change their stage"
  ],
  [
   "10:38",
   "Ledger counts the tables"
  ],
  [
   "10:42",
   "Lina takes 5 tables away"
  ],
  [
   "10:52",
   "The invitation is saved"
  ],
  [
   "10:55",
   "Meera asks from the Mac"
  ],
  [
   "10:58",
   "Meera turns on Short films for the team"
  ],
  [
   "11:04",
   "The film is saved"
  ],
  [
   "11:15",
   "Meera says yes to the question for Pixel & Pine"
  ],
  [
   "11:40",
   "20 minutes to the call. Dev sees the fix"
  ],
  [
   "11:45",
   "Dev puts the fix live, version 8"
  ],
  [
   "11:50",
   "Meera says yes to Kiran, the badges are ordered"
  ],
  [
   "12:00",
   "The call with Rohan. The badge price ends"
  ],
  [
   "12:40",
   "Rohan gets the menu"
  ],
  [
   "14:15",
   "Who hasn’t replied"
  ],
  [
   "15:10",
   "Meera says yes, the contract goes to Priya"
  ],
  [
   "16:30",
   "Lina mails the sign-up link to the guest list"
  ],
  [
   "17:43",
   "The new menu goes live as version 9, and sign-ups stop"
  ],
  [
   "17:52",
   "Dev goes back to this morning’s version, 8"
  ],
  [
   "21:40",
   "End of the day"
  ],
  [
   "Fri 09:10",
   "Anu writes about the side gate"
  ],
  [
   "Fri 10:48",
   "In the cab to the Glasshouse"
  ]
 ],
 "screens": {
  "default": {
   "at": "2027-01-05T09:10",
   "as": "Meera"
  },
  "Takeover": {
   "at": "08:20"
  },
  "PhoneTakeover": {
   "at": "08:20"
  },
  "Sheet": {
   "at": "08:20"
  },
  "PhoneSheet": {
   "at": "08:20"
  },
  "Inbox": {
   "at": "09:35"
  },
  "Code": {
   "at": "09:35"
  },
  "PhoneCode": {
   "at": "09:35"
  },
  "Records": {
   "at": "10:20"
  },
  "PhoneRecords": {
   "at": "10:20"
  },
  "LiveCall": {
   "at": "11:40"
  },
  "LiveWhy": {
   "at": "11:40"
  },
  "LiveDev": {
   "at": "11:40",
   "as": "Dev"
  },
  "LiveAsk": {
   "at": "14:15"
  },
  "PhoneLiveAsk": {
   "at": "14:15"
  },
  "PhoneLiveAlarm": {
   "at": "17:52",
   "as": "Dev"
  },
  "PhoneLiveNight": {
   "at": "21:40",
   "note": "the venue still waits, so the Tasks tab keeps its dot"
  },
  "PhoneLiveCab": {
   "at": "2027-01-08T10:48"
  },
  "PhoneLiveWhy": {
   "at": "2027-01-08T10:48"
  },
  "SignIn": {
   "as": null,
   "state": "signed_out"
  },
  "PhoneSignIn": {
   "as": null,
   "state": "signed_out"
  },
  "Landing": {
   "as": null,
   "state": "signed_out"
  },
  "Welcome": {
   "as": "a new person",
   "state": "first_visit"
  },
  "PhoneWelcome": {
   "as": "a new person",
   "state": "first_visit"
  },
  "ComputerControl": {
   "at": "09:38"
  },
  "PhoneComputerControl": {
   "at": "09:38"
  },
  "PhoneBrief": {
   "at": "07:30"
  },
  "Brief": {
   "at": "07:30"
  },
  "PhoneYes": {
   "at": "09:12"
  },
  "PhoneMail": {
   "at": "09:35"
  },
  "Whiteboard": {
   "at": "10:40"
  },
  "PhoneViewer": {
   "at": "10:44"
  },
  "Design": {
   "at": "10:52"
  },
  "Film": {
   "at": "11:04"
  },
  "RecordsBoard": {
   "at": "10:20"
  },
  "Extension": {
   "at": "11:12"
  },
  "QuickBox": {
   "at": "10:55"
  },
  "LandingMore": {
   "as": null
  },
  "LandingPrices": {
   "as": null
  },
  "SignUp": {
   "as": null,
   "state": "signed_out"
  },
  "Invited": {
   "as": null,
   "state": "signed_out"
  },
  "PhoneOffline": {
   "state": "offline"
  },
  "MainHindi": {
   "language": "hi"
  }
 },
 "computers": {
  "line": "2 running, 1 stopped, 1 of your own",
  "rows": [
   {
    "id": "fixer",
    "name": "Fixer’s computer",
    "kind": "task",
    "helper": "Fixer",
    "task": "sign-up",
    "state": "running",
    "doing": "Running every check",
    "since": "08:36",
    "size": "2 cores, 4 GB, 20 GB disk",
    "spent": 0.02,
    "stops": "Stops 1 minute after the task ends",
    "running": [
     [
      "Website preview",
      "port 3000"
     ],
     [
      "Checks",
      "npm test"
     ],
     [
      "Build",
      "61%"
     ]
    ],
    "forMinutes": 34,
    "uses": {
     "processor": "64%",
     "memory": [
      "1.9",
      "4 GB"
     ],
     "disk": [
      "3.1",
      "20 GB"
     ]
    },
    "port": 3000
   },
   {
    "id": "scout",
    "name": "Scout’s browser",
    "kind": "browser",
    "helper": "Scout",
    "task": "photographers",
    "state": "running",
    "doing": "Reading portfolio 4 of 9",
    "since": "09:01",
    "spent": 0.03
   },
   {
    "id": "team",
    "name": "Lantern’s computer",
    "kind": "kept",
    "state": "stopped",
    "line": "Keeps its files between tasks",
    "disk": [
     "6.2 GB",
     "20 GB"
    ],
    "lastUsed": "Yesterday, by Ledger"
   },
   {
    "id": "meera-mac",
    "name": "Meera’s MacBook",
    "kind": "own",
    "state": "connected",
    "line": "Only the folder “Lantern 2027”",
    "screen": "off"
   }
  ],
  "hoursThisMonth": [
   "1 h 10 m",
   "2 h"
  ],
  "control": {
   "at": "2027-01-05T09:38",
   "why": "Meera tries the sign-up form herself before she says yes to the pull request",
   "left": "29:12"
  },
  "timeline": [
   [
    "08:36",
    "Started from the website’s copy"
   ],
   [
    "08:39",
    "Opened forms/signup.ts"
   ],
   [
    "08:44",
    "Fixed line 24"
   ],
   [
    "08:58",
    "Pushed the branch"
   ],
   [
    "09:04",
    "Ran every check"
   ],
   [
    "09:10",
    "Building"
   ]
  ],
  "code": {
   "repo": "lantern/website",
   "prompt": "fixer@lantern-website:~/website$",
   "tree": [
    "forms/signup.ts",
    "forms/email.ts",
    "forms/hint.tsx",
    "tests/signup.test.ts",
    "pages",
    "package.json"
   ],
   "added": {
    "forms/signup.ts": "+5 -1",
    "forms/email.ts": "new",
    "tests/signup.test.ts": "+21"
   },
   "diff": {
    "forms/signup.ts": [
     "@1",
     "+import { isEmail } from \"./email\"",
     "@22",
     " export async function submit(form) {",
     "   const email = form.email",
     "-  if (email.length > 3) {",
     "+  if (isEmail(email)) {",
     "     await signUp(email)",
     "+    track(\"signed_up\")",
     "   } else {",
     "+    showHint(\"Check the address\")",
     "+    return { ok: false, field: \"email\" }",
     "   }",
     " }"
    ],
    "forms/email.ts": [
     "const shape = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/",
     "",
     "export const isEmail = (x) => shape.test(x)"
    ],
    "tests/signup.test.ts from line 12": [
     "test('refuses \"abcd\"', async () => {",
     "  const answer = await submit({ email: \"abcd\" })",
     "  expect(answer.ok).toBe(false)",
     "  expect(answer.field).toBe(\"email\")",
     "})",
     ""
    ]
   },
   "checks": {
    "all": 42,
    "new": [
     "refuses \"abcd\"",
     "refuses \"meera@\"",
     "accepts \"meera@lantern.example\""
    ],
    "older": [
     "says what is wrong",
     "38 older checks"
    ],
    "seconds": "3.1s",
    "line": "42 passed, 0 failed, 3.1s"
   },
   "build": {
    "at0910": "61%",
    "files": 214,
    "seconds": "41 s"
   },
   "sameLines": 21,
   "preview": "localhost:3000/signup",
   "linesShown": {
    "old": [
     22,
     28
    ],
    "new": [
     23,
     32
    ]
   }
  },
  "controlNote": "The hint works. Make it a bit bigger?"
 },
 "sent": [
  {
   "to": "Dev and Lina",
   "at": "2027-01-05T09:02",
   "what": "Meera’s yes came from the phone"
  },
  {
   "to": "kiran@northgate.example",
   "cc": [
    "dev@lantern.example",
    "lina@lantern.example"
   ],
   "at": "2027-01-05T09:12",
   "subject": "Badges for March 14",
   "body": "Hi Kiran, can you print 120 badges for March 14, on the same stock as last time? If you can hold the ₹140 price, I’ll confirm today. Meera"
  },
  {
   "to": "LightHouse Audio",
   "at": "2026-12-30",
   "subject": "Sound and lights for March 14",
   "what": "Asked for a price, no answer"
  },
  {
   "to": "Kaveri Textiles",
   "at": "2026-12-29",
   "subject": "Offer, version 3"
  }
 ],
 "inbox": {
  "needAnswer": 3,
  "otherMails": 21,
  "lastRead": "09:06"
 },
 "channels": {
  "vendors": {
   "quietSince": "Monday",
   "guests": [
    "anu@glasshouse.example"
   ],
   "state": "An invitation being written"
  },
  "launch-evening": {
   "state": "Being made, not saved yet",
   "for": "March 14 itself: who does what, when people arrive, and the list at the door.",
   "people": [
    "Meera",
    "Dev",
    "Lina"
   ],
   "files": [
    "Venue comparison",
    "March launch budget"
   ],
   "howToWork": "Answer in two lines or less. Ask Lina about guests and Dev about the website. Use the times of the venue we book.",
   "helpers": [
    [
     "Quill",
     "Writes and compares"
    ],
    [
     "Ledger",
     "Keeps the budget"
    ],
    [
     "Scout",
     "Reads the web"
    ]
   ]
  }
 },
 "sales": {
  "weekStarts": [
   "2026-10-12",
   "2026-10-19",
   "2026-10-26",
   "2026-11-02",
   "2026-11-09",
   "2026-11-16",
   "2026-11-23",
   "2026-11-30",
   "2026-12-07",
   "2026-12-14",
   "2026-12-21",
   "2026-12-28"
  ],
  "revenueLakh": [
   4.7,
   6.4,
   5.5,
   7.4,
   6.8,
   8.9,
   8.2,
   10,
   9.2,
   11.4,
   10.5,
   12.4
  ],
  "orders": [
   12,
   16,
   14,
   19,
   17,
   22,
   21,
   25,
   23,
   29,
   27,
   31
  ],
  "rule": "The last full week, December 28 to January 3, against the week before it",
  "lastWeek": {
   "revenue": 1240000,
   "short": "₹12.4L",
   "orders": 31,
   "average": 40000,
   "change": "18%"
  },
  "weekBefore": {
   "revenue": 1050000,
   "orders": 27
  },
  "kinds": [
   [
    "Company events",
    14,
    560000,
    490000,
    "14%"
   ],
   [
    "Weddings",
    6,
    340000,
    295000,
    "15%"
   ],
   [
    "Launches",
    5,
    210000,
    145000,
    "45%"
   ],
   [
    "Workshops",
    6,
    130000,
    120000,
    "8%"
   ]
  ],
  "filters": [
   "Last 12 weeks",
   "Every kind of event",
   "Everyone who sells"
  ],
  "noDate": [
   [
    "Marigold Studio",
    1188,
    18000
   ],
   [
    "Orchard School",
    1203,
    12500
   ]
  ],
  "goesTo": [
   [
    "Meera",
    "In the chat, when it’s ready"
   ],
   [
    "Dev",
    "The same page, by link"
   ]
  ]
 },
 "signUpDays": {
  "from": "2026-12-29",
  "to": "2027-01-04",
  "days": [
   "Tue",
   "Wed",
   "Thu",
   "Fri",
   "Sat",
   "Sun",
   "Mon"
  ],
  "broken": [
   0,
   0,
   0,
   1,
   1,
   2,
   3
  ],
  "before": 13,
  "total": 64
 },
 "signUpsLastHour": {
  "from": "16:52",
  "to": "17:52",
  "fiveMinutes": [
   2,
   2,
   1,
   2,
   2,
   3,
   2,
   2,
   3,
   2,
   0,
   0
  ],
  "stoppedAt": "17:43",
  "sawAnError": 3,
  "why": "Lina mails the sign-up link to the guest list at 16:30",
  "marks": [
   "16:52",
   "17:12",
   "17:32",
   "17:52"
  ]
 },
 "workflows": [
  {
   "name": "Unpaid invoices",
   "sameAs": "runsByItself: Unpaid invoices",
   "when": "Fridays at 14:00",
   "ran": 14,
   "first": "2026-10-02",
   "last": "2027-01-01",
   "steps": [
    [
     "Every Friday at 2",
     "Or when you ask"
    ],
    [
     "Look for late invoices",
     "Desk, over 14 days"
    ],
    [
     "More than 30 days?",
     "Splits in two: No, Yes"
    ],
    [
     "Write a kind reminder",
     "Desk"
    ],
    [
     "Write a firm one",
     "Desk, copies Dev"
    ],
    [
     "Ask you before sending",
     "All of them on one card"
    ]
   ],
   "runs": [
    [
     "2027-01-01",
     "1 kind reminder, to Sahyadri Tours",
     "You said yes at 2:20 PM",
     "14:20"
    ],
    [
     "2026-12-25",
     "Nothing was 14 days late",
     "Nothing sent"
    ],
    [
     "2026-12-18",
     "2 kind reminders",
     "You changed one, then said yes"
    ]
   ],
   "firm": {
    "how": "Polite and short. Say the amount, the date, and that we need it this week.",
    "from": "The invoice and your last three emails with them",
    "copiesTo": "Dev Shah",
    "uses": [
     "Invoices",
     "Mail, read only"
    ],
    "next": "Nobody gets a firm one. Sahyadri Tours is 23 days late, and reaches 30 days on January 12.",
    "text": "Hi, the invoice for ₹1,20,000 was due on December 13. We need it this week. If something is wrong with it, please tell me today. Meera"
   }
  }
 ],
 "watches": [
  {
   "name": "Watch hotel prices",
   "helper": "Scout",
   "every": "hour",
   "under": 6000,
   "lastLook": "09:00",
   "nextLook": "10:00",
   "found": "None under ₹6,000 yet",
   "costs": 0
  }
 ],
 "ranToday": [
  [
   "07:30",
   "Morning brief"
  ],
  [
   "08:00",
   "Weekly sales page, still at it"
  ],
  [
   "09:00",
   "Watch hotel prices, none under ₹6,000"
  ]
 ],
 "marketplace": {
  "forThisWeek": [
   "Meeting prep"
  ],
  "items": [
   [
    "Meeting prep",
    "Skill",
    "Checked",
    "Reads the invite, your mail and past notes, and hands you one page before you walk in."
   ],
   [
    "Invoice chaser",
    "Skill",
    "Checked",
    "Writes to people who owe you, after you say yes."
   ],
   [
    "HubSpot",
    "Connection",
    "Checked",
    "Your customers and deals, always up to date."
   ],
   [
    "Pitch deck writer",
    "Skill",
    "From a user",
    "Turns your notes into ten slides."
   ],
   [
    "Hiring board",
    "Table",
    "Checked",
    "Every applicant, and the next step."
   ],
   [
    "Late train watch",
    "Skill",
    "From a user",
    "Tells you before you leave, not at the station."
   ],
   [
    "Sentry",
    "Connection",
    "Checked",
    "Shows Fixer what broke, for whom, and since when."
   ],
   [
    "Contract reader",
    "Skill",
    "Checked",
    "Points out what’s unusual before you sign."
   ],
   [
    "Notion",
    "Connection",
    "Checked",
    "Reads the pages you pick."
   ],
   [
    "Seating planner",
    "App",
    "From a user",
    "Drag your guests to their tables, also on a phone."
   ]
  ],
  "open": {
   "name": "HubSpot",
   "version": "1.4",
   "by": "HubSpot",
   "host": "mcp.hubspot.com",
   "may": [
    [
     "Read your customers and deals",
     "Without asking"
    ],
    [
     "Change a deal",
     "Asks you each time"
    ],
    [
     "Write to a customer",
     "Never. Wiglaf does that, with your yes"
    ]
   ],
   "after": "Your 7 customers are matched by email"
  }
 },
 "toolsPage": {
  "pinned": [
   "Customers",
   "Connections"
  ],
  "all": [
   "Documents",
   "Sheets",
   "Slides",
   "Apps",
   "Whiteboards",
   "Dashboards",
   "Designs",
   "Code",
   "Browser",
   "Computers",
   "Email",
   "Workflows"
  ],
  "offForTheTeam": [
   "Live control",
   "Short films"
  ],
  "turnedOnLater": [
   "Short films",
   "10:58"
  ]
 },
 "models": {
  "rows": [
   [
    "Open model, private",
    "DeepSeek V4.1 Flash",
    71
   ],
   [
    "Free pool",
    "Through your own OpenRouter",
    18
   ],
   [
    "On your computer",
    "2 models on Meera’s MacBook",
    11
   ]
  ],
  "keys": [
   [
    "OpenRouter",
    "only Meera",
    "2026-12-30"
   ],
   [
    "Lantern’s own server",
    "everyone",
    "models.lantern.example",
    "checked today"
   ]
  ],
  "helpers": {
   "Scout": "Free pool, then private",
   "Fixer": "Private",
   "Ledger": "Private",
   "Quill": "Private",
   "Desk": "On your computer, then private"
  }
 },
 "plans": {
  "file": "packages/billing/plans.json wins",
  "Free": {
   "price": 0,
   "people": 1,
   "privateMessages": 300,
   "computer": "2 h",
   "browser": "30 min",
   "files": "1 GB",
   "madeApps": 3
  },
  "Pro": {
   "price": 15,
   "people": 1,
   "privateMessages": 3000,
   "computer": "20 h",
   "browser": "5 h",
   "files": "20 GB"
  },
  "Team": {
   "price": 20,
   "per": "person",
   "same": "All of Pro, for each person",
   "files": "50 GB",
   "more": [
    "Shared channels",
    "Roles",
    "Plugins"
   ]
  },
  "Company": {
   "price": "Talk to us",
   "more": [
    "Company sign-in",
    "Directory",
    "Your own keeping rules",
    "A copy of the log"
   ]
  }
 },
 "billing": {
  "plan": "Team",
  "people": 3,
  "each": 20,
  "next": [
   "2027-02-01",
   60
  ],
  "withKabir": 80,
  "card": "4242",
  "paid": [
   [
    "2027-01-01",
    60
   ],
   [
    "2026-12-01",
    60
   ],
   [
    "2026-11-01",
    60
   ]
  ],
  "planHolds": {
   "privateMessages": 9000,
   "computers": "60 h",
   "browsers": "15 h",
   "files": "50 GB"
  },
  "used": {
   "privateMessages": 412,
   "computers": "1 h 10 m",
   "browsers": "12 min",
   "files": "7.4 GB"
  },
  "trying": [
   "Company",
   "2027-01-31"
  ]
 },
 "companySettings": {
  "domain": "lantern.example",
  "provedOn": "2026-12-18",
  "signIn": "Google Workspace",
  "certificateUntil": "2028-06",
  "mustUseIt": false,
  "directory": {
   "people": 3,
   "checked": "09:00",
   "missing": "Kabir Sen"
  },
  "whenSomeoneLeaves": [
   "shared work goes to Dev",
   "Keep 30 days"
  ],
  "keep": [
   [
    "Chats and mail it read",
    "2 years"
   ],
   [
    "Activity log",
    "7 years"
   ]
  ],
  "logGoesTo": [
   "logs.lantern.example",
   "09:09"
  ],
  "programKeys": [
   [
    "Website form",
    "2027-03-15"
   ],
   [
    "Sales export",
    "2027-06-30"
   ]
  ],
  "gone": "within 30 days",
  "members": [
   "Use free models",
   "Put pages online for anyone",
   "Connect their own accounts",
   "Live screens"
  ]
 },
 "invitation": {
  "to": "kabir@lantern.example",
  "role": "member",
  "sent": "2027-01-04",
  "until": "2027-01-11",
  "days": 7,
  "channel": "march-launch"
 },
 "memory": {
  "count": 41,
  "line": "41 things from your chats, mail and files",
  "items": [
   {
    "text": "Northgate prints the badges, on the same stock each time",
    "from": "From Kiran’s mail, December 22",
    "was": "Northgate prints on card",
    "on": "2026-12-22"
   },
   {
    "text": "You like short answers, with the price first",
    "from": "You said so",
    "on": "2026-11-12"
   },
   {
    "text": "The launch is on March 14 at 6 PM, for 120 people",
    "from": "You said so",
    "on": "2026-12-20"
   },
   {
    "text": "You would rather visit a place than look at photos",
    "from": "From 4 visits in your calendar",
    "on": "2026-12-18",
    "guess": true
   },
   {
    "text": "Rohan’s Kitchen has cooked for you since 2024",
    "from": "From your mail with Rohan",
    "on": "2026-12-21"
   },
   {
    "text": "You don’t take calls before 10",
    "from": "From your calendar",
    "on": "2026-12-14",
    "guess": true
   },
   {
    "text": "You sign your mails with just Meera",
    "from": "From the mails you sent",
    "on": "2026-11-03"
   },
   {
    "text": "Dev looks after the website",
    "from": "You said so",
    "on": "2026-10-20"
   },
   {
    "text": "Flowers came from Bloom & Co last year",
    "from": "From last year’s budget",
    "on": "2026-10-11"
   }
  ],
  "scout": [
   {
    "text": "You want prices with tax included",
    "from": "You said so",
    "on": "2026-12-14"
   },
   {
    "text": "Northgate’s portal signs you out after an hour",
    "from": "From today’s visit",
    "on": "2027-01-05T08:20"
   },
   {
    "text": "You like photographers who work outdoors",
    "from": "From the 3 you opened this morning",
    "on": "2027-01-05",
    "guess": true
   }
  ]
 },
 "helperPage": {
  "helper": "Scout",
  "howItWorks": "Look at prices first. Skip anyone without a price. Always give me the link.",
  "week": [
   [
    "Watched hotel prices, every hour",
    "None under ₹6,000 yet",
    "2027-01-05T09:00"
   ],
   [
    "Signed in to Northgate’s portal",
    "You took control for 2 minutes",
    "2027-01-05T08:20"
   ],
   [
    "Saved 9 pictures of the Glasshouse",
    "In your Library",
    "2027-01-04"
   ],
   [
    "Read the websites of 3 venues",
    "For Quill’s venue comparison",
    "2027-01-04"
   ]
  ],
  "mayUse": [
   "Browser",
   "Search",
   "Google Calendar"
  ]
 },
 "takeover": {
  "site": "portal.northgate.example",
  "title": "Look up last time’s badges",
  "at": "08:20",
  "left": "28:14",
  "lasted": "2 minutes",
  "most": "30 minutes",
  "page": [
   "Northgate Print",
   "Sign in to see your orders",
   "Badges, proofs and print",
   "For events of every size."
  ],
  "tellScout": "It’s the order for last year’s launch."
 },
 "devices": {
  "signedIn": [
   [
    "Chrome on Meera’s MacBook",
    "Pune",
    "now"
   ],
   [
    "Meera’s phone",
    "Wiglaf app",
    "2027-01-05T09:02"
   ],
   [
    "Safari on an iPad",
    "Mumbai",
    "2026-12-21"
   ]
  ],
  "passkeys": [
   [
    "Meera’s MacBook",
    "2026-10-01"
   ],
   [
    "Meera’s phone",
    "2026-10-01"
   ]
  ],
  "extension": "Chrome extension",
  "folder": "Lantern 2027"
 },
 "settings": {
  "brief": "Weekdays at 07:30",
  "lookIn": "Off",
  "evening": "Weekdays at 21:30",
  "quiet": [
   "22:00",
   "07:30"
  ],
  "language": "English",
  "zone": "Kolkata",
  "suggestTasks": 3,
  "look": "Like my computer",
  "freeModelsMayRead": [
   "The open web"
  ],
  "copyTakes": "10 minutes",
  "deletedWithin": "30 days",
  "dayShows": [
   "07:00",
   "16:00"
  ]
 },
 "mac": {
  "at": "10:55",
  "folder": "Lantern 2027",
  "files": [
   [
    "March launch",
    "8 files"
   ],
   [
    "Customers",
    "31 files"
   ],
   [
    "Old budget 2026.xlsx",
    "Opened by Ledger today"
   ],
   [
    "Logo, white.png",
    "2 MB"
   ],
   [
    "Catering list.docx",
    "Monday"
   ],
   [
    "House rules.pdf",
    "2025"
   ],
   [
    "Sales 2025.xlsx",
    "Jan 2026"
   ],
   [
    "Stage light test.jpg",
    "4 MB"
   ],
   [
    "Notes from Rohan.docx",
    "Monday"
   ]
  ],
  "ledgerRead": [
   "Old budget 2026.xlsx",
   "08:14"
  ],
  "models": 2,
  "notes": [
   "Notes from Rohan",
   "Buffet or served at the table? The buffet is ₹1,200 a person.",
   "They need the last number of guests a week before.",
   "Call at 12."
  ],
  "asked": [
   [
    "10:54",
    "How many seats are left for March 14?",
    "56 of 120 seats are left. 64 people signed up, and 16 more are invited."
   ],
   [
    "10:55",
    "What did Rohan say about the number of guests?",
    "80 is fine. They also asked for the menu today, and you’re calling them at 12."
   ]
  ],
  "shortcut": [
   "Cmd",
   "Shift",
   "Space"
  ],
  "menuBar": [
   "Files",
   "Edit",
   "View",
   "Window"
  ]
 },
 "extension": {
  "at": "11:12",
  "tabs": [
   "Mail",
   "Calendar",
   "Pixel & Pine, ask for a date",
   "My bank",
   "Old budget 2026"
  ],
  "lentAgo": "4 minutes",
  "page": {
   "host": "pixelandpine.example/ask",
   "name": "Pixel & Pine",
   "says": "We photograph evenings that only happen once.",
   "since": 2019,
   "place": "Koregaon Park, Pune",
   "price": 35000,
   "hours": 6,
   "picturesIn": "3 days",
   "words": "Launches, dinners and concerts in Pune since 2019."
  },
  "form": {
   "name": "Meera Nair",
   "day": "2027-03-14",
   "from": "18:00",
   "about": "A spring launch for 120 guests in Pune. Are you free, and is ₹35,000 still the price?",
   "email": "meera@lantern.example"
  },
  "sent": "11:15"
 },
 "chat": {
  "since": "October",
  "days": [
   {
    "day": "2027-01-04",
    "lines": [
     [
      "16:12",
      "Quill",
      "All three are free on March 14. I’d take the Glasshouse: you can set up the evening before."
     ]
    ],
    "did": [
     "Read 3 quotes and 3 websites",
     "2m 10s"
    ]
   },
   {
    "day": "2027-01-05",
    "lines": [
     [
      "09:08",
      "Meera",
      "Ask Northgate for 120 badges at the same price"
     ],
     [
      "09:09",
      "Wiglaf",
      "the card: Send this email to 3 people?"
     ],
     [
      "09:10",
      "Scout",
      "9 photographers show their prices. The middle one is ₹35,000, and the cheapest asks ₹18,000."
     ]
    ],
    "did": [
     "Read 2 emails, checked the budget",
     "40s"
    ]
   }
  ],
  "phone": [
   [
    "Meera",
    "And how many seats are left?"
   ],
   [
    "Wiglaf",
    "56 of 120. So far 64 people have signed up, and three of them asked for vegetarian food.",
    "Counted the sign-ups",
    "4s"
   ],
   [
    "Meera",
    "Can we still afford a band?"
   ],
   [
    "Wiglaf",
    "Yes, if the band and the sound stay under ₹1,54,700."
   ]
  ],
  "spoken": [
   "0:07",
   "Ask LightHouse Audio for their price again, and say we need it by Friday"
  ],
  "waitsOffline": "Remind me to bring the guest list on Friday",
  "today": "Your caterer confirmed 80 people this morning. One email needs your yes, one may not have gone out, and the venue is yours to pick."
 },
 "brief": {
  "at": "07:30",
  "title": "Five things today, one by noon",
  "line": "The launch is 68 days away, and 64 of 120 seats are taken.",
  "items": [
   [
    "Order the badges before noon",
    "Northgate’s ₹140 price ends at 12. The email to Kiran is written.",
    "Kiran’s offer, in your mail"
   ],
   [
    "Call the caterer at noon",
    "Rohan still needs your final number, and the menu: buffet or served.",
    "Your calendar, 12:00 to 1:00 PM"
   ],
   [
    "Pick the March 14 venue",
    "The Glasshouse keeps the evening for you until Friday. Two others are free.",
    "Glasshouse Events, yesterday"
   ],
   [
    "Sahyadri Tours is 23 days late",
    "Their invoice is for ₹1,20,000, and was due on December 13.",
    "Unpaid invoices, read at 7:28 AM"
   ],
   [
    "No price yet for sound and lights",
    "You asked LightHouse Audio on Wednesday, and they haven’t answered.",
    "Your mail of December 30"
   ]
  ],
  "done": [
   [
    "Three quotes read, and a first draft",
    "Quill, in Venue comparison"
   ],
   [
    "9 pictures of the Glasshouse",
    "Scout, in your Library"
   ],
   [
    "7 wrong addresses in the sign-ups",
    "Fixer, wants to fix the form"
   ]
  ],
  "nothingToSay": "GitHub, Google Drive, and 21 other mails."
 },
 "live": {
  "call": {
   "at": "11:40",
   "minutesTo": 20,
   "people": [
    [
     80,
     "What you told Rohan"
    ],
    [
     90,
     "With 10 to spare"
    ]
   ],
   "moveTo": "15:00",
   "why": [
    "Your calendar says “Call the caterer” at noon",
    "Rohan asked for the menu at 7:58 AM",
    "The guest list and the budget have the numbers"
   ]
  },
  "dev": {
   "at": "11:40",
   "title": "The sign-up fix is ready for you",
   "checks": 42,
   "lines": 6,
   "also": [
    [
     "Review Lina’s change",
     "Seating page, 38 lines"
    ],
    [
     "Slow page on old phones",
     "14 people since Monday"
    ]
   ]
  },
  "ask": {
   "at": "14:15",
   "asked": "“Who still hasn’t replied, and what is it costing us?”",
   "from": [
    "11 emails",
    "3 threads with no answer",
    "7 rows",
    "68 days away"
   ],
   "nudges": [
    [
     "LightHouse Audio",
     "Hi, did you get to the price for sound and lights on March 14? We have to order by Sunday. Meera"
    ],
    [
     "Pixel & Pine",
     "Hi, are you free on March 14, from 6 to 10 PM? We’d like to decide on Friday. Meera"
    ],
    [
     "Bloom & Co",
     "Hi, can you deliver the flowers on March 14 before noon? We start setting up at 2. Meera"
    ]
   ]
  },
  "alarm": {
   "at": "17:52",
   "title": "Sign-ups stopped 9 minutes ago",
   "said": "Something went wrong"
  },
  "night": {
   "at": "21:40",
   "done": [
    "Rohan has the menu: buffet for 80, ₹96,000",
    "Badges are ordered: 120 at ₹140, here on March 9",
    "The sign-up page works again: Dev put this morning’s version back",
    "The venue can wait: held until Friday, and you visit at 11"
   ],
   "tomorrow": [
    "09:00",
    "Pick the photographer",
    "Scout narrowed it to two"
   ],
   "moveTo": "10:00"
  },
  "cab": {
   "at": "2027-01-08T10:48",
   "minutes": 12,
   "meets": "Anu, at the side gate",
   "look": [
    [
     "Power for the band",
     "The quote doesn’t say how much"
    ],
    [
     "Rain plan",
     "Where do 80 people stand?"
    ],
    [
     "Side gate after 9 PM",
     "For the caterer’s van"
    ]
   ],
   "anuWrote": "09:10"
  }
 },
 "landing": {
  "freeFor": "1 person",
  "helpers": "The five from helpers",
  "year": 2027,
  "linkWorks": "once, for 10 minutes",
  "brand": [
   "wiglaf",
   "Wiglaf",
   "wiglaf.ai",
   "The one who stays.",
   "Beowulf"
  ],
  "stores": [
   "iPhone",
   "Android",
   "Mac",
   "Windows",
   "Linux"
  ],
  "signInWith": [
   "Google",
   "Apple",
   "a passkey",
   "an email link"
  ]
 },
 "whatIf": {
  "States and PhoneStates": [
   "You’ve used this month’s $20",
   "Today’s $5 is used up",
   "Google Drive didn’t answer. Next try at 9:20.",
   "I’ll try again in 2 minutes.",
   "This ran out at noon",
   "All 4 helpers are paused",
   "You’re offline. This is from 9:04 AM."
  ],
  "PhoneYes": [
   "print 120 badges for March 14",
   "print 130 badges for March 14",
   "Already sent at 9:12 AM"
  ],
  "changedAt": "09:11",
  "report": "Riverside Hall has 150 seats, not 120.",
  "PhoneAndroid": "84%"
 }
};
/** By the name of the file in the story and its version: "venue-comparison 4". */
export const fileHashes: Readonly<Record<string, string>> = {
 "venue-comparison 1": "1ddd0f228236ad56c83df3b594e2fac0753198bf5d38c8db80b7fc7cbf919579",
 "venue-comparison 2": "235b7f662ae30d76a2108048597aec0617e80ebb3631a26a521dca489c940cce",
 "venue-comparison 3": "10bc44ac452761db660ec470259837510a6c48f9f31e6ef078e049d7775e44a8",
 "venue-comparison 4": "17a565e05d6d2d099a3188e9e0dd4fff8abb72bc6eb2a1d52e4a52b80b3ebbea",
 "march-launch-budget 1": "86731114ed13b8865118f1e3ed82df9ccc3bd9d2d40548cd2e98706096e9990e",
 "guest-sign-up 7": "cb0202b0e89df4edb08e14a6f77033b3116624f798bd33bbe7de64be6c6dfa10",
 "guest-sign-up 8": "1d910085cdb868def84d5d21e086903b87fb22d386111224d5878f9181561121",
 "guest-sign-up 9": "4b7695fc2fba464769a5d240745d3f4d76196ea69b1923286820f28b47d59ba0",
 "launch-story 1": "0f7116624ed287568925e9b502dac3dcd16a5c7b4e590f8f5a93191bc4f71631",
 "weekly-sales 1": "0853f28b9ebbcef75f93fd379ad6ebbc5bec1d0c536ccdefea29ee11b8bf3a9e",
 "seating-ideas 1": "ba263ae79ce9ca5e37ec4007d0b0e5ea5f9b09145640962ae6145ae16375ac9b",
 "glasshouse-photos 1": "87e8694810b9b1a295457ddfb85562b60152d516a8f168662091b537e4e7ed18",
 "contract-kaveri 1": "4c5ecfb54b92c0048463db7a58f354020eab07d0db349873b090ca0a4a5c007f",
 "offer-kaveri 3": "81ba3975d95d437f3cd165c51c84483ba2f36ff1da31c89e10de5399c68a3ebb",
 "sales-sheet 1": "608102713ce4be47ed4f3b4d944bfe2d42c4822312fed9bfc4304bab3950d8bf",
 "morning-brief 1": "67d3ed3d0fdf4b560b405dcc6971bbdb7dadeee4cc8be52d20a943020c6748d3",
 "launch-invitation 1": "35552e1c0b1345b87d84372e58895284cfb0d65ba753a433c2880c9bcc7f48b4",
 "launch-film 1": "1db71f4c4a35af2dda27285f42a1d237c1647bdac52b0a0d22ba2f15255d040b"
};
