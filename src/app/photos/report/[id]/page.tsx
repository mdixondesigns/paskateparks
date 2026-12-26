import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { reportPhoto } from "@/lib/photo-submissions";
import { cleanText, MAX_REPORT_NOTE } from "@/lib/photos";

export const metadata: Metadata = {
  title: "Report a photo | Pennsylvania Skateparks",
  robots: { index: false },
};

async function reportAction(formData: FormData): Promise<void> {
  "use server";
  await reportPhoto(String(formData.get("id")), cleanText(formData.get("note"), MAX_REPORT_NOTE));
  redirect("/photos/report/thanks?sent=1");
}

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string }>;
}

export default async function ReportPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { sent } = await searchParams;

  return (
    <main id="main" className="mx-auto w-full max-w-sm px-4 py-16">
      {sent ? (
        <>
          <h1 className="mb-4 text-2xl font-extrabold tracking-tight">Thanks for telling us</h1>
          <p>
            We&apos;ll take a look.{" "}
            <Link href="/" className="underline">
              Back to the parks
            </Link>
          </p>
        </>
      ) : (
        <>
          <h1 className="mb-6 text-2xl font-extrabold tracking-tight">Report this photo</h1>
          <form action={reportAction} className="flex flex-col gap-4">
            <input type="hidden" name="id" value={id} />
            <div>
              <label htmlFor="note" className="mb-1 block text-sm font-bold">
                What&apos;s wrong with it?{" "}
                <span className="font-normal text-neutral-600">(optional)</span>
              </label>
              <textarea
                id="note"
                name="note"
                rows={4}
                maxLength={MAX_REPORT_NOTE}
                className="w-full rounded-lg border border-neutral-500 px-3 py-2 text-base"
              />
            </div>
            <button
              type="submit"
              className="min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
            >
              Send report
            </button>
          </form>
        </>
      )}
    </main>
  );
}
