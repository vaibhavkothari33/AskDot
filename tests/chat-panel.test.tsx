import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ChatPanel } from "@/components/chat/chat-panel";
import { encodeSse } from "@/lib/sse";
import type { ChatEvent } from "@/lib/chat-events";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const KNOWLEDGE = "/dashboard/assistants/a1/knowledge";
const CONVO = "3f1c2a4e-1111-4222-8333-444455556666";

function sse(events: ChatEvent[], opts: { chunked?: boolean } = {}) {
  const enc = new TextEncoder();
  const wire = events.map(encodeSse).join("");
  const parts = opts.chunked
    ? [wire.slice(0, 15), wire.slice(15, 70), wire.slice(70)]
    : [wire];
  return new Response(
    new ReadableStream({
      start(c) {
        for (const p of parts) c.enqueue(enc.encode(p));
        c.close();
      },
    }),
    { status: 200, headers: { "content-type": "text/event-stream" } },
  );
}

const meta: ChatEvent = { type: "meta", conversationId: CONVO };
const done = (over: Partial<Extract<ChatEvent, { type: "done" }>> = {}): ChatEvent => ({
  type: "done",
  messageId: "m1",
  usedFallback: false,
  sources: [],
  ...over,
});

function mockFetch(...responses: (Response | (() => Promise<Response>))[]) {
  const fn = vi.fn();
  for (const r of responses)
    fn.mockImplementationOnce(typeof r === "function" ? r : async () => r);
  vi.stubGlobal("fetch", fn);
  return fn;
}

function renderPanel(suggestions: string[] = []) {
  render(
    <ChatPanel assistantId="a1" suggestions={suggestions} knowledgeHref={KNOWLEDGE} />,
  );
  return screen.getByLabelText("Your question") as HTMLTextAreaElement;
}

async function ask(input: HTMLTextAreaElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
}

