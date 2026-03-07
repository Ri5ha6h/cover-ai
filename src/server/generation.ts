import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { z } from "zod"
import {
  asFiveTuple,
  type CoverLetterVariant,
  type GenerateCoverLettersInput,
  type GenerateCoverLettersResult,
} from "@/lib/domain"

const generationVariantSchema = z.object({
  title: z.string().min(3).max(80),
  toneLabel: z.string().min(3).max(40),
  summary: z.string().min(20).max(180),
  contentMarkdown: z.string().min(100),
  matchRationale: z.string().min(20).max(180),
})

const generationResponseSchema = z.object({
  warnings: z.array(z.string()),
  variants: z.array(generationVariantSchema).length(5),
})

type ParsedGenerationResponse = z.infer<typeof generationResponseSchema>

const DEFAULT_OPENROUTER_MODEL = "google/gemini-3.1-flash-lite-preview"
export const PROMPT_VERSION = "v1-editorial-evidence-only"
const MIN_COVER_LETTER_WORDS = 180
const MAX_COVER_LETTER_WORDS = 320
const MIN_REPAIRABLE_WORDS = 120
const MAX_REPAIRABLE_WORDS = 380

const CLAIM_KEYWORDS = [
  "react",
  "typescript",
  "javascript",
  "node",
  "node.js",
  "sql",
  "postgresql",
  "sqlite",
  "graphql",
  "aws",
  "docker",
  "kubernetes",
  "python",
  "java",
  "go",
  "figma",
  "tailwind",
  "tanstack",
]

function wordCount(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length
}

function similarityScore(left: string, right: string) {
  const leftWords = new Set(left.toLowerCase().split(/\W+/).filter(Boolean))
  const rightWords = new Set(right.toLowerCase().split(/\W+/).filter(Boolean))
  const intersection = Array.from(leftWords).filter((word) =>
    rightWords.has(word)
  )
  const union = new Set([...leftWords, ...rightWords])

  return union.size === 0 ? 0 : intersection.length / union.size
}

function extractUnsupportedClaims(value: string, sourceMaterial: string) {
  const haystack = sourceMaterial.toLowerCase()
  const unsupportedSkills = CLAIM_KEYWORDS.filter(
    (keyword) =>
      value.toLowerCase().includes(keyword) && !haystack.includes(keyword)
  )
  const yearsClaims = value.match(/\b\d+\+?\s+years?\b/gi) || []
  const unsupportedYears = yearsClaims.filter(
    (claim) => !haystack.includes(claim.toLowerCase())
  )

  return [...unsupportedSkills, ...unsupportedYears]
}

function validateVariantSafety(
  variant: CoverLetterVariant,
  sourceMaterial: string
) {
  const words = wordCount(variant.contentMarkdown)
  if (words < MIN_COVER_LETTER_WORDS || words > MAX_COVER_LETTER_WORDS) {
    throw new Error(
      `Generated cover letters must be between ${MIN_COVER_LETTER_WORDS} and ${MAX_COVER_LETTER_WORDS} words. Received ${words} words.`
    )
  }

  if (/\[(company|role|title)[^\]]*\]/i.test(variant.contentMarkdown)) {
    throw new Error(
      "Generated cover letters may not include unresolved placeholders."
    )
  }

  const unsupportedClaims = extractUnsupportedClaims(
    variant.contentMarkdown,
    sourceMaterial
  )

  if (unsupportedClaims.length > 3) {
    throw new Error(
      "Generated cover letter contains too many unsupported claims."
    )
  }
}

function validateDistinctVariants(variants: CoverLetterVariant[]) {
  for (let index = 0; index < variants.length; index += 1) {
    for (
      let comparison = index + 1;
      comparison < variants.length;
      comparison += 1
    ) {
      const similarity = similarityScore(
        variants[index].contentMarkdown,
        variants[comparison].contentMarkdown
      )

      if (similarity > 0.86) {
        throw new Error("Generated variants were too similar to each other.")
      }
    }
  }
}

