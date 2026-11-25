/**
 * The twelve sample knowledge sources that orbit in the hero. They belong to an invented
 * bakery so the demo reads like a real business, and they are plain data: no images, every
 * cover is drawn in CSS.
 */

export type Kind = "Page" | "PDF" | "FAQ" | "Note";

export const KIND_LABEL: Record<Kind, string> = {
  Page: "Pages",
  PDF: "PDFs",
  FAQ: "FAQs",
  Note: "Notes",
};

export const KINDS: Kind[] = ["Page", "PDF", "FAQ", "Note"];

export interface SourceItem {
  id: string;
  title: string;
  kind: Kind;
  /** Where it came from, shown in the detail view. */
  origin: string;
  /** "1 page", "12 pages", "1 answer". */
  size: string;
  added: string;
  /** What the assistant learned from it. */
  note: string;
  cover: string;
  spine: string;
  endpaper: string;
  /** Text colour on the cover. */
  ink: "light" | "dark";
}

export const ITEMS: SourceItem[] = [
  {
    id: "delivery",
    title: "Delivery and hours",
    kind: "Page",
    origin: "larkspur-bakery.example/delivery",
    size: "1 page",
    added: "2 days ago",
    note: "We deliver within five miles on Sundays between 10am and 2pm. Weekday delivery runs until 6pm.",
    cover: "#3978f6",
    spine: "#2563d9",
    endpaper: "#f5f4f0",
    ink: "light",
  },
  {
    id: "spring-menu",
    title: "Spring menu",
    kind: "PDF",
    origin: "spring-menu.pdf",
    size: "4 pages",
    added: "5 days ago",
    note: "Hot cross buns, lemon tarts and sourdough are on the spring menu. Prices are listed per item and per box of six.",
    cover: "#171717",
    spine: "#000000",
    endpaper: "#e9c9a8",
    ink: "light",
  },
  {
    id: "change-order",
    title: "Can I change my order?",
    kind: "FAQ",
    origin: "Written by you",
    size: "1 answer",
    added: "1 week ago",
    note: "Yes. You can change an order up to 24 hours before pickup or delivery by calling the shop.",
    cover: "#e9c9a8",
    spine: "#cfa97e",
    endpaper: "#3978f6",
    ink: "dark",
  },
  {
    id: "about",
    title: "About Larkspur",
    kind: "Note",
    origin: "Written by you",
    size: "1 note",
    added: "1 week ago",
    note: "A family bakery since 2009, baking slowly with local flour. Everything is made fresh each morning.",
    cover: "#8fb39a",
    spine: "#6f9a7c",
    endpaper: "#f5f4f0",
    ink: "dark",
  },
  {
    id: "cakes",
    title: "Cake orders",
    kind: "Page",
    origin: "larkspur-bakery.example/cakes",
    size: "1 page",
    added: "2 days ago",
    note: "Custom cakes need three days' notice. Gluten-free and vegan options are available on request.",
    cover: "#1d3f94",
    spine: "#142d6e",
    endpaper: "#f5f4f0",
    ink: "light",
  },
  {
    id: "wedding",
    title: "Wedding brochure",
    kind: "PDF",
    origin: "wedding-brochure.pdf",
    size: "12 pages",
    added: "3 weeks ago",
    note: "Wedding cakes start at three tiers. Tastings are free and booked two weeks ahead.",
    cover: "#e8e4da",
    spine: "#c9c3b3",
    endpaper: "#171717",
    ink: "dark",
  },
  {
    id: "phone",
    title: "Do you take phone orders?",
    kind: "FAQ",
    origin: "Written by you",
    size: "1 answer",
    added: "1 week ago",
    note: "Yes. Call the shop between 8am and 4pm, Tuesday to Saturday, and we will take your order.",
    cover: "#d9694a",
    spine: "#b9502f",
    endpaper: "#f5f4f0",
    ink: "light",
  },
  {
    id: "hours",
    title: "Opening hours",
    kind: "Note",
    origin: "Written by you",
    size: "1 note",
    added: "1 week ago",
    note: "Open Tuesday to Saturday, 8am to 4pm. Closed on Sundays and Mondays, except for pre-booked deliveries.",
    cover: "#5f8a6c",
    spine: "#486f55",
    endpaper: "#f5f4f0",
    ink: "light",
  },
  {
    id: "allergens",
    title: "Allergen guide",
    kind: "Page",
    origin: "larkspur-bakery.example/allergens",
    size: "1 page",
    added: "4 days ago",
    note: "Every product is baked in a kitchen that handles nuts, milk, eggs, wheat and sesame.",
    cover: "#cfdcfb",
    spine: "#aebfe9",
    endpaper: "#171717",
    ink: "dark",
  },
  {
    id: "prices",
    title: "Price list",
    kind: "PDF",
    origin: "price-list.pdf",
    size: "2 pages",
    added: "5 days ago",
    note: "Loaves from £4.50. Celebration cakes from £38. Delivery is free over £30 within five miles.",
    cover: "#2b2b2b",
    spine: "#121212",
    endpaper: "#8fb39a",
    ink: "light",
  },
  {
    id: "refunds",
    title: "Refunds and returns",
    kind: "FAQ",
    origin: "Written by you",
    size: "1 answer",
    added: "2 weeks ago",
    note: "If something is not right, tell us within 24 hours and we will replace it or refund you.",
    cover: "#f2d9bf",
    spine: "#dcb98f",
    endpaper: "#d9694a",
    ink: "dark",
  },
  {
    id: "contact",
    title: "Contact us",
    kind: "Note",
    origin: "Written by you",
    size: "1 note",
    added: "1 week ago",
    note: "Call 020 7946 0000 or email hello@larkspur-bakery.example. We reply within one working day.",
    cover: "#c5d8cb",
    spine: "#9fbca8",
    endpaper: "#171717",
    ink: "dark",
  },
];

/** Resting tilt of each book on the ring, in degrees. */
export const BASE_TILTS = [-16, 12, -8, 15, -13, 9, -18, 11, -6, 17, -12, 7];

/** A stable pseudo-random number per book, used to vary depth and scale. */
export const SEEDS = ITEMS.map((_, i) => Math.sin(i * 91.7) * 0.5 + 0.5);

/** Case- and accent-insensitive text for matching. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function matches(item: SourceItem, query: string): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  const hay = fold(`${item.title} ${item.kind} ${KIND_LABEL[item.kind]} ${item.note}`);
  // every word typed must appear somewhere
  return q.split(/\s+/).every((w) => hay.includes(w));
}
