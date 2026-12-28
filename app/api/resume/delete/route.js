import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Deletes a resume and its PDF. Runs on the server because visitors aren't
// allowed to delete from storage. Created on first request so builds work without env vars.
let supabase;
const getSupabase = () =>
  (supabase ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

export async function POST(request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const { data: auth } = token ? await getSupabase().auth.getUser(token) : { data: null };
    if (!auth?.user) {
      return NextResponse.json({ error: "Please log in again." }, { status: 401 });
    }

    const { resumeId } = await request.json().catch(() => ({}));
    const { data: resume, error } = await getSupabase()
      .from("resumes")
      .select("id, file_url")
      .eq("id", resumeId)
      .eq("user_id", auth.user.id) // only the owner
      .maybeSingle();
    if (error) throw error;
    if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

    const bucketUrl = getSupabase().storage.from("resumes").getPublicUrl("").data.publicUrl.replace(/\/*$/, "/");
    if (resume.file_url?.startsWith(bucketUrl)) {
      // file_url is set by the browser, so make sure it isn't pointing at someone else's file.
      const { count, error: countError } = await getSupabase()
        .from("resumes")
        .select("id", { count: "exact", head: true })
        .eq("file_url", resume.file_url);
      if (countError) throw countError;
      if (count === 1) {
        const { error: fileError } = await getSupabase()
          .storage.from("resumes")
          .remove([resume.file_url.slice(bucketUrl.length)]);
        if (fileError) throw fileError;
      }
    }

    const { error: deleteError } = await getSupabase()
      .from("resumes")
      .delete()
      .eq("id", resume.id)
      .eq("user_id", auth.user.id);
    if (deleteError) throw deleteError;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete error:", error?.name, error?.message);
    return NextResponse.json({ error: "Failed to delete. Please try again." }, { status: 500 });
  }
}