function buildMessages(
  input: GenerateCoverLettersInput,
  validationFeedback?: string
) {
  const companyLine = input.companyName
    ? `Company: ${input.companyName}`
    : "Company: not explicitly stated"
  const roleLine = input.roleTitle
    ? `Role: ${input.roleTitle}`
    : "Role: not explicitly stated"

  return [
    {
      role: "system" as const,
      content: [
        "You write evidence-based cover letters for job applications.",
        "Use only facts supported by the resume or explicitly stated in the job description.",
        "Do not invent years of experience, metrics, technologies, achievements, or company knowledge.",
        "Return exactly 5 differentiated cover letter options.",
        "Each option must feel specific to the role and company when present.",
        `Keep every letter between ${MIN_COVER_LETTER_WORDS} and ${MAX_COVER_LETTER_WORDS} words.`,
        "Aim for roughly 220 to 260 words per letter so you stay safely inside the limit.",
        "Write clean Markdown with plain paragraphs only.",
        "Always include a warnings array in the JSON response, even when it is empty.",
        validationFeedback
          ? `The previous attempt failed validation: ${validationFeedback}. Regenerate all 5 variants and satisfy that rule exactly.`
          : "",
        "The 5 variants must follow this spread:",
        "1. concise direct",
        "2. warm professional",
        "3. impact-focused",
        "4. formal traditional",
        "5. mission/company-aligned",
      ].join("\n"),
    },
    {
      role: "user" as const,
      content: [
        companyLine,
        roleLine,
        "",
        "Resume text:",
        input.resumeText,
        "",
        "Job description:",
        input.jobDescription,
        "",
        "Return JSON only.",
      ].join("\n"),
    },
  ]
}

export function summarizeGenerationInput(input: GenerateCoverLettersInput) {
  return JSON.stringify(
    {
      companyName: input.companyName || null,
      roleTitle: input.roleTitle || null,
      resumeLength: input.resumeText.length,
      jobDescriptionLength: input.jobDescription.length,
      variantCount: input.variantCount,
    },
    null,
    2
  )
}

export function getOpenRouterModelId() {
  return process.env.OPENROUTER_MODEL ?? DEFAULT_OPENROUTER_MODEL
}

function getOpenRouterClient() {
  const apiKey = process.env.OPENROUTER_API_KEY

  if (!apiKey) {
    throw new Error(
      "Missing OPENROUTER_API_KEY. Add it to your server environment before generating cover letters."
    )
  }

  return createOpenRouter({ apiKey })
}

type GenerateObjectLike = (options: unknown) => Promise<{
  object: ParsedGenerationResponse
}>

function trimToWordLimit(value: string, maxWords: number) {
  const sentences =
    value
      .match(/[^.!?]+[.!?]?/g)
      ?.map((sentence) => sentence.trim())
      .filter(Boolean) ?? []

  if (sentences.length === 0) {
    return value
  }

  const kept: string[] = []
  for (const sentence of sentences) {
    const nextValue = [...kept, sentence].join(" ").trim()

    if (wordCount(nextValue) <= maxWords || kept.length === 0) {
      kept.push(sentence)
      continue
    }

    break
  }

  const candidate = kept.join(" ").trim()
  if (wordCount(candidate) <= maxWords) {
    return candidate
  }

  return value
    .trim()
    .split(/\s+/)
    .slice(0, maxWords)
    .join(" ")
}

function getOverlapKeywords(input: GenerateCoverLettersInput) {
  const resume = input.resumeText.toLowerCase()
  const jobDescription = input.jobDescription.toLowerCase()

  return CLAIM_KEYWORDS.filter(
    (keyword) => resume.includes(keyword) && jobDescription.includes(keyword)
  ).slice(0, 4)
}