describe("ChatPanel", () => {
  it("shows an empty state with starter questions that send when clicked", async () => {
    const fetchFn = mockFetch(sse([meta, { type: "delta", text: "Yes." }, done()]));
    renderPanel(["Do you deliver on Sundays?"]);
    expect(screen.getByText("Ask your assistant anything")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Do you deliver on Sundays?" }));
    await screen.findByText("Yes.");
    expect(JSON.parse(fetchFn.mock.calls[0][1].body).message).toBe(
      "Do you deliver on Sundays?",
    );
  });

  it("streams an answer, renders citation badges and source links safely, then keeps the conversation id", async () => {
    const fetchFn = mockFetch(
      sse(
        [
          meta,
          { type: "delta", text: "We open " },
          { type: "delta", text: "at nine [1]." },
          done({
            sources: [
              {
                n: 1,
                title: "Opening hours",
                url: "https://larkspur.example/hours",
                kind: "website",
              },
              { n: 2, title: "Menu.pdf", url: null, kind: "file" },
            ],
          }),
        ],
        { chunked: true },
      ),
      sse([meta, { type: "delta", text: "Sure." }, done()]),
    );
    const input = renderPanel();

    await ask(input, "When do you open?");
    await screen.findByText(/We open/);
    await waitFor(() => expect(screen.getByLabelText("Sources")).toBeTruthy());

    // the typed text is cleared and the question is shown
    expect(input.value).toBe("");
    expect(screen.getByText("When do you open?")).toBeTruthy();
    // citation marker became a badge
    expect(document.querySelector("sup")?.textContent).toBe("1");
    expect(document.body.textContent).not.toContain("[1]");

    const link = screen.getByRole("link", { name: /Opening hours/ });
    expect(link.getAttribute("href")).toBe("https://larkspur.example/hours");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    // a source without a URL is plain text, not a link
    expect(screen.queryByRole("link", { name: /Menu\.pdf/ })).toBeNull();
    expect(screen.getByText("Menu.pdf")).toBeTruthy();

    // first request starts a conversation; the follow-up continues it, with a fresh message id
    const first = JSON.parse(fetchFn.mock.calls[0][1].body);
    expect(first.conversationId).toBeUndefined();
    expect(first.clientMessageId).toMatch(/^[0-9a-f-]{36}$/);

    await ask(input, "And on Sunday?");
    await screen.findByText("Sure.");
    const second = JSON.parse(fetchFn.mock.calls[1][1].body);
    expect(second.conversationId).toBe(CONVO);
    expect(second.clientMessageId).not.toBe(first.clientMessageId);
  });

  it("never renders reply text as HTML, and never links non-http(s) URLs", async () => {
    mockFetch(
      sse([
        meta,
        { type: "delta", text: '<img src=x onerror="alert(1)"> <b>bold</b> [1]' },
        done({
          sources: [{ n: 1, title: "Evil", url: "javascript:alert(1)", kind: "website" }],
        }),
      ]),
    );
    const input = renderPanel();
    await ask(input, "hi");
    await screen.findByText(/<b>bold<\/b>/);

    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("b")).toBeNull();
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
    expect(screen.queryByRole("link", { name: /Evil/ })).toBeNull();
    expect(screen.getByText("Evil")).toBeTruthy(); // shown as plain text instead
  });

  it("explains a fallback answer and links to the knowledge page", async () => {
    mockFetch(
      sse([
        meta,
        { type: "delta", text: "Sorry, call us." },
        done({ usedFallback: true }),
      ]),
    );
    const input = renderPanel();
    await ask(input, "Do you sell cars?");
    await screen.findByText("Sorry, call us.");
    const note = await screen.findByText(/Nothing in your knowledge matched/);
    expect(note).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add knowledge" }).getAttribute("href")).toBe(
      KNOWLEDGE,
    );
  });

  it("shows API errors (such as rate limiting) and retries with the same question", async () => {
    const fetchFn = mockFetch(
      new Response(
        JSON.stringify({
          error: { code: "rate_limited", message: "Slow down, please." },
        }),
        {
          status: 429,
        },
      ),
      sse([meta, { type: "delta", text: "Back again." }, done()]),
    );
    const input = renderPanel();
    await ask(input, "hello?");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Slow down, please.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Back again.");
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).message).toBe("hello?");
  });

  it("keeps partial text when the stream reports an error, and shows the safe message", async () => {
    mockFetch(
      sse([
        meta,
        { type: "delta", text: "We open at" },
        {
          type: "error",
          code: "unavailable",
          message: "The assistant is unavailable right now. Please try again later.",
        },
      ]),
    );
    const input = renderPanel();
    await ask(input, "hours?");
    await screen.findByText("We open at");
    expect((await screen.findByRole("alert")).textContent).toContain(
      "unavailable right now",
    );
  });

  it("reports an interrupted connection when the stream ends without a result", async () => {
    mockFetch(sse([meta, { type: "delta", text: "Partial" }]));
    const input = renderPanel();
    await ask(input, "hours?");
    expect((await screen.findByRole("alert")).textContent).toContain("interrupted");
  });

  it("reports a network failure", async () => {
    mockFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    const input = renderPanel();
    await ask(input, "hours?");
    expect((await screen.findByRole("alert")).textContent).toContain(
      "couldn't reach the server",
    );
  });

  it("sends on Enter but not on Shift+Enter, and ignores empty input", async () => {
    const fetchFn = mockFetch(sse([meta, { type: "delta", text: "ok" }, done()]));
    const input = renderPanel();

    fireEvent.keyDown(input, { key: "Enter" }); // empty
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" }); // whitespace only
    expect(fetchFn).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Send message" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.change(input, { target: { value: "line one" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(fetchFn).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    await screen.findByText("ok");
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("stops generating when asked, keeps what was written, and re-enables the composer", async () => {
    let started!: () => void;
    const begun = new Promise<void>((r) => (started = r));
    mockFetch((): Promise<Response> => {
      started();
      return new Promise<Response>((_resolve, reject) => {
        // never answers; rejects when the request is aborted
        const ctrl = (fetch as unknown as { mock: { calls: [string, RequestInit][] } })
          .mock.calls[0][1].signal;
        ctrl?.addEventListener("abort", () =>
          reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
        );
      });
    });
    const input = renderPanel();
    await ask(input, "long question");
    await begun;

    fireEvent.click(await screen.findByRole("button", { name: "Stop generating" }));
    await screen.findByRole("button", { name: "Send message" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("starts a fresh conversation with 'New conversation'", async () => {
    const fetchFn = mockFetch(
      sse([meta, { type: "delta", text: "First." }, done()]),
      sse([
        { type: "meta", conversationId: "11111111-1111-4111-8111-111111111111" },
        { type: "delta", text: "Second." },
        done(),
      ]),
    );
    const input = renderPanel();
    await ask(input, "one");
    await screen.findByText("First.");

    fireEvent.click(screen.getByRole("button", { name: /New conversation/ }));
    expect(screen.queryByText("First.")).toBeNull();
    expect(screen.getByText("Ask your assistant anything")).toBeTruthy();

    await ask(input, "two");
    await screen.findByText("Second.");
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).conversationId).toBeUndefined();
  });

  it("enforces the question length limit in the composer", () => {
    const input = renderPanel();
    expect(input.maxLength).toBe(2000);
  });

  it("has accessible names for the log, composer and controls", () => {
    const input = renderPanel();
    expect(screen.getByRole("log", { name: "Conversation" })).toBeTruthy();
    expect(input.getAttribute("id")).toBe("chat-input");
    expect(screen.getByRole("button", { name: "Send message" })).toBeTruthy();
  });
});

describe("ChatPanel: links in answers", () => {
  const source = {
    n: 1,
    title: "Sythra",
    url: "https://www.sythra.ai/about",
    kind: "website" as const,
  };

  it("links addresses on the answer's own domain, keeps the final full stop outside the link, and nothing else", async () => {
    mockFetch(
      sse([
        meta,
        {
          type: "delta",
          text: 'Visit https://www.sythra.ai/. Or log in at https://evil.example/login and javascript:alert(1) and <a href="https://evil.example">x</a> [1]',
        },
        done({ sources: [source] }),
      ]),
    );
    const input = renderPanel();
    await ask(input, "website?");
    await screen.findByText(/Visit/);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "https://www.sythra.ai/" })).toBeTruthy(),
    );

    const link = screen.getByRole("link", { name: "https://www.sythra.ai/" });
    expect(link.getAttribute("href")).toBe("https://www.sythra.ai/");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.textContent).not.toMatch(/\.$/);

    // only that link and the source chip exist: other addresses stay plain text
    const hrefs = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["https://www.sythra.ai/", "https://www.sythra.ai/about"]);
    expect(document.body.textContent).toContain("https://evil.example/login");
    expect(document.querySelector("a[href*=evil]")).toBeNull();
    expect(document.querySelector("a[href^=javascript]")).toBeNull();
  });

  it("also allows subdomains of a source's domain", async () => {
    mockFetch(
      sse([
        meta,
        { type: "delta", text: "Book at https://book.sythra.ai/now" },
        done({ sources: [source] }),
      ]),
    );
    const input = renderPanel();
    await ask(input, "book?");
    const link = await screen.findByRole("link", { name: "https://book.sythra.ai/now" });
    expect(link.getAttribute("href")).toBe("https://book.sythra.ai/now");
  });

  it("makes no address clickable when the answer has no sources", async () => {
    mockFetch(
      sse([
        meta,
        { type: "delta", text: "See https://sythra.ai/" },
        done({ sources: [] }),
      ]),
    );
    const input = renderPanel();
    await ask(input, "site?");
    await screen.findByText(/See https:\/\/sythra\.ai/);
    expect(document.querySelectorAll("a")).toHaveLength(0);
  });
});
