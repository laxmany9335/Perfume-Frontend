import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import { TERRITORIES } from "../data/seed.js";
import type {
  AnalyticsEvent,
  LoginAttempt,
  Order,
  OtpRecord,
  PaymentAuditEvent,
  RefreshTokenRecord,
  Review,
  Subscriber,
  Territory,
  Ticket,
  TicketMessage,
  User,
} from "../types.js";

interface DatabaseShape {
  orders: Order[];
  users: User[];
  newsletterSubscribers: Subscriber[];
  products: Territory[];
  reviews: Review[];
  otps: OtpRecord[];
  refreshTokens: RefreshTokenRecord[];
  loginAttempts: LoginAttempt[];
  paymentEvents: PaymentAuditEvent[];
  tickets: Ticket[];
  ticketMessages: TicketMessage[];
  analyticsEvents: AnalyticsEvent[];
}

function emptyDatabase(): DatabaseShape {
  return {
    orders: [],
    users: [],
    newsletterSubscribers: [],
    products: structuredClone(TERRITORIES),
    reviews: [],
    otps: [],
    refreshTokens: [],
    loginAttempts: [],
    paymentEvents: [],
    tickets: [],
    ticketMessages: [],
    analyticsEvents: [],
  };
}

function normalizeOrder(order: Partial<Order> & { id: string }): Order {
  const status = order.status ?? "Confirmed";
  return {
    ...(order as Order),
    status,
    paymentStatus: order.paymentStatus ?? "paid_on_delivery",
    currency: order.currency ?? config.razorpayCurrency,
    statusHistory:
      Array.isArray(order.statusHistory) && order.statusHistory.length > 0
        ? order.statusHistory
        : [{ status, at: order.createdAt ?? new Date().toISOString(), note: "Order received" }],
    razorpayRefunds: Array.isArray(order.razorpayRefunds) ? order.razorpayRefunds : [],
    courierEventKeys: Array.isArray(order.courierEventKeys) ? order.courierEventKeys : [],
  };
}

