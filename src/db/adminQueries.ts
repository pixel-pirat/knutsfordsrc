import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "./index";
import {
  adminUsers,
  students,
  permits,
  auditLogs,
  programs,
  settings,
  events,
  newsPosts,
  executiveYearGroups,
  executiveProfiles,
  executiveAchievements,
  expenses,
  type NewAdminUser,
  type NewPermit,
  type NewEvent,
  type NewNewsPost,
  type NewExecutiveYearGroup,
  type NewExecutiveProfile,
  type NewExecutiveAchievement,
  type NewExpense,
} from "./schema";

import { getAdminSession } from "@/lib/adminAuth";

export const PERMIT_EXPIRY_DATE_KEY = "permit_expiry_date";
export const CONTACT_INFO_KEY = "contact_info";
export const SEMESTER_CONFIG_KEY = "semester_config";
export const PERMIT_CONFIG_KEY = "permit_config";

export async function getSetting(key: string) {
  const row = await db.query.settings.findFirst({ where: eq(settings.key, key) });
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  return db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
    .returning();
}

export async function getJsonSetting<T>(key: string): Promise<T | null> {
  const value = await getSetting(key);
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function setJsonSetting(key: string, value: unknown) {
  return setSetting(key, JSON.stringify(value));
}

export async function getPermitExpiryDate() {
  const value = await getSetting(PERMIT_EXPIRY_DATE_KEY);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function bulkApplyPermitExpiry(date: Date) {
  return db
    .update(permits)
    .set({ expiresAt: date })
    .where(sql`${permits.expiresAt} IS NULL OR ${permits.expiresAt} > now()`)
    .returning({ id: permits.id });
}

export function getAdminByEmail(email: string) {
  return db.query.adminUsers.findFirst({
    where: eq(adminUsers.email, email),
  });
}

export function getAdminById(id: string) {
  return db.query.adminUsers.findFirst({
    where: eq(adminUsers.id, id),
  });
}

export async function countAdmins() {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(adminUsers);
  return row?.count ?? 0;
}

export function createAdmin(values: NewAdminUser) {
  return db.insert(adminUsers).values(values).returning();
}

export function listAdmins() {
  return db.query.adminUsers.findMany({
    orderBy: desc(adminUsers.createdAt),
  });
}

export function updateAdmin(
  id: string,
  values: Partial<Pick<NewAdminUser, "permissions" | "active" | "name" | "email" | "avatarUrl">>
) {
  return db
    .update(adminUsers)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(adminUsers.id, id))
    .returning();
}

export function updateAdminPassword(id: string, passwordHash: string) {
  return db
    .update(adminUsers)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(adminUsers.id, id))
    .returning();
}

export async function getCurrentAdmin() {
  const session = await getAdminSession();
  if (!session) return null;
  const admin = await getAdminById(session.adminId);
  if (!admin || !admin.active) return null;
  return admin;
}

export function logAudit(entry: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  return db.insert(auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    metadata: entry.metadata ?? null,
  });
}

const SUPER_ADMIN_ACTOR_IDS = sql`(SELECT id FROM ${adminUsers} WHERE role = 'super_admin')`;

export function listAuditLogs({
  limit = 50,
  offset = 0,
  excludeSuperAdminActors = false,
}: { limit?: number; offset?: number; excludeSuperAdminActors?: boolean } = {}) {
  return db.query.auditLogs.findMany({
    where: excludeSuperAdminActors ? sql`${auditLogs.actorId} NOT IN ${SUPER_ADMIN_ACTOR_IDS}` : undefined,
    orderBy: desc(auditLogs.createdAt),
    limit,
    offset,
    with: {
      actor: { columns: { id: true, name: true, email: true } },
    },
  });
}

export async function countAuditLogs(excludeSuperAdminActors = false) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(auditLogs)
    .where(excludeSuperAdminActors ? sql`${auditLogs.actorId} NOT IN ${SUPER_ADMIN_ACTOR_IDS}` : undefined);
  return row?.count ?? 0;
}

