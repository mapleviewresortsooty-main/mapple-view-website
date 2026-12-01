import { sql, ensureMigrated } from "@/lib/db";
import type { Room, Booking, Settings, BookingStatus } from "@/lib/types";

/**
 * Minutes a `pending` booking holds its dates while the guest pays.
 * Expiry is lazy — evaluated inside every availability query, so no
 * cron is needed. `payment_claimed` means the guest says they paid, so
 * it never expires; only an admin can clear it.
 */
export const PENDING_HOLD_MINUTES = 15;

/**
 * SQL predicate for bookings that currently occupy dates:
 * anything not cancelled, except stale pending holds.
 */
const BLOCKING_PREDICATE = `status != 'cancelled'
  AND (status != 'pending'
       OR created_at > now() - interval '${PENDING_HOLD_MINUTES} minutes')`;

/** Same rule as BLOCKING_PREDICATE, evaluated in JS for display. */
export function isPendingExpired(
  booking: Pick<Booking, "status" | "created_at">
): boolean {
  return (
    booking.status === "pending" &&
    Date.now() - new Date(booking.created_at).getTime() >
      PENDING_HOLD_MINUTES * 60_000
  );
}

type RoomRow = Omit<Room, "images" | "amenities"> & {
  images: string;
  amenities: string;
};

function mapRoom(row: RoomRow): Room {
  return {
    ...row,
    images: JSON.parse(row.images || "[]"),
    amenities: JSON.parse(row.amenities || "[]"),
  };
}

