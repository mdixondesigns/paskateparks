import Link from "next/link";

import { buildPhotoUrl } from "@/components/park/ResponsiveImage";
import { noteQueue } from "@/lib/amenity-notes";
import { amenityLabel } from "@/lib/labels";
import { QUEUE_PAGE, recentlyApproved, reviewQueue } from "@/lib/photo-submissions";
import { MAX_CAPTION, MAX_NOTE } from "@/lib/photos";
import { requireAdmin } from "@/lib/require-admin";

import {
  approveAction,
  approveNoteAction,
  blockAction,
  declineAction,
  declineNoteAction,
  checkedAction,
  notesCheckedAction,
  reviewFirstAction,
  takeDownAction,
  trustAction,
  unblockAction,
  undoNoteAction,
} from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin | Photos and notes",
  robots: { index: false, follow: false },
};

const input = "w-full rounded border border-neutral-500 px-3 py-2 text-base";
const label = "mb-1 block text-sm font-bold";
const primary = "min-h-11 rounded bg-black px-4 py-2 font-bold text-white hover:bg-neutral-800";
const secondary = "min-h-11 rounded border border-neutral-500 px-4 py-2 hover:bg-neutral-50";

const DELETED = "a deleted account";
const about = (amenity: keyof typeof amenityLabel | null) =>
  amenity ? `${amenityLabel[amenity].toLowerCase()}, ` : "";

type Action = (form: FormData) => Promise<void>;

/** A note plus a button: decline, or take down. */
function NoteForm({ id, action, button }: { id: string; action: Action; button: string }) {
  return (
    <form action={action} className="mt-3 flex items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex-1">
        <label htmlFor={`note-${id}`} className={label}>
          Reason <span className="font-normal text-neutral-600">(the uploader sees this)</span>
        </label>
        <input id={`note-${id}`} name="note" maxLength={300} className={input} />
      </div>
      <button className={secondary}>{button}</button>
    </form>
  );
}

function IdButton({ id, action, children }: { id: string; action: Action; children: string }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button className="min-h-11 text-sm underline">{children}</button>
    </form>
  );
}

interface PersonProps {
  id: string | null;
  name: string | null;
  instagram: string | null;
  /** The owner's choice, or null if they haven't made one. */
  trusted: boolean | null;
  /** Shown beside a photo or note that's already live. */
  live?: boolean;
}

function PersonButtons({ id, name, instagram, trusted, live = false }: PersonProps) {
  if (!id) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-6 text-sm">
      {instagram ? (
        <a
          href={`https://www.instagram.com/${instagram}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          @{instagram} (not verified)
        </a>
      ) : null}
      {live && trusted !== false ? (
        <IdButton id={id} action={reviewFirstAction}>
          {`Review ${name}'s photos and notes first from now on`}
        </IdButton>
      ) : null}
      {!live && trusted !== true ? (
        <IdButton id={id} action={trustAction}>
          {`Trust ${name} (photos and notes go live right away, no daily limit)`}
        </IdButton>
      ) : null}
      <IdButton id={id} action={blockAction}>
        {`Block ${name} and decline everything they have waiting`}
      </IdButton>
    </div>
  );
}

