import { afterEach, describe, expect, it } from "vitest"
import {
  generateCoverLettersWithOpenRouter,
  getOpenRouterModelId,
} from "@/server/generation"

const originalApiKey = process.env.OPENROUTER_API_KEY
const originalModel = process.env.OPENROUTER_MODEL

function buildLetter(seed: string) {
  const bodyBySeed: Record<string, string[]> = {
    "Frontend Engineer 1": [
      "Dear Hiring Team, I am excited to apply for the Frontend Engineer role.",
      "My resume shows React, TypeScript, Node, SQL, product collaboration, and delivery work across shipped interface systems.",
      "I have led frontend architecture, built accessible flows, partnered with designers, and strengthened team execution with practical engineering habits.",
      "Your description asks for React, TypeScript, Node, SQL, collaboration, and product judgment, all of which are already reflected in my documented work.",
      "I would bring direct communication, reliable delivery, and strong ownership to the team while staying grounded in the evidence already present in my background.",
      "Thank you for your consideration.",
    ],
    "Frontend Engineer 2": [
      "Dear Hiring Team, I am writing to express interest in the Frontend Engineer opening.",
      "The resume material highlights React, TypeScript, Node, SQL, product work, and close collaboration with design and cross-functional partners.",
      "I have shipped user-facing systems, improved maintainability, and helped teams move from rough concepts to stable interface delivery.",
      "Because your role prioritizes React, TypeScript, Node, SQL, collaboration, and execution, the overlap with my prior work is concrete and immediate.",
      "I would approach this role with calm judgment, strong follow-through, and a clear writing style that supports shared momentum.",
      "Thank you for reviewing my application.",
    ],
    "Frontend Engineer 3": [
      "Dear Hiring Team, I would welcome the opportunity to contribute as a Frontend Engineer.",
      "My resume points to React, TypeScript, Node, SQL, product alignment, and collaboration across engineering and design partners.",
      "I have focused on interface quality, dependable implementation, and turning product goals into maintainable systems with measurable execution discipline.",
      "The position asks for React, TypeScript, Node, SQL, collaboration, and delivery strength, and those same themes run through the work already documented in my experience.",
      "I would bring consistency, ownership, and pragmatic product thinking to the team from day one.",
      "Thank you for your time and consideration.",
    ],
    "Frontend Engineer 4": [
      "Dear Hiring Team, please accept my application for the Frontend Engineer position.",
      "Across the resume, the clearest through-line is sustained work with React, TypeScript, Node, SQL, product collaboration, and careful execution.",
      "I have built interfaces, supported cross-functional planning, and improved engineering clarity through maintainable implementation choices.",
      "Your job description emphasizes React, TypeScript, Node, SQL, collaboration, and dependable delivery, which makes the role a strong match for my recorded experience.",
      "I would contribute a methodical working style, steady communication, and an emphasis on quality that respects team momentum.",
      "Thank you for considering my candidacy.",
    ],
    "Frontend Engineer 5": [
      "Dear Hiring Team, I am enthusiastic about the Frontend Engineer role.",
      "The resume demonstrates React, TypeScript, Node, SQL, product sense, and collaboration in environments where thoughtful delivery matters.",
      "I have partnered across disciplines, shaped interface systems, and supported product goals with practical engineering execution.",
      "Since your team is looking for React, TypeScript, Node, SQL, collaboration, and execution strength, the documented overlap with my background is strong.",
      "I would bring disciplined focus, collaborative energy, and durable implementation habits to the position.",
      "Thank you for your consideration.",
    ],
    "Frontend Engineer": [
      "Dear Hiring Team, I am excited to apply for the Frontend Engineer role.",
      "My resume shows React, TypeScript, Node, SQL, product collaboration, and delivery work across shipped interface systems.",
      "I have led frontend architecture, built accessible flows, partnered with designers, and strengthened team execution with practical engineering habits.",
      "Your description asks for React, TypeScript, Node, SQL, collaboration, and product judgment, all of which are already reflected in my documented work.",
      "I would bring direct communication, reliable delivery, and strong ownership to the team while staying grounded in the evidence already present in my background.",
      "Thank you for your consideration.",
    ],
  }

  return [
    ...bodyBySeed[seed],
    "The resume also reflects sustained collaboration, product alignment, and delivery accountability in environments where communication quality matters.",
    "That combination of React, TypeScript, Node, SQL, collaboration, execution, and product awareness is exactly why this opportunity stands out to me.",
    "I am motivated by roles where careful implementation and strong partnership both matter, and this position clearly asks for that balance.",
    "In past work, I have consistently used React, TypeScript, Node, and SQL while partnering closely with product and design on delivery decisions.",
    "Those experiences required steady collaboration, clear written communication, practical execution, and strong ownership from planning through launch.",
    "The same resume evidence also shows a pattern of improving interface quality, supporting teammates, and keeping product work moving responsibly.",
    "Because the role description emphasizes React, TypeScript, Node, SQL, collaboration, and execution, I can map my documented experience directly onto the team needs.",
    "I would be glad to bring that mix of technical delivery and cross-functional partnership to the position.",
  ].join(" ")
}

