/** A contributor's name, linked to their Instagram if they asked for that. */
export function CreditName({ name, instagram }: { name: string; instagram?: string | null }) {
  if (!instagram) return <>{name}</>;
  return (
    <a
      href={`https://www.instagram.com/${instagram}/`}
      target="_blank"
      rel="nofollow ugc noopener noreferrer"
      className="underline"
    >
      {name}
      <span className="sr-only"> on Instagram (opens in a new tab)</span>
    </a>
  );
}
