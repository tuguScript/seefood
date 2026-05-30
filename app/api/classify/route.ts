import Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";

const anthropic = new Anthropic();

const CLASSIFIER_PROMPT =
  "Is this image a hotdog? Reply with exactly one word: 'Hotdog' or 'Not Hotdog'. Nothing else.";

type MediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

const SUPPORTED: MediaType[] = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("image");

  if (!(file instanceof File)) {
    return Response.json({ error: "No image uploaded" }, { status: 400 });
  }

  const media_type = (SUPPORTED.includes(file.type as MediaType)
    ? file.type
    : "image/jpeg") as MediaType;

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");

  const msg = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 16,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type, data } },
          { type: "text", text: CLASSIFIER_PROMPT },
        ],
      },
    ],
  });

  const text =
    msg.content
      .filter((c): c is Anthropic.TextBlock => c.type === "text")
      .map((c) => c.text)
      .join(" ")
      .trim() || "";

  const verdict = /not\s*hot\s*dog/i.test(text)
    ? "Not Hotdog"
    : /hot\s*dog/i.test(text)
      ? "Hotdog"
      : "Unknown";

  return Response.json({ verdict, raw: text });
}