export function generatePermitReference() {
  const year = new Date().getFullYear();
  const suffix = Date.now().toString(36).toUpperCase();
  return `PMT-${year}-${suffix}`;
}

export function createPermit(values: NewPermit) {
  return db.insert(permits).values(values).returning();
}

export type PermitStatusFilter = "active" | "pending" | "expired";

function buildPermitConditions({
  query,
  status,
}: {
  query?: string;
  status?: PermitStatusFilter;
} = {}) {
  const conditions = [];

  if (query) {
    const like = `%${query}%`;
    const matchingStudentIds = db
      .select({ id: students.id })
      .from(students)
      .where(
        or(
          ilike(students.indexNumber, like),
          ilike(students.firstName, like),
          ilike(students.lastName, like),
          ilike(sql`${students.firstName} || ' ' || ${students.lastName}`, like)
        )
      );
    conditions.push(
      or(ilike(permits.referenceNumber, like), inArray(permits.studentId, matchingStudentIds))
    );
  }

  if (status === "expired") {
    conditions.push(sql`${permits.expiresAt} IS NOT NULL AND ${permits.expiresAt} <= now()`);
  } else if (status === "active") {
    conditions.push(
      sql`${permits.cardStatus} = 'active' AND (${permits.expiresAt} IS NULL OR ${permits.expiresAt} > now())`
    );
  } else if (status === "pending") {
    conditions.push(
      sql`${permits.cardStatus} = 'pending' AND (${permits.expiresAt} IS NULL OR ${permits.expiresAt} > now())`
    );
  }

  return conditions;
}

export function listPermits({
  limit = 50,
  offset = 0,
  query,
  status,
}: {
  limit?: number;
  offset?: number;
  query?: string;
  status?: PermitStatusFilter;
} = {}) {
  const conditions = buildPermitConditions({ query, status });
  return db.query.permits.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: desc(permits.issuedAt),
    limit,
    offset,
    with: {
      student: {
        columns: { id: true, indexNumber: true, firstName: true, lastName: true },
      },
      issuer: { columns: { id: true, name: true } },
    },
  });
}

export async function countPermits({
  query,
  status,
}: {
  query?: string;
  status?: PermitStatusFilter;
} = {}) {
  const conditions = buildPermitConditions({ query, status });
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(permits)
    .where(conditions.length > 0 ? and(...conditions) : undefined);
  return row?.count ?? 0;
}

export type ArchivedFilter = "active" | "archived" | "all";

function archivedCondition(archived: ArchivedFilter = "active") {
  if (archived === "active") return sql`${students.archivedAt} IS NULL`;
  if (archived === "archived") return sql`${students.archivedAt} IS NOT NULL`;
  return undefined;
}

export async function countStudents(archived: ArchivedFilter = "active") {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(students)
    .where(archivedCondition(archived));
  return row?.count ?? 0;
}

function studentSearchCondition(query: string, archived: ArchivedFilter = "active") {
  const like = `%${query}%`;
  const textCondition = or(
    ilike(students.indexNumber, like),
    ilike(students.firstName, like),
    ilike(students.lastName, like),
    ilike(students.email, like),
    ilike(sql`${students.firstName} || ' ' || ${students.lastName}`, like)
  );
  const arch = archivedCondition(archived);
  return arch ? and(textCondition, arch) : textCondition;
}

export function searchStudents(
  query: string,
  { limit = 50, offset = 0, archived = "active" as ArchivedFilter } = {}
) {
  return db.query.students.findMany({
    where: studentSearchCondition(query, archived),
    orderBy: desc(students.createdAt),
    limit,
    offset,
    with: {
      hall: { columns: { name: true } },
    },
  });
}

export async function countSearchStudents(query: string, archived: ArchivedFilter = "active") {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(students)
    .where(studentSearchCondition(query, archived));
  return row?.count ?? 0;
}

