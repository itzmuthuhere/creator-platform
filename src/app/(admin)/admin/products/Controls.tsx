"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ShopProduct } from "@prisma/client";
async function post(f: FormData, url = "/api/shop/admin") {
  const r = await fetch(url, { method: "POST", body: f });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Request failed");
  return data;
}
export function Copy({ path }: { path: string }) {
  const [status, set] = useState("Copy link");
  return (
    <button
      onClick={async () => {
        const url = location.origin + path;
        try {
          await navigator.clipboard.writeText(url);
          set("Copied");
          setTimeout(() => set("Copy link"), 2000);
        } catch {
          window.prompt("Copy product link", url);
        }
      }}
    >
      {status}
    </button>
  );
}
export function Action({ id, action }: { id: string; action: string }) {
  const router = useRouter(),
    [busy, set] = useState(false);
  return (
    <button
      disabled={busy}
      className="text-violet-600"
      onClick={async () => {
        set(true);
        const f = new FormData();
        f.set("id", id);
        f.set("action", action);
        try {
          await post(f);
          router.refresh();
        } catch {
          alert("Update failed. Retry.");
        } finally {
          set(false);
        }
      }}
    >
      {busy ? "Saving…" : action === "ship" ? "Mark shipped" : "Retry email"}
    </button>
  );
}
export function Editor({
  p,
}: {
  p?: ShopProduct & { file: { name: string } | null };
}) {
  const [open, setOpen] = useState(false),
    [kind, setKind] = useState(
      p?.affiliate ? "affiliate" : p?.physical || !p ? "physical" : "digital",
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  async function save(f: FormData) {
    setBusy(true);
    setError("");
    try {
      const photo = f.get("photo");
      f.delete("photo");
      if (photo instanceof File && photo.size) {
        const upload = new FormData();
        upload.set("file", photo);
        f.set("image", (await post(upload, "/api/upload")).url);
      } else f.set("image", p?.image || "");
      f.set("action", "save");
      f.set("kind", kind);
      f.set("id", p?.id || "");
      await post(f);
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className={p ? "" : "rounded-lg bg-violet-600 px-4 py-2 text-white"}
        onClick={() => setOpen(true)}
      >
        {p ? "Edit" : "+ Add product"}
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(new FormData(e.currentTarget));
            }}
            className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-auto rounded-2xl bg-white p-6 text-left text-sm font-normal text-slate-900 [&_label]:block [&_input]:rounded-lg [&_input]:border [&_input]:p-2 [&_input:not([type=checkbox])]:w-full"
          >
            <h2 className="text-xl font-bold">
              {p ? "Edit product" : "New product"}
            </h2>
            <label>
              Product type
              <select
                className="block w-full rounded-lg border p-2"
                disabled={!!p}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="physical">Physical</option>
                <option value="digital">Digital</option>
                <option value="affiliate">Affiliate</option>
              </select>
            </label>
            <label>
              Title
              <input
                name="title"
                required
                maxLength={120}
                defaultValue={p?.title}
              />
            </label>
            <label>
              Description
              <textarea
                className="block w-full rounded-lg border p-2"
                rows={4}
                required
                maxLength={6000}
                name="description"
                defaultValue={p?.description}
              />
            </label>
            <label>
              {p ? "Replace photo" : "Photo"} · up to 5 MB
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required={!p}
              />
            </label>
            {kind === "affiliate" ? (
              <label>
                Retailer affiliate URL
                <input
                  name="affiliate"
                  required
                  type="url"
                  pattern="https://.*"
                  defaultValue={p?.affiliate || ""}
                />
              </label>
            ) : (
              <label>
                Price in INR {kind === "physical" && "including shipping"}
                <input
                  required
                  name="price"
                  type="number"
                  min="1"
                  max="100000"
                  step="0.01"
                  defaultValue={p ? p.amount / 100 : ""}
                />
              </label>
            )}
            {kind === "digital" && (
              <label>
                PDF or ZIP · up to 10 MB{" "}
                {p?.file && " · Current file " + p.file.name}
                <input
                  name="asset"
                  type="file"
                  accept=".pdf,.zip"
                  required={!p}
                />
              </label>
            )}
            <label>
              <input
                type="checkbox"
                name="active"
                defaultChecked={p?.active ?? true}
              />{" "}
              Available to buyers
            </label>
            <p role="alert" className="text-red-700">
              {error}
            </p>
            <button
              disabled={busy}
              className="mr-5 rounded-lg bg-violet-600 px-5 py-2 text-white"
            >
              {busy ? "Saving…" : "Save product"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </form>
        </div>
      )}
    </>
  );
}
