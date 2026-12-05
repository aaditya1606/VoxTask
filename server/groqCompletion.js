export function createGroqCompletion({ key, request = fetch }) {
  return async function complete(messages, responseFormat) {
    const response = await request("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        messages,
        response_format: responseFormat,
        reasoning_effort: "low",
        max_completion_tokens: 1024,
      }),
      signal: AbortSignal.timeout(12_000),
      redirect: "error",
    });
    if (response.status === 429) return null;
    if (!response.ok) throw new Error("Groq request failed");
    const data = await response.json();
    const choice = data.choices?.[0];
    if (choice?.finish_reason !== "stop" || typeof choice.message?.content !== "string") {
      throw new Error("Groq response incomplete");
    }
    return JSON.parse(choice.message.content);
  };
}