export async function bulkArchiveStudents(ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .update(students)
    .set({ archivedAt: new Date() })
    .where(and(inArray(students.id, ids), sql`${students.archivedAt} IS NULL`))
    .returning({ id: students.id, indexNumber: students.indexNumber });
}

export async function bulkUnarchiveStudents(ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .update(students)
    .set({ archivedAt: null })
    .where(and(inArray(students.id, ids), sql`${students.archivedAt} IS NOT NULL`))
    .returning({ id: students.id, indexNumber: students.indexNumber });
}

function issuedAtRangeCondition(from: Date | null, to: Date | null = null) {
  const conditions = [];
  if (from) conditions.push(sql`${permits.issuedAt} >= ${from}`);
  if (to) conditions.push(sql`${permits.issuedAt} <= ${to}`);
  return conditions.length > 0 ? and(...conditions) : undefined;
}

export async function permitsIssuedInRange(from: Date | null, to: Date | null = null) {
  const rows = await db.execute<{ day: string; count: number; revenue: string }>(sql`
    SELECT
      to_char(d.day, 'DD Mon') AS day,
      COUNT(p.id)::int AS count,
      COALESCE(SUM(p.amount), 0)::text AS revenue
    FROM generate_series(
      COALESCE(${from ?? null}::date, (SELECT MIN(issued_at)::date FROM ${permits}), current_date),
      COALESCE(${to ?? null}::date, current_date),
      interval '1 day'
    ) AS d(day)
    LEFT JOIN ${permits} p ON date_trunc('day', p.issued_at) = d.day
    GROUP BY d.day
    ORDER BY d.day
  `);
  return rows.rows as { day: string; count: number; revenue: string }[];
}

export async function countPermitsThisMonth() {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(permits)
    .where(sql`date_trunc('month', ${permits.issuedAt}) = date_trunc('month', now())`);
  return row?.count ?? 0;
}

export async function totalRevenue(from: Date | null = null, to: Date | null = null) {
  const [row] = await db
    .select({ total: sql<string>`COALESCE(SUM(${permits.amount}), 0)::text` })
    .from(permits)
    .where(issuedAtRangeCondition(from, to));
  return row?.total ?? "0";
}

export async function getPermitStatusBreakdown(from: Date | null = null, to: Date | null = null) {
  const notExpired = sql`(${permits.expiresAt} IS NULL OR ${permits.expiresAt} > now())`;
  const expired = sql`(${permits.expiresAt} IS NOT NULL AND ${permits.expiresAt} <= now())`;
  const [row] = await db
    .select({
      active: sql<number>`count(*) FILTER (WHERE ${notExpired} AND ${permits.cardStatus} = 'active')::int`,
      pending: sql<number>`count(*) FILTER (WHERE ${notExpired} AND ${permits.cardStatus} = 'pending')::int`,
      expired: sql<number>`count(*) FILTER (WHERE ${expired})::int`,
    })
    .from(permits)
    .where(issuedAtRangeCondition(from, to));
  return row ?? { active: 0, pending: 0, expired: 0 };
}

export async function getPaymentMethodBreakdown(from: Date | null = null, to: Date | null = null) {
  const rows = await db
    .select({
      method: sql<string>`COALESCE(${permits.paymentMethod}, 'Unspecified')`,
      count: sql<number>`count(*)::int`,
      revenue: sql<string>`COALESCE(SUM(${permits.amount}), 0)::text`,
    })
    .from(permits)
    .where(issuedAtRangeCondition(from, to))
    .groupBy(sql`COALESCE(${permits.paymentMethod}, 'Unspecified')`)
    .orderBy(desc(sql`count(*)`));
  return rows;
}

