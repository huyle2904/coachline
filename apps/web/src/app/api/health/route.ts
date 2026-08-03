export function GET() {
  return Response.json({ service: "coachline-web", status: "ok" }, { headers: { "cache-control": "no-store" } });
}
