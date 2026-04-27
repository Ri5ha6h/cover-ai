import {
  Document,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer"
import type { ResumeBuilderDocument } from "@/lib/resume-builder"
import { deriveResumeTitle } from "@/lib/resume-builder"

function cleanList(items: string[]) {
  return items.map((item) => item.trim()).filter(Boolean)
}

const pdfStyles = StyleSheet.create({
  page: {
    padding: 42,
    color: "#211b16",
    fontSize: 10.5,
    fontFamily: "Helvetica",
    lineHeight: 1.35,
  },
  name: {
    fontSize: 26,
    fontFamily: "Times-Roman",
    marginBottom: 6,
  },
  headline: {
    color: "#8a5f34",
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginBottom: 9,
  },
  contact: {
    color: "#66584a",
    fontSize: 8.5,
    marginBottom: 16,
  },
  section: {
    marginTop: 12,
  },
  sectionTitle: {
    color: "#8a5f34",
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 1.4,
    paddingBottom: 4,
    marginBottom: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#eadfce",
  },
  item: {
    marginBottom: 9,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  itemTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
  },
  itemOrg: {
    color: "#66584a",
    marginTop: 2,
  },
  meta: {
    color: "#786b5d",
    fontSize: 8.5,
    textAlign: "right",
  },
  bullet: {
    flexDirection: "row",
    gap: 5,
    marginTop: 3,
  },
  bulletText: {
    flex: 1,
  },
})

function ResumePdfDocument({ document }: { document: ResumeBuilderDocument }) {
  const basics = document.basics
  const contact = cleanList([
    basics.email,
    basics.phone,
    basics.location,
    ...basics.links.map((link) =>
      [link.label, link.url].filter(Boolean).join(": ")
    ),
  ])

  return (
    <Document title={deriveResumeTitle(document)}>
      <Page size="A4" style={pdfStyles.page}>
        <Text style={pdfStyles.name}>
          {basics.fullName || deriveResumeTitle(document)}
        </Text>
        {basics.headline ? (
          <Text style={pdfStyles.headline}>{basics.headline}</Text>
        ) : null}
        {contact.length ? (
          <Text style={pdfStyles.contact}>{contact.join(" / ")}</Text>
        ) : null}

        <PdfSection title="Summary" visible={Boolean(document.summary)}>
          <Text>{document.summary}</Text>
        </PdfSection>
        <PdfSection
          title="Skills"
          visible={cleanList(document.skills).length > 0}
        >
          <Text>{cleanList(document.skills).join(" / ")}</Text>
        </PdfSection>
        <PdfExperienceSection items={document.experience} />
        <PdfProjectSection items={document.projects} />
        <PdfEducationSection items={document.education} />
      </Page>
    </Document>
  )
}

function PdfSection({
  title,
  visible,
  children,
}: {
  title: string
  visible: boolean
  children: React.ReactNode
}) {
  if (!visible) {
    return null
  }

  return (
    <View style={pdfStyles.section}>
      <Text style={pdfStyles.sectionTitle}>{title}</Text>
      {children}
    </View>
  )
}

function PdfBullets({ items }: { items: string[] }) {
  return (
    <>
      {cleanList(items).map((item) => (
        <View key={item} style={pdfStyles.bullet}>
          <Text>-</Text>
          <Text style={pdfStyles.bulletText}>{item}</Text>
        </View>
      ))}
    </>
  )
}

function PdfExperienceSection({
  items,
}: {
  items: ResumeBuilderDocument["experience"]
}) {
  return (
    <PdfSection title="Experience" visible={items.length > 0}>
      {items.map((item) => (
        <View key={item.id} style={pdfStyles.item}>
          <View style={pdfStyles.itemHeader}>
            <View>
              <Text style={pdfStyles.itemTitle}>
                {item.role || item.company || "Untitled"}
              </Text>
              {item.company ? (
                <Text style={pdfStyles.itemOrg}>{item.company}</Text>
              ) : null}
            </View>
            <Text style={pdfStyles.meta}>
              {cleanList([
                item.location,
                [item.startDate, item.endDate].filter(Boolean).join(" - "),
              ]).join(" / ")}
            </Text>
          </View>
          <PdfBullets items={item.highlights} />
        </View>
      ))}
    </PdfSection>
  )
}

function PdfProjectSection({
  items,
}: {
  items: ResumeBuilderDocument["projects"]
}) {
  return (
    <PdfSection title="Projects" visible={items.length > 0}>
      {items.map((item) => (
        <View key={item.id} style={pdfStyles.item}>
          <View style={pdfStyles.itemHeader}>
            <View>
              <Text style={pdfStyles.itemTitle}>
                {item.name || item.role || "Untitled"}
              </Text>
              {item.role ? (
                <Text style={pdfStyles.itemOrg}>{item.role}</Text>
              ) : null}
            </View>
            {item.url ? (
              <Link src={item.url} style={pdfStyles.meta}>
                {item.url}
              </Link>
            ) : null}
          </View>
          <PdfBullets items={item.highlights} />
        </View>
      ))}
    </PdfSection>
  )
}

function PdfEducationSection({
  items,
}: {
  items: ResumeBuilderDocument["education"]
}) {
  return (
    <PdfSection title="Education" visible={items.length > 0}>
      {items.map((item) => (
        <View key={item.id} style={pdfStyles.item}>
          <View style={pdfStyles.itemHeader}>
            <View>
              <Text style={pdfStyles.itemTitle}>
                {item.degree || item.school || "Untitled"}
              </Text>
              {item.school ? (
                <Text style={pdfStyles.itemOrg}>{item.school}</Text>
              ) : null}
            </View>
            <Text style={pdfStyles.meta}>
              {cleanList([
                item.location,
                [item.startDate, item.endDate].filter(Boolean).join(" - "),
              ]).join(" / ")}
            </Text>
          </View>
          <PdfBullets items={item.details} />
        </View>
      ))}
    </PdfSection>
  )
}

export async function buildResumePdfBlob(document: ResumeBuilderDocument) {
  return pdf(<ResumePdfDocument document={document} />).toBlob()
}