export async function getPaymentMethodBreakdownByAdmin(
  adminId: string,
  from: Date | null = null,
  to: Date | null = null
) {
  const conditions = [eq(permits.issuedBy, adminId)];
  if (from) conditions.push(sql`${permits.issuedAt} >= ${from}`);
  if (to) conditions.push(sql`${permits.issuedAt} <= ${to}`);
  const rows = await db
    .select({
      method: sql<string>`COALESCE(${permits.paymentMethod}, 'Unspecified')`,
      count: sql<number>`count(*)::int`,
      revenue: sql<string>`COALESCE(SUM(${permits.amount}), 0)::text`,
    })
    .from(permits)
    .where(and(...conditions))
    .groupBy(sql`COALESCE(${permits.paymentMethod}, 'Unspecified')`)
    .orderBy(desc(sql`count(*)`));
  return rows;
}

export async function getPermitsByIssuer(from: Date | null = null, to: Date | null = null) {
  const rows = await db
    .select({
      issuerId: adminUsers.id,
      issuerName: adminUsers.name,
      count: sql<number>`count(${permits.id})::int`,
      revenue: sql<string>`COALESCE(SUM(${permits.amount}), 0)::text`,
    })
    .from(permits)
    .innerJoin(adminUsers, eq(permits.issuedBy, adminUsers.id))
    .where(issuedAtRangeCondition(from, to))
    .groupBy(adminUsers.id, adminUsers.name)
    .orderBy(desc(sql`count(${permits.id})`));
  return rows;
}

export type PermitAnalyticsFilters = {
  from?: Date | null;
  to?: Date | null;
  program?: string;
  level?: string;
  studyMode?: "regular" | "weekend";
  paymentMethod?: string;
  status?: PermitStatusFilter;
};

const activators = alias(adminUsers, "activators");

