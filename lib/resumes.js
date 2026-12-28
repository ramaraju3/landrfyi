// Everything the public may read about a resume. user_id is private, so select("*") is not allowed.
export const PUBLIC_COLUMNS =
  "id, created_at, role, years_of_experience, year_hired, industry, resume_text, file_url, display_mode, company_name, company_domain, verified, view_count, is_sample";

export const shareTitle = ({ role, company_name, is_sample }) =>
  is_sample
    ? `Check out this sample ${role} resume on landr.fyi`
    : `Check out this ${role} resume that landed a job${company_name ? ` at ${company_name}` : ""} on landr.fyi`;
