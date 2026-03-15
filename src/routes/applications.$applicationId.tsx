import { useEffect, useState } from "react"
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useMutation, useQuery } from "convex/react"
import { ArrowLeft, Trash2 } from "lucide-react"
import {
  ApplicationDetailPane,
  BlockingList,
  StatusBadge,
  downloadTextFile,
  formatDate,
} from "@/components/app/shared"
import { api } from "@/lib/convex"
import type { ApplicationDetail } from "@/lib/domain"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export const Route = createFileRoute("/applications/$applicationId")({
  component: ApplicationDetailPage,
})

function ApplicationDetailPage() {
  const { applicationId } = Route.useParams()
  const navigate = useNavigate()
  const application = useQuery(api.applications.getById, {
    applicationId,
  }) as ApplicationDetail | null | undefined
  const selectVariant = useMutation(api.applications.selectVariant)
  const saveFinalLetter = useMutation(api.applications.saveFinalLetter)
  const deleteApplication = useMutation(api.applications.deleteById)
  const [editorText, setEditorText] = useState("")
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const selectedVariant = application?.variants.find(
      (variant) => variant.id === application.selectedVariantId
    )
    setEditorText(
      application?.finalLetterMarkdown ?? selectedVariant?.contentMarkdown ?? ""
    )
  }, [application])

  if (application === undefined) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading application</CardTitle>
          <CardDescription>
            Fetching the saved application record.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!application) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Application not found</CardTitle>
          <CardDescription>
            The requested application could not be loaded from Convex.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const currentApplication = application

  async function handleVariantSelect(
    variantId: string,
    contentMarkdown: string
  ) {
    try {
      await selectVariant({
        applicationId: currentApplication.id,
        variantId,
      })

      setEditorText(contentMarkdown)
      setFeedback("Variant moved into the editor.")
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Could not select variant."
      )
    }
  }

  async function handleSave() {
    setIsSaving(true)
    setFeedback(null)

    try {
      await saveFinalLetter({
        applicationId: currentApplication.id,
        finalLetterMarkdown: editorText.trim(),
      })

      setFeedback("Final cover letter saved.")
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "Could not save the final letter."
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(editorText)
    setFeedback("Cover letter copied to clipboard.")
  }

  async function handleDelete() {
    const label = [currentApplication.companyName, currentApplication.roleTitle]
      .filter(Boolean)
      .join(" • ")

    if (
      !window.confirm(
        `Delete this application${label ? ` for ${label}` : ""}? This removes its generated variants and final letter.`
      )
    ) {
      return
    }

    setIsDeleting(true)
    setFeedback(null)

    try {
      await deleteApplication({ applicationId: currentApplication.id })
      await navigate({ to: "/applications" })
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Could not delete application."
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="grid gap-6">
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <Link
                to="/applications"
                className="mb-4 inline-flex items-center gap-2 text-xs tracking-[0.18em] text-muted-foreground uppercase transition hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                Back to archive
              </Link>
              <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
                Application Detail
              </p>
              <CardTitle className="truncate">
                {currentApplication.companyName || "Unknown company"}
              </CardTitle>
              <CardDescription>
                {currentApplication.roleTitle || "Untitled role"} • Resume
                snapshot: {currentApplication.resumeSnapshotName}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={currentApplication.generationStatus} />
              <Button
                type="button"
                variant="destructive"
                onClick={() => void handleDelete()}
                disabled={isDeleting}
              >
                <Trash2 />
                {isDeleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
              Created
            </p>
            <p className="mt-2">{formatDate(currentApplication.createdAt)}</p>
          </div>
          <div>
            <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
              Updated
            </p>
            <p className="mt-2">{formatDate(currentApplication.updatedAt)}</p>
          </div>
          <div>
            <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
              Resume Source
            </p>
            <p className="mt-2 break-words">
              {currentApplication.resume.originalFileName}
            </p>
          </div>
          <div>
            <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
              Parsed skills
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {currentApplication.resume.profile.topSkills
                .slice(0, 4)
                .map((skill) => (
                  <Badge key={skill}>{skill}</Badge>
                ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {feedback ? (
        <Alert>
          <AlertTitle>Status</AlertTitle>
          <AlertDescription>{feedback}</AlertDescription>
        </Alert>
      ) : null}

      {currentApplication.blockingIssues.length > 0 ? (
        <Alert tone="destructive">
          <AlertTitle>This application is blocked</AlertTitle>
          <AlertDescription>
            The saved draft still has unresolved requirement gaps.
            <BlockingList issues={currentApplication.blockingIssues} />
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Generated variants</CardTitle>
            <CardDescription>
              Review the saved options and move the strongest one into the
              editor.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {currentApplication.variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() =>
                  variant.id
                    ? void handleVariantSelect(
                        variant.id,
                        variant.contentMarkdown
                      )
                    : undefined
                }
                className="rounded-[1.5rem] border border-border/60 bg-white/70 px-4 py-4 text-left transition hover:border-primary/20 hover:bg-white"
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
              </button>
            ))}
          </CardContent>
        </Card>

        <ApplicationDetailPane
          editorText={editorText}
          onEditorChange={setEditorText}
          onCopy={async () => handleCopy()}
          onDownload={(extension) =>
            downloadTextFile({
              content: editorText,
              companyName: currentApplication.companyName,
              roleTitle: currentApplication.roleTitle,
              extension,
            })
          }
          onSave={async () => handleSave()}
          isSaving={isSaving}
        />
      </div>
    </div>
  )
}
