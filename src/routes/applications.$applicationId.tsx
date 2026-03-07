import { useEffect, useState } from "react"
import {
  Link,
  createFileRoute,
  useNavigate,
  useRouter,
} from "@tanstack/react-router"
import { ArrowLeft, Trash2 } from "lucide-react"
import {
  ApplicationDetailPane,
  BlockingList,
  StatusBadge,
  downloadTextFile,
  formatDate,
} from "@/components/app/shared"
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
import {
  deleteApplication,
  getApplication,
  saveFinalLetter,
  selectVariant,
} from "@/server/functions"

export const Route = createFileRoute("/applications/$applicationId")({
  loader: async ({ params }) =>
    getApplication({ data: { applicationId: params.applicationId } }),
  component: ApplicationDetailPage,
})

function ApplicationDetailPage() {
  const navigate = useNavigate()
  const router = useRouter()
  const loaderApplication = Route.useLoaderData()
  const [application, setApplication] = useState(loaderApplication)
  const [editorText, setEditorText] = useState(
    loaderApplication?.finalLetterMarkdown ??
      loaderApplication?.variants.find(
        (variant) => variant.id === loaderApplication.selectedVariantId
      )?.contentMarkdown ??
      ""
  )
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    setApplication(loaderApplication)
  }, [loaderApplication])

  if (!application) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Application not found</CardTitle>
          <CardDescription>
            The requested application could not be loaded from local history.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const currentApplication = application

  async function refresh() {
    await router.invalidate({ sync: true })
    const detail = await getApplication({
      data: { applicationId: currentApplication.id },
    })
    if (detail) {
      setApplication(detail)
    }
    return detail
  }

  async function handleVariantSelect(
    variantId: string,
    contentMarkdown: string
  ) {
    try {
      await selectVariant({
        data: {
          applicationId: currentApplication.id,
          variantId,
        },
      })

      await refresh()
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
        data: {
          applicationId: currentApplication.id,
          finalLetterMarkdown: editorText,
        },
      })

      await refresh()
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
      await deleteApplication({
        data: { applicationId: currentApplication.id },
      })
      await router.invalidate({ sync: true })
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
              Select any saved option to move it back into the editor.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {currentApplication.variants.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No generated variants are stored for this application yet.
              </p>
            ) : null}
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
                className={`rounded-[1.5rem] border px-4 py-4 text-left transition ${
                  currentApplication.selectedVariantId === variant.id
                    ? "border-primary/40 bg-primary/8 shadow-sm"
                    : "border-border/60 bg-white/65 hover:border-primary/20 hover:bg-white/85"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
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
          onCopy={handleCopy}
          onDownload={(extension) =>
            downloadTextFile({
              content: editorText,
              companyName: currentApplication.companyName,
              roleTitle: currentApplication.roleTitle,
              extension,
            })
          }
          onSave={handleSave}
          isSaving={isSaving}
        />
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Job description snapshot</CardTitle>
          <CardDescription>
            The exact text used for this generation run is saved here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="max-h-[360px] overflow-auto rounded-[1.5rem] bg-background/80 p-5 text-sm leading-7 whitespace-pre-wrap text-foreground/85">
            {currentApplication.jobDescription}
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}
