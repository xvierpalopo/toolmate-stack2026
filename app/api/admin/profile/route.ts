import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  parseJsonBody,
} from "@/lib/supabase";
import {
  DEFAULT_ADMIN_ROLE,
  buildAdminSetCookieHeader,
  createAdminSessionToken,
  requireAdminAuth,
  verifyAdminPasswordStateless,
  type AdminSessionUser,
} from "@/lib/adminAuth";
import { validateImageBuffer } from "@/lib/imageValidation";

const MAX_ADMIN_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Upload timed out")), ms)
    ),
  ]);
}

function isValidAvatarUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val || val.length > 2_000_000) return false;
  if (val.toLowerCase().includes("svg")) return false;
  if (val.startsWith("https://") || val.startsWith("http://")) return true;
  if (val.startsWith("/assets/")) return true;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val)) {
    return true;
  }
  return false;
}

export async function GET(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  return apiOk(
    {
      admin: {
        ...auth.session,
        role: auth.session.role || DEFAULT_ADMIN_ROLE,
      },
    },
    200
  );
}

export async function PATCH(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  const session = auth.session;

  try {
    const contentType = request.headers.get("content-type") || "";
    const adminClient = createSupabaseAdmin();

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawName = formData.get("name");
      const rawPhoto = formData.get("photo") ?? formData.get("file");

      let nextName = session.name;
      if (typeof rawName === "string" && rawName.trim()) {
        const trimmed = rawName.trim();
        if (trimmed.length < 2 || trimmed.length > 80) {
          return apiError(
            "Display name must be between 2 and 80 characters.",
            "INVALID_NAME",
            400
          );
        }
        nextName = trimmed;
      }

      let nextAvatarUrl = session.avatar_url;
      if (rawPhoto instanceof File && rawPhoto.size > 0) {
        const mime = (rawPhoto.type || "").trim().toLowerCase();
        const ext = ALLOWED_MIME_EXT[mime];
        if (!ext) {
          return apiError(
            "Please upload a JPG, PNG, or WebP profile photo.",
            "INVALID_AVATAR_FILE",
            400
          );
        }
        if (rawPhoto.size > MAX_ADMIN_AVATAR_BYTES) {
          return apiError(
            "Profile photo must be 3 MB or smaller.",
            "INVALID_AVATAR_FILE",
            400
          );
        }

        const buffer = Buffer.from(await rawPhoto.arrayBuffer());
        const imgCheck = validateImageBuffer(
          buffer,
          mime,
          MAX_ADMIN_AVATAR_BYTES
        );
        if (!imgCheck.ok) {
          return apiError(
            imgCheck.error || "Please upload a valid JPG, PNG, or WebP profile photo.",
            "INVALID_AVATAR_FILE",
            400
          );
        }

        const safeSub =
          session.sub.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 36) || "staff";
        const objectPath = `admin-avatars/${safeSub}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${imgCheck.ext}`;

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
        const hasLiveSupabase =
          Boolean(supabaseUrl) &&
          !supabaseUrl.includes("placeholder.supabase.co");

        if (hasLiveSupabase) {
          const { error: uploadErr } = await withTimeout(
            adminClient.storage.from("issue-photos").upload(objectPath, buffer, {
              contentType: imgCheck.mime,
              upsert: false,
            }),
            8000
          );
          if (uploadErr) {
            return apiError(
              "Unable to upload your profile photo right now. Please try again.",
              "AVATAR_UPLOAD_FAILED",
              502
            );
          }
          const { data: pubData } = adminClient.storage
            .from("issue-photos")
            .getPublicUrl(objectPath);
          if (!pubData?.publicUrl) {
            return apiError(
              "Unable to upload your profile photo right now. Please try again.",
              "AVATAR_UPLOAD_FAILED",
              502
            );
          }
          nextAvatarUrl = pubData.publicUrl;
        } else {
          nextAvatarUrl = `data:${imgCheck.mime};base64,${buffer.toString("base64")}`;
        }
      }

      await syncAdminUserMetadata(adminClient, session.sub, {
        full_name: nextName,
        name: nextName,
        avatar_url: nextAvatarUrl,
      });

      const updatedAdmin: AdminSessionUser = {
        sub: session.sub,
        email: session.email,
        name: nextName,
        avatar_url: nextAvatarUrl,
        role: session.role || DEFAULT_ADMIN_ROLE,
      };
      const token = createAdminSessionToken(updatedAdmin);
      const res = apiOk({ admin: updatedAdmin }, 200);
      res.headers.set("Set-Cookie", buildAdminSetCookieHeader(token));
      return res;
    }

    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid request payload.", "INVALID_JSON", 400);
    }

    // Branch A: Change Password
    if (
      body.action === "change_password" ||
      typeof body.new_password === "string"
    ) {
      const currentPassword =
        typeof body.current_password === "string" ? body.current_password : "";
      const newPassword =
        typeof body.new_password === "string" ? body.new_password : "";
      const confirmPassword =
        typeof body.confirm_password === "string" ? body.confirm_password : null;

      if (!currentPassword) {
        return apiError(
          "Please enter your current password.",
          "MISSING_CURRENT_PASSWORD",
          400
        );
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return apiError(
          "New password must be at least 8 characters.",
          "INVALID_NEW_PASSWORD",
          400
        );
      }
      if (confirmPassword !== null && confirmPassword !== newPassword) {
        return apiError(
          "New password and confirmation do not match.",
          "PASSWORD_MISMATCH",
          400
        );
      }
      if (newPassword === currentPassword) {
        return apiError(
          "Please choose a new password different from your current one.",
          "PASSWORD_UNCHANGED",
          400
        );
      }

      const validCurrent = await verifyAdminPasswordStateless(
        session.email,
        currentPassword
      );
      if (!validCurrent) {
        return apiError(
          "Current password is incorrect.",
          "INVALID_CURRENT_PASSWORD",
          401
        );
      }

      const authAdmin = (
        adminClient.auth as unknown as {
          admin?: {
            updateUserById?: (
              id: string,
              attrs: { password: string }
            ) => Promise<{ error?: { message?: string } | null }>;
          };
        }
      )?.admin;

      if (authAdmin?.updateUserById) {
        const updateRes = await authAdmin.updateUserById(session.sub, {
          password: newPassword,
        });
        if (updateRes?.error) {
          return apiError(
            "Unable to update password right now. Please try again.",
            "PASSWORD_UPDATE_FAILED",
            500
          );
        }
      }

      return apiOk({ updated: true }, 200);
    }

    // Branch B: Edit Display Name & Avatar URL
    let nextName = session.name;
    if (body.name !== undefined) {
      const trimmed = typeof body.name === "string" ? body.name.trim() : "";
      if (trimmed.length < 2 || trimmed.length > 80) {
        return apiError(
          "Display name must be between 2 and 80 characters.",
          "INVALID_NAME",
          400
        );
      }
      nextName = trimmed;
    }

    let nextAvatarUrl = session.avatar_url;
    if (body.avatar_url !== undefined) {
      if (body.avatar_url === null || body.avatar_url === "") {
        nextAvatarUrl = null;
      } else if (
        typeof body.avatar_url === "string" &&
        isValidAvatarUrl(body.avatar_url)
      ) {
        nextAvatarUrl = body.avatar_url.trim();
      } else {
        return apiError(
          "Please provide a valid JPG, PNG, or WebP profile photo.",
          "INVALID_AVATAR_URL",
          400
        );
      }
    }

    await syncAdminUserMetadata(adminClient, session.sub, {
      full_name: nextName,
      name: nextName,
      avatar_url: nextAvatarUrl,
    });

    const updatedAdmin: AdminSessionUser = {
      sub: session.sub,
      email: session.email,
      name: nextName,
      avatar_url: nextAvatarUrl,
      role: session.role || DEFAULT_ADMIN_ROLE,
    };
    const token = createAdminSessionToken(updatedAdmin);
    const res = apiOk({ admin: updatedAdmin }, 200);
    res.headers.set("Set-Cookie", buildAdminSetCookieHeader(token));
    return res;
  } catch {
    return apiError(
      "Unable to update your profile right now. Please try again.",
      "ADMIN_PROFILE_UPDATE_FAILED",
      500
    );
  }
}

async function syncAdminUserMetadata(
  adminClient: ReturnType<typeof createSupabaseAdmin>,
  userId: string,
  patch: Record<string, unknown>
): Promise<void> {
  try {
    const authAdmin = (
      adminClient.auth as unknown as {
        admin?: {
          getUserById?: (id: string) => Promise<{
            data?: { user?: { user_metadata?: Record<string, unknown> } };
          }>;
          updateUserById?: (
            id: string,
            attrs: { user_metadata: Record<string, unknown> }
          ) => Promise<unknown>;
        };
      }
    )?.admin;

    if (!authAdmin?.updateUserById) return;
    const existing = authAdmin.getUserById
      ? await authAdmin.getUserById(userId).catch(() => null)
      : null;
    const prevMeta = existing?.data?.user?.user_metadata ?? {};
    await authAdmin.updateUserById(userId, {
      user_metadata: {
        ...prevMeta,
        ...patch,
      },
    });
  } catch {
    // Non-fatal in mock/local environments without auth.admin
  }
}
