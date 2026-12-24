import Link from "next/link";
import { redirect } from "next/navigation";
import AuthButtons from "@/components/AuthButtons";
import { getAppSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await getAppSession();
  if (!session) redirect("/signin");
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-16 sm:py-24">
      <Link href="/" className="text-sm font-semibold text-[var(--accent)]">← Back to Book Studio</Link>
      <p className="eyebrow mt-12">Your learning space</p>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight">Your account</h1>
      <dl className="my-8 border-y border-[var(--line)] py-6">
        <dt className="field-label">Name</dt><dd className="mt-2 mb-5">{session.user.name ?? "Learner"}</dd>
        <dt className="field-label">Email</dt><dd className="mt-2 break-all">{session.user.email}</dd>
      </dl>
      <p className="mb-8 leading-7 text-[var(--muted)]">Your signed-in workspace is separate from the guest workspace on this device. Books saved to My Books are available across devices. Unsaved browser books stay on this device.</p>
      <nav aria-label="Account actions" className="flex flex-wrap items-start gap-3">
        <Link href="/my-books" prefetch={true} className="secondary-button inline-flex items-center justify-center">My Books</Link>
        <AuthButtons action="signout" />
      </nav>
    </main>
  );
}