export default async function AdminPhotosPage() {
  await requireAdmin();
  const [{ pending, reported, unchecked, blocked }, live, notes] = await Promise.all([
    reviewQueue(),
    recentlyApproved(),
    noteQueue(),
  ]);

  return (
    <main id="main" className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link href="/admin/lint" className="text-sm underline">
        Data checks
      </Link>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Photos and notes</h1>

      {reported.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Reported ({reported.length})</h2>
          {reported.map((p) => (
            <article key={p.id} className="mt-4 rounded-lg border border-red-300 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- same reason as ResponsiveImage */}
              <img
                src={buildPhotoUrl(p.storagePath!, 800)}
                alt={p.caption ?? ""}
                className="max-h-96 rounded"
              />
              <p className="mt-2">
                <a href={`/park/${p.parkSlug}`} className="font-bold underline">
                  {p.parkName}
                </a>
                , {about(p.amenity)}by {p.uploader ?? DELETED}
              </p>
              <p>{p.reportNote ? `Report: ${p.reportNote}` : "No reason given."}</p>
              <NoteForm id={p.id} action={takeDownAction} button="Take down" />
              <IdButton id={p.id} action={checkedAction}>
                {"It's fine, keep it"}
              </IdButton>
            </article>
          ))}
        </section>
      ) : null}

      {unchecked.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">
            Photos live, not checked yet ({unchecked.length}
            {unchecked.length === QUEUE_PAGE ? "+" : ""})
          </h2>
          <p className="text-sm">
            From people you trust. Take down anything that shouldn&apos;t be up.
          </p>
          {unchecked.map((p) => (
            <article key={p.id} className="mt-4 rounded-lg border border-neutral-300 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- same reason as ResponsiveImage */}
              <img
                src={buildPhotoUrl(p.storagePath!, 800)}
                alt={p.caption ?? ""}
                className="max-h-96 rounded"
              />
              <p className="mt-2">
                <a href={`/park/${p.parkSlug}`} className="font-bold underline">
                  {p.parkName}
                </a>
                , {about(p.amenity)}by {p.uploader ?? DELETED}
              </p>
              {p.caption ? <p>{p.caption}</p> : null}
              <NoteForm id={p.id} action={takeDownAction} button="Take down" />
              <PersonButtons
                id={p.userId}
                name={p.uploader}
                instagram={p.instagram}
                trusted={p.trusted}
                live
              />
            </article>
          ))}
          <form action={checkedAction} className="mt-4">
            {unchecked.map((p) => (
              <input key={p.id} type="hidden" name="id" value={p.id} />
            ))}
            <button className={primary}>All of these photos are fine</button>
          </form>
        </section>
      ) : null}

      {notes.unchecked.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">
            Notes live, not checked yet ({notes.unchecked.length}
            {notes.unchecked.length === QUEUE_PAGE ? "+" : ""})
          </h2>
          <p className="text-sm">
            From people you trust. Undo a note to bring back the one before it.
          </p>
          {notes.unchecked.map((n) => (
            <article key={n.id} className="mt-4 rounded-lg border border-neutral-300 p-4">
              <p>
                <a href={`/park/${n.parkSlug}`} className="font-bold underline">
                  {n.parkName}
                </a>
                , {about(n.amenity)}by {n.author ?? DELETED}
              </p>
              <p className="mt-2 break-words whitespace-pre-line">{n.body}</p>
              <p className="mt-2 text-sm break-words whitespace-pre-line">
                <strong>Before this:</strong> {n.previous ?? "nothing"}
              </p>
              <form action={undoNoteAction} className="mt-3">
                <input type="hidden" name="id" value={n.id} />
                <button className={secondary}>Undo note</button>
              </form>
              <PersonButtons
                id={n.userId}
                name={n.author}
                instagram={n.instagram}
                trusted={n.trusted}
                live
              />
            </article>
          ))}
          <form action={notesCheckedAction} className="mt-4">
            {notes.unchecked.map((n) => (
              <input key={n.id} type="hidden" name="id" value={n.id} />
            ))}
            <button className={primary}>All of these notes are fine</button>
          </form>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-lg font-bold">
          Photos waiting ({pending.length}
          {pending.length === QUEUE_PAGE ? "+" : ""})
        </h2>
        {pending.length === 0 ? <p className="mt-2">Nothing to review.</p> : null}
        {pending.map((p) => (
          <article key={p.id} className="mt-4 rounded-lg border border-neutral-300 p-4">
            {p.pendingUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- private link, expires in an hour
              <img src={p.pendingUrl} alt={p.caption ?? ""} className="max-h-[32rem] rounded" />
            ) : (
              <p role="alert">This photo&apos;s file is missing. Decline it.</p>
            )}
            <p className="mt-2">
              <a href={`/park/${p.parkSlug}`} className="font-bold underline">
                {p.parkName}
              </a>
              , {about(p.amenity)}by {p.uploader ?? DELETED},{" "}
              {p.createdAt.toLocaleDateString("en-US", { dateStyle: "medium" })}
            </p>
            <form action={approveAction} className="mt-3 flex flex-col gap-3">
              <input type="hidden" name="id" value={p.id} />
              {p.amenity ? (
                <p className="text-sm">
                  This shows beside the amenity, marks it as available, and replaces any earlier
                  visitor photo of it.
                </p>
              ) : (
                <>
                  <div>
                    <label htmlFor={`caption-${p.id}`} className={label}>
                      Caption
                    </label>
                    <input
                      id={`caption-${p.id}`}
                      name="caption"
                      maxLength={MAX_CAPTION}
                      defaultValue={p.caption ?? ""}
                      className={input}
                    />
                  </div>
                  <div>
                    <label htmlFor={`credit-${p.id}`} className={label}>
                      Credit
                    </label>
                    <input
                      id={`credit-${p.id}`}
                      name="credit"
                      maxLength={100}
                      defaultValue={p.uploader ?? ""}
                      className={input}
                    />
                  </div>
                  <div>
                    <label htmlFor={`alt-${p.id}`} className={label}>
                      Description for people who can&apos;t see it{" "}
                      <span className="font-normal text-neutral-600">(optional)</span>
                    </label>
                    <input id={`alt-${p.id}`} name="alt" maxLength={300} className={input} />
                  </div>
                </>
              )}
              <button className={primary}>Approve</button>
            </form>
            <NoteForm id={p.id} action={declineAction} button="Decline" />
            <PersonButtons
              id={p.userId}
              name={p.uploader}
              instagram={p.instagram}
              trusted={p.trusted}
            />
          </article>
        ))}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Notes waiting ({notes.pending.length})</h2>
        {notes.pending.length === 0 ? <p className="mt-2">Nothing to review.</p> : null}
        {notes.pending.map((n) => (
          <article key={n.id} className="mt-4 rounded-lg border border-neutral-300 p-4">
            <p>
              <a href={`/park/${n.parkSlug}`} className="font-bold underline">
                {n.parkName}
              </a>
              , {about(n.amenity)}by {n.author ?? DELETED}
            </p>
            <p className="mt-2 text-sm whitespace-pre-line">
              <strong>On the page now:</strong> {n.current ?? "nothing"}
            </p>
            <form action={approveNoteAction} className="mt-3 flex flex-col gap-3">
              <input type="hidden" name="id" value={n.id} />
              <div>
                <label htmlFor={`body-${n.id}`} className={label}>
                  New note
                </label>
                <textarea
                  id={`body-${n.id}`}
                  name="body"
                  required
                  rows={3}
                  maxLength={MAX_NOTE}
                  defaultValue={n.body}
                  className={input}
                />
              </div>
              <button className={primary}>Approve note</button>
            </form>
            <NoteForm id={n.id} action={declineNoteAction} button="Decline note" />
            <PersonButtons
              id={n.userId}
              name={n.author}
              instagram={n.instagram}
              trusted={n.trusted}
            />
          </article>
        ))}
      </section>

      {live.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-lg font-bold">Live photos</h2>
          <ul role="list">
            {live.map((p) => (
              <li key={p.id} className="mt-4 flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- same reason as ResponsiveImage */}
                <img
                  src={buildPhotoUrl(p.storagePath!, 400)}
                  alt={p.caption ?? ""}
                  className="size-20 shrink-0 rounded object-cover"
                />
                <div className="flex-1 text-sm">
                  <a href={`/park/${p.parkSlug}`} className="font-bold underline">
                    {p.parkName}
                  </a>
                  , {about(p.amenity)}by {p.uploader ?? DELETED}
                  {p.reportedAt || p.unchecked ? (
                    <p>See above.</p>
                  ) : (
                    <NoteForm id={p.id} action={takeDownAction} button="Take down" />
                  )}
                  <PersonButtons
                    id={p.userId}
                    name={p.uploader}
                    instagram={p.instagram}
                    trusted={p.trusted}
                    live
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {notes.recent.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-lg font-bold">Note history</h2>
          <p className="text-sm">
            The newest note for each amenity shows. Undo it to bring back the one before.
          </p>
          <ul role="list">
            {notes.recent.map((n) => (
              <li key={n.id} className="mt-4 text-sm">
                <a href={`/park/${n.parkSlug}`} className="font-bold underline">
                  {n.parkName}
                </a>
                , {about(n.amenity)}by {n.author ?? DELETED},{" "}
                {n.decidedAt?.toLocaleDateString("en-US", { dateStyle: "medium" })}
                <p className="whitespace-pre-line">{n.body}</p>
                <IdButton id={n.id} action={undoNoteAction}>
                  Undo
                </IdButton>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {blocked.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-lg font-bold">Blocked people</h2>
          {blocked.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              {p.name}
              <IdButton id={p.id} action={unblockAction}>
                Unblock
              </IdButton>
            </div>
          ))}
        </section>
      ) : null}
    </main>
  );
}
