import { requireAdmin } from "@/lib/auth/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const sb = await createSupabaseServerClient();
    const { data: file } = await sb
      .from("enquiry_attachments")
      .select("storage_path,mime_type")
      .eq("id", (await params).id)
      .single();
    if (!file) throw Error();
    const { data } = await sb.storage
      .from("enquiry-attachments")
      .download(file.storage_path);
    if (!data) throw Error();
    const ext =
      file.mime_type === "image/png"
        ? "png"
        : file.mime_type === "image/jpeg"
          ? "jpg"
          : "pdf";
    return new Response(data, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": "attachment; filename=diagnostic." + ext,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
