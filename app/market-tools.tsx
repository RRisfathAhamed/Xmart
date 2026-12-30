"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  BellRing,
  Sparkles,
  MessagesSquare,
  X,
} from "lucide-react";
import { action } from "./action";

export function Finder({ remember, Card }: any) {
  const [text, set] = useState(""),
    [items, results] = useState<any[] | null>(null),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function find(q: string) {
    if (!q.trim() || busy) return;
    set(q);
    wait(true);
    warn("");
    try {
      const r = await action("discover", { query: q });
      if (r.error) throw Error(r.error);
      remember(r.items);
      results(r.items);
    } catch {
      warn("We couldn’t check the catalog. Please try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="finder">
      <div className="finderTop">
        <div>
          <span className="finderLabel">
            <Sparkles size={16} /> AI product finder
          </span>
          <h2>What do you need?</h2>
        </div>
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              find(text);
            }}
          >
            <input
              aria-label="Describe a product and budget"
              value={text}
              onChange={(e) => set(e.target.value)}
              maxLength={180}
              required
              placeholder="Try “wireless earbuds under Rs. 15,000”"
            />
            <button disabled={busy} aria-label="Find matches">
              {busy ? "…" : <ArrowRight size={19} />}
            </button>
          </form>
          <div className="suggestPills">
            {["Music on the go", "Phones under 150k", "Screen protection"].map(
              (s) => (
                <button key={s} disabled={busy} onClick={() => find(s)}>
                  {s}
                </button>
              ),
            )}
          </div>
        </div>
      </div>
      <div role="status">
        {error ||
          (busy
            ? "Searching available products…"
            : items && (
                <div className="between">
                  <b>
                    {items.length
                      ? "Closest in-stock matches"
                      : "No matches. Try a different product or budget."}
                  </b>
                  <button
                    aria-label="Close recommendations"
                    onClick={() => results(null)}
                  >
                    <X />
                  </button>
                </div>
              ))}
      </div>
      {items?.length ? (
        <div className="cards">
          {items.map((p) => (
            <Card key={p.id} p={p} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function Discussion({ product, user, inbox = false }: any) {
  const [rows, show] = useState<any[]>([]),
    [watching, watch] = useState(false),
    [more, pages] = useState(false),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [ready, loaded] = useState(false);
  async function request(kind: string, data: any = {}) {
    wait(true);
    say("");
    try {
      const r = await action(kind, { product, ...data });
      if (r.error) {
        say(r.error);
        return false;
      }
      if (kind === "productDiscussion") {
        show((prev) => (data.after ? [...prev, ...r.rows] : r.rows));
        pages(r.more);
        watch(r.watching);
        loaded(true);
      }
      if (kind === "watchPrice") {
        watch(r.watching);
        say(
          r.watching
            ? "We’ll notify you here when the price drops."
            : "Price alerts turned off.",
        );
      }
      return true;
    } catch {
      say("Connection interrupted. Please retry.");
      return false;
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void request("productDiscussion");
  }, [product]);
  return (
    <section className="discussion panel" id="questions">
      <div className="between">
        <h2>
          <MessagesSquare size={21} /> Product questions
        </h2>
        {!inbox && user && ready && (
          <button
            className="outline"
            disabled={busy}
            aria-pressed={watching}
            onClick={() => request("watchPrice", { on: !watching })}
          >
            {watching ? <BellRing size={16} /> : <Bell size={16} />}
            {watching ? "Price alerts on" : "Track price"}
          </button>
        )}
      </div>
      {!ready && !busy && (
        <button onClick={() => request("productDiscussion")}>Retry</button>
      )}
      {ready && !rows.length && (
        <p>
          {inbox
            ? "No questions yet."
            : "Ask about fit, compatibility or product details."}
        </p>
      )}
      {rows.map((row) => (
        <div key={row.id} className="discussionRow">
          {inbox && (
            <a href={"/product/" + row.product}>
              {row.name} · {row.product}
            </a>
          )}
          <strong>{row.question}</strong>
          {inbox ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const answer = String(
                  new FormData(e.currentTarget).get("reply"),
                ).trim();
                if (!answer) return;
                if (await request("publishAnswer", { id: row.id, answer })) {
                  show((prev) =>
                    prev.map((r) => (r.id === row.id ? { ...r, answer } : r)),
                  );
                  say("Answer published.");
                }
              }}
            >
              <textarea
                name="reply"
                required
                maxLength={1500}
                aria-label="Answer"
                placeholder="Write a public answer"
                defaultValue={row.answer}
              />
              <button disabled={busy} className="solid">
                {row.answer ? "Update answer" : "Publish answer"}
              </button>
              {row.answer && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      confirm("Withdraw this public answer?") &&
                      (await request("publishAnswer", {
                        id: row.id,
                        answer: "",
                      }))
                    )
                      show((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, answer: "" } : r,
                        ),
                      );
                  }}
                >
                  Unpublish
                </button>
              )}
            </form>
          ) : (
            <p>{row.answer || "Awaiting a reply from XMART"}</p>
          )}
        </div>
      ))}
      {more && (
        <button
          disabled={busy}
          onClick={() =>
            request("productDiscussion", { after: rows.at(-1).id })
          }
        >
          Show more questions
        </button>
      )}
      {!inbox &&
        (user ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              if (
                await request("askProduct", {
                  question: new FormData(form).get("question"),
                })
              ) {
                form.reset();
                if (await request("productDiscussion"))
                  say("Question sent. It becomes public when answered.");
              }
            }}
          >
            <input
              required
              minLength={6}
              maxLength={400}
              aria-label="Product question"
              name="question"
              placeholder="Ask a public question without personal details"
            />
            <button disabled={busy} className="solid">
              Ask a question
            </button>
          </form>
        ) : (
          <a className="outline" href="/login">
            Sign in to ask or track price
          </a>
        ))}
      <div role="status">{message}</div>
    </section>
  );
}
