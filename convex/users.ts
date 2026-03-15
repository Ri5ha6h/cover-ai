import { query, mutation, now, requireIdentity } from "./lib"
import { v } from "convex/values"

export const syncCurrent = mutation({
  args: {
    email: v.union(v.null(), v.string()),
    name: v.union(v.null(), v.string()),
    givenName: v.union(v.null(), v.string()),
    familyName: v.union(v.null(), v.string()),
    pictureUrl: v.union(v.null(), v.string()),
    emailVerified: v.boolean(),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx)
    const existing = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique()
    const timestamp = now()
    const userData = {
      tokenIdentifier: identity.tokenIdentifier,
      subject: identity.subject,
      issuer: identity.issuer,
      email: identity.email ?? args.email,
      name: identity.name ?? args.name,
      givenName: identity.givenName ?? args.givenName,
      familyName: identity.familyName ?? args.familyName,
      pictureUrl: identity.pictureUrl ?? args.pictureUrl,
      emailVerified: identity.emailVerified ?? args.emailVerified,
      updatedAt: timestamp,
    }

    if (existing) {
      await ctx.db.patch(existing._id, userData)
      return existing._id
    }

    return ctx.db.insert("users", {
      ...userData,
      createdAt: timestamp,
    })
  },
})

export const current = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()

    if (!identity) {
      return null
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique()

    if (!user) {
      return null
    }

    return {
      id: user._id,
      email: user.email,
      name: user.name,
      pictureUrl: user.pictureUrl,
    }
  },
})
