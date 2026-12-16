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
  Layers,
} from "lucide-react";
import { editions } from "./offer";
import s from "./kit.module.css";
const titles = [
  "Home-style tiffin subscription",
  "Idli & dosa batter supply",
  "Podcast editing",
];

const plans = [
  {
    id: 1,
    name: "Tiffin service",
    question: "Can five office lunches cover two hours of work?",
    sales: 475,
    cost: 310,
    hours: 2,
    detail:
      "Ingredients, boxes and fuel leave ₹165. If you value two hours at ₹300, you’re ₹135 short even before rent. Try a shared pickup or adjust the price.",
  },
  {
    id: 2,
    name: "Idli batter",
    question: "What should three 1 kg packs bring in?",
    sales: 270,
    cost: 174,
    hours: 1,
    detail:
      "Grain, grinding, pouches and chilling leave ₹96. To cover one hour at ₹150, you’d need ₹324 for the batch, or ₹108 per pack, before overhead.",
  },
  {
    id: 76,
    name: "Podcast editing",
    question: "Is a 15-minute episode worth two hours of editing?",
    sales: 900,
    cost: 120,
    hours: 2,
    detail:
      "After data and storage, ₹780 remains. Allow ₹300 for two hours of work and you have ₹480 left for equipment, overhead and profit.",
  },
];
const guides = [
  "100 illustrated ideas & launch plans",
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
import { loadPay } from "@/lib/loadPay";
export default function Kit({
  price,
  source,
  ready,
}: {
  price: number;
  source: string;
  ready: boolean;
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
    [planIndex, setPlanIndex] = useState(0),
    [language, setLanguage] = useState("Tamil"),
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
  const plan = plans[planIndex];
  const sample = (
    <Image
      unoptimized
      src={"/business-kit/plan-" + language + "-" + plan.id + ".png"}
      alt={language + " launch plan for " + plan.name}
      width={960}
      height={1264}
    />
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
            <em>100 launch plans.</em>
          </h1>
          <p lang="ta">எந்த business ஆரம்பிக்கலாம்? எப்படி ஆரம்பிக்கலாம்?</p>
          <p>
            See what to buy, who to call and how to price your first order. Each
            illustrated idea comes with a step-by-step plan.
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
      <section className={s.tryPlan} aria-label="Sample launch plans">
        <div>
          <small>
            <BookOpen size={18} /> INSIDE A LAUNCH PLAN
          </small>
          <h2>See the numbers before you invest.</h2>
          <div className={s.options} role="group" aria-label="Sample business">
            {plans.map((p, i) => (
              <button
                key={p.id}
                aria-pressed={i === planIndex}
                onClick={() => setPlanIndex(i)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <h3>{plan.question}</h3>
            <div className={s.math}>
              {[
                ["Sales", plan.sales],
                ["Direct costs", plan.cost],
                ["Left over", plan.sales - plan.cost],
              ].map(([label, value]) => (
                <div key={label}>
                  {label}
                  <strong>₹{value}</strong>
                </div>
              ))}
            </div>
            <p>{plan.detail}</p>
            <p className={s.note}>
              Example only · {plan.hours} {plan.hours === 1 ? "hour" : "hours"}{" "}
              at ₹150/hour. Use your own costs and time in the fillable PDF.
            </p>
          </div>
        </div>
        <div className={s.sheet}>
          <div className={s.options} role="group" aria-label="Preview language">
            {editions.map((l) => (
              <button
                key={l}
                aria-pressed={language === l}
                onClick={() => setLanguage(l)}
              >
                {l === "Tamil" ? "தமிழ்" : "English"}
              </button>
            ))}
          </div>
          <button
            className={s.paper}
            onClick={() => show("plan")}
            aria-label={"Enlarge " + language + " launch plan"}
          >
            {sample}
          </button>
          <button onClick={() => show("plan")}>
            View full page <ArrowUpRight size={16} />
          </button>
        </div>
      </section>
      <section className={s.inside}>
        <small>
          <Layers size={18} /> THE BUSINESS STARTER KIT
        </small>
        <h2>From your first idea to your first order.</h2>
        <p className={s.editions}>
          Two main guides · 210 pages in Tamil with familiar English terms and
          263 pages in English. Each edition also includes nine companion
          guides.
        </p>
        <div className={s.features}>
          <div>
            <h3>Get ready</h3>Check the starting budget, tools, skills and
            permissions for your idea.
          </div>
          <div>
            <h3>Find the right contact</h3>Search nearby suppliers or partners,
            then use the sample question to start a conversation.
          </div>
          <div>
            <h3>Test your first order</h3>Follow the trial steps and enter your
            costs, hours and price in the worksheet.
          </div>
        </div>
        <small>ALL 10 GUIDES IN EACH EDITION</small>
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
          <BookOpen size={20} /> Read the Tamil idea sample{" "}
          <ArrowUpRight size={18} />
        </a>
      </section>
      <section>
        <h2>Before you buy</h2>
        {[
          [
            "Do I get both languages?",
            "Yes. You get 10 guides in Tamil and the same 10 in English. The Tamil guides use familiar English business terms.",
          ],
          [
            "Can I fill in my own numbers?",
            "Yes. Tap START HERE on any idea to open its launch plan. Use a PDF reader that supports forms and save a copy. The fields record your figures. Use the worked example to calculate your own result.",
          ],
          [
            "Are the contacts verified suppliers?",
            "The guides show which type of supplier or professional to approach and what to ask. Nearby search results are starting points. Check quotes, credentials and permissions before paying.",
          ],
          [
            "How do I get my files?",
            "Pay through Cashfree and enter the six-digit code sent to your email. Choose Tamil or English, then tap Open to read a PDF or Download to save it on your phone.",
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
        className={step === "preview" || step === "plan" ? s.preview : ""}
      >
        <button
          className={s.close}
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {step === "plan" ? (
          <>
            {sample}
            <div className={s.controls}>
              <button
                onClick={() =>
                  setLanguage(language === "Tamil" ? "English" : "Tamil")
                }
              >
                {language === "Tamil" ? "English" : "தமிழ்"}
              </button>
              {purchase}
            </div>
          </>
        ) : step === "preview" ? (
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
              Choose a language. Open a PDF to read it or download it to keep on
              your phone.
            </p>
            <div
              className={s.options + " " + s.languages}
              role="group"
              aria-label="Guide language"
            >
              {editions.map((name) => (
                <button
                  key={name}
                  aria-pressed={language === name}
                  onClick={() => setLanguage(name)}
                >
                  {name === "Tamil" ? "தமிழ் · Tamil" : "English"}
                </button>
              ))}
            </div>
            <ol className={s.library} aria-label={language + " PDFs"}>
              {guides.map((title, i) => {
                const url = "/api/kit?book=" + language + "&guide=" + (i + 1);
                return (
                  <li key={title}>
                    <strong>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      {title}
                    </strong>
                    <div>
                      <a
                        href={url + "&open=1"}
                        target="_blank"
                        rel="noopener"
                        aria-label={"Open " + title + " in " + language}
                      >
                        <BookOpen size={16} />
                        Open
                      </a>
                      <a
                        href={url}
                        download
                        aria-label={"Download " + title + " in " + language}
                      >
                        <Download size={16} />
                        Download
                      </a>
                    </div>
                  </li>
                );
              })}
            </ol>
            {rated ? (
              <p>Thank you. Your feedback stays private.</p>
            ) : (
              <details>
                <summary>Feedback</summary>
                <p>
                  Only the TechPulzo team can see your feedback. We use it to
                  improve the guides.
                </p>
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
                    aria-label="Private feedback"
                    placeholder="What helped you? What could we improve?"
                    maxLength={400}
                  />
                  <button disabled={busy}>Send feedback</button>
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
                  ? "Enter your download code"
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
                      If we found your purchase, we emailed a six-digit
                      TechPulzo code to {email}. It expires in 5 minutes.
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
                        ? "Enter the email where you want to receive your TechPulzo download code after payment. Both editions are included."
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
                        Mobile number (optional)
                        <input
                          type="tel"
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