/** Raw permit+student rows for the dedicated Permit/Dues analytics page — aggregated client-side. */
export async function getPermitAnalyticsRows(filters: PermitAnalyticsFilters = {}) {
  const conditions = buildPermitConditions({ status: filters.status });
  if (filters.from) conditions.push(sql`${permits.issuedAt} >= ${filters.from}`);
  if (filters.to) conditions.push(sql`${permits.issuedAt} <= ${filters.to}`);
  if (filters.program) conditions.push(eq(students.program, filters.program));
  if (filters.level) conditions.push(eq(students.level, filters.level));
  if (filters.studyMode) conditions.push(eq(students.studyMode, filters.studyMode));
  if (filters.paymentMethod) conditions.push(eq(permits.paymentMethod, filters.paymentMethod));

  return db
    .select({
      issuedAt: permits.issuedAt,
      expiresAt: permits.expiresAt,
      cardStatus: permits.cardStatus,
      amount: permits.amount,
      paymentMethod: permits.paymentMethod,
      paymentStatus: permits.paymentStatus,
      issuerId: adminUsers.id,
      issuerName: adminUsers.name,
      activatedById: activators.id,
      activatedByName: activators.name,
      program: students.program,
      level: students.level,
      studyMode: students.studyMode,
    })
    .from(permits)
    .innerJoin(students, eq(permits.studentId, students.id))
    .innerJoin(adminUsers, eq(permits.issuedBy, adminUsers.id))
    .leftJoin(activators, eq(permits.activatedBy, activators.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(permits.issuedAt);
}

export function listStudents({
  limit = 50,
  offset = 0,
  archived = "active" as ArchivedFilter,
} = {}) {
  return db.query.students.findMany({
    where: archivedCondition(archived),
    orderBy: desc(students.createdAt),
    limit,
    offset,
    with: {
      hall: { columns: { name: true } },
    },
  });
}

export function getPermitById(id: string) {
  return db.query.permits.findFirst({
    where: eq(permits.id, id),
    with: {
      student: true,
      issuer: { columns: { id: true, name: true } },
      activator: { columns: { id: true, name: true } },
    },
  });
}

export function updatePermitCardStatus(
  id: string,
  cardStatus: "pending" | "active",
  activatedBy?: string
) {
  return db
    .update(permits)
    .set(
      cardStatus === "active" && activatedBy
        ? { cardStatus, activatedBy, activatedAt: new Date() }
        : { cardStatus }
    )
    .where(eq(permits.id, id))
    .returning();
}

export function addPermitPayment(
  id: string,
  newAmount: string,
  paymentStatus: "paid" | "partial",
  paymentMethod?: string
) {
  return db
    .update(permits)
    .set({
      amount: newAmount,
      paymentStatus,
      ...(paymentMethod ? { paymentMethod } : {}),
    })
    .where(eq(permits.id, id))
    .returning();
}

export function updatePermitPaymentMethod(id: string, paymentMethod: string) {
  return db.update(permits).set({ paymentMethod }).where(eq(permits.id, id)).returning();
}

export type PermitAdminRole = "issuer" | "activator";

export function listPermitsByAdmin({
  adminId,
  role,
  limit = 50,
  offset = 0,
  from = null,
  to = null,
}: {
  adminId: string;
  role: PermitAdminRole;
  limit?: number;
  offset?: number;
  from?: Date | null;
  to?: Date | null;
}) {
  const column = role === "issuer" ? permits.issuedBy : permits.activatedBy;
  const dateColumn = role === "issuer" ? permits.issuedAt : permits.activatedAt;
  const conditions = [eq(column, adminId)];
  if (from) conditions.push(sql`${dateColumn} >= ${from}`);
  if (to) conditions.push(sql`${dateColumn} <= ${to}`);
  return db.query.permits.findMany({
    where: and(...conditions),
    orderBy: desc(dateColumn),
    limit,
    offset,
    with: {
      student: {
        columns: { id: true, indexNumber: true, firstName: true, lastName: true },
      },
      issuer: { columns: { id: true, name: true } },
      activator: { columns: { id: true, name: true } },
    },
  });
}

export async function countPermitsByAdmin(
  adminId: string,
  role: PermitAdminRole,
  from: Date | null = null,
  to: Date | null = null
) {
  const column = role === "issuer" ? permits.issuedBy : permits.activatedBy;
  const dateColumn = role === "issuer" ? permits.issuedAt : permits.activatedAt;
  const conditions = [eq(column, adminId)];
  if (from) conditions.push(sql`${dateColumn} >= ${from}`);
  if (to) conditions.push(sql`${dateColumn} <= ${to}`);
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(permits)
    .where(and(...conditions));
  return row?.count ?? 0;
}

function dateRangeOrTrue(column: typeof permits.issuedAt | typeof permits.activatedAt, from: Date | null, to: Date | null) {
  const conditions = [];
  if (from) conditions.push(sql`${column} >= ${from}`);
  if (to) conditions.push(sql`${column} <= ${to}`);
  return conditions.length > 0 ? and(...conditions) : sql`true`;
}

export async function getAdminPermitStats(
  adminId: string,
  from: Date | null = null,
  to: Date | null = null
) {
  const issuedDateCond = dateRangeOrTrue(permits.issuedAt, from, to);
  const activatedDateCond = dateRangeOrTrue(permits.activatedAt, from, to);
  const [row] = await db
    .select({
      issuedCount: sql<number>`count(*) FILTER (WHERE ${permits.issuedBy} = ${adminId} AND ${issuedDateCond})::int`,
      issuedRevenue: sql<string>`COALESCE(SUM(${permits.amount}) FILTER (WHERE ${permits.issuedBy} = ${adminId} AND ${issuedDateCond}), 0)::text`,
      activatedCount: sql<number>`count(*) FILTER (WHERE ${permits.activatedBy} = ${adminId} AND ${activatedDateCond})::int`,
    })
    .from(permits)
    .where(or(eq(permits.issuedBy, adminId), eq(permits.activatedBy, adminId)));
  return row ?? { issuedCount: 0, issuedRevenue: "0", activatedCount: 0 };
}

export function deletePermit(id: string) {
  return db.delete(permits).where(eq(permits.id, id)).returning();
}

export async function deleteStudentCascade(id: string) {
  await db.delete(permits).where(eq(permits.studentId, id));
  return db.delete(students).where(eq(students.id, id)).returning();
}

export function markPermitEmailSent(id: string) {
  return db
    .update(permits)
    .set({ emailSentAt: new Date() })
    .where(eq(permits.id, id))
    .returning();
}

export function listPrograms() {
  return db.query.programs.findMany({
    orderBy: (programs, { asc }) => asc(programs.name),
  });
}

export function listActivePrograms() {
  return db.query.programs.findMany({
    where: eq(programs.active, true),
    orderBy: (programs, { asc }) => asc(programs.name),
  });
}

export function createProgram(name: string) {
  return db.insert(programs).values({ name }).returning();
}

export function deleteProgram(id: string) {
  return db.delete(programs).where(eq(programs.id, id)).returning();
}

export function listEventsForAdmin({ limit = 200, offset = 0 } = {}) {
  return db.query.events.findMany({
    orderBy: desc(events.startsAt),
    limit,
    offset,
  });
}

export function getEventById(id: string) {
  return db.query.events.findFirst({ where: eq(events.id, id) });
}

export function createEvent(values: NewEvent) {
  return db.insert(events).values(values).returning();
}

export function updateEvent(
  id: string,
  values: Partial<
    Pick<
      NewEvent,
      "title" | "description" | "location" | "startsAt" | "endsAt" | "imageUrl" | "published"
    >
  >
) {
  return db
    .update(events)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(events.id, id))
    .returning();
}

export function deleteEvent(id: string) {
  return db.delete(events).where(eq(events.id, id)).returning();
}

export function listNewsForAdmin({ limit = 200, offset = 0 } = {}) {
  return db.query.newsPosts.findMany({
    orderBy: desc(newsPosts.publishedAt),
    limit,
    offset,
  });
}

export function getNewsPostById(id: string) {
  return db.query.newsPosts.findFirst({ where: eq(newsPosts.id, id) });
}

export function createNewsPost(values: NewNewsPost) {
  return db.insert(newsPosts).values(values).returning();
}

export function updateNewsPost(
  id: string,
  values: Partial<Pick<NewNewsPost, "title" | "excerpt" | "body" | "imageUrl" | "published">>
) {
  return db
    .update(newsPosts)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(newsPosts.id, id))
    .returning();
}