class Store {
  private readonly filePath: string;
  private db: DatabaseShape;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.db = this.load();
  }

  private load(): DatabaseShape {
    try {
      if (!fs.existsSync(this.filePath)) {
        return emptyDatabase();
      }
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<DatabaseShape>;
      const defaults = emptyDatabase();
      return {
        orders: (Array.isArray(parsed.orders) ? parsed.orders : []).map(normalizeOrder),
        users: (Array.isArray(parsed.users) ? parsed.users : []).map((user) => ({
          ...user,
          role: user.role === "admin" ? "admin" : "customer",
          emailVerified: user.emailVerified ?? true,
          addresses: Array.isArray(user.addresses) ? user.addresses : [],
        })),
        newsletterSubscribers: Array.isArray(parsed.newsletterSubscribers)
          ? parsed.newsletterSubscribers
          : [],
        products: Array.isArray(parsed.products) ? parsed.products : structuredClone(TERRITORIES),
        reviews: (Array.isArray(parsed.reviews) ? parsed.reviews : []).map((review) => ({
          ...review,
          status: review.status ?? "approved",
          isVerified: review.isVerified ?? Boolean(review.userId),
          images: Array.isArray(review.images) ? review.images : [],
          helpfulUserIds: Array.isArray(review.helpfulUserIds) ? review.helpfulUserIds : [],
        })),
        otps: Array.isArray(parsed.otps) ? parsed.otps : [],
        refreshTokens: Array.isArray(parsed.refreshTokens) ? parsed.refreshTokens : [],
        loginAttempts: Array.isArray(parsed.loginAttempts) ? parsed.loginAttempts : [],
        paymentEvents: Array.isArray(parsed.paymentEvents) ? parsed.paymentEvents : [],
        tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
        ticketMessages: Array.isArray(parsed.ticketMessages) ? parsed.ticketMessages : [],
        analyticsEvents: Array.isArray(parsed.analyticsEvents)
          ? parsed.analyticsEvents
          : defaults.analyticsEvents,
      };
    } catch (error) {
      console.error(`[store] Could not read ${this.filePath}, starting empty.`, error);
      return emptyDatabase();
    }
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  // Products
  listProducts(includeInactive = false): Territory[] {
    const products = includeInactive
      ? [...this.db.products]
      : this.db.products.filter((product) => product.is_active !== false);
    return products.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  }

  findProductBySlug(slug: string): Territory | undefined {
    return this.db.products.find((product) => product.slug === slug);
  }

  addProduct(product: Territory): Territory {
    this.db.products.push(product);
    this.persist();
    return product;
  }

  updateProduct(slug: string, product: Territory): Territory {
    const index = this.db.products.findIndex((entry) => entry.slug === slug);
    if (index === -1) return product;
    this.db.products[index] = product;
    this.persist();
    return product;
  }

  deleteProduct(slug: string): boolean {
    const index = this.db.products.findIndex((entry) => entry.slug === slug);
    if (index === -1) return false;
    this.db.products.splice(index, 1);
    this.persist();
    return true;
  }

  // Orders
  listOrders(): Order[] {
    return [...this.db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  ordersForUser(userId: string): Order[] {
    return this.listOrders().filter((order) => order.userId === userId);
  }

  findOrderById(id: string): Order | undefined {
    return this.db.orders.find((order) => order.id === id);
  }

  findOrderByNumber(orderNumber: string): Order | undefined {
    return this.db.orders.find(
      (order) => order.orderNumber.toLowerCase() === orderNumber.toLowerCase(),
    );
  }

  findOrderByTrackingNumber(trackingNumber: string): Order | undefined {
    const normalized = trackingNumber.trim().toLowerCase();
    if (!normalized) return undefined;
    return this.db.orders.find(
      (order) => order.trackingNumber?.trim().toLowerCase() === normalized,
    );
  }

  findOrderByRazorpayOrderId(razorpayOrderId: string): Order | undefined {
    return this.db.orders.find((order) => order.razorpayOrderId === razorpayOrderId);
  }

  findOrderByInvoiceToken(token: string): Order | undefined {
    return this.db.orders.find((order) => order.invoiceToken === token);
  }

  findOrderByInvoiceNumber(invoiceNumber: string): Order | undefined {
    return this.db.orders.find((order) => order.invoiceNumber === invoiceNumber);
  }

  hasOrderWithInvoiceNumber(invoiceNumber: string): boolean {
    return this.db.orders.some((order) => order.invoiceNumber === invoiceNumber);
  }

  addOrder(order: Order): Order {
    this.db.orders.push(order);
    this.persist();
    return order;
  }

  updateOrder(order: Order): Order {
    const index = this.db.orders.findIndex((entry) => entry.id === order.id);
    if (index !== -1) this.db.orders[index] = order;
    this.persist();
    return order;
  }

  claimGuestOrdersForUser(userId: string, email: string): number {
    const normalized = email.trim().toLowerCase();
    let claimed = 0;
    for (const order of this.db.orders) {
      if (!order.userId && order.email.trim().toLowerCase() === normalized) {
        order.userId = userId;
        claimed += 1;
      }
    }
    if (claimed > 0) this.persist();
    return claimed;
  }

  // Users
  findUserById(id: string): User | undefined {
    return this.db.users.find((user) => user.id === id);
  }

  findUserByEmail(email: string): User | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.users.find((user) => user.email === normalized);
  }

  addUser(user: User): User {
    this.db.users.push(user);
    this.persist();
    return user;
  }

  updateUser(user: User): User {
    const index = this.db.users.findIndex((entry) => entry.id === user.id);
    if (index !== -1) this.db.users[index] = user;
    this.persist();
    return user;
  }

  // Reviews
  listReviews(productSlug?: string): Review[] {
    const reviews = productSlug
      ? this.db.reviews.filter((review) => review.productSlug === productSlug)
      : [...this.db.reviews];
    return reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  listPublicReviews(productSlug: string): Review[] {
    return this.listReviews(productSlug).filter(
      (review) => (review.status ?? "approved") === "approved",
    );
  }

  findReviewById(id: string): Review | undefined {
    return this.db.reviews.find((review) => review.id === id);
  }

  findReviewByUserAndProduct(userId: string, productSlug: string): Review | undefined {
    return this.db.reviews.find(
      (review) => review.userId === userId && review.productSlug === productSlug,
    );
  }

  addReview(review: Review): Review {
    this.db.reviews.push(review);
    this.persist();
    return review;
  }

  updateReview(review: Review): Review {
    const index = this.db.reviews.findIndex((entry) => entry.id === review.id);
    if (index !== -1) this.db.reviews[index] = review;
    this.persist();
    return review;
  }

  deleteReview(id: string): boolean {
    const index = this.db.reviews.findIndex((review) => review.id === id);
    if (index === -1) return false;
    this.db.reviews.splice(index, 1);
    this.persist();
    return true;
  }

  // Newsletter
  findSubscriberByEmail(email: string): Subscriber | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.newsletterSubscribers.find((subscriber) => subscriber.email === normalized);
  }

  addSubscriber(subscriber: Subscriber): Subscriber {
    this.db.newsletterSubscribers.push(subscriber);
    this.persist();
    return subscriber;
  }

  // OTPs
  addOtp(otp: OtpRecord): OtpRecord {
    this.db.otps.push(otp);
    this.pruneExpiredOtps();
    this.persist();
    return otp;
  }

  findLatestOtp(email: string, purpose: OtpRecord["purpose"]): OtpRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.otps
      .filter((otp) => otp.email === normalized && otp.purpose === purpose && !otp.consumedAt)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  }

  updateOtp(otp: OtpRecord): OtpRecord {
    const index = this.db.otps.findIndex((entry) => entry.id === otp.id);
    if (index !== -1) this.db.otps[index] = otp;
    this.persist();
    return otp;
  }

  countOtpsSince(email: string, sinceIso: string): number {
    const normalized = email.trim().toLowerCase();
    return this.db.otps.filter((otp) => otp.email === normalized && otp.createdAt >= sinceIso)
      .length;
  }

  countOtpsByIpSince(ip: string, sinceIso: string): number {
    return this.db.otps.filter((otp) => otp.ip === ip && otp.createdAt >= sinceIso).length;
  }

  hasConsumedOtpSince(email: string, purpose: OtpRecord["purpose"], sinceIso: string): boolean {
    const normalized = email.trim().toLowerCase();
    return this.db.otps.some(
      (otp) =>
        otp.email === normalized &&
        otp.purpose === purpose &&
        Boolean(otp.consumedAt) &&
        (otp.consumedAt ?? "") >= sinceIso,
    );
  }

  private pruneExpiredOtps(): void {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    this.db.otps = this.db.otps.filter((otp) => otp.createdAt >= cutoff);
  }

  // Refresh tokens
  addRefreshToken(token: RefreshTokenRecord): RefreshTokenRecord {
    this.db.refreshTokens.push(token);
    this.persist();
    return token;
  }

  findRefreshTokenByHash(tokenHash: string): RefreshTokenRecord | undefined {
    return this.db.refreshTokens.find((entry) => entry.tokenHash === tokenHash);
  }

  updateRefreshToken(token: RefreshTokenRecord): RefreshTokenRecord {
    const index = this.db.refreshTokens.findIndex((entry) => entry.id === token.id);
    if (index !== -1) this.db.refreshTokens[index] = token;
    this.persist();
    return token;
  }

  revokeRefreshTokensForUser(userId: string): void {
    const now = new Date().toISOString();
    let changed = false;
    for (const token of this.db.refreshTokens) {
      if (token.userId === userId && !token.revokedAt) {
        token.revokedAt = now;
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  // Login attempts
  addLoginAttempt(attempt: LoginAttempt): LoginAttempt {
    this.db.loginAttempts.push(attempt);
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    this.db.loginAttempts = this.db.loginAttempts.filter((entry) => entry.createdAt >= cutoff);
    this.persist();
    return attempt;
  }

  countFailedLoginsSince(email: string, sinceIso: string): number {
    const normalized = email.trim().toLowerCase();
    return this.db.loginAttempts.filter(
      (attempt) =>
        attempt.email === normalized && !attempt.success && attempt.createdAt >= sinceIso,
    ).length;
  }

  // Payment audit
  addPaymentEvent(event: PaymentAuditEvent): PaymentAuditEvent {
    this.db.paymentEvents.push(event);
    this.persist();
    return event;
  }

  hasPaymentEvent(eventId: string): boolean {
    return this.db.paymentEvents.some((event) => event.eventId === eventId);
  }

  listPaymentEvents(orderNumber?: string): PaymentAuditEvent[] {
    const events = orderNumber
      ? this.db.paymentEvents.filter((event) => event.orderNumber === orderNumber)
      : [...this.db.paymentEvents];
    return events.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // Tickets
  listTickets(): Ticket[] {
    return [...this.db.tickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  ticketsForUser(userId: string): Ticket[] {
    return this.listTickets().filter((ticket) => ticket.userId === userId);
  }

  findTicketById(id: string): Ticket | undefined {
    return this.db.tickets.find((ticket) => ticket.id === id);
  }

  findTicketByNumber(ticketNumber: string): Ticket | undefined {
    return this.db.tickets.find(
      (ticket) => ticket.ticketNumber.toLowerCase() === ticketNumber.toLowerCase(),
    );
  }

  addTicket(ticket: Ticket): Ticket {
    this.db.tickets.push(ticket);
    this.persist();
    return ticket;
  }

  updateTicket(ticket: Ticket): Ticket {
    const index = this.db.tickets.findIndex((entry) => entry.id === ticket.id);
    if (index !== -1) this.db.tickets[index] = ticket;
    this.persist();
    return ticket;
  }

  listTicketMessages(ticketId: string, includeInternal = false): TicketMessage[] {
    return this.db.ticketMessages
      .filter(
        (message) => message.ticketId === ticketId && (includeInternal || !message.isInternal),
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  addTicketMessage(message: TicketMessage): TicketMessage {
    this.db.ticketMessages.push(message);
    this.persist();
    return message;
  }

  // Analytics
  addAnalyticsEvents(events: AnalyticsEvent[]): void {
    if (events.length === 0) return;
    this.db.analyticsEvents.push(...events);
    const cutoff = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();
    this.db.analyticsEvents = this.db.analyticsEvents.filter((event) => event.createdAt >= cutoff);
    this.persist();
  }

  listAnalyticsEvents(sinceIso: string, untilIso = new Date().toISOString()): AnalyticsEvent[] {
    return this.db.analyticsEvents.filter(
      (event) => event.createdAt >= sinceIso && event.createdAt <= untilIso,
    );
  }
}

export const store = new Store(config.dataFile);
