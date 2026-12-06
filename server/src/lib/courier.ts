import { createHash } from "node:crypto";
import type { OrderStatus } from "../types.js";

export type CourierProvider = "shiprocket" | "delhivery" | "generic";

export interface CourierEvent {
  provider: CourierProvider;
  providerLabel: string;
  awb?: string;
  orderNumber?: string;
  carrier?: string;
  courierStatus: string;
  statusCode?: string;
  /** The order status this scan should advance to, or null for note-only scans. */
  status: OrderStatus | null;
  occurredAt: string;
  sourceTimestamp?: string;
  note: string;
  location?: string;
  trackingUrl?: string;
  estimatedDelivery?: string;
  returnShipment: boolean;
}

type JsonObject = Record<string, unknown>;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const FORWARD_RANK: Record<OrderStatus, number> = {
  Placed: 0,
  Confirmed: 1,
  Processing: 2,
  Packed: 3,
  Shipped: 4,
  "Out for delivery": 5,
  Delivered: 6,
  Cancelled: 90,
  Returned: 100,
};

function asObject(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined;
}

function asText(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function firstText(...values: unknown[]): string | undefined {
  for (const value of values) {
    const text = asText(value);
    if (text) return text;
  }
  return undefined;
}

function lastScan(scans: unknown): JsonObject | undefined {
  if (!Array.isArray(scans) || scans.length === 0) return undefined;
  return asObject(scans[scans.length - 1]);
}

function istToIso(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): string | undefined {
  const utc = Date.UTC(year, month - 1, day, hour, minute, second, millisecond) - IST_OFFSET_MS;
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** Normalises Shiprocket/Delhivery/ISO timestamps. Dates without a zone are treated as IST. */
export function normalizeCourierTimestamp(value: unknown): string | undefined {
  const raw = asText(value);
  if (!raw) return undefined;

  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
  }

  const iso = raw.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?)?$/,
  );
  if (iso) {
    return istToIso(
      Number(iso[1]),
      Number(iso[2]),
      Number(iso[3]),
      Number(iso[4] ?? 0),
      Number(iso[5] ?? 0),
      Number(iso[6] ?? 0),
      Number((iso[7] ?? "0").padEnd(3, "0")),
    );
  }

  const dmy = raw.match(
    /^(\d{1,2})[ /-](\d{1,2})[ /-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (dmy) {
    return istToIso(
      Number(dmy[3]),
      Number(dmy[2]),
      Number(dmy[1]),
      Number(dmy[4] ?? 0),
      Number(dmy[5] ?? 0),
      Number(dmy[6] ?? 0),
    );
  }

  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

/**
 * Maps courier-specific status text to our order lifecycle.
 * Returns null for scans that should be added to the timeline without
 * changing the order status (NDR, exceptions, lost, etc.).
 */
export function mapCourierStatus(
  rawStatus: string,
  options: { returnShipment?: boolean } = {},
): OrderStatus | null {
  const status = rawStatus.trim().toUpperCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (!status) return null;

  const returnShipment = options.returnShipment || /\bRTO\b|RETURN|RETURNS/.test(status);

  if (/\b(CANCELED|CANCELLED|CANCEL)\b/.test(status)) return "Cancelled";
  if (/\b(UNDELIVERED|NOT DELIVERED|NDR|DELIVERY FAILED|FAILED DELIVERY)\b/.test(status)) {
    return null;
  }
  if (returnShipment) return "Returned";
  if (status === "RT") return "Returned";
  if (/\b(OUT FOR DELIVERY|OFD|DISPATCHED FOR DELIVERY)\b/.test(status)) {
    return "Out for delivery";
  }
  if (status === "DL" || /\bDELIVERED\b/.test(status)) return "Delivered";
  if (
    /\b(PICKED UP|PICKUP DONE|IN TRANSIT|SHIPPED|DISPATCHED|LEFT ORIGIN|REACHED DESTINATION|ADDED TO BAG|BAG RECEIVED)\b/.test(
      status,
    )
  ) {
    return "Shipped";
  }
  if (
    /\b(MANIFESTED|MANIFEST GENERATED|AWB ASSIGNED|PICKUP SCHEDULED|LABEL GENERATED|READY TO SHIP|PACKED)\b/.test(
      status,
    )
  ) {
    return "Packed";
  }
  if (/\bPROCESSING\b/.test(status)) return "Processing";
  if (/\bCONFIRMED\b/.test(status)) return "Confirmed";
  if (/\bPLACED\b/.test(status)) return "Placed";
  if (status === "PP") return "Shipped";
  return null;
}

/** Never move an order backwards; courier scans can arrive late or out of order. */
export function resolveNextOrderStatus(
  current: OrderStatus,
  incoming: OrderStatus | null,
): OrderStatus {
  if (!incoming) return current;
  if (current === "Cancelled" || current === "Returned") return current;
  if (incoming === "Cancelled") return current === "Delivered" ? current : "Cancelled";
  if (incoming === "Returned") return "Returned";
  if (current === "Delivered") return current;
  return FORWARD_RANK[incoming] > FORWARD_RANK[current] ? incoming : current;
}

export function courierProviderLabel(provider: CourierProvider): string {
  if (provider === "shiprocket") return "Shiprocket";
  if (provider === "delhivery") return "Delhivery";
  return "Courier";
}

export function formatCourierNote(event: CourierEvent): string {
  const detail = event.note.trim() || `Courier status: ${event.courierStatus}`;
  const location =
    event.location && !detail.toLowerCase().includes(event.location.toLowerCase())
      ? ` · ${event.location}`
      : "";
  return `${event.providerLabel}: ${detail}${location}`.slice(0, 300);
}

/** Stable key so repeated webhook deliveries do not duplicate the timeline. */
export function courierEventFingerprint(event: CourierEvent): string {
  const identity = event.sourceTimestamp ?? event.note;
  return createHash("sha1")
    .update(
      [
        event.provider,
        event.awb ?? "",
        event.orderNumber ?? "",
        event.courierStatus,
        identity,
      ].join("|"),
    )
    .digest("hex");
}

function parseShiprocket(root: JsonObject): CourierEvent | null {
  const scans = Array.isArray(root.scans) ? root.scans : [];
  const scan = lastScan(scans);
  const awb = firstText(root.awb, root.awb_code);
  const courierStatus = firstText(root.current_status, root.shipment_status, scan?.activity);
  if (!courierStatus) return null;

  const sourceTimestamp = firstText(root.current_timestamp, scan?.date);
  const occurredAt = normalizeCourierTimestamp(sourceTimestamp) ?? new Date().toISOString();
  const isReturnValue = root.is_return;
  const returnShipment =
    isReturnValue === 1 || isReturnValue === true || /RTO|RETURN/i.test(courierStatus);

  const note =
    firstText(scan?.activity, scan?.["sr-status-label"], root.current_status) ?? courierStatus;

  return {
    provider: "shiprocket",
    providerLabel: "Shiprocket",
    ...(awb ? { awb } : {}),
    ...(firstText(root.order_id, root.channel_order_id)
      ? { orderNumber: firstText(root.order_id, root.channel_order_id) }
      : {}),
    ...(firstText(root.courier_name) ? { carrier: firstText(root.courier_name) } : {}),
    courierStatus,
    ...(firstText(root.current_status_id) ? { statusCode: firstText(root.current_status_id) } : {}),
    status: mapCourierStatus(courierStatus, { returnShipment }),
    occurredAt,
    ...(sourceTimestamp ? { sourceTimestamp } : {}),
    note,
    ...(firstText(scan?.location) ? { location: firstText(scan?.location) } : {}),
    ...(firstText(root.tracking_url, root.trackingUrl)
      ? { trackingUrl: firstText(root.tracking_url, root.trackingUrl) }
      : {}),
    ...(normalizeCourierTimestamp(root.etd)
      ? { estimatedDelivery: normalizeCourierTimestamp(root.etd) }
      : {}),
    returnShipment,
  };
}

function parseDelhivery(root: JsonObject): CourierEvent | null {
  const shipment = asObject(root.Shipment);
  const statusNode = asObject(shipment?.Status);

  const awb = firstText(shipment?.AWB, root.waybill, root.awb, root.AWB);
  const courierStatus = firstText(statusNode?.Status, root.status, root.Status, root["Scan Type"]);
  if (!courierStatus) return null;

  const statusCode = firstText(
    statusNode?.StatusType,
    root.status_code,
    root.StatusType,
    root["Scan Type"],
  );
  const sourceTimestamp = firstText(
    statusNode?.StatusDateTime,
    root["Status DateTime"],
    root.timestamp,
    root.scan_datetime,
  );
  const occurredAt = normalizeCourierTimestamp(sourceTimestamp) ?? new Date().toISOString();
  const returnShipment =
    statusCode?.toUpperCase().includes("RT") === true || /RTO|RETURN/i.test(courierStatus);

  const note = firstText(
    statusNode?.Instructions,
    root.remarks,
    root.Instructions,
    root.Scan,
    courierStatus,
  );

  return {
    provider: "delhivery",
    providerLabel: "Delhivery",
    ...(awb ? { awb } : {}),
    ...(firstText(shipment?.ReferenceNo, root.ReferenceNo)
      ? { orderNumber: firstText(shipment?.ReferenceNo, root.ReferenceNo) }
      : {}),
    carrier: "Delhivery",
    courierStatus,
    ...(statusCode ? { statusCode } : {}),
    status: mapCourierStatus(courierStatus, { returnShipment }),
    occurredAt,
    ...(sourceTimestamp ? { sourceTimestamp } : {}),
    note: note ?? courierStatus,
    ...(firstText(statusNode?.StatusLocation, root.City, root.location)
      ? { location: firstText(statusNode?.StatusLocation, root.City, root.location) }
      : {}),
    ...(firstText(root.tracking_url, root.trackingUrl)
      ? { trackingUrl: firstText(root.tracking_url, root.trackingUrl) }
      : {}),
    ...(normalizeCourierTimestamp(
      firstText(root.expected_delivery, root.edd, root.EDD, root.PromisedDeliveryDate),
    )
      ? {
          estimatedDelivery: normalizeCourierTimestamp(
            firstText(root.expected_delivery, root.edd, root.EDD, root.PromisedDeliveryDate),
          ),
        }
      : {}),
    returnShipment,
  };
}

function parseGeneric(root: JsonObject): CourierEvent | null {
  const awb = firstText(root.awb, root.waybill, root.trackingNumber, root.tracking_number);
  const courierStatus = firstText(root.status, root.current_status, root.courier_status);
  if (!courierStatus) return null;

  const sourceTimestamp = firstText(root.timestamp, root.occurred_at, root.status_at);
  const occurredAt = normalizeCourierTimestamp(sourceTimestamp) ?? new Date().toISOString();
  const returnShipment = /RTO|RETURN/i.test(courierStatus);

  return {
    provider: "generic",
    providerLabel: "Courier",
    ...(awb ? { awb } : {}),
    ...(firstText(root.orderNumber, root.order_number, root.reference)
      ? { orderNumber: firstText(root.orderNumber, root.order_number, root.reference) }
      : {}),
    ...(firstText(root.carrier, root.courier_name)
      ? { carrier: firstText(root.carrier, root.courier_name) }
      : {}),
    courierStatus,
    status: mapCourierStatus(courierStatus, { returnShipment }),
    occurredAt,
    ...(sourceTimestamp ? { sourceTimestamp } : {}),
    note: firstText(root.note, root.remarks, root.message, courierStatus) ?? courierStatus,
    ...(firstText(root.location, root.city, root.scan_location)
      ? { location: firstText(root.location, root.city, root.scan_location) }
      : {}),
    ...(firstText(root.tracking_url, root.trackingUrl)
      ? { trackingUrl: firstText(root.tracking_url, root.trackingUrl) }
      : {}),
    ...(normalizeCourierTimestamp(
      firstText(root.estimated_delivery, root.etd, root.expected_delivery),
    )
      ? {
          estimatedDelivery: normalizeCourierTimestamp(
            firstText(root.estimated_delivery, root.etd, root.expected_delivery),
          ),
        }
      : {}),
    returnShipment,
  };
}

export function parseCourierWebhook(payload: unknown): CourierEvent | null {
  const root = asObject(payload);
  if (!root) return null;

  const isShiprocket = Boolean(
    root.current_status ||
    root.shipment_status ||
    root.sr_order_id ||
    (root.awb && root.courier_name),
  );
  if (isShiprocket) return parseShiprocket(root);

  const isDelhivery = Boolean(
    root.Shipment || root.waybill || root["Status DateTime"] || root.status_code,
  );
  if (isDelhivery) return parseDelhivery(root);

  return parseGeneric(root);
}
