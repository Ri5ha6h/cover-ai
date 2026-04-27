import {
  AlignmentType,
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx"
import type { ResumeBuilderDocument } from "@/lib/resume-builder"
import { deriveResumeTitle } from "@/lib/resume-builder"

function cleanList(items: string[]) {
  return items.map((item) => item.trim()).filter(Boolean)
}

function docxHeading(text: string) {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
  })
}

function docxBullet(text: string) {
  return new Paragraph({
    children: [new TextRun(text)],
    bullet: { level: 0 },
  })
}

export async function buildResumeDocxBlob(document: ResumeBuilderDocument) {
  const title = deriveResumeTitle(document)
  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: document.basics.fullName || title,
          bold: true,
          size: 34,
        }),
      ],
      spacing: { after: 120 },
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun(document.basics.headline)],
      spacing: { after: 120 },
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun(
          cleanList([
            document.basics.email,
            document.basics.phone,
            document.basics.location,
            ...document.basics.links.map((link) =>
              [link.label, link.url].filter(Boolean).join(": ")
            ),
          ]).join(" | ")
        ),
      ],
      spacing: { after: 240 },
    }),
  ]

  if (document.summary) {
    children.push(docxHeading("Summary"), new Paragraph(document.summary))
  }
  if (cleanList(document.skills).length) {
    children.push(
      docxHeading("Skills"),
      new Paragraph(cleanList(document.skills).join(", "))
    )
  }
  if (document.experience.length) {
    children.push(docxHeading("Experience"))
    for (const item of document.experience) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: item.role || item.company || "Untitled",
              bold: true,
            }),
            new TextRun(
              ` | ${cleanList([
                item.company,
                item.location,
                [item.startDate, item.endDate].filter(Boolean).join(" - "),
              ]).join(" | ")}`
            ),
          ],
        }),
        ...cleanList(item.highlights).map(docxBullet)
      )
    }
  }
  if (document.projects.length) {
    children.push(docxHeading("Projects"))
    for (const item of document.projects) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: item.name || item.role || "Untitled",
              bold: true,
            }),
            new TextRun(` | ${cleanList([item.role, item.url]).join(" | ")}`),
          ],
        }),
        ...cleanList(item.highlights).map(docxBullet)
      )
    }
  }
  if (document.education.length) {
    children.push(docxHeading("Education"))
    for (const item of document.education) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: item.degree || item.school || "Untitled",
              bold: true,
            }),
            new TextRun(
              ` | ${cleanList([
                item.school,
                item.location,
                [item.startDate, item.endDate].filter(Boolean).join(" - "),
              ]).join(" | ")}`
            ),
          ],
        }),
        ...cleanList(item.details).map(docxBullet)
      )
    }
  }

  const docx = new DocxDocument({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  })

  return Packer.toBlob(docx)
}
