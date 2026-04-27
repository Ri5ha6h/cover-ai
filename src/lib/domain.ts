import type { ResumeBuilderDocument } from "@/lib/resume-builder"

export type ResumeSourceKind = "text" | "pdf" | "image" | "builder"

export type ParseStatus = "pending" | "success" | "failed"

export type ApplicationGenerationStatus =
  | "draft"
  | "blocked"
  | "generated"
  | "finalized"

export type MissingRequirement = {
  label: string
  reason: string
}

export type ResumeProfile = {
  candidateName: string | null
  topSkills: string[]
  recentCompanies: string[]
}

export type ParseResumeResult = {
  parsedText: string
  warnings: string[]
  sourceKind: ResumeSourceKind
  profile: ResumeProfile
}

export type ResumeRecord = {
  id: string
  name: string
  originalFileName: string
  mimeType: string
  sourceKind: ResumeSourceKind
  storageId: string | null
  fileSizeBytes: number
  parsedText: string
  parseStatus: ParseStatus
  parseWarnings: string[]
  profile: ResumeProfile
  builderDocument?: ResumeBuilderDocument | null
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

export type CoverLetterVariant = {
  id?: string
  variantIndex?: number
  title: string
  toneLabel: string
  summary: string
  contentMarkdown: string
  matchRationale: string
  createdAt?: string
}

export type GenerateCoverLettersInput = {
  resumeText: string
  jobDescription: string
  companyName?: string
  roleTitle?: string
  variantCount: 5
}

export type GenerateCoverLettersResult = {
  variants: [
    CoverLetterVariant,
    CoverLetterVariant,
    CoverLetterVariant,
    CoverLetterVariant,
    CoverLetterVariant,
  ]
  warnings: string[]
}

export type ApplicationListItem = {
  id: string
  companyName: string | null
  roleTitle: string | null
  resumeName: string
  generationStatus: ApplicationGenerationStatus
  blockingIssues: MissingRequirement[]
  selectedVariantId: string | null
  finalLetterMarkdown: string | null
  createdAt: string
  updatedAt: string
}

export type ApplicationDetail = {
  id: string
  companyName: string | null
  roleTitle: string | null
  jobDescription: string
  jobDescriptionHash: string
  generationStatus: ApplicationGenerationStatus
  blockingIssues: MissingRequirement[]
  selectedVariantId: string | null
  finalLetterMarkdown: string | null
  resumeSnapshotName: string
  resumeSnapshotText: string
  createdAt: string
  updatedAt: string
  resume: ResumeRecord
  variants: CoverLetterVariant[]
}

export interface GenerationProvider {
  generateCoverLetters(
    input: GenerateCoverLettersInput
  ): Promise<GenerateCoverLettersResult>
}

export function asFiveTuple<T>(items: T[]): [T, T, T, T, T] {
  if (items.length !== 5) {
    throw new Error(`Expected exactly 5 items, received ${items.length}.`)
  }

  return items as [T, T, T, T, T]
}