function takeWords(value: string, count: number) {
  return value.split(/\s+/).slice(0, count).join(" ")
}

afterEach(() => {
  process.env.OPENROUTER_API_KEY = originalApiKey
  process.env.OPENROUTER_MODEL = originalModel
})

describe("OpenRouter generation", () => {
  it("returns exactly five validated variants from generated object output", async () => {
    process.env.OPENROUTER_API_KEY = "test-key"

    const result = await generateCoverLettersWithOpenRouter(
      {
        resumeText:
          "Jane Doe built React, TypeScript, Node, SQL, product, collaboration, and delivery systems.",
        jobDescription:
          "We need React, TypeScript, Node, SQL, collaboration, and product execution.",
        companyName: "Northstar Labs",
        roleTitle: "Frontend Engineer",
        variantCount: 5,
      },
      {
        generateObjectFn: async () => ({
          object: {
            warnings: [],
            variants: Array.from({ length: 5 }, (_, index) => ({
              title: `Option ${index + 1}`,
              toneLabel: `Tone ${index + 1}`,
              summary: `Variant ${index + 1} focuses on a distinct angle while staying grounded in the resume evidence.`,
              contentMarkdown: buildLetter(`Frontend Engineer ${index + 1}`),
              matchRationale:
                "This option emphasizes React, TypeScript, Node, SQL, product partnership, and delivery execution from the provided source material.",
            })),
          },
        }),
      }
    )

    expect(result.variants).toHaveLength(5)
    expect(result.variants[0].title).toBe("Option 1")
  })

  it("rejects near-duplicate variants", async () => {
    process.env.OPENROUTER_API_KEY = "test-key"

    await expect(
      generateCoverLettersWithOpenRouter(
        {
          resumeText:
            "Jane Doe built React, TypeScript, Node, SQL, product, collaboration, and delivery systems.",
          jobDescription:
            "We need React, TypeScript, Node, SQL, collaboration, and product execution.",
          variantCount: 5,
        },
        {
          generateObjectFn: async () => ({
            object: {
              warnings: [],
              variants: Array.from({ length: 5 }, () => ({
                title: "Same Option",
                toneLabel: "Duplicate",
                summary:
                  "This duplicate option intentionally repeats the same content for validation testing.",
                contentMarkdown: buildLetter("Frontend Engineer"),
                matchRationale:
                  "This deliberately duplicates the same rationale for validation.",
              })),
            },
          }),
        }
      )
    ).rejects.toThrow("too similar")
  })

  it("retries when the first attempt fails validation and accepts a corrected retry", async () => {
    process.env.OPENROUTER_API_KEY = "test-key"

    let calls = 0

    const result = await generateCoverLettersWithOpenRouter(
      {
        resumeText:
          "Jane Doe built React, TypeScript, Node, SQL, product, collaboration, and delivery systems.",
        jobDescription:
          "We need React, TypeScript, Node, SQL, collaboration, and product execution.",
        variantCount: 5,
      },
      {
        generateObjectFn: async () => {
          calls += 1

          if (calls === 1) {
            return {
              object: {
                warnings: [],
                variants: Array.from({ length: 5 }, (_, index) => ({
                  title: `Short ${index + 1}`,
                  toneLabel: `Tone ${index + 1}`,
                  summary:
                    "This option is intentionally too short for the first pass.",
                  contentMarkdown:
                    "Dear Hiring Team, I am interested in the role and would value the opportunity to contribute. Thank you.",
                  matchRationale:
                    "This intentionally fails the word-count validation.",
                })),
              },
            }
          }

          return {
            object: {
              warnings: [],
              variants: Array.from({ length: 5 }, (_, index) => ({
                title: `Recovered ${index + 1}`,
                toneLabel: `Tone ${index + 1}`,
                summary: `Variant ${index + 1} recovers from the failed attempt and satisfies the validation rules.`,
                contentMarkdown: buildLetter(`Frontend Engineer ${index + 1}`),
                matchRationale:
                  "This retry satisfies the React, TypeScript, Node, SQL, collaboration, and evidence-based validation requirements.",
              })),
            },
          }
        },
      }
    )

    expect(calls).toBe(2)
    expect(result.variants).toHaveLength(5)
    expect(result.variants[0].title).toBe("Recovered 1")
  })

  it("pads mildly short variants into the valid word range", async () => {
    process.env.OPENROUTER_API_KEY = "test-key"

    const result = await generateCoverLettersWithOpenRouter(
      {
        resumeText:
          "Jane Doe built React, TypeScript, Node, SQL, product, collaboration, and delivery systems.",
        jobDescription:
          "We need React, TypeScript, Node, SQL, collaboration, and product execution.",
        companyName: "Northstar Labs",
        roleTitle: "Frontend Engineer",
        variantCount: 5,
      },
      {
        generateObjectFn: async () => ({
          object: {
            warnings: [],
            variants: Array.from({ length: 5 }, (_, index) => ({
              title: `Adjusted ${index + 1}`,
              toneLabel: `Tone ${index + 1}`,
              summary: `Variant ${index + 1} is slightly short and should be repaired automatically.`,
              contentMarkdown: takeWords(
                buildLetter(`Frontend Engineer ${index + 1}`),
                165
              ),
              matchRationale:
                "This option should be normalized into the accepted word range.",
            })),
          },
        }),
      }
    )

    expect(result.variants).toHaveLength(5)
    expect(
      result.variants.every((variant) => {
        const words = variant.contentMarkdown.trim().split(/\s+/).length
        return words >= 180 && words <= 320
      })
    ).toBe(true)
  })

  it("trims mildly long variants into the valid word range", async () => {
    process.env.OPENROUTER_API_KEY = "test-key"

    const result = await generateCoverLettersWithOpenRouter(
      {
        resumeText:
          "Jane Doe built React, TypeScript, Node, SQL, product, collaboration, and delivery systems.",
        jobDescription:
          "We need React, TypeScript, Node, SQL, collaboration, and product execution.",
        variantCount: 5,
      },
      {
        generateObjectFn: async () => ({
          object: {
            warnings: [],
            variants: Array.from({ length: 5 }, (_, index) => ({
              title: `Long ${index + 1}`,
              toneLabel: `Tone ${index + 1}`,
              summary: `Variant ${index + 1} is intentionally long and should be trimmed automatically.`,
              contentMarkdown: takeWords(
                `${buildLetter(`Frontend Engineer ${index + 1}`)} ${buildLetter(
                  `Frontend Engineer ${index + 1}`
                )}`,
                350
              ),
              matchRationale:
                "This option should be normalized down into the accepted word range.",
            })),
          },
        }),
      }
    )

    expect(result.variants).toHaveLength(5)
    expect(
      result.variants.every((variant) => {
        const words = variant.contentMarkdown.trim().split(/\s+/).length
        return words >= 180 && words <= 320
      })
    ).toBe(true)
  })

  it("throws a clear error when the OpenRouter API key is missing", async () => {
    delete process.env.OPENROUTER_API_KEY

    await expect(
      generateCoverLettersWithOpenRouter(
        {
          resumeText: "React TypeScript Node SQL",
          jobDescription: "React TypeScript Node SQL",
          variantCount: 5,
        },
        {
          generateObjectFn: async () => ({
            object: { warnings: [], variants: [] },
          }),
        }
      )
    ).rejects.toThrow("Missing OPENROUTER_API_KEY")
  })

  it("uses the built-in default model when no env override exists", () => {
    delete process.env.OPENROUTER_MODEL
    expect(getOpenRouterModelId()).toBe("google/gemini-3.1-flash-lite-preview")
  })

  it("respects the OPENROUTER_MODEL env override", () => {
    process.env.OPENROUTER_MODEL = "anthropic/claude-3.7-sonnet"
    expect(getOpenRouterModelId()).toBe("anthropic/claude-3.7-sonnet")
  })
})
