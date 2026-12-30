"use server";

import { revalidatePath } from "next/cache";

import { approveNote, declineNote, markNotesChecked, undoNote } from "@/lib/amenity-notes";
import {
  approvePhoto,
  blockPerson,
  declinePhoto,
  markChecked,
  takeDownPhoto,
  setTrusted,
  unblockPerson,
} from "@/lib/photo-submissions";
import { cleanText, MAX_CAPTION, MAX_NOTE } from "@/lib/photos";
import { requireAdmin } from "@/lib/require-admin";

const NOTE_MAX = 300;
const id = (form: FormData) => String(form.get("id"));

export async function approveAction(form: FormData): Promise<void> {
  await requireAdmin();
  await approvePhoto(id(form), {
    caption: cleanText(form.get("caption"), MAX_CAPTION),
    credit: cleanText(form.get("credit"), 100),
    altText: cleanText(form.get("alt"), 300),
  });
  revalidatePath("/admin/photos");
}

export async function declineAction(form: FormData): Promise<void> {
  await requireAdmin();
  await declinePhoto(id(form), cleanText(form.get("note"), NOTE_MAX));
  revalidatePath("/admin/photos");
}

export async function takeDownAction(form: FormData): Promise<void> {
  await requireAdmin();
  await takeDownPhoto(id(form), cleanText(form.get("note"), NOTE_MAX));
  revalidatePath("/admin/photos");
}

/** Handles one photo or, from "All of these photos are fine", several. */
export async function checkedAction(form: FormData): Promise<void> {
  await requireAdmin();
  await markChecked(form.getAll("id").map(String));
  revalidatePath("/admin/photos");
}

export async function blockAction(form: FormData): Promise<void> {
  await requireAdmin();
  await blockPerson(id(form));
  revalidatePath("/admin/photos");
}

export async function trustAction(form: FormData): Promise<void> {
  await requireAdmin();
  await setTrusted(id(form), true);
  revalidatePath("/admin/photos");
}

export async function reviewFirstAction(form: FormData): Promise<void> {
  await requireAdmin();
  await setTrusted(id(form), false);
  revalidatePath("/admin/photos");
}

export async function unblockAction(form: FormData): Promise<void> {
  await requireAdmin();
  await unblockPerson(id(form));
  revalidatePath("/admin/photos");
}

export async function approveNoteAction(form: FormData): Promise<void> {
  await requireAdmin();
  const body = cleanText(form.get("body"), MAX_NOTE);
  if (body) await approveNote(id(form), body);
  revalidatePath("/admin/photos");
}

export async function declineNoteAction(form: FormData): Promise<void> {
  await requireAdmin();
  await declineNote(id(form), cleanText(form.get("note"), NOTE_MAX));
  revalidatePath("/admin/photos");
}

/** Handles every note listed, from "All of these notes are fine". */
export async function notesCheckedAction(form: FormData): Promise<void> {
  await requireAdmin();
  await markNotesChecked(form.getAll("id").map(String));
  revalidatePath("/admin/photos");
}

export async function undoNoteAction(form: FormData): Promise<void> {
  await requireAdmin();
  await undoNote(id(form));
  revalidatePath("/admin/photos");
}