function buildPaddingSentences(
  variant: CoverLetterVariant,
  input: GenerateCoverLettersInput
) {
  const companyReference = input.companyName ?? "your team"
  const roleReference = input.roleTitle ?? "this role"
  const overlapKeywords = getOverlapKeywords(input)
  const overlapText =
    overlapKeywords.length > 0
      ? overlapKeywords.join(", ")
      : "the priorities outlined in the job description"

  const sentenceSets = [
    [
      `The overlap between my documented experience and your focus on ${overlapText} is why I would be ready to contribute quickly in the ${roleReference}.`,
      `I would bring clear communication, dependable execution, and a practical working style to ${companyReference}.`,
      `Thank you for considering my application, and I would welcome the opportunity to discuss the role further.`,
    ],
    [
      `That alignment gives me confidence that I could support ${companyReference} with grounded judgment and steady follow-through in the ${roleReference}.`,
      `I value collaborative execution, thoughtful communication, and consistent delivery, and those themes are already visible in the experience reflected on my resume.`,
      `Thank you for your time and consideration.`,
    ],
    [
      `Because the strongest overlap is already present in the source material, I would approach the ${roleReference} with a direct, evidence-based understanding of the work.`,
      `I would also bring reliable partnership across product, design, and engineering conversations where clarity and execution both matter.`,
      `Thank you for reviewing my application.`,
    ],
    [
      `That combination of documented experience and role alignment is why this opportunity stands out to me.`,
      `I would contribute careful execution, calm collaboration, and consistent communication in support of ${companyReference}.`,
      `I appreciate your consideration.`,
    ],
    [
      `The mission and priorities described for ${companyReference} feel well matched to the work already reflected in my background.`,
      `I would bring a steady, evidence-based approach to collaboration, execution, and communication in the ${roleReference}.`,
      `Thank you for considering my candidacy.`,
    ],
  ]

  const variantIndex = Math.max(0, Math.min((variant.variantIndex ?? 1) - 1, 4))
  return sentenceSets[variantIndex]
}

function normalizeWordRange(
  variant: CoverLetterVariant,
  input: GenerateCoverLettersInput
) {
  let contentMarkdown = variant.contentMarkdown.trim()
  let words = wordCount(contentMarkdown)

  if (words > MAX_COVER_LETTER_WORDS && words <= MAX_REPAIRABLE_WORDS) {
    contentMarkdown = trimToWordLimit(contentMarkdown, MAX_COVER_LETTER_WORDS)
    words = wordCount(contentMarkdown)
  }

  if (words < MIN_COVER_LETTER_WORDS && words >= MIN_REPAIRABLE_WORDS) {
    for (const sentence of buildPaddingSentences(variant, input)) {
      if (contentMarkdown.includes(sentence)) {
        continue
      }

      const nextContent = `${contentMarkdown} ${sentence}`.trim()
      if (wordCount(nextContent) > MAX_COVER_LETTER_WORDS) {
        break
      }

      contentMarkdown = nextContent
      words = wordCount(contentMarkdown)

      if (words >= MIN_COVER_LETTER_WORDS) {
        break
      }
    }
  }

  return {
    ...variant,
    contentMarkdown,
  }
}

function validateGeneratedVariants(
  variants: CoverLetterVariant[],
  sourceMaterial: string
) {
  validateDistinctVariants(variants)

  for (const variant of variants) {
    validateVariantSafety(variant, sourceMaterial)
  }
}

export async function generateCoverLettersWithOpenRouter(
  input: GenerateCoverLettersInput,
  options?: {
    generateObjectFn?: GenerateObjectLike
  }
): Promise<GenerateCoverLettersResult> {
  const runGenerateObject =
    options?.generateObjectFn ??
    (async (request) => {
      const { generateObject } = await import("ai")
      return generateObject(
        request as Parameters<typeof generateObject>[0]
      ) as Promise<{
        object: ParsedGenerationResponse
      }>
    })
  const openrouter = getOpenRouterClient()
  const sourceMaterial = `${input.resumeText}\n${input.jobDescription}`
  let lastError: Error | null = null

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await runGenerateObject({
      model: openrouter.chat(getOpenRouterModelId()),
      schema: generationResponseSchema,
      messages: buildMessages(input, lastError?.message),
    })

    const parsed = response.object as ParsedGenerationResponse
    const variants = parsed.variants
      .map((variant, index) => ({
        ...variant,
        variantIndex: index + 1,
      }))
      .map((variant) => normalizeWordRange(variant, input))

    try {
      validateGeneratedVariants(variants, sourceMaterial)

      return {
        warnings: parsed.warnings,
        variants: asFiveTuple(variants),
      }
    } catch (error) {
      lastError =
        error instanceof Error
          ? error
          : new Error("Generated cover letters failed validation.")
    }
  }

  throw (
    lastError ??
    new Error("Generated cover letters failed validation after retries.")
  )
}
