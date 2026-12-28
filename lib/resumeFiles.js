// Server only: the PDFs behind resumes that are shown as a PDF.
import { randomUUID } from "crypto";
import { textToPdf } from "./textToPdf";

// Builds a PDF from the text, stores it, and returns its public URL.
export async function createResumeFile(supabase, text) {
  const name = `${Date.now()}-${randomUUID().replaceAll("-", "")}.pdf`;
  const bucket = supabase.storage.from("resumes");
  const { error } = await bucket.upload(name, Buffer.from(await textToPdf(text)), { contentType: "application/pdf" });
  if (error) throw error;
  return bucket.getPublicUrl(name).data.publicUrl;
}

// Deletes a PDF, unless more than maxUses resumes still point at it.
export async function deleteResumeFile(supabase, fileUrl, maxUses) {
  const bucketUrl = supabase.storage.from("resumes").getPublicUrl("").data.publicUrl.replace(/\/*$/, "/");
  if (!fileUrl?.startsWith(bucketUrl)) return;
  const { count, error } = await supabase
    .from("resumes")
    .select("id", { count: "exact", head: true })
    .eq("file_url", fileUrl);
  if (error) throw error;
  if (count > maxUses) return;
  const { error: fileError } = await supabase.storage.from("resumes").remove([fileUrl.slice(bucketUrl.length)]);
  if (fileError) throw fileError;
}