export const RoomModel = {
  async all(includeInactive = false): Promise<Room[]> {
    await ensureMigrated();
    const rows = (includeInactive
      ? await sql.query("SELECT * FROM rooms ORDER BY sort_order ASC, created_at ASC")
      : await sql.query(
          "SELECT * FROM rooms WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC"
        )) as RoomRow[];
    return rows.map(mapRoom);
  },
  /** Lightweight rows for the admin calendar grid. */
  async forCalendar(): Promise<
    Pick<Room, "id" | "name" | "price_per_night" | "weekend_price_per_night">[]
  > {
    await ensureMigrated();
    return (await sql.query(
      `SELECT id, name, price_per_night, weekend_price_per_night FROM rooms
       WHERE is_active = 1
       ORDER BY sort_order ASC, created_at ASC`
    )) as Pick<
      Room,
      "id" | "name" | "price_per_night" | "weekend_price_per_night"
    >[];
  },
  /** id → name map for admin tables that only need labels. */
  async idNames(): Promise<{ id: string; name: string }[]> {
    await ensureMigrated();
    return (await sql.query(
      "SELECT id, name FROM rooms ORDER BY sort_order ASC, created_at ASC"
    )) as { id: string; name: string }[];
  },
  async bySlug(slug: string): Promise<Room | undefined> {
    await ensureMigrated();
    const rows = (await sql.query("SELECT * FROM rooms WHERE slug = $1", [slug])) as RoomRow[];
    return rows[0] ? mapRoom(rows[0]) : undefined;
  },
  async byId(id: string): Promise<Room | undefined> {
    await ensureMigrated();
    const rows = (await sql.query("SELECT * FROM rooms WHERE id = $1", [id])) as RoomRow[];
    return rows[0] ? mapRoom(rows[0]) : undefined;
  },
  async create(data: {
    name: string;
    slug: string;
    summary: string;
    description: string;
    price_per_night: number;
    weekend_price_per_night?: number;
    max_guests: number;
    bed_type: string;
    size_sqft: number;
    images: string[];
    amenities: string[];
    sort_order?: number;
  }): Promise<Room> {
    await ensureMigrated();
    const id = crypto.randomUUID();
    await sql.query(
      `INSERT INTO rooms (id, name, slug, summary, description, price_per_night, weekend_price_per_night, max_guests, bed_type, size_sqft, images, amenities, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id,
        data.name,
        data.slug,
        data.summary,
        data.description,
        data.price_per_night,
        data.weekend_price_per_night ?? 0,
        data.max_guests,
        data.bed_type,
        data.size_sqft,
        JSON.stringify(data.images),
        JSON.stringify(data.amenities),
        data.sort_order ?? 0,
      ]
    );
    return (await RoomModel.byId(id))!;
  },
  async update(
    id: string,
    data: Partial<{
      name: string;
      slug: string;
      summary: string;
      description: string;
      price_per_night: number;
      weekend_price_per_night: number;
      max_guests: number;
      bed_type: string;
      size_sqft: number;
      images: string[];
      amenities: string[];
      is_active: number;
      sort_order: number;
    }>
  ): Promise<Room | undefined> {
    await ensureMigrated();
    const existing = await RoomModel.byId(id);
    if (!existing) return undefined;
    const merged = {
      name: data.name ?? existing.name,
      slug: data.slug ?? existing.slug,
      summary: data.summary ?? existing.summary,
      description: data.description ?? existing.description,
      price_per_night: data.price_per_night ?? existing.price_per_night,
      weekend_price_per_night:
        data.weekend_price_per_night ?? existing.weekend_price_per_night,
      max_guests: data.max_guests ?? existing.max_guests,
      bed_type: data.bed_type ?? existing.bed_type,
      size_sqft: data.size_sqft ?? existing.size_sqft,
      images: JSON.stringify(data.images ?? existing.images),
      amenities: JSON.stringify(data.amenities ?? existing.amenities),
      is_active: data.is_active ?? existing.is_active,
      sort_order: data.sort_order ?? existing.sort_order,
    };
    await sql.query(
      `UPDATE rooms SET name=$1, slug=$2, summary=$3, description=$4,
       price_per_night=$5, weekend_price_per_night=$6, max_guests=$7,
       bed_type=$8, size_sqft=$9, images=$10, amenities=$11, is_active=$12,
       sort_order=$13, updated_at=now() WHERE id=$14`,
      [
        merged.name,
        merged.slug,
        merged.summary,
        merged.description,
        merged.price_per_night,
        merged.weekend_price_per_night,
        merged.max_guests,
        merged.bed_type,
        merged.size_sqft,
        merged.images,
        merged.amenities,
        merged.is_active,
        merged.sort_order,
        id,
      ]
    );
    return RoomModel.byId(id);
  },
  async remove(id: string): Promise<void> {
    await ensureMigrated();
    await sql.query("DELETE FROM rooms WHERE id = $1", [id]);
  },
  /**
   * True when no other active booking (any non-cancelled status, whatever
   * its source — the site itself or one entered manually for another
   * platform) overlaps [checkIn, checkOut). Half-open interval: a checkout
   * on day X does not conflict with a new check-in on day X.
   */
  async isAvailable(
    roomId: string,
    checkIn: string,
    checkOut: string,
    excludeBookingId?: string
  ): Promise<boolean> {
    await ensureMigrated();
    const conflicts = (await sql.query(
      `SELECT id FROM bookings
       WHERE room_id = $1 AND ${BLOCKING_PREDICATE}
         AND check_in < $3 AND check_out > $2
         AND ($4::text IS NULL OR id != $4)`,
      [roomId, checkIn, checkOut, excludeBookingId ?? null]
    )) as { id: string }[];
    return conflicts.length === 0;
  },
};

export const BookingModel = {
  async all(status?: BookingStatus): Promise<Booking[]> {
    await ensureMigrated();
    if (status) {
      return (await sql.query(
        "SELECT * FROM bookings WHERE status = $1 ORDER BY created_at DESC",
        [status]
      )) as Booking[];
    }
    return (await sql.query("SELECT * FROM bookings ORDER BY created_at DESC")) as Booking[];
  },
  async recent(limit = 6): Promise<Booking[]> {
    await ensureMigrated();
    return (await sql.query(
      `SELECT * FROM bookings WHERE status != 'pending'
       ORDER BY created_at DESC LIMIT $1`,
      [limit]
    )) as Booking[];
  },
  /**
   * Abandoned checkouts: pending bookings whose 15-minute hold has
   * expired. They no longer block dates but remain as leads — guest
   * name + phone for follow-up.
   */
  async abandoned(
    limit = 10
  ): Promise<(Booking & { room_name?: string | null })[]> {
    await ensureMigrated();
    return (await sql.query(
      `SELECT b.*, r.name AS room_name
       FROM bookings b LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.status = 'pending'
         AND b.created_at <= now() - interval '${PENDING_HOLD_MINUTES} minutes'
       ORDER BY b.created_at DESC LIMIT $1`,
      [limit]
    )) as (Booking & { room_name?: string | null })[];
  },
  async byId(id: string): Promise<Booking | undefined> {
    await ensureMigrated();
    const rows = (await sql.query("SELECT * FROM bookings WHERE id = $1", [id])) as Booking[];
    return rows[0];
  },
  /** Slim booking rows for the admin calendar. */
  async forCalendar(from: string, to: string): Promise<
    Pick<
      Booking,
      | "id"
      | "room_id"
      | "guest_name"
      | "check_in"
      | "check_out"
      | "status"
      | "source"
      | "total_amount"
    >[]
  > {
    await ensureMigrated();
    return (await sql.query(
      `SELECT id, room_id, guest_name, check_in, check_out, status, source, total_amount
       FROM bookings
       WHERE ${BLOCKING_PREDICATE}
         AND check_in < $2 AND check_out > $1
       ORDER BY check_in ASC`,
      [from, to]
    )) as Pick<
      Booking,
      | "id"
      | "room_id"
      | "guest_name"
      | "check_in"
      | "check_out"
      | "status"
      | "source"
      | "total_amount"
    >[];
  },
  async inRange(
    from: string,
    to: string,
    options?: { includeCancelled?: boolean; roomId?: string }
  ): Promise<Booking[]> {
    await ensureMigrated();
    const includeCancelled = options?.includeCancelled ?? false;
    const roomId = options?.roomId;

    if (roomId && includeCancelled) {
      return (await sql.query(
        `SELECT * FROM bookings
         WHERE room_id = $1 AND check_in < $3 AND check_out > $2
         ORDER BY check_in ASC`,
        [roomId, from, to]
      )) as Booking[];
    }
    if (roomId) {
      return (await sql.query(
        `SELECT * FROM bookings
         WHERE room_id = $1 AND ${BLOCKING_PREDICATE}
           AND check_in < $3 AND check_out > $2
         ORDER BY check_in ASC`,
        [roomId, from, to]
      )) as Booking[];
    }
    if (includeCancelled) {
      return (await sql.query(
        `SELECT * FROM bookings
         WHERE check_in < $2 AND check_out > $1
         ORDER BY check_in ASC`,
        [from, to]
      )) as Booking[];
    }
    return (await sql.query(
      `SELECT * FROM bookings
       WHERE ${BLOCKING_PREDICATE}
         AND check_in < $2 AND check_out > $1
       ORDER BY check_in ASC`,
      [from, to]
    )) as Booking[];
  },
  async create(data: {
    room_id: string;
    guest_name: string;
    guest_phone: string;
    guest_email: string;
    check_in: string;
    check_out: string;
    guests: number;
    nights: number;
    total_amount: number;
    notes: string;
    status?: BookingStatus;
    source?: string;
  }): Promise<Booking> {
    await ensureMigrated();
    const id = crypto.randomUUID();
    await sql.query(
      `INSERT INTO bookings (id, room_id, guest_name, guest_phone, guest_email, check_in, check_out, guests, nights, total_amount, notes, status, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id,
        data.room_id,
        data.guest_name,
        data.guest_phone,
        data.guest_email,
        data.check_in,
        data.check_out,
        data.guests,
        data.nights,
        data.total_amount,
        data.notes,
        data.status ?? "pending",
        data.source ?? "Website",
      ]
    );
    return (await BookingModel.byId(id))!;
  },
  async updateStatus(
    id: string,
    status: BookingStatus,
    extra?: Partial<{
      payment_ref: string;
      whatsapp_sent: number;
      whatsapp_error: string;
    }>
  ): Promise<Booking | undefined> {
    await ensureMigrated();
    const existing = await BookingModel.byId(id);
    if (!existing) return undefined;
    const merged = {
      status,
      payment_ref: extra?.payment_ref ?? existing.payment_ref,
      whatsapp_sent: extra?.whatsapp_sent ?? existing.whatsapp_sent,
      whatsapp_error: extra?.whatsapp_error ?? existing.whatsapp_error,
    };
    await sql.query(
      `UPDATE bookings SET status=$1, payment_ref=$2, whatsapp_sent=$3,
       whatsapp_error=$4, updated_at=now() WHERE id=$5`,
      [merged.status, merged.payment_ref, merged.whatsapp_sent, merged.whatsapp_error, id]
    );
    return BookingModel.byId(id);
  },
  async stats() {
    await ensureMigrated();
    const [row] = (await sql.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('payment_claimed','confirmed'))::int as total,
         COUNT(*) FILTER (WHERE status = 'payment_claimed'
            OR (status = 'pending' AND created_at > now() - interval '${PENDING_HOLD_MINUTES} minutes'))::int as pending,
         COUNT(*) FILTER (WHERE status = 'confirmed')::int as confirmed,
         COALESCE(SUM(total_amount) FILTER (WHERE status = 'confirmed'), 0)::int as revenue
       FROM bookings`
    )) as {
      total: number;
      pending: number;
      confirmed: number;
      revenue: number;
    }[];
    return {
      total: row.total,
      pending: row.pending,
      confirmed: row.confirmed,
      revenue: row.revenue,
    };
  },
  /** Billing/report summary for bookings whose check-in falls in [from, to] (either bound optional). */
  async summary(filters?: { from?: string; to?: string }) {
    await ensureMigrated();
    const [row] = (await sql.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('payment_claimed','confirmed'))::int as total,
         COUNT(*) FILTER (WHERE status = 'confirmed')::int as confirmed,
         COUNT(*) FILTER (WHERE status = 'payment_claimed'
            OR (status = 'pending' AND created_at > now() - interval '${PENDING_HOLD_MINUTES} minutes'))::int as pending,
         COUNT(*) FILTER (WHERE status = 'cancelled')::int as cancelled,
         COALESCE(SUM(total_amount) FILTER (WHERE status = 'confirmed'), 0)::int as revenue
       FROM bookings
       WHERE ($1::text IS NULL OR check_in >= $1)
         AND ($2::text IS NULL OR check_in <= $2)`,
      [filters?.from ?? null, filters?.to ?? null]
    )) as {
      total: number;
      confirmed: number;
      pending: number;
      cancelled: number;
      revenue: number;
    }[];
    return row;
  },
  /** Confirmed revenue and booking count per room, for bookings whose check-in falls in [from, to]. */
  async revenueByRoom(filters?: { from?: string; to?: string }) {
    await ensureMigrated();
    return (await sql.query(
      `SELECT r.id as room_id, r.name as room_name,
              COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'confirmed'), 0)::int as revenue,
              COUNT(b.id) FILTER (WHERE b.status = 'confirmed')::int as bookings
       FROM rooms r
       LEFT JOIN bookings b ON b.room_id = r.id
         AND ($1::text IS NULL OR b.check_in >= $1)
         AND ($2::text IS NULL OR b.check_in <= $2)
       GROUP BY r.id, r.name
       ORDER BY revenue DESC`,
      [filters?.from ?? null, filters?.to ?? null]
    )) as { room_id: string; room_name: string; revenue: number; bookings: number }[];
  },
  /** Full billing rows for the report table / CSV export, filtered by check-in date range. */
  async billing(filters?: { from?: string; to?: string }): Promise<Booking[]> {
    await ensureMigrated();
    return (await sql.query(
      `SELECT * FROM bookings
       WHERE ($1::text IS NULL OR check_in >= $1)
         AND ($2::text IS NULL OR check_in <= $2)
         AND (status != 'pending'
              OR created_at > now() - interval '${PENDING_HOLD_MINUTES} minutes')
       ORDER BY check_in DESC`,
      [filters?.from ?? null, filters?.to ?? null]
    )) as Booking[];
  },
};