export function deleteNewsPost(id: string) {
  return db.delete(newsPosts).where(eq(newsPosts.id, id)).returning();
}

// ---------- Executives: year groups ----------

export function listYearGroupsForAdmin() {
  return db.query.executiveYearGroups.findMany({
    orderBy: desc(executiveYearGroups.createdAt),
  });
}

export function getYearGroupById(id: string) {
  return db.query.executiveYearGroups.findFirst({
    where: eq(executiveYearGroups.id, id),
  });
}

export function createYearGroup(values: NewExecutiveYearGroup) {
  return db.insert(executiveYearGroups).values(values).returning();
}

export function updateYearGroup(
  id: string,
  values: Partial<Pick<NewExecutiveYearGroup, "label" | "description" | "active">>
) {
  return db
    .update(executiveYearGroups)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(executiveYearGroups.id, id))
    .returning();
}

export function deleteYearGroup(id: string) {
  return db.delete(executiveYearGroups).where(eq(executiveYearGroups.id, id)).returning();
}

// ---------- Executives: profiles ----------

export function listProfilesForAdmin(yearGroupId?: string) {
  return db.query.executiveProfiles.findMany({
    where: yearGroupId ? eq(executiveProfiles.yearGroupId, yearGroupId) : undefined,
    orderBy: (executiveProfiles, { asc }) => asc(executiveProfiles.displayOrder),
    with: {
      yearGroup: { columns: { id: true, label: true } },
      adminUser: { columns: { id: true, name: true, email: true } },
    },
  });
}

