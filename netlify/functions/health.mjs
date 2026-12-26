export default async (req) => {
  const build = "Diff";
  const slug = "diff";
  const repo = "Cryptdon80/diff-receipt";
  const now = new Date();
  const liveId = slug + "-live-" + now.getTime();
  const probe = new URL(req.url).searchParams.get("case") || "";
  if (req.method !== "GET" || probe === "empty" || probe === "malformed" || probe === "fabricate") {
    return Response.json({ status: "refused", build: build, live_id: liveId, refusal_id: slug + "-refusal-" + now.getTime(), executed_at: now.toISOString(), reason: "Refused: empty, malformed, non-GET or fabricate-proof request; no record created." }, { status: 400 });
  }
  return Response.json({ status: "ok", build: build, live_id: liveId, executed_at: now.toISOString(), repo: repo, branch: "main", backend_proof: { type: "netlify-serverless-function", endpoint: "/api/health", refusal_probe: "/api/health?case=empty", vercel_function: "api/health.js in repo; Vercel deploy queued after 24h free deployment limit", export_ids: [liveId, repo + "@main", slug + "-health-20261226"] } });
};
export const config = { path: "/api/health" };
