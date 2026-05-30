"use client";

import { useState } from "react";

type Verdict = "Hotdog" | "Not Hotdog" | "Unknown" | null;

export default function Home() {
  const [preview, setPreview] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function classify(f: File) {
    setLoading(true);
    setVerdict(null);
    setError(null);
    try {
      const form = new FormData();
      form.append("image", f);
      const res = await fetch("/api/classify", { method: "POST", body: form });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { verdict: Verdict };
      setVerdict(json.verdict);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Classification failed");
    } finally {
      setLoading(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setPreview(URL.createObjectURL(f));
    void classify(f);
  }

  const color =
    verdict === "Hotdog"
      ? "bg-green-500 text-black"
      : verdict === "Not Hotdog"
        ? "bg-red-500 text-white"
        : verdict === "Unknown"
          ? "bg-yellow-500 text-black"
          : "bg-zinc-800 text-zinc-400";

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-8 p-8 bg-black text-white">
      <header className="text-center">
        <h1 className="text-6xl font-bold tracking-tight">SeeFood</h1>
        <p className="text-zinc-400 mt-2">
          Shazam for food. Hotdog, or Not Hotdog?
        </p>
      </header>

      <label
        className="cursor-pointer border-2 border-dashed border-zinc-600 hover:border-white rounded-lg p-6 transition flex items-center justify-center min-w-[320px] min-h-[260px]"
        data-testid="dropzone"
      >
        <input
          type="file"
          accept="image/*"
          onChange={onPick}
          className="hidden"
          data-testid="image-input"
        />
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Upload preview"
            className="max-h-64 max-w-md rounded"
          />
        ) : (
          <span className="text-zinc-500">
            Click to upload an image
          </span>
        )}
      </label>

      <div
        className={`px-12 py-6 rounded-lg text-3xl font-bold transition ${color}`}
        data-testid="verdict"
      >
        {loading
          ? "Analyzing…"
          : error
            ? `Error: ${error}`
            : verdict ?? "Awaiting image"}
      </div>

      <footer className="text-xs text-zinc-600 mt-8">
        Built with AWS Kiro. Verified with Kane CLI. Kane CLI Hack Day · SF · May 30 2026
      </footer>
    </main>
  );
}
