import { CONTACT_EMAIL } from "@/lib/photos";

/** Why someone can't add more right now, and who can fix it. */
export function LimitMessage({ reason }: { reason: "too_many" | "not_allowed" }) {
  return (
    <>
      {reason === "too_many"
        ? "You've reached today's limit for new accounts. It's a security measure to stop spam, not about your photos. You can add more tomorrow, or email "
        : "Adding photos and notes is paused on this account for security. If that's a mistake, email "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
        {CONTACT_EMAIL}
      </a>
      {reason === "too_many" ? " and we'll lift it." : " and we'll sort it out."}
    </>
  );
}
