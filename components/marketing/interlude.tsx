import { PixelArt } from "@/components/ui/pixel-art";

/** A little shop with a chat bubble over the door, 22 x 18. */
const SHOP = [
  "..............kkkkkkk.",
  ".............kbbbbbbbk",
  ".............kbwbwbwbk",
  ".............kbbbbbbbk",
  "..............kkbkkkk.",
  "................k.....",
  ".kkkkkkkkkkkkkkkk.....",
  "krrwwrrwwrrwwrrwwk....",
  "krrwwrrwwrrwwrrwwk....",
  ".krwkkrwkkrwkkrwk.....",
  ".kpppppppppppppppk....",
  ".kpkkkkppppkkkkkpk....",
  ".kpkbbkppppkwwwkpk....",
  ".kpkbbkppppkwwwkpk....",
  ".kpkkkkppppkwkwkpk....",
  ".kppppppppppkwwwkk....",
  ".kppppppppppkwwwkk....",
  "kkkkkkkkkkkkkkkkkkk...",
];

/** A short, playful line between sections: one pixel drawing and one sentence. */
export function Interlude() {
  return (
    <section className="mx-auto mt-28 flex w-full max-w-4xl flex-col items-center gap-8 px-4 text-center sm:mt-40 sm:flex-row sm:gap-12 sm:px-6 sm:text-left">
      <PixelArt
        art={SHOP}
        colors={{ r: "#d9694a", k: "currentColor" }}
        className="w-40 shrink-0 sm:w-52"
      />
      <p className="text-2xl leading-snug font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
        It lives on your website.
        <span className="text-muted-foreground block">
          Anywhere you can add one script tag.
        </span>
      </p>
    </section>
  );
}
