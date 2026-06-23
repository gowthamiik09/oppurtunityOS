import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Define the 'users' table.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'opportunities' table with a foreign key to 'users'
export const opportunities = pgTable('opportunities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  emailId: text('email_id').notNull().unique(),
  category: text('category').notNull(),
  importanceScore: integer('importance_score').notNull().default(50),
  urgency: text('urgency').notNull().default('MEDIUM'),
  summary: text('summary').notNull(),
  sentiment: text('sentiment').notNull().default('NEUTRAL'),
  actionRecommendation: text('action_recommendation').notNull(),
  autoReplyDraft: text('auto_reply_draft'),
  analyzedAt: timestamp('analyzed_at').defaultNow(),
  status: text('status').notNull().default('NEW'),
});

// Define relationships for the 'users' table.
export const usersRelations = relations(users, ({ many }) => ({
  opportunities: many(opportunities),
}));

// Define relationships for the 'opportunities' table.
export const opportunitiesRelations = relations(opportunities, ({ one }) => ({
  author: one(users, {
    fields: [opportunities.userId],
    references: [users.id],
  }),
}));
