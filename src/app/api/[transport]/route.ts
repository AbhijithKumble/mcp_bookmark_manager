import { verifyClerkToken } from "@clerk/mcp-tools/next";
import {
  createMcpHandler,
  experimental_withMcpAuth as withMcpAuth,
} from "@vercel/mcp-adapter";
import { auth } from "@clerk/nextjs/server";
import { getUserBookmarks, createUserBookmark } from "../../../lib/bookmark-util";
import { CreateBookmarkData } from "@/types/bookmark";
import { z } from "zod";

const createBookmarkSchema = z.object({
  url: z.string().describe("The URL of the bookmark to create"),
  title: z.string().describe("The title of the bookmark"),
  notes: z
    .string()
    .optional()
    .describe("Additional notes for the bookmark"),
});

const handler = createMcpHandler((server) => {
  server.tool(
    "get-user-bookmarks",
    "Gets all bookmarks for the authenticated users",
    {},
    async (_, { authInfo }) => {
      try {
        const userId = authInfo!.extra!.userId! as string;
        const bookmarks = await getUserBookmarks(userId);
        return {
          content: [{ type: "text", text: JSON.stringify(bookmarks) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `error: ${error}` }],
        };
      }
    }
  ),
    server.tool(
      "create-bookmark",
      "Creates a new bookmark for an authenticated user",
      {},
      async (args, { authInfo }) => {
        try {
          const parsed = createBookmarkSchema.safeParse(args);
          if (!parsed.success) {
            return {
              content: [{ type: "text", text: `invalid args: ${parsed.error.message}` }],
            };
          }
          const { url, title, notes } = parsed.data;
          const userId = authInfo!.extra!.userId! as string;
          const bookmarkData: CreateBookmarkData = {
            url,
            title,
            notes: notes || "",
          };

          const newBookmark = await createUserBookmark(userId, bookmarkData);
          return {
            content: [
              {
                type: "text",
                text: `Created new bookmark: ${JSON.stringify(newBookmark)}`,
              },
            ],
          };
        } catch (error) {
          return {
            content: [{ type: "text", text: `error: ${error}` }],
          };
        }
      }
    );
});

const authHandler = withMcpAuth(
  handler,
  async (_, token) => {
    const clerkAuth = await auth({ acceptsToken: "oauth_token" });
    return verifyClerkToken(clerkAuth, token);
  },
  {
    required: true,
    resourceMetadataPath: "/.well-known/oauth-protected-resource/mcp",
  }
);

export { authHandler as GET, authHandler as POST };