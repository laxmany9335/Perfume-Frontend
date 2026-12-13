import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import type { JournalPost, SurveyStep, WornQuote } from "@/lib/catalog";
import type { SupportFaq } from "@/lib/commerce";
import type { SiteContent } from "@/lib/content";

export type AdminContentKind = "journal" | "worn-quotes" | "survey-steps" | "faqs";

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: "customer" | "admin";
  emailVerified: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AdminSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

function contentRoute(kind: AdminContentKind): string {
  switch (kind) {
    case "journal":
      return API_ROUTES.admin.contentJournal;
    case "worn-quotes":
      return API_ROUTES.admin.contentWornQuotes;
    case "survey-steps":
      return API_ROUTES.admin.contentSurveySteps;
    case "faqs":
      return API_ROUTES.admin.contentFaqs;
  }
}

export function adminGetSiteContent(): Promise<SiteContent> {
  return apiConnector.get<SiteContent>(API_ROUTES.admin.siteContent);
}

export function adminUpdateSiteContent(content: SiteContent): Promise<SiteContent> {
  return apiConnector.put<SiteContent>(API_ROUTES.admin.siteContent, content);
}

export function adminGetJournalPosts(): Promise<JournalPost[]> {
  return apiConnector.get<JournalPost[]>(API_ROUTES.admin.contentJournal);
}

export function adminGetWornQuotes(): Promise<WornQuote[]> {
  return apiConnector.get<WornQuote[]>(API_ROUTES.admin.contentWornQuotes);
}

export function adminGetSurveySteps(): Promise<SurveyStep[]> {
  return apiConnector.get<SurveyStep[]>(API_ROUTES.admin.contentSurveySteps);
}

export function adminGetFaqs(): Promise<SupportFaq[]> {
  return apiConnector.get<SupportFaq[]>(API_ROUTES.admin.contentFaqs);
}

export function adminGetContent(kind: AdminContentKind): Promise<unknown> {
  return apiConnector.get<unknown>(contentRoute(kind));
}

export function adminUpdateContent(kind: AdminContentKind, data: unknown): Promise<unknown> {
  return apiConnector.put<unknown>(contentRoute(kind), data);
}

export function adminGetUsers(): Promise<AdminUser[]> {
  return apiConnector.get<AdminUser[]>(API_ROUTES.admin.users);
}

export function adminUpdateUser(
  id: string,
  input: {
    fullName?: string;
    phone?: string;
    role?: "customer" | "admin";
    emailVerified?: boolean;
  },
): Promise<AdminUser> {
  return apiConnector.patch<AdminUser>(API_ROUTES.admin.user(id), input);
}

export function adminDeleteUser(id: string): Promise<{ deleted: boolean }> {
  return apiConnector.delete<{ deleted: boolean }>(API_ROUTES.admin.user(id));
}

export function adminGetSubscribers(): Promise<AdminSubscriber[]> {
  return apiConnector.get<AdminSubscriber[]>(API_ROUTES.admin.newsletter);
}

export function adminDeleteSubscriber(id: string): Promise<{ deleted: boolean }> {
  return apiConnector.delete<{ deleted: boolean }>(API_ROUTES.admin.subscriber(id));
}
