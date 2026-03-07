import { Link } from "@tanstack/react-router"
import { FileText, History, Sparkles, Trash2, UserSquare2 } from "lucide-react"
import type {
  ApplicationGenerationStatus,
  ApplicationListItem,
  CoverLetterVariant,
  MissingRequirement,
  ResumeRecord,
} from "@/lib/domain"
import { buildCoverLetterFilename } from "@/lib/export"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export function formatDate(value: string | null) {
  if (!value) {
    return "Never"
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

export function formatBytes(value: number) {
  return (
    new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 1,
    }).format(value / 1024) + " KB"
  )
}

export function downloadTextFile(input: {
  content: string
  companyName?: string | null
  roleTitle?: string | null
  extension: "md" | "txt"
}) {
  const blob = new Blob([input.content], {
    type: input.extension === "md" ? "text/markdown" : "text/plain",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = buildCoverLetterFilename({
    companyName: input.companyName,
    roleTitle: input.roleTitle,
    extension: input.extension,
  })
  link.click()
  URL.revokeObjectURL(url)
}

export function StatusBadge({
  status,
}: {
  status: ApplicationGenerationStatus
}) {
  const labelByStatus = {
    draft: "Draft",
    blocked: "Blocked",
    generated: "Generated",
    finalized: "Finalized",
  } satisfies Record<ApplicationGenerationStatus, string>

  return (
    <Badge
      className={cn(
        status === "blocked" &&
          "border-destructive/40 bg-destructive/10 text-destructive",
        status === "generated" && "border-primary/30 bg-primary/10 text-primary"
      )}
    >
      {labelByStatus[status]}
    </Badge>
  )
}

export function ResumePicker({
  resumes,
  selectedResumeId,
  onSelect,
  deletingResumeId,
  onDelete,
}: {
  resumes: ResumeRecord[]
  selectedResumeId: string | null
  onSelect: (resumeId: string) => void
  deletingResumeId?: string | null
  onDelete?: (resumeId: string) => void
}) {
  return (
    <div className="grid gap-3">
      {resumes.length === 0 ? (
        <Card className="border-dashed bg-transparent">
          <CardContent className="p-5 text-sm text-muted-foreground">
            Upload a resume to start the workspace.
          </CardContent>
        </Card>
      ) : null}
      {resumes.map((resume) => (
        <div
          key={resume.id}
          className={cn(
            "min-w-0 rounded-[1.5rem] border px-4 py-4 text-left transition",
            selectedResumeId === resume.id
              ? "border-primary/40 bg-primary/8 shadow-sm"
              : "border-border/60 bg-white/65 hover:border-primary/20 hover:bg-white/85"
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <button
              type="button"
              onClick={() => onSelect(resume.id)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{resume.name}</p>
                  <p className="mt-1 truncate text-xs tracking-[0.16em] text-muted-foreground uppercase">
                    {resume.sourceKind} • {formatBytes(resume.fileSizeBytes)}
                  </p>
                </div>
                <Badge>{resume.parseStatus}</Badge>
              </div>
            </button>
            {onDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="mt-0.5 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onDelete(resume.id)}
                disabled={deletingResumeId === resume.id}
                aria-label={`Delete ${resume.name}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {resume.profile.topSkills.slice(0, 4).map((skill) => (
              <Badge key={skill} className="bg-background/80">
                {skill}
              </Badge>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function VariantGallery({
  variants,
  selectedVariantId,
  onSelect,
}: {
  variants: CoverLetterVariant[]
  selectedVariantId: string | null
  onSelect: (variant: CoverLetterVariant) => void
}) {
  return (
    <div className="grid gap-4">
      {variants.map((variant) => {
        const isSelected = selectedVariantId === variant.id
        return (
          <button
            key={variant.id || variant.variantIndex}
            type="button"
            onClick={() => onSelect(variant)}
            className={cn(
              "rounded-[1.5rem] border px-4 py-4 text-left transition",
              isSelected
                ? "border-primary/40 bg-primary/8 shadow-sm"
                : "border-border/60 bg-white/65 hover:border-primary/20 hover:bg-white/85"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-serif text-xl leading-none">
                  {variant.title}
                </p>
                <p className="mt-1 text-xs tracking-[0.16em] text-muted-foreground uppercase">
                  {variant.toneLabel}
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                V{variant.variantIndex}
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {variant.summary}
            </p>
            <p className="mt-3 line-clamp-4 text-sm leading-6 text-foreground/80">
              {variant.contentMarkdown}
            </p>
          </button>
        )
      })}
    </div>
  )
}

export function BlockingList({ issues }: { issues: MissingRequirement[] }) {
  return (
    <ul className="mt-3 grid gap-3">
      {issues.map((issue) => (
        <li
          key={issue.label}
          className="rounded-2xl border border-destructive/20 bg-white/70 px-4 py-3"
        >
          <p className="font-medium">{issue.label}</p>
          <p className="mt-1 text-sm text-muted-foreground">{issue.reason}</p>
        </li>
      ))}
    </ul>
  )
}

export function ApplicationMiniList({
  applications,
  deletingApplicationId,
  onDelete,
}: {
  applications: ApplicationListItem[]
  deletingApplicationId?: string | null
  onDelete?: (applicationId: string) => void
}) {
  return (
    <div className="grid gap-3">
      {applications.length === 0 ? (
        <Card className="border-dashed bg-transparent">
          <CardContent className="p-5 text-sm text-muted-foreground">
            No saved applications yet.
          </CardContent>
        </Card>
      ) : null}
      {applications.map((application) => (
        <div
          key={application.id}
          className="rounded-[1.5rem] border border-border/60 bg-white/65 px-4 py-4 transition hover:border-primary/20 hover:bg-white/85"
        >
          <div className="flex items-start justify-between gap-3">
            <Link
              to="/applications/$applicationId"
              params={{ applicationId: application.id }}
              className="min-w-0 flex-1"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {application.companyName || "Unknown company"}
                  </p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {application.roleTitle || "Untitled role"}
                  </p>
                </div>
                <StatusBadge status={application.generationStatus} />
              </div>
              <p className="mt-3 text-xs tracking-[0.16em] text-muted-foreground uppercase">
                Resume: {application.resumeName}
              </p>
            </Link>
            {onDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="mt-0.5 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onDelete(application.id)}
                disabled={deletingApplicationId === application.id}
                aria-label={`Delete ${application.companyName || "application"}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  )
}

export function WorkspaceSidebar() {
  return (
    <Card className="overflow-hidden border-primary/10 bg-[linear-gradient(180deg,rgba(255,250,244,0.92),rgba(247,240,229,0.92))]">
      <CardHeader className="border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-primary/12 p-3 text-primary">
            <Sparkles className="size-5" />
          </div>
          <div>
            <CardTitle className="text-[1.75rem]">
              Cover Letter Studio
            </CardTitle>
            <CardDescription>
              Editorial workflow for fast, evidence-bound application writing.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 p-6 text-sm leading-7 text-muted-foreground">
        <div className="grid gap-2">
          <p className="text-xs font-semibold tracking-[0.22em] text-foreground/70 uppercase">
            What this app does
          </p>
          <p>
            Upload a resume, paste a job description, generate five distinct
            cover letter directions, then save the strongest one into an
            application history.
          </p>
        </div>
        <div className="grid gap-3 text-foreground">
          <div className="flex items-center gap-3 rounded-2xl bg-background/70 px-4 py-3">
            <UserSquare2 className="size-4 text-primary" />
            <span>Resume parsing + editable text review</span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-background/70 px-4 py-3">
            <FileText className="size-4 text-primary" />
            <span>Five evidence-based variants per role</span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-background/70 px-4 py-3">
            <History className="size-4 text-primary" />
            <span>Saved applications and reusable resume library</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ApplicationDetailPane({
  editorText,
  onEditorChange,
  onCopy,
  onDownload,
  onSave,
  isSaving,
}: {
  editorText: string
  onEditorChange: (value: string) => void
  onCopy: () => Promise<void>
  onDownload: (extension: "md" | "txt") => void
  onSave: () => Promise<void>
  isSaving: boolean
}) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="border-b border-border/60">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <CardTitle>Selected Letter</CardTitle>
            <CardDescription>
              Edit the chosen variant before saving it as the final application
              letter.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 lg:max-w-[420px] lg:justify-end">
            <Button variant="outline" onClick={() => void onCopy()}>
              Copy
            </Button>
            <Button variant="outline" onClick={() => onDownload("md")}>
              Download .md
            </Button>
            <Button variant="outline" onClick={() => onDownload("txt")}>
              Download .txt
            </Button>
            <Button onClick={() => void onSave()} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Final Letter"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <textarea
          value={editorText}
          onChange={(event) => onEditorChange(event.target.value)}
          className="min-h-[360px] w-full resize-y border-0 bg-transparent px-5 py-5 font-sans text-sm leading-7 outline-none md:min-h-[440px] md:px-6"
        />
      </CardContent>
    </Card>
  )
}
