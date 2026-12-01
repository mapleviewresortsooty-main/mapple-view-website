import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RoomModel } from "@/lib/models";
import { getSiteSettings } from "@/lib/site-data";
import BookingForm from "@/components/site/BookingForm";
import RoomGallery from "@/components/site/RoomGallery";
import { stockRoomImage } from "@/lib/stockImages";

export async function generateMetadata(
  { params }: PageProps<"/rooms/[slug]">
): Promise<Metadata> {
  const { slug } = await params;
  const room = await RoomModel.bySlug(slug);
  return { title: room ? `${room.name} | Mapple View Resort` : "Room Not Found" };
}

export default async function RoomDetailPage({
  params,
  searchParams,
}: PageProps<"/rooms/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const [room, settings] = await Promise.all([
    RoomModel.bySlug(slug),
    getSiteSettings(),
  ]);
  if (!room || !room.is_active) {
    notFound();
  }

  const checkIn = typeof sp.checkIn === "string" ? sp.checkIn : undefined;
  const checkOut = typeof sp.checkOut === "string" ? sp.checkOut : undefined;
  const guests =
    typeof sp.guests === "string" && Number(sp.guests) > 0
      ? Number(sp.guests)
      : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <RoomGallery
            images={
              room.images.length ? room.images : [stockRoomImage(room.sort_order)]
            }
            name={room.name}
          />

          <h1 className="mt-8 font-display text-3xl font-bold text-ink sm:text-4xl">
            {room.name}
          </h1>
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-ink/70">
            <span className="rounded-full bg-petrol-50 px-3 py-1">
              Up to {room.max_guests} guests
            </span>
            {room.bed_type && (
              <span className="rounded-full bg-petrol-50 px-3 py-1">
                {room.bed_type}
              </span>
            )}
            {(() => {
              const floor = room.amenities.find((a) =>
                /^(ground|first|second|third) floor$/i.test(a)
              );
              return floor ? (
                <span className="rounded-full bg-petrol-50 px-3 py-1">
                  {floor}
                </span>
              ) : null;
            })()}
          </div>

          <p className="mt-6 whitespace-pre-line leading-relaxed text-ink/80">
            {room.description || room.summary}
          </p>

          {room.amenities.length > 0 && (
            <div className="mt-8">
              <h2 className="font-display text-xl font-semibold text-ink">
                Amenities
              </h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {room.amenities.map((a) => (
                  <li
                    key={a}
                    className="flex items-center gap-2 text-sm text-ink/75"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-petrol-500" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="lg:sticky lg:top-24">
            <BookingForm
              room={room}
              initialCheckIn={checkIn}
              initialCheckOut={checkOut}
              initialGuests={guests}
              whatsappNumber={settings.whatsapp_owner_number || "919787306274"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
