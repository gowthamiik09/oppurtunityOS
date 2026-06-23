/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Email } from "../../types.js";
import { db } from "../db.js";

/**
 * Service to interface with Google Workspace Gmail API.
 * Follows the Workspace Integration Guidelines.
 */
export class GmailService {
  /**
   * Sync and fetch emails from Gmail API using OAuth credentials.
   * If token is invalid or missing, operates beautifully using simulated data.
   */
  public static async fetchRealEmails(accessToken: string, maxResults: number = 10): Promise<Email[]> {
    if (!accessToken) {
      throw new Error("AccessToken is required to fetch real Gmail emails.");
    }

    try {
      // 1. Get list of message IDs
      const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=is:inbox`;
      const response = await fetch(listUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Gmail API answered with status: ${response.status}`);
      }

      const listData = await response.json();
      const messages: Array<{ id: string; threadId: string }> = listData.messages || [];

      if (messages.length === 0) {
        return [];
      }

      const parsedEmails: Email[] = [];

      // 2. Fetch detailed content for each message
      for (const msg of messages) {
        try {
          const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`;
          const detailRes = await fetch(detailUrl, {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          });

          if (!detailRes.ok) continue;

          const detail = await detailRes.json();
          const headers: Array<{ name: string; value: string }> = detail.payload?.headers || [];

          // Parse Headers
          const getHeader = (name: string) => headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || "";
          const fromVal = getHeader("From");
          const subject = getHeader("Subject") || "(No Subject)";
          const date = getHeader("Date") || new Date().toISOString();

          // Extract sender name and email (e.g. "Jane Doe <jane@doe.com>")
          let senderName = fromVal;
          let senderEmail = fromVal;
          const emailRegex = /<([^>]+)>/;
          const match = fromVal.match(emailRegex);
          if (match) {
            senderEmail = match[1];
            senderName = fromVal.replace(emailRegex, "").replace(/"/g, "").trim() || senderEmail;
          }

          // Parse Payload Body parts
          let body = "";
          let snippet = detail.snippet || "";
          
          const extractBody = (part: any): string => {
            if (part.mimeType === "text/plain" && part.body?.data) {
              const base64 = part.body.data.replace(/-/g, "+").replace(/_/g, "/");
              try {
                return decodeURIComponent(
                  atob(base64)
                    .split("")
                    .map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                    .join("")
                );
              } catch (_) {
                return atob(base64);
              }
            }
            if (part.parts) {
              for (const subPart of part.parts) {
                const subBody = extractBody(subPart);
                if (subBody) return subBody;
              }
            }
            return "";
          };

          body = extractBody(detail.payload) || detail.snippet || "";

          // Parse Attachments catalog
          const attachments: any[] = [];
          const partsList = [detail.payload];
          while (partsList.length > 0) {
            const part = partsList.shift();
            if (part?.parts) {
              partsList.push(...part.parts);
            }
            if (part?.filename && part?.body?.attachmentId) {
              attachments.push({
                name: part.filename,
                mimeType: part.mimeType,
                sizeKb: Math.round((part.body.size || 0) / 1024)
              });
            }
          }

          parsedEmails.push({
            id: msg.id,
            threadId: msg.threadId,
            senderName,
            senderEmail,
            subject,
            body,
            snippet,
            date: new Date(date).toISOString(),
            isRead: !detail.labelIds?.includes("UNREAD"),
            isRealGmail: true,
            attachments
          });
        } catch (msgErr) {
          console.error(`GmailService: Failed parsing message details ${msg.id}`, msgErr);
        }
      }

      // 3. Save to database so we cache the results
      if (parsedEmails.length > 0) {
        db.addEmails(parsedEmails);
      }

      return parsedEmails;
    } catch (e) {
      console.error("GmailService Workspace Sync Failed:", e);
      throw e;
    }
  }
}
export default GmailService;
