"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  X,
  ShieldCheck,
  Star,
  Layers,
} from "lucide-react";
import { editions } from "./offer";
import s from "./kit.module.css";
const titles = [
  "Home-style tiffin subscription",
  "Idli & dosa batter supply",
  "Podcast editing",
];
const labels = ["Tamil + English mix", "English", "தமிழ்"];
const guides = [
  "100 illustrated business ideas",
  "14-day launch plan",
  "Idea scorecard",
  "Weekly business tracker",
  "10 AI prompts",
  "First 10 customers",
  "Pricing & profit worksheet",
  "Supplier & order toolkit",
  "Instagram sales guide",
  "18 business profiles",
];
type WindowPay = Window & {
  Cashfree?: (options: { mode: string }) => {
    checkout: (options: {
      paymentSessionId: string;
      redirectTarget: string;
    }) => Promise<{ error?: unknown }>;
  };
};
async function loadPay() {
  if (!(window as WindowPay).Cashfree)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
      script.onload = () => resolve();
      script.onerror = () =>
        reject(
          Error(
            "Could not load checkout. Try opening this page in your browser.",
          ),
        );
      document.head.appendChild(script);
    });
  return (window as WindowPay).Cashfree!;
}
export default function Kit({
  price,
  source,
  ready,
  reviews,
}: {
  price: number;
  source: string;
  ready: boolean;
  reviews: { rating: number; review: string }[];
}) {
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    const update = () => setSticky(window.scrollY > 480);
    update();
    window.addEventListener("scroll", update);
    return () => window.removeEventListener("scroll", update);
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState("order"),
    [phone, setPhone] = useState(""),
    [email, setEmail] = useState(""),
    [otp, setOtp] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [paid, setPaid] = useState(false),
    [index, setIndex] = useState(0),
    [rated, setRated] = useState(false),
    [seconds, setSeconds] = useState(0);
  useEffect(() => {
    fetch("/api/kit", { cache: "no-store" })
      .then((r) => {
        if (r.ok) setPaid(true);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (seconds > 0) {
      const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [seconds]);
  function show(next: string) {
    setError("");
    setStep(next);
    dialog.current?.showModal();
  }
  async function submit(action: string, extra: object = {}) {
    setBusy(true);
    setError("");
    try {
      const Pay = action === "order" ? await loadPay() : null;
      const r = await fetch("/api/kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email, phone, otp, source, ...extra }),
      });
      const data = await r.json();
      if (!r.ok) {
        if (r.status === 401) {
          setPaid(false);
          setStep("recover");
        }
        throw Error(data.error);
      }
      if (action === "verify") {
        setPaid(true);
        show("downloads");
      } else if (action === "review") setRated(true);
      else if (data.sent || action === "confirm") {
        setSeconds(60);
        setOtp("");
        show("verify");
      } else if (Pay) {
        dialog.current?.close();
        try {
          await Pay({ mode: data.mode }).checkout({
            paymentSessionId: data.paymentSessionId,
            redirectTarget: "_modal",
          });
          show("recover");
          await submit("confirm", { order_id: data.order_id });
        } catch {
          show("recover");
          setError(
            "Checkout interrupted. If debited, check your inbox before retrying.",
          );
        }
      }
    } catch (e) {
      dialog.current?.showModal();
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  const purchase = (
    <button
      className={s.buy}
      onClick={() => show(paid ? "downloads" : "order")}
    >
      {paid
        ? "Download guides"
        : ready
          ? "Buy now · ₹" + price
          : "Coming soon · ₹" + price}
      <ArrowRight size={21} />
    </button>
  );
  const image = (i: number) => (
    <Image
      src={"/business-kit/" + (i + 1) + ".png"}
      alt={titles[i] + " sample page"}
      width={744}
      height={1053}
      priority={i === 0}
      unoptimized
    />
  );
  return (
    <main className={s.page}>
      <nav>
        <strong>
          TechPulzo<span>.</span>
        </strong>
        <a
          href="https://www.instagram.com/nithie_nr/"
          target="_blank"
          rel="noopener noreferrer"
        >
          @nithie_nr <ArrowUpRight size={15} />
        </a>
        <button onClick={() => show(paid ? "downloads" : "recover")}>
          {paid ? "My downloads" : "Already purchased?"}
        </button>
      </nav>
      <div className={s.hero}>
        <div className={s.copy}>
          <small>
            <i /> INDIA EDITION &nbsp; / &nbsp; 2027
          </small>
          <h1>
            100 business ideas.
            <br />
            <em>Find yours.</em>
          </h1>
          <p lang="ta">என்ன business ஆரம்பிக்கலாம்?</p>
          <p>
            Compare startup costs, see who’ll buy and learn how to test your
            idea before you invest.
          </p>
        </div>
        <div className={s.art}>
          <button
            aria-label="Enlarge sample page"
            className={s.stack}
            onClick={() => show("preview")}
          >
            {image((index + 2) % 3)}
            {image((index + 1) % 3)}
            {image(index)}
          </button>
          <div className={s.controls}>
            <button
              aria-label="Previous idea"
              onClick={() => setIndex((index + 2) % 3)}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => show("preview")}>
              View sample &nbsp; 0{index + 1} / 03
            </button>
            <button
              aria-label="Next idea"
              onClick={() => setIndex((index + 1) % 3)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className={s.action}>
          <b>
            <Check /> Tamil + English included
          </b>
          {purchase}
          <div>
            <ShieldCheck size={16} /> One payment · 10 guides in each language
          </div>
        </div>
      </div>
      <section className={s.inside}>
        <small>
          <Layers size={18} /> THE BUSINESS STARTER KIT
        </small>
        <h2>From your first idea to your first order.</h2>
        <ol>
          {guides.map((g, i) => (
            <li key={g}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              {g}
            </li>
          ))}
        </ol>
        <a
          href="/business-kit/sample.pdf"
          target="_blank"
          rel="noopener noreferrer"
        >
          <BookOpen size={20} /> Read the Tamil + English sample{" "}
          <ArrowUpRight size={18} />
        </a>
      </section>
      {reviews.length > 0 && (
        <section>
          <h2>What buyers say</h2>
          {reviews.map(({ rating, review }, i) => (
            <blockquote key={i}>
              <b>
                {Array.from({ length: rating }, (_, j) => (
                  <Star key={j} size={16} fill="currentColor" />
                ))}{" "}
                Verified buyer
              </b>
              {review}
            </blockquote>
          ))}
        </section>
      )}
      <section>
        <h2>Before you buy</h2>
        {[
          [
            "Do I get both languages?",
            "Yes. Download all 10 guides in English, conversational Tamil mixed with English, and pure Tamil. All three editions are included.",
          ],
          [
            "How do I get my files?",
            "Pay through Cashfree and enter the six-digit code sent to your email. Tap a ZIP to download it, then open it in Files on your phone to extract the PDFs.",
          ],
          [
            "Can I come back later?",
            "Choose Already purchased and enter the email used for payment. We’ll send a fresh code.",
          ],
          [
            "Are the earnings guaranteed?",
            "No. The calculations are examples. Check prices, demand and costs in your area before investing.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <Link href="/contact">
          Need help? Contact TechPulzo <ArrowUpRight size={16} />
        </Link>
      </section>
      <footer className={sticky ? undefined : s.hidden}>
        <div>
          <strong>Business Starter Kit</strong>
          <br />
          Tamil + English
        </div>
        {purchase}
      </footer>
      <dialog
        ref={dialog}
        aria-label="Business kit"
        className={step === "preview" ? s.preview : ""}
      >
        <button
          className={s.close}
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {step === "preview" ? (
          <>
            {image(index)}
            <div className={s.controls}>
              <button onClick={() => setIndex((index + 1) % 3)}>
                Next sample <ChevronRight />
              </button>
              {purchase}
            </div>
          </>
        ) : step === "downloads" ? (
          <>
            <h2>Your guides</h2>
            <p>
              All editions are yours. Open each ZIP in Files to extract the
              PDFs.
            </p>
            {editions.map((name, i) => (
              <a
                className={s.file}
                key={name}
                download
                href={"/api/kit?book=" + name}
              >
                {labels[i]} · ZIP <Download size={18} />
              </a>
            ))}
            {rated ? (
              <p>Thanks! Your review is awaiting approval.</p>
            ) : (
              <details>
                <summary>Leave a review</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void submit("review", {
                      rating: Number(f.get("rating")),
                      review: f.get("review"),
                    });
                  }}
                >
                  <select
                    name="rating"
                    aria-label="Rating"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Choose a rating
                    </option>
                    {[5, 4, 3, 2, 1].map((i) => (
                      <option key={i} value={i}>
                        {i} / 5
                      </option>
                    ))}
                  </select>
                  <textarea
                    required
                    name="review"
                    placeholder="Share your experience publicly without your name"
                    maxLength={400}
                  />
                  <button disabled={busy}>Submit review</button>
                </form>
              </details>
            )}
          </>
        ) : (
          <>
            <small>TECHPULZO × NITHIE NR</small>
            <h2>
              {step === "order"
                ? "Get all 10 guides"
                : step === "verify"
                  ? "Check your email"
                  : "Access your guides"}
            </h2>
            {!ready ? (
              <p>
                Sales haven’t opened yet.{" "}
                <Link href="/contact">Contact TechPulzo</Link> for help.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit(step);
                }}
              >
                {step === "verify" ? (
                  <>
                    <p>
                      If a paid order matches {email}, use the code sent to your
                      inbox. It expires in 5 minutes.
                    </p>
                    <input
                      required
                      aria-label="Email code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="6-digit code"
                    />
                  </>
                ) : (
                  <>
                    <p>
                      {step === "order"
                        ? "English, Tamil and Tamil + English mix. We’ll email your download code after payment."
                        : "Use your purchase email to receive a new code."}
                    </p>
                    <label>
                      Email address
                      <input
                        required
                        autoComplete="email"
                        type="email"
                        value={email}
                        placeholder="you@example.com"
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    {step === "order" && (
                      <label>
                        Mobile number
                        <input
                          type="tel"
                          required
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="10-digit Indian number"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </label>
                    )}
                  </>
                )}
                <button className={s.buy} disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : step === "order"
                      ? "Pay ₹" + price + " with Cashfree"
                      : step === "verify"
                        ? "Verify & download"
                        : "Send email code"}
                  <ArrowRight />
                </button>
                {step === "verify" && (
                  <>
                    <button
                      type="button"
                      disabled={seconds > 0 || busy}
                      onClick={() => submit("recover")}
                    >
                      Resend code {seconds > 0 ? "in " + seconds + "s" : ""}
                    </button>
                    <button type="button" onClick={() => show("recover")}>
                      Change email
                    </button>
                  </>
                )}
              </form>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </main>
  );
}
