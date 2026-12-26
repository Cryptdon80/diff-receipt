import { handleNetlify } from "../../api/_proof.mjs";

export default async (req) =>
  handleNetlify(req, { build: "Diff", slug: "diff", repo: "Cryptdon80/diff-receipt" });

export const config = { path: "/api/health" };
