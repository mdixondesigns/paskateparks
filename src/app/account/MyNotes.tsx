import { notesByPerson } from "@/lib/amenity-notes";
import { amenityLabel } from "@/lib/labels";

const STATUS = {
  pending: "Waiting for approval",
  approved: "Accepted",
  declined: "Not used",
  undone: "Taken down",
} as const;

export async function MyNotes({ userId }: { userId: string }) {
  const notes = await notesByPerson(userId);
  if (notes.length === 0) return null;

  return (
    <section aria-labelledby="my-notes" className="mt-8 border-t border-neutral-200 pt-6">
      <h2 id="my-notes" className="mb-4 text-lg font-bold">
        My notes
      </h2>
      <ul role="list" className="flex flex-col gap-4 text-sm">
        {notes.map((n) => (
          <li key={n.id}>
            <a href={`/park/${n.parkSlug}`} className="font-semibold underline">
              {n.parkName}
            </a>
            , {amenityLabel[n.amenity].toLowerCase()}
            <p className="break-words whitespace-pre-line">{n.body}</p>
            <p className="text-neutral-600">
              {STATUS[n.status]}
              {n.decisionNote ? `: ${n.decisionNote}` : null}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
