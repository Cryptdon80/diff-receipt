import { handleVercel } from "./_proof.mjs";

export default function handler(req, res) {
  return handleVercel(req, res, { build: "Diff", slug: "diff", repo: "Cryptdon80/diff-receipt" });
}
