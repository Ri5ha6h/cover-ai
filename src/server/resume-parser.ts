import { mkdir } from "node:fs/promises"
import { basename } from "node:path"
import path from "node:path"
import type {
  ParseResumeResult,
  ResumeProfile,
  ResumeSourceKind,
} from "@/lib/domain"

const TESSERACT_CACHE_DIR = path.join(process.cwd(), "data", ".tesseract-cache")

const SKILL_CATALOG = [
  "react",
  "typescript",
  "javascript",
  "node.js",
  "node",
  "bun",
  "tanstack",
  "next.js",
  "sql",
  "postgresql",
  "sqlite",
  "graphql",
  "rest",
  "aws",
  "gcp",
  "docker",
  "kubernetes",
  "figma",
  "product",
  "leadership",
  "python",
  "java",
  "go",
  "ruby",
  "tailwind",
  "css",
  "html",
]

export function detectResumeSourceKind(
  fileName: string,
  mimeType: string
): ResumeSourceKind {
  const lowerName = fileName.toLowerCase()
  const lowerMime = mimeType.toLowerCase()

  if (lowerMime.startsWith("text/") || lowerName.endsWith(".txt")) {
    return "text"
  }

  if (lowerMime.includes("pdf") || lowerName.endsWith(".pdf")) {
    return "pdf"
  }

  if (
    lowerMime.startsWith("image/") ||
    [".png", ".jpg", ".jpeg", ".webp"].some((extension) =>
      lowerName.endsWith(extension)
    )
  ) {
    return "image"
  }

  throw new Error(
    "Unsupported resume format. Upload a TXT, PDF, PNG, JPG, JPEG, or WEBP file."
  )
}

export function normalizeParsedText(sourceText: string) {
  return sourceText
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function extractTopSkills(text: string, limit = 8) {
  const haystack = text.toLowerCase()

  return SKILL_CATALOG.filter((skill) =>
    haystack.includes(skill.toLowerCase())
  ).slice(0, limit)
}

function extractRecentCompanies(text: string) {
  const matches = Array.from(
    text.matchAll(/\b(?:at|@)\s*([A-Z][A-Za-z0-9&.\- ]{1,40})/g)
  )

  const uniqueCompanies = new Set(
    matches
      .map((match) => match[1]?.trim())
      .filter((value): value is string => Boolean(value))
  )

  return Array.from(uniqueCompanies).slice(0, 4)
}

export function deriveResumeProfile(parsedText: string): ResumeProfile {
  const firstLine = parsedText
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean)

  const candidateName =
    firstLine && /^[A-Za-z][A-Za-z '.-]{2,50}$/.test(firstLine)
      ? firstLine
      : null

  return {
    candidateName,
    topSkills: extractTopSkills(parsedText),
    recentCompanies: extractRecentCompanies(parsedText),
  }
}

async function parsePdfText(buffer: Buffer) {
  const { PDFParse } = await import("pdf-parse")
  const parser = new PDFParse({ data: buffer })

  try {
    const result = await parser.getText()
    return result.text
  } finally {
    await parser.destroy()
  }
}

async function parseImageText(buffer: Buffer, fileName: string) {
  const Tesseract = await import("tesseract.js")
  const sharp = (await import("sharp")).default
  await mkdir(TESSERACT_CACHE_DIR, { recursive: true })

  const resized = await sharp(buffer)
    .rotate()
    .resize({
      width: 2200,
      height: 2200,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png()
    .toBuffer()

  Tesseract.setLogging(false)
  const worker = await Tesseract.createWorker("eng", 1, {
    cachePath: TESSERACT_CACHE_DIR,
  })

  try {
    const result = await worker.recognize(resized, {
      rotateAuto: true,
    })

    return result.data.text || basename(fileName)
  } finally {
    await worker.terminate()
  }
}

export async function parseResumeBuffer(args: {
  buffer: Buffer
  fileName: string
  mimeType: string
}): Promise<ParseResumeResult> {
  const sourceKind = detectResumeSourceKind(args.fileName, args.mimeType)
  const warnings: string[] = []

  let rawText = ""

  if (sourceKind === "text") {
    rawText = args.buffer.toString("utf8")
  }

  if (sourceKind === "pdf") {
    rawText = await parsePdfText(args.buffer)
    if (!rawText.trim()) {
      warnings.push(
        "PDF text extraction returned very little content. Review the parsed text before generating."
      )
    }
  }

  if (sourceKind === "image") {
    rawText = await parseImageText(args.buffer, args.fileName)
    warnings.push(
      "Image OCR can introduce noise. Review and correct the parsed text before generating."
    )
  }

  const parsedText = normalizeParsedText(rawText)

  if (!parsedText) {
    throw new Error("No readable text was extracted from the uploaded resume.")
  }

  return {
    parsedText,
    warnings,
    sourceKind,
    profile: deriveResumeProfile(parsedText),
  }
}
