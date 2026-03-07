import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

export const resumes = sqliteTable("resumes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  originalFileName: text("original_file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sourceKind: text("source_kind").notNull(),
  filePath: text("file_path").notNull(),
  fileSizeBytes: integer("file_size_bytes").notNull(),
  parsedText: text("parsed_text").notNull().default(""),
  parseStatus: text("parse_status").notNull().default("pending"),
  parseWarnings: text("parse_warnings").notNull().default("[]"),
  profileJson: text("profile_json").notNull().default("{}"),
  lastUsedAt: text("last_used_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
})

export const applications = sqliteTable("applications", {
  id: text("id").primaryKey(),
  resumeId: text("resume_id")
    .notNull()
    .references(() => resumes.id),
  resumeSnapshotName: text("resume_snapshot_name").notNull(),
  resumeSnapshotText: text("resume_snapshot_text").notNull(),
  companyName: text("company_name"),
  roleTitle: text("role_title"),
  jobDescription: text("job_description").notNull(),
  jobDescriptionHash: text("job_description_hash").notNull(),
  generationStatus: text("generation_status").notNull().default("draft"),
  blockingIssues: text("blocking_issues").notNull().default("[]"),
  selectedVariantId: text("selected_variant_id"),
  finalLetterMarkdown: text("final_letter_markdown"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => ({
  resumeIdIdx: index("applications_resume_id_idx").on(table.resumeId),
}))

export const coverLetterVariants = sqliteTable("cover_letter_variants", {
  id: text("id").primaryKey(),
  applicationId: text("application_id")
    .notNull()
    .references(() => applications.id),
  variantIndex: integer("variant_index").notNull(),
  title: text("title").notNull(),
  toneLabel: text("tone_label").notNull(),
  summary: text("summary").notNull(),
  contentMarkdown: text("content_markdown").notNull(),
  matchRationale: text("match_rationale").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => ({
  applicationIdIdx: index("cover_letter_variants_application_id_idx").on(
    table.applicationId
  ),
}))

export const generationRuns = sqliteTable("generation_runs", {
  id: text("id").primaryKey(),
  applicationId: text("application_id")
    .notNull()
    .references(() => applications.id),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  promptVersion: text("prompt_version").notNull(),
  inputSummary: text("input_summary").notNull(),
  rawResponse: text("raw_response"),
  createdAt: text("created_at").notNull(),
}, (table) => ({
  applicationIdIdx: index("generation_runs_application_id_idx").on(
    table.applicationId
  ),
}))