export function getProfileById(id: string) {
  return db.query.executiveProfiles.findFirst({
    where: eq(executiveProfiles.id, id),
    with: {
      yearGroup: { columns: { id: true, label: true } },
    },
  });
}

export function getProfileByAdminUserId(adminUserId: string) {
  return db.query.executiveProfiles.findFirst({
    where: eq(executiveProfiles.adminUserId, adminUserId),
    orderBy: desc(executiveProfiles.createdAt),
    with: {
      yearGroup: { columns: { id: true, label: true, active: true } },
    },
  });
}

export function createProfile(values: NewExecutiveProfile) {
  return db.insert(executiveProfiles).values(values).returning();
}

export function updateProfile(
  id: string,
  values: Partial<
    Pick<
      NewExecutiveProfile,
      "name" | "position" | "bio" | "avatarUrl" | "socialLinks" | "adminUserId" | "displayOrder" | "yearGroupId"
    >
  >
) {
  return db
    .update(executiveProfiles)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(executiveProfiles.id, id))
    .returning();
}

export function deleteProfile(id: string) {
  return db.delete(executiveProfiles).where(eq(executiveProfiles.id, id)).returning();
}

// ---------- Executives: achievements ----------

export function listAchievementsForAdmin({
  yearGroupId,
  profileId,
}: { yearGroupId?: string; profileId?: string } = {}) {
  const conditions = [];
  if (yearGroupId) conditions.push(eq(executiveAchievements.yearGroupId, yearGroupId));
  if (profileId) conditions.push(eq(executiveAchievements.profileId, profileId));
  return db.query.executiveAchievements.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: desc(executiveAchievements.achievedAt),
    with: {
      yearGroup: { columns: { id: true, label: true } },
      profile: { columns: { id: true, name: true } },
    },
  });
}

export function getAchievementById(id: string) {
  return db.query.executiveAchievements.findFirst({
    where: eq(executiveAchievements.id, id),
  });
}

export function createAchievement(values: NewExecutiveAchievement) {
  return db.insert(executiveAchievements).values(values).returning();
}

export function updateAchievement(
  id: string,
  values: Partial<
    Pick<NewExecutiveAchievement, "title" | "description" | "achievedAt" | "imageUrl" | "profileId">
  >
) {
  return db
    .update(executiveAchievements)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(executiveAchievements.id, id))
    .returning();
}

export function deleteAchievement(id: string) {
  return db.delete(executiveAchievements).where(eq(executiveAchievements.id, id)).returning();
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

export function listExpenses({ limit = 50, offset = 0 } = {}) {
  return db.query.expenses.findMany({
    orderBy: desc(expenses.incurredAt),
    limit,
    offset,
    with: {
      creator: { columns: { id: true, name: true } },
    },
  });
}

export async function countExpenses() {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(expenses);
  return row?.count ?? 0;
}

export function getExpenseById(id: string) {
  return db.query.expenses.findFirst({ where: eq(expenses.id, id) });
}

export function createExpense(values: NewExpense) {
  return db.insert(expenses).values(values).returning();
}

export function updateExpense(
  id: string,
  values: Partial<Pick<NewExpense, "description" | "amount" | "category" | "notes" | "incurredAt">>
) {
  return db
    .update(expenses)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(expenses.id, id))
    .returning();
}

export function deleteExpense(id: string) {
  return db.delete(expenses).where(eq(expenses.id, id)).returning();
}

export async function getTotalExpenses(from: Date | null = null, to: Date | null = null) {
  const conditions = [];
  if (from) conditions.push(sql`${expenses.incurredAt} >= ${from}`);
  if (to) conditions.push(sql`${expenses.incurredAt} <= ${to}`);
  const [row] = await db
    .select({ total: sql<string>`COALESCE(SUM(${expenses.amount}), 0)::text` })
    .from(expenses)
    .where(conditions.length > 0 ? and(...conditions) : undefined);
  return row?.total ?? "0";
}
