import { loginWithPassword } from "@/lib/server/auth";
import { fail, ok, readJson } from "@/lib/server/http";
import { ApiError } from "@/lib/server/http";

export async function POST(request: Request) {
  try {
    const body = await readJson<{ username?: string; password?: string }>(request);
    if (!body.username || !body.password) throw new ApiError(400, "Username dan kata sandi wajib diisi.");
    const user = await loginWithPassword(body.username, body.password);
    if (!user) throw new ApiError(500, "Sesi gagal dibuat.");
    return ok(user);
  } catch (error) {
    return fail(error);
  }
}