export const SiteImagesModel = {
  /** Raw stored overrides: section key → ordered image list. */
  async all(): Promise<Record<string, string[]>> {
    await ensureMigrated();
    const rows = (await sql.query("SELECT section, images FROM site_images")) as {
      section: string;
      images: string;
    }[];
    const out: Record<string, string[]> = {};
    for (const row of rows) {
      try {
        out[row.section] = JSON.parse(row.images || "[]");
      } catch {
        out[row.section] = [];
      }
    }
    return out;
  },
  async set(section: string, images: string[]): Promise<void> {
    await ensureMigrated();
    await sql.query(
      `INSERT INTO site_images (section, images, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (section) DO UPDATE SET images = EXCLUDED.images, updated_at = now()`,
      [section, JSON.stringify(images)]
    );
  },
  async clear(section: string): Promise<void> {
    await ensureMigrated();
    await sql.query("DELETE FROM site_images WHERE section = $1", [section]);
  },
};

export const SettingsModel = {
  async get(): Promise<Settings> {
    await ensureMigrated();
    const rows = (await sql.query("SELECT * FROM settings WHERE id = 1")) as Settings[];
    return rows[0];
  },
  async update(data: Partial<Omit<Settings, "id" | "updated_at">>): Promise<Settings> {
    await ensureMigrated();
    const existing = await SettingsModel.get();
    const merged = { ...existing, ...data };
    await sql.query(
      `UPDATE settings SET resort_name=$1, tagline=$2, description=$3,
       address=$4, contact_phone=$5, contact_email=$6, hero_image=$7,
       upi_id=$8, upi_payee_name=$9, whatsapp_owner_number=$10,
       whatsapp_api_token=$11, whatsapp_phone_number_id=$12,
       check_in_time=$13, check_out_time=$14, about_content=$15,
       escape_intro=$16, brand_story=$17, testimonials=$18, instagram_handle=$19,
       updated_at=now()
       WHERE id = 1`,
      [
        merged.resort_name,
        merged.tagline,
        merged.description,
        merged.address,
        merged.contact_phone,
        merged.contact_email,
        merged.hero_image,
        merged.upi_id,
        merged.upi_payee_name,
        merged.whatsapp_owner_number,
        merged.whatsapp_api_token,
        merged.whatsapp_phone_number_id,
        merged.check_in_time,
        merged.check_out_time,
        merged.about_content,
        merged.escape_intro,
        merged.brand_story,
        merged.testimonials,
        merged.instagram_handle,
      ]
    );
    return SettingsModel.get();
  },
};
