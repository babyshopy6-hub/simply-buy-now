import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/envcheck")({
  server: {
    handlers: {
      GET: async () => {
        const keys = Object.keys(process.env ?? {}).filter((k) => k.includes("OPENROUTER"));
        return new Response(
          JSON.stringify({ keys, has: Boolean(process.env.OPENROUTER_API_KEY) }),
          { headers: { "content-type": "application/json" } },
        );
      },
    },
  },
});
